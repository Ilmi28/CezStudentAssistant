using CezStudentAssistant.Application.Dtos.AI;
using CezStudentAssistant.Application.Interfaces.Common;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Requests.AI;
using CezStudentAssistant.Domain.Entities;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace CezStudentAssistant.Infrastructure.Services;

public class ResourceContentCacheService(
    IMemoryCache memoryCache,
    IFileService fileService,
    IFileContentProcessorService fileContentProcessor,
    ILogger<ResourceContentCacheService> logger) : IResourceContentCacheService, IScopedService
{
    private static readonly TimeSpan DefaultSlidingExpiration = TimeSpan.FromHours(12);
    private static readonly TimeSpan DefaultAbsoluteExpiration = TimeSpan.FromDays(2);

    public async Task<ProcessedFileContent?> GetOrProcessResourceContentAsync(
        Resource resource,
        string containerName,
        CancellationToken ct = default)
    {
        var cacheKey = GetCacheKey(resource.Id, resource.CezLastModified);

        if (memoryCache.TryGetValue(cacheKey, out ProcessedFileContent? cached) && cached != null)
        {
            return cached;
        }

        try
        {
            var blobPath = $"{resource.CourseId}/{resource.Name}";
            await using var stream = await fileService.DownloadAsync(blobPath, containerName, ct);

            var aiFile = new AIFile
            {
                Stream = stream,
                MimeType = resource.MimeType
            };

            var processed = await fileContentProcessor.ProcessFileAsync(aiFile, ct);
            if (processed != null)
            {
                var cacheOptions = new MemoryCacheEntryOptions
                {
                    SlidingExpiration = DefaultSlidingExpiration,
                    AbsoluteExpirationRelativeToNow = DefaultAbsoluteExpiration
                };

                memoryCache.Set(cacheKey, processed, cacheOptions);
                return processed;
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to download and process content for resource {ResourceId} ({ResourceName})", resource.Id, resource.Name);
        }

        return null;
    }

    public async Task<List<ProcessedFileContent>> GetOrProcessResourcesContentAsync(
        IEnumerable<Resource> resources,
        string containerName,
        CancellationToken ct = default)
    {
        var tasks = resources.Select(r => GetOrProcessResourceContentAsync(r, containerName, ct));
        var results = await Task.WhenAll(tasks);
        return results.Where(r => r != null).Select(r => r!).ToList();
    }

    public async Task PreWarmResourcesContentAsync(
        IEnumerable<Resource> resources,
        string containerName,
        CancellationToken ct = default)
    {
        await GetOrProcessResourcesContentAsync(resources, containerName, ct);
    }

    public void InvalidateResourceContent(Guid resourceId)
    {
        memoryCache.Remove($"resource_content_{resourceId}");
    }

    private static string GetCacheKey(Guid resourceId, DateTime? lastModified)
    {
        return $"resource_content_{resourceId}_{lastModified?.Ticks ?? 0}";
    }
}
