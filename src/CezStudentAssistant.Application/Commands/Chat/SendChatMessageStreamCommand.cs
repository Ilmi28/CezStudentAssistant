using CezStudentAssistant.Application.Consts;
using CezStudentAssistant.Application.Exceptions;
using CezStudentAssistant.Application.Interfaces.CQRS;
using CezStudentAssistant.Application.Interfaces.External;
using CezStudentAssistant.Application.Interfaces.Persistence;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Requests.AI;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using CezStudentAssistant.Domain.Interfaces.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Text;

namespace CezStudentAssistant.Application.Commands.Chat;

public sealed class SendChatMessageStreamCommand : IUserRequest
{
    public Guid UserId { get; set; }
    public Guid ChatThreadId { get; set; }
    public required string UserMessage { get; set; }
}

public class SendChatMessageStreamCommandHandler(
    IUnitOfWork unitOfWork,
    IAIClient aiClient,
    IResourceContentCacheService resourceContentCacheService,
    IConfiguration configuration,
    ILogger<SendChatMessageStreamCommandHandler> logger)
{
    private const int FallbackTitleMaxLength = 35;

    public async IAsyncEnumerable<string> ExecuteStreamAsync(
        SendChatMessageStreamCommand command,
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        var requestSw = Stopwatch.StartNew();

        var turn = await LoadTurnAsync(command, ct);
        var userMessage = await SaveUserMessageAsync(command, ct);
        var attachedFiles = await PrepareAttachedFilesAsync(turn.Thread, ct);

        logger.LogInformation(
            "[CHAT] Asking the model, {ElapsedMs} ms into the request.", requestSw.ElapsedMilliseconds);

        var answerBuilder = new StringBuilder();
        var streamSw = Stopwatch.StartNew();
        var firstChunkMs = -1L;
        var chunkCount = 0;

        await foreach (var chunk in aiClient.StreamChatResponseAsync(
            turn.History, command.UserMessage, attachedFiles, turn.Thread.Course?.Name, ct))
        {
            if (firstChunkMs < 0)
            {
                firstChunkMs = streamSw.ElapsedMilliseconds;
                logger.LogInformation(
                    "[CHAT] First chunk from the model after {ElapsedMs} ms ({TotalMs} ms into the request).",
                    firstChunkMs, requestSw.ElapsedMilliseconds);
            }

            chunkCount++;
            answerBuilder.Append(chunk);
            yield return chunk;
        }

        var answer = answerBuilder.ToString();
        LogStreamOutcome(chunkCount, answer.Length, firstChunkMs, streamSw.ElapsedMilliseconds);

        if (!string.IsNullOrWhiteSpace(answer))
        {
            await SaveAnswerAsync(command, turn, userMessage, answer, ct);
        }

        logger.LogInformation(
            "[CHAT] Request finished after {ElapsedMs} ms in total.", requestSw.ElapsedMilliseconds);
    }

    private async Task<ChatTurn> LoadTurnAsync(SendChatMessageStreamCommand command, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();

        var thread = await unitOfWork.Repository<IChatThreadRepository>()
            .Find(t => t.Id == command.ChatThreadId)
            .Include(t => t.Course)
            .Include(t => t.AttachedResources)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(ChatConsts.ThreadNotFound);

        if (thread.UserId != command.UserId)
        {
            throw new ForbiddenException(ChatConsts.AccessDenied);
        }

        var history = await unitOfWork.Repository<IChatMessageRepository>()
            .Find(m => m.ChatThreadId == command.ChatThreadId)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync(ct);

        logger.LogInformation(
            "[CHAT] Thread {ThreadId}: {HistoryCount} earlier messages, {AttachmentCount} attached resources (loaded in {ElapsedMs} ms).",
            command.ChatThreadId, history.Count, thread.AttachedResources.Count, sw.ElapsedMilliseconds);

        return new ChatTurn(thread, history);
    }

    private async Task<ChatMessage> SaveUserMessageAsync(SendChatMessageStreamCommand command, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        var tokenCount = await aiClient.EstimateTextTokenUsageAsync(command.UserMessage);

        logger.LogInformation(
            "[CHAT] Counting the user message tokens took {ElapsedMs} ms ({TokenCount} tokens).",
            sw.ElapsedMilliseconds, tokenCount);

        var message = new ChatMessage
        {
            ChatThreadId = command.ChatThreadId,
            Role = ChatMessageRole.User,
            Content = command.UserMessage.Trim(),
            TokenCount = tokenCount
        };

        await unitOfWork.Repository<IChatMessageRepository>().AddAsync(message, ct);
        await unitOfWork.SaveChangesAsync(ct);

        return message;
    }

    private async Task<List<AIFile>> PrepareAttachedFilesAsync(ChatThread thread, CancellationToken ct)
    {
        if (thread.AttachedResources.Count == 0)
        {
            return [];
        }

        var containerName = configuration["BlobContainerSettings:CourseFilesContainer"]
            ?? throw new InvalidOperationException(ChatConsts.CourseFilesContainerMissing);

        var sw = Stopwatch.StartNew();
        var processedList = await resourceContentCacheService
            .GetOrProcessResourcesContentAsync(thread.AttachedResources, containerName, ct);

        var files = new List<AIFile>(processedList.Count);
        var textChars = 0L;
        var binaryBytes = 0L;

        foreach (var processed in processedList)
        {
            textChars += processed.Text?.Length ?? 0;
            binaryBytes += processed.Bytes?.Length ?? 0;

            files.Add(new AIFile
            {
                MimeType = processed.MimeType,
                ProcessedContent = processed
            });
        }

        logger.LogInformation(
            "[CHAT] Prepared {ProcessedCount} of {AttachedCount} attached resources in {ElapsedMs} ms: {TextChars} chars of text, {BinaryBytes} bytes sent as binary.",
            processedList.Count, thread.AttachedResources.Count, sw.ElapsedMilliseconds, textChars, binaryBytes);

        if (processedList.Count < thread.AttachedResources.Count)
        {
            logger.LogWarning(
                "[CHAT] {MissingCount} attached resources produced no content and were left out of the prompt.",
                thread.AttachedResources.Count - processedList.Count);
        }

        return files;
    }

    private async Task SaveAnswerAsync(
        SendChatMessageStreamCommand command,
        ChatTurn turn,
        ChatMessage userMessage,
        string answer,
        CancellationToken ct)
    {
        var answerTokenCount = await aiClient.EstimateTextTokenUsageAsync(answer);

        await unitOfWork.Repository<IChatMessageRepository>().AddAsync(new ChatMessage
        {
            ChatThreadId = command.ChatThreadId,
            Role = ChatMessageRole.Assistant,
            Content = answer,
            TokenCount = answerTokenCount
        }, ct);

        await RecordTokenUsageAsync(command.UserId, userMessage.TokenCount + answerTokenCount, ct);

        if (turn.IsFirstMessage)
        {
            turn.Thread.Title = await BuildThreadTitleAsync(command.UserMessage, answer, ct);
        }

        turn.Thread.LastModifiedAt = DateTime.UtcNow;
        await unitOfWork.Repository<IChatThreadRepository>().UpdateAsync(turn.Thread, ct);
        await unitOfWork.SaveChangesAsync(ct);
    }

    private async Task RecordTokenUsageAsync(Guid userId, int tokens, CancellationToken ct)
    {
        var tokenUsageRepo = unitOfWork.Repository<ITokenUsageRepository>();

        var startOfDay = DateTime.UtcNow.Date;
        var endOfDay = startOfDay.AddDays(1);

        var existingUsage = await tokenUsageRepo
            .Find(u => u.UserId == userId
                && u.UsageType == UsageTokenType.ChatGeneration
                && u.CreatedAt >= startOfDay
                && u.CreatedAt < endOfDay)
            .FirstOrDefaultAsync(ct);

        if (existingUsage != null)
        {
            existingUsage.UsageCount += tokens;
            await tokenUsageRepo.UpdateAsync(existingUsage, ct);
            return;
        }

        await tokenUsageRepo.AddAsync(new TokenUsage
        {
            UserId = userId,
            UsageType = UsageTokenType.ChatGeneration,
            UsageCount = tokens
        }, ct);
    }

    private async Task<string> BuildThreadTitleAsync(string prompt, string answer, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();

        try
        {
            var aiTitle = await aiClient.GenerateChatTitleAsync(prompt, answer, ct);
            logger.LogInformation("[CHAT] Generating the thread title took {ElapsedMs} ms.", sw.ElapsedMilliseconds);

            return !string.IsNullOrWhiteSpace(aiTitle) ? aiTitle : FallbackTitle(prompt);
        }
        catch (Exception ex)
        {
            logger.LogWarning(
                ex, "[CHAT] Generating the thread title failed after {ElapsedMs} ms; using the fallback.", sw.ElapsedMilliseconds);

            return FallbackTitle(prompt);
        }
    }

    private void LogStreamOutcome(int chunkCount, int charCount, long firstChunkMs, long elapsedMs)
    {
        if (chunkCount == 0)
        {
            logger.LogWarning(
                "[CHAT] The model returned nothing at all after {ElapsedMs} ms; no answer will be saved.", elapsedMs);
            return;
        }

        logger.LogInformation(
            "[CHAT] Stream done: {ChunkCount} chunks, {CharCount} chars, first chunk after {FirstChunkMs} ms, streaming took {ElapsedMs} ms.",
            chunkCount, charCount, firstChunkMs, elapsedMs);
    }

    private static string FallbackTitle(string prompt)
    {
        var clean = prompt.Trim();
        return clean.Length > FallbackTitleMaxLength ? clean[..FallbackTitleMaxLength] + "..." : clean;
    }

    private sealed record ChatTurn(ChatThread Thread, List<ChatMessage> History)
    {
        public bool IsFirstMessage => History.Count == 0;
    }
}
