using CezStudentAssistant.Application.Dtos.AI;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Requests.AI;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Infrastructure.Services;
using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using NUnit.Framework;

namespace CezStudentAssistant.UnitTests.Infrastructure.Services;

[TestFixture]
public class ResourceContentCacheServiceTests
{
    private IMemoryCache _memoryCache = null!;
    private IFileService _fileService = null!;
    private IFileContentProcessorService _fileContentProcessor = null!;
    private ILogger<ResourceContentCacheService> _logger = null!;
    private ResourceContentCacheService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _memoryCache = new MemoryCache(new MemoryCacheOptions());
        _fileService = Substitute.For<IFileService>();
        _fileContentProcessor = Substitute.For<IFileContentProcessorService>();
        _logger = Substitute.For<ILogger<ResourceContentCacheService>>();

        _sut = new ResourceContentCacheService(
            _memoryCache,
            _fileService,
            _fileContentProcessor,
            _logger);
    }

    [TearDown]
    public void TearDown()
    {
        _memoryCache.Dispose();
    }

    [Test]
    public async Task GetOrProcessResourceContentAsync_ShouldReturnFromCache_WhenAlreadyCached()
    {
        var resource = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = Guid.NewGuid(),
            Name = "lecture.pdf",
            DisplayName = "Lecture 1",
            MimeType = "application/pdf",
            CezLastModified = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc)
        };

        var cachedContent = new ProcessedFileContent(null, "Pre-cached lecture text", "application/pdf", true);
        var cacheKey = $"resource_content_{resource.Id}_{resource.CezLastModified.Value.Ticks}";
        _memoryCache.Set(cacheKey, cachedContent);

        var result = await _sut.GetOrProcessResourceContentAsync(resource, "course-files");

        result.Should().NotBeNull();
        result!.Text.Should().Be("Pre-cached lecture text");
        await _fileService.DidNotReceive().DownloadAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Test]
    public async Task GetOrProcessResourceContentAsync_ShouldDownloadAndCache_WhenCacheMiss()
    {
        var resource = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = Guid.NewGuid(),
            Name = "lecture2.pdf",
            DisplayName = "Lecture 2",
            MimeType = "application/pdf"
        };

        var stream = new MemoryStream([1, 2, 3]);
        _fileService.DownloadAsync($"{resource.CourseId}/{resource.Name}", "course-files", Arg.Any<CancellationToken>())
            .Returns(stream);

        var processed = new ProcessedFileContent(null, "Extracted text content", "application/pdf", true);
        _fileContentProcessor.ProcessFileAsync(Arg.Any<AIFile>(), Arg.Any<CancellationToken>())
            .Returns(processed);

        var result = await _sut.GetOrProcessResourceContentAsync(resource, "course-files");

        result.Should().NotBeNull();
        result!.Text.Should().Be("Extracted text content");
        await _fileService.Received(1).DownloadAsync($"{resource.CourseId}/{resource.Name}", "course-files", Arg.Any<CancellationToken>());

        var secondResult = await _sut.GetOrProcessResourceContentAsync(resource, "course-files");
        secondResult.Should().NotBeNull();
        secondResult!.Text.Should().Be("Extracted text content");
        await _fileService.Received(1).DownloadAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Test]
    public async Task GetOrProcessResourceContentAsync_ShouldReturnNull_WhenDownloadFails()
    {
        var resource = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = Guid.NewGuid(),
            Name = "missing.pdf",
            DisplayName = "Missing",
            MimeType = "application/pdf"
        };

        _fileService.DownloadAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new HttpRequestException("File not found in blob"));

        var result = await _sut.GetOrProcessResourceContentAsync(resource, "course-files");

        result.Should().BeNull();
    }

    [Test]
    public async Task GetOrProcessResourcesContentAsync_ShouldReturnAllProcessedResources_FilteringNulls()
    {
        var resource1 = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = Guid.NewGuid(),
            Name = "doc1.pdf",
            DisplayName = "Doc 1",
            MimeType = "application/pdf"
        };

        var resource2 = new Resource
        {
            Id = Guid.NewGuid(),
            CourseId = Guid.NewGuid(),
            Name = "doc2.pdf",
            DisplayName = "Doc 2",
            MimeType = "application/pdf"
        };

        _fileService.DownloadAsync($"{resource1.CourseId}/{resource1.Name}", "course-files", Arg.Any<CancellationToken>())
            .Returns(new MemoryStream([1]));
        _fileService.DownloadAsync($"{resource2.CourseId}/{resource2.Name}", "course-files", Arg.Any<CancellationToken>())
            .ThrowsAsync(new InvalidOperationException());

        _fileContentProcessor.ProcessFileAsync(Arg.Any<AIFile>(), Arg.Any<CancellationToken>())
            .Returns(new ProcessedFileContent(null, "Doc 1 text", "application/pdf", true));

        var results = await _sut.GetOrProcessResourcesContentAsync([resource1, resource2], "course-files");

        results.Should().HaveCount(1);
        results[0].Text.Should().Be("Doc 1 text");
    }

    [Test]
    public void InvalidateResourceContent_ShouldRemoveEntryFromCache()
    {
        var resourceId = Guid.NewGuid();
        var cacheKey = $"resource_content_{resourceId}";
        _memoryCache.Set(cacheKey, new ProcessedFileContent(null, "Test", "application/pdf", true));

        _sut.InvalidateResourceContent(resourceId);

        _memoryCache.TryGetValue(cacheKey, out _).Should().BeFalse();
    }
}
