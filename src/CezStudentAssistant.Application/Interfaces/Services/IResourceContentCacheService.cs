using CezStudentAssistant.Application.Dtos.AI;
using CezStudentAssistant.Domain.Entities;

namespace CezStudentAssistant.Application.Interfaces.Services;

public interface IResourceContentCacheService
{
    Task<ProcessedFileContent?> GetOrProcessResourceContentAsync(Resource resource, string containerName, CancellationToken ct = default);
    Task<List<ProcessedFileContent>> GetOrProcessResourcesContentAsync(IEnumerable<Resource> resources, string containerName, CancellationToken ct = default);
    Task PreWarmResourcesContentAsync(IEnumerable<Resource> resources, string containerName, CancellationToken ct = default);
    void InvalidateResourceContent(Guid resourceId);
}
