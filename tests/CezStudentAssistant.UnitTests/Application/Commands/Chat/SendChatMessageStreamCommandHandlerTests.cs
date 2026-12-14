using CezStudentAssistant.Application.Commands.Chat;
using CezStudentAssistant.Application.Exceptions;
using CezStudentAssistant.Application.Interfaces.External;
using CezStudentAssistant.Application.Interfaces.Persistence;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Requests.AI;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using CezStudentAssistant.Domain.Interfaces.Repositories;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MockQueryable.NSubstitute;
using NSubstitute;
using NUnit.Framework;
using System.Linq.Expressions;

namespace CezStudentAssistant.UnitTests.Application.Commands.Chat;

[TestFixture]
public class SendChatMessageStreamCommandHandlerTests
{
    private IUnitOfWork _unitOfWork = null!;
    private IChatThreadRepository _chatThreadRepository = null!;
    private IChatMessageRepository _chatMessageRepository = null!;
    private ITokenUsageRepository _tokenUsageRepository = null!;
    private IAIClient _aiClient = null!;
    private IResourceContentCacheService _resourceContentCacheService = null!;
    private IConfiguration _configuration = null!;
    private SendChatMessageStreamCommandHandler _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _unitOfWork = Substitute.For<IUnitOfWork>();
        _chatThreadRepository = Substitute.For<IChatThreadRepository>();
        _chatMessageRepository = Substitute.For<IChatMessageRepository>();
        _tokenUsageRepository = Substitute.For<ITokenUsageRepository>();
        _aiClient = Substitute.For<IAIClient>();
        _resourceContentCacheService = Substitute.For<IResourceContentCacheService>();
        _configuration = Substitute.For<IConfiguration>();

        _unitOfWork.Repository<IChatThreadRepository>().Returns(_chatThreadRepository);
        _unitOfWork.Repository<IChatMessageRepository>().Returns(_chatMessageRepository);
        _unitOfWork.Repository<ITokenUsageRepository>().Returns(_tokenUsageRepository);

        _configuration["BlobContainerSettings:CourseFilesContainer"].Returns("course-files");

        _sut = new SendChatMessageStreamCommandHandler(
            _unitOfWork,
            _aiClient,
            _resourceContentCacheService,
            _configuration,
            Substitute.For<ILogger<SendChatMessageStreamCommandHandler>>());
    }

    [TearDown]
    public void TearDown()
    {
        _unitOfWork?.Dispose();
    }

    [Test]
    public void ExecuteStreamAsync_ShouldThrowNotFoundException_WhenThreadDoesNotExist()
    {
        var threadId = Guid.NewGuid();
        var emptyThreads = new List<ChatThread>().BuildMockDbSet();
        _chatThreadRepository.Find(Arg.Any<Expression<Func<ChatThread, bool>>>()).Returns(emptyThreads);

        var command = new SendChatMessageStreamCommand
        {
            UserId = Guid.NewGuid(),
            ChatThreadId = threadId,
            UserMessage = "Hello"
        };

        var act = async () =>
        {
            await foreach (var _ in _sut.ExecuteStreamAsync(command))
            {
            }
        };

        act.Should().ThrowAsync<NotFoundException>();
    }

    [Test]
    public void ExecuteStreamAsync_ShouldThrowForbiddenException_WhenUserDoesNotOwnThread()
    {
        var threadId = Guid.NewGuid();
        var ownerId = Guid.NewGuid();
        var callerId = Guid.NewGuid();

        var thread = new ChatThread
        {
            Id = threadId,
            UserId = ownerId,
            CourseId = Guid.NewGuid(),
            Title = "Existing Chat"
        };
        var threads = new List<ChatThread> { thread }.BuildMockDbSet();
        _chatThreadRepository.Find(Arg.Any<Expression<Func<ChatThread, bool>>>()).Returns(threads);

        var command = new SendChatMessageStreamCommand
        {
            UserId = callerId,
            ChatThreadId = threadId,
            UserMessage = "Hello"
        };

        var act = async () =>
        {
            await foreach (var _ in _sut.ExecuteStreamAsync(command))
            {
            }
        };

        act.Should().ThrowAsync<ForbiddenException>();
    }

    [Test]
    public async Task ExecuteStreamAsync_ShouldYieldChunksAndSaveAssistantMessage_OnFirstMessage()
    {
        var threadId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        var thread = new ChatThread
        {
            Id = threadId,
            UserId = userId,
            CourseId = Guid.NewGuid(),
            Title = "Nowy czat"
        };
        var threads = new List<ChatThread> { thread }.BuildMockDbSet();
        _chatThreadRepository.Find(Arg.Any<Expression<Func<ChatThread, bool>>>()).Returns(threads);

        var messages = new List<ChatMessage>().BuildMockDbSet();
        _chatMessageRepository.Find(Arg.Any<Expression<Func<ChatMessage, bool>>>()).Returns(messages);

        var tokenUsages = new List<TokenUsage>().BuildMockDbSet();
        _tokenUsageRepository.Find(Arg.Any<Expression<Func<TokenUsage, bool>>>()).Returns(tokenUsages);

        _aiClient.EstimateTextTokenUsageAsync(Arg.Any<string>()).Returns(10);
        _aiClient.StreamChatResponseAsync(
            Arg.Any<IEnumerable<ChatMessage>>(),
            Arg.Any<string>(),
            Arg.Any<IEnumerable<AIFile>?>(),
            Arg.Any<string?>(),
            Arg.Any<CancellationToken>())
            .Returns(GetMockStreamChunks(["Cześć, ", "w czym ", "mogę pomóc?"]));

        _aiClient.GenerateChatTitleAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns("Nowy Tytuł AI");

        var command = new SendChatMessageStreamCommand
        {
            UserId = userId,
            ChatThreadId = threadId,
            UserMessage = "Opowiedz o kursie"
        };

        var yieldedChunks = new List<string>();
        await foreach (var chunk in _sut.ExecuteStreamAsync(command))
        {
            yieldedChunks.Add(chunk);
        }

        yieldedChunks.Should().Equal("Cześć, ", "w czym ", "mogę pomóc?");
        thread.Title.Should().Be("Nowy Tytuł AI");
        await _chatMessageRepository.Received(2).AddAsync(Arg.Any<ChatMessage>(), Arg.Any<CancellationToken>());
        await _unitOfWork.Received(2).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Test]
    public async Task ExecuteStreamAsync_ShouldUseCachedResourcesContent_WhenThreadHasAttachedResources()
    {
        var threadId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var courseId = Guid.NewGuid();

        var resource = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = courseId,
            Name = "syllabus.pdf",
            DisplayName = "Syllabus",
            MimeType = "application/pdf"
        };

        var thread = new ChatThread
        {
            Id = threadId,
            UserId = userId,
            CourseId = courseId,
            Title = "Wątek z plikami",
            AttachedResources = [resource]
        };

        var threads = new List<ChatThread> { thread }.BuildMockDbSet();
        _chatThreadRepository.Find(Arg.Any<Expression<Func<ChatThread, bool>>>()).Returns(threads);

        var messages = new List<ChatMessage>().BuildMockDbSet();
        _chatMessageRepository.Find(Arg.Any<Expression<Func<ChatMessage, bool>>>()).Returns(messages);

        var tokenUsages = new List<TokenUsage>().BuildMockDbSet();
        _tokenUsageRepository.Find(Arg.Any<Expression<Func<TokenUsage, bool>>>()).Returns(tokenUsages);

        var processedContent = new CezStudentAssistant.Application.Dtos.AI.ProcessedFileContent(null, "Syllabus content", "application/pdf", true);
        _resourceContentCacheService.GetOrProcessResourcesContentAsync(Arg.Any<IEnumerable<Resource>>(), "course-files", Arg.Any<CancellationToken>())
            .Returns([processedContent]);

        _aiClient.EstimateTextTokenUsageAsync(Arg.Any<string>()).Returns(5);
        _aiClient.StreamChatResponseAsync(
            Arg.Any<IEnumerable<ChatMessage>>(),
            Arg.Any<string>(),
            Arg.Is<IEnumerable<AIFile>?>(files => files != null && files.Any(f => f.ProcessedContent == processedContent)),
            Arg.Any<string?>(),
            Arg.Any<CancellationToken>())
            .Returns(GetMockStreamChunks(["Odpowiedź na podstawie sylabusa"]));

        var command = new SendChatMessageStreamCommand
        {
            UserId = userId,
            ChatThreadId = threadId,
            UserMessage = "Co jest w sylabusie?"
        };

        var yieldedChunks = new List<string>();
        await foreach (var chunk in _sut.ExecuteStreamAsync(command))
        {
            yieldedChunks.Add(chunk);
        }

        yieldedChunks.Should().Equal("Odpowiedź na podstawie sylabusa");
        await _resourceContentCacheService.Received(1).GetOrProcessResourcesContentAsync(
            Arg.Any<IEnumerable<Resource>>(),
            "course-files",
            Arg.Any<CancellationToken>());
    }

    private static async IAsyncEnumerable<string> GetMockStreamChunks(IEnumerable<string> chunks)
    {
        foreach (var chunk in chunks)
        {
            yield return chunk;
            await Task.Yield();
        }
    }
}
