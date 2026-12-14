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
    public async IAsyncEnumerable<string> ExecuteStreamAsync(
        SendChatMessageStreamCommand command,
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        var totalSw = Stopwatch.StartNew();
        var threadRepo = unitOfWork.Repository<IChatThreadRepository>();
        var thread = await threadRepo.Find(t => t.Id == command.ChatThreadId)
            .Include(t => t.Course)
            .Include(t => t.AttachedResources)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(ChatConsts.ThreadNotFound);

        if (thread.UserId != command.UserId)
        {
            throw new ForbiddenException(ChatConsts.AccessDenied);
        }

        var messageRepo = unitOfWork.Repository<IChatMessageRepository>();
        var history = await messageRepo.Find(m => m.ChatThreadId == command.ChatThreadId)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync(ct);

        var isFirstMessage = history.Count == 0;

        logger.LogInformation(
            "[CHAT] Thread {ThreadId}: {HistoryCount} earlier messages, {AttachmentCount} attached resources (loaded in {ElapsedMs} ms).",
            command.ChatThreadId, history.Count, thread.AttachedResources.Count, totalSw.ElapsedMilliseconds);

        // This is a round trip to the model before anything else happens, so it is worth seeing
        // on its own: it delays the answer without contributing to it.
        var estimateSw = Stopwatch.StartNew();
        var userTokenCount = await aiClient.EstimateTextTokenUsageAsync(command.UserMessage);
        logger.LogInformation(
            "[CHAT] Counting the user message tokens took {ElapsedMs} ms ({TokenCount} tokens).",
            estimateSw.ElapsedMilliseconds, userTokenCount);

        var userMsg = new ChatMessage
        {
            ChatThreadId = command.ChatThreadId,
            Role = ChatMessageRole.User,
            Content = command.UserMessage.Trim(),
            TokenCount = userTokenCount
        };
        await messageRepo.AddAsync(userMsg, ct);
        await unitOfWork.SaveChangesAsync(ct);

        var aiFiles = new List<AIFile>();

        if (thread.AttachedResources.Count > 0)
        {
            var containerName = configuration["BlobContainerSettings:CourseFilesContainer"]
                ?? throw new InvalidOperationException(ChatConsts.CourseFilesContainerMissing);

            // Everything in here is a cache miss away from downloading every attached file and
            // parsing it again, which is why it gets its own timing.
            var filesSw = Stopwatch.StartNew();
            var processedList = await resourceContentCacheService.GetOrProcessResourcesContentAsync(thread.AttachedResources, containerName, ct);

            var textChars = 0L;
            var binaryBytes = 0L;

            foreach (var processed in processedList)
            {
                textChars += processed.Text?.Length ?? 0;
                binaryBytes += processed.Bytes?.Length ?? 0;

                aiFiles.Add(new AIFile
                {
                    MimeType = processed.MimeType,
                    ProcessedContent = processed
                });
            }

            logger.LogInformation(
                "[CHAT] Prepared {ProcessedCount} of {AttachedCount} attached resources in {ElapsedMs} ms: {TextChars} chars of text, {BinaryBytes} bytes sent as binary.",
                processedList.Count, thread.AttachedResources.Count, filesSw.ElapsedMilliseconds, textChars, binaryBytes);

            if (processedList.Count < thread.AttachedResources.Count)
            {
                logger.LogWarning(
                    "[CHAT] {MissingCount} attached resources produced no content and were left out of the prompt.",
                    thread.AttachedResources.Count - processedList.Count);
            }
        }

        var fullResponseBuilder = new StringBuilder();
        var streamSw = Stopwatch.StartNew();
        var firstChunkMs = -1L;
        var chunkCount = 0;

        logger.LogInformation(
            "[CHAT] Asking the model, {ElapsedMs} ms into the request.", totalSw.ElapsedMilliseconds);

        await foreach (var chunk in aiClient.StreamChatResponseAsync(history, command.UserMessage, aiFiles, thread.Course?.Name, ct))
            {
                if (firstChunkMs < 0)
                {
                    firstChunkMs = streamSw.ElapsedMilliseconds;
                    logger.LogInformation(
                        "[CHAT] First chunk from the model after {ElapsedMs} ms ({TotalMs} ms into the request).",
                        firstChunkMs, totalSw.ElapsedMilliseconds);
                }

                chunkCount++;
                fullResponseBuilder.Append(chunk);
                yield return chunk;
            }

            var fullResponseText = fullResponseBuilder.ToString();

            if (chunkCount == 0)
            {
                logger.LogWarning(
                    "[CHAT] The model returned nothing at all after {ElapsedMs} ms; no answer will be saved.",
                    streamSw.ElapsedMilliseconds);
            }
            else
            {
                logger.LogInformation(
                    "[CHAT] Stream done: {ChunkCount} chunks, {CharCount} chars, first chunk after {FirstChunkMs} ms, streaming took {ElapsedMs} ms.",
                    chunkCount, fullResponseText.Length, firstChunkMs, streamSw.ElapsedMilliseconds);
            }

            if (!string.IsNullOrWhiteSpace(fullResponseText))
            {
                var assistantTokenCount = await aiClient.EstimateTextTokenUsageAsync(fullResponseText);
                var assistantMsg = new ChatMessage
                {
                    ChatThreadId = command.ChatThreadId,
                    Role = ChatMessageRole.Assistant,
                    Content = fullResponseText,
                    TokenCount = assistantTokenCount
                };
                await messageRepo.AddAsync(assistantMsg, ct);

                var tokenUsageRepo = unitOfWork.Repository<ITokenUsageRepository>();
                var totalTokens = userMsg.TokenCount + assistantTokenCount;

                var startOfDay = DateTime.UtcNow.Date;
                var endOfDay = startOfDay.AddDays(1);

                var existingUsage = await tokenUsageRepo
                    .Find(u => u.UserId == command.UserId && u.UsageType == UsageTokenType.ChatGeneration && u.CreatedAt >= startOfDay && u.CreatedAt < endOfDay)
                    .FirstOrDefaultAsync(ct);

                if (existingUsage != null)
                {
                    existingUsage.UsageCount += totalTokens;
                    await tokenUsageRepo.UpdateAsync(existingUsage, ct);
                }
                else
                {
                    await tokenUsageRepo.AddAsync(new TokenUsage
                    {
                        UserId = command.UserId,
                        UsageType = UsageTokenType.ChatGeneration,
                        UsageCount = totalTokens
                    }, ct);
                }

                if (isFirstMessage)
                {
                    // A second full call to the model, which the user waits through even though
                    // the title is of no use to them at this moment.
                    var titleSw = Stopwatch.StartNew();
                    try
                    {
                        var aiTitle = await aiClient.GenerateChatTitleAsync(command.UserMessage, fullResponseText, ct);
                        logger.LogInformation("[CHAT] Generating the thread title took {ElapsedMs} ms.", titleSw.ElapsedMilliseconds);
                        thread.Title = !string.IsNullOrWhiteSpace(aiTitle) ? aiTitle : GetFallbackTitle(command.UserMessage);
                    }
                    catch (Exception ex)
                    {
                        logger.LogWarning(ex, "[CHAT] Generating the thread title failed after {ElapsedMs} ms; using the fallback.", titleSw.ElapsedMilliseconds);
                        thread.Title = GetFallbackTitle(command.UserMessage);
                    }
                }

                thread.LastModifiedAt = DateTime.UtcNow;
                await threadRepo.UpdateAsync(thread, ct);
                await unitOfWork.SaveChangesAsync(ct);
            }

            logger.LogInformation("[CHAT] Request finished after {ElapsedMs} ms in total.", totalSw.ElapsedMilliseconds);
        }

    private static string GetFallbackTitle(string prompt)
    {
        var clean = prompt.Trim();
        return clean.Length > 35 ? clean[..35] + "..." : clean;
    }
}
