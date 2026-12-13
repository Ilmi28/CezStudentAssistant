using CezStudentAssistant.Application.Consts;
using CezStudentAssistant.Application.Dtos.Cez;
using CezStudentAssistant.Application.Exceptions;
using CezStudentAssistant.Application.Interfaces.CQRS;
using CezStudentAssistant.Application.Interfaces.Persistence;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using CezStudentAssistant.Domain.Interfaces.Repositories;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace CezStudentAssistant.Application.Queries.Cez;

public sealed class GetCezStatusQuery : IQuery<CezStatusDto>, IUserRequest
{
    public Guid UserId { get; set; }
}

public class GetCezStatusQueryHandler(IUnitOfWork unitOfWork)
    : BaseQueryHandler<GetCezStatusQuery, CezStatusDto>
{
    protected override string SuccessMessage => CezMessagesConsts.GetCezStatusSuccess;
    protected override string ErrorMessage => CezMessagesConsts.GetCezStatusError;

    protected override async Task<CezStatusDto> ExecuteAsync(GetCezStatusQuery query, CancellationToken ct)
    {
        var userRepo = unitOfWork.Repository<IUserRepository>();
        var user = await userRepo.GetByIdAsync(
            query.UserId,
            ct,
            true,
            x => x.CezUser!
        ) ?? throw new NotFoundException(UserMessageConsts.UserNotFound);

        var isConnected = user.CezUser != null && !user.CezUser.IsDisabled;

        if (!isConnected)
        {
            return new CezStatusDto { IsConnected = false };
        }

        var jobRepo = unitOfWork.Repository<IJobRepository>();

        var latestJob = await jobRepo.Find(j => j.UserId == query.UserId && j.Type == JobType.CezSync, true)
            .OrderByDescending(j => j.LastModifiedAt != default ? j.LastModifiedAt : j.CreatedAt)
            .FirstOrDefaultAsync(ct);

        var isSyncing = latestJob != null && latestJob.Status is JobStatus.Enqueued or JobStatus.Processing;

        var syncTotalCourses = 0;
        var syncCompletedCourses = 0;

        if (latestJob != null)
        {
            var childStatuses = await jobRepo.Find(j => j.ParentJobId == latestJob.Id, true)
                .Select(j => j.Status)
                .ToListAsync(ct);

            syncTotalCourses = childStatuses.Count;
            syncCompletedCourses = childStatuses.Count(s => s is JobStatus.Succeeded or JobStatus.Failed);
        }

        var lastFinishedJob = isSyncing
            ? await GetLastFinishedJobAsync(jobRepo, query.UserId, ct)
            : latestJob;

        return new CezStatusDto
        {
            IsConnected = true,
            LastSyncAt = GetJobTimestamp(lastFinishedJob),
            LastSyncStatus = lastFinishedJob?.Status,
            IsSyncing = isSyncing,
            SyncTotalCourses = syncTotalCourses,
            SyncCompletedCourses = syncCompletedCourses
        };
    }

    private static async Task<Job?> GetLastFinishedJobAsync(IJobRepository jobRepo, Guid userId, CancellationToken ct)
    {
        return await jobRepo
            .Find(j => j.UserId == userId
                && j.Type == JobType.CezSync
                && (j.Status == JobStatus.Succeeded || j.Status == JobStatus.Failed), true)
            .OrderByDescending(j => j.LastModifiedAt != default ? j.LastModifiedAt : j.CreatedAt)
            .FirstOrDefaultAsync(ct);
    }

    private static DateTime? GetJobTimestamp(Job? job)
    {
        if (job == null)
        {
            return null;
        }

        return job.LastModifiedAt != default ? job.LastModifiedAt : job.CreatedAt;
    }
}
