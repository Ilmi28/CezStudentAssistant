using CezStudentAssistant.Application.Interfaces.Common;
using CezStudentAssistant.Application.Interfaces.Persistence;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using CezStudentAssistant.Domain.Interfaces.Repositories;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace CezStudentAssistant.Application.Services;

public class JobService(IUnitOfWork unitOfWork, IJobNotificationService notificationService) : IJobService, IScopedService
{
    private const int StaleJobThresholdMinutes = 30;

    public async Task<bool> HasActiveJobAsync(Guid userId, JobType type, CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.AddMinutes(-StaleJobThresholdMinutes);
        var repo = unitOfWork.Repository<IJobRepository>();

        return await repo.ExistsAsync(
            j => j.UserId == userId
                && j.Type == type
                && (j.Status == JobStatus.Enqueued || j.Status == JobStatus.Processing)
                && j.CreatedAt > cutoff,
            ct);
    }

    public async Task<Job?> GetLatestJobAsync(Guid userId, JobType type, CancellationToken ct = default)
    {
        var repo = unitOfWork.Repository<IJobRepository>();
        return await repo.Find(j => j.UserId == userId && j.Type == type)
            .OrderByDescending(j => j.CreatedAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<Job?> GetJobAsync(Guid id, CancellationToken ct = default)
    {
        var repo = unitOfWork.Repository<IJobRepository>();
        return await repo.GetByIdAsync(id, ct);
    }

    public async Task<Job> CreateJobAsync(Guid userId, JobType type, Guid? parentJobId = null, CancellationToken ct = default)
    {
        var job = new Job
        {
            UserId = userId,
            JobId = "pending",
            Status = JobStatus.Enqueued,
            Type = type,
            ParentJobId = parentJobId
        };

        var repo = unitOfWork.Repository<IJobRepository>();
        await repo.AddAsync(job, ct);
        await unitOfWork.SaveChangesAsync(ct);

        return job;
    }

    public async Task UpdateJobAsync(Job job, JobStatus status, string? hangfireJobId = null, CancellationToken ct = default)
    {
        if (hangfireJobId != null)
        {
            job.JobId = hangfireJobId;
        }
        job.Status = status;
        await unitOfWork.SaveChangesAsync(ct);
        await notificationService.SendJobStatusUpdateAsync(job.UserId, job.JobId, status, ct);
    }

    public async Task SyncParentJobStatusAsync(Guid parentJobId, CancellationToken ct = default)
    {
        var repo = unitOfWork.Repository<IJobRepository>();

        var parentJob = await repo.GetByIdAsync(parentJobId, ct);
        if (parentJob == null)
        {
            return;
        }

        var childStatuses = await repo.Find(j => j.ParentJobId == parentJobId, true)
            .Select(j => j.Status)
            .ToListAsync(ct);

        if (childStatuses.Count == 0)
        {
            return;
        }

        var isPending = childStatuses.Any(s => s is JobStatus.Enqueued or JobStatus.Processing);
        var newStatus = isPending
            ? JobStatus.Processing
            : childStatuses.Any(s => s == JobStatus.Failed)
                ? JobStatus.Failed
                : JobStatus.Succeeded;

        if (parentJob.Status == newStatus)
        {
            return;
        }

        await UpdateJobAsync(parentJob, newStatus, ct: ct);
    }
}
