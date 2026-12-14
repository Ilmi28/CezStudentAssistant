using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace CezStudentAssistant.Application.Interfaces.Services;

public interface IJobService
{
    Task<Job?> GetLatestJobAsync(Guid userId, JobType type, CancellationToken ct = default);

    Task<bool> HasActiveJobAsync(Guid userId, JobType type, CancellationToken ct = default);
    Task<Job?> GetJobAsync(Guid id, CancellationToken ct = default);
    Task<Job> CreateJobAsync(Guid userId, JobType type, Guid? parentJobId = null, CancellationToken ct = default);
    Task UpdateJobAsync(Job job, JobStatus status, string? hangfireJobId = null, CancellationToken ct = default);

    /// <summary>
    /// Recalculates the status of a parent job from the statuses of its child jobs:
    /// it stays <see cref="JobStatus.Processing"/> while any child is pending, and becomes
    /// <see cref="JobStatus.Failed"/> or <see cref="JobStatus.Succeeded"/> once all of them finish.
    /// </summary>
    Task SyncParentJobStatusAsync(Guid parentJobId, CancellationToken ct = default);
}
