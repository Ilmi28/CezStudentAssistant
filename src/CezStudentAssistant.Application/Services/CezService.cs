using CezStudentAssistant.Application.Helpers;
using CezStudentAssistant.Application.Consts;
using CezStudentAssistant.Application.Dtos.Cez;
using CezStudentAssistant.Application.Exceptions;
using CezStudentAssistant.Application.Interfaces.External;
using CezStudentAssistant.Application.Interfaces.Persistence;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Requests.Cez;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Domain.Enums;
using CezStudentAssistant.Domain.Interfaces.Repositories;
using HeyRed.Mime;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Text.RegularExpressions;

namespace CezStudentAssistant.Application.Services;

public class CezService(
    ICezApiClient cezApiClient,
    IUnitOfWork unitOfWork,
    IFileService fileService,
    IAIClient aiClient,
    IJobScheduler jobScheduler,
    IJobService jobService,
    IConfiguration configuration,
    ILogger<CezService> logger) : ICezService
{
    private const int MaxResourceNameFragmentLength = 60;

    private static readonly Regex ResourceNameForbiddenChars = new("[^a-zA-Z0-9_-]+", RegexOptions.Compiled);

    private readonly string _containerName = configuration["BlobContainerSettings:CourseFilesContainer"]
        ?? throw new InvalidOperationException(CourseMessageConsts.CourseFilesContainerConfigMissing);

    public async Task<Guid> LoginWithCezAsync(string userName, string password, CancellationToken ct = default)
    {
        var loginResponse = await cezApiClient.LoginToCez(new CezLoginRequest
        {
            UserName = userName,
            Password = password,
        });

        if (!loginResponse.Success || loginResponse.Data is null)
            throw new BadRequestException(loginResponse.Message ?? CezMessagesConsts.LoginError);

        var userInfoResponse = await cezApiClient.GetUser(new CezGetUserRequest
        {
            Token = loginResponse.Data.Token,
            Field = "username",
            Value = userName
        });

        if (!userInfoResponse.Success || userInfoResponse.Data is null)
            throw new BadRequestException(userInfoResponse.Message ?? CezMessagesConsts.GetUserError);

        var cezUserInfo = new CezUserInfo
        {
            SiteInfo = userInfoResponse.Data,
            Tokens = loginResponse.Data
        };

        return await SyncCezUser(cezUserInfo, ct);
    }

    public async Task ConnectCezAsync(Guid userId, string userName, string password, CancellationToken ct = default)
    {
        var cezUserRepo = unitOfWork.Repository<ICezUserRepository>();
        var existingCezUser = await cezUserRepo.GetSingleAsync(cu => cu.UserId == userId, ct);

        if (existingCezUser != null && !existingCezUser.IsDisabled)
        {
            throw new ConflictException(CezMessagesConsts.AlreadyConnectedToCez);
        }

        var loginResponse = await cezApiClient.LoginToCez(new CezLoginRequest
        {
            UserName = userName,
            Password = password,
        });

        if (!loginResponse.Success || loginResponse.Data is null)
            throw new BadRequestException(loginResponse.Message ?? CezMessagesConsts.LoginError);

        var userInfoResponse = await cezApiClient.GetUser(new CezGetUserRequest
        {
            Token = loginResponse.Data.Token,
            Field = "username",
            Value = userName
        });

        if (!userInfoResponse.Success || userInfoResponse.Data is null)
            throw new BadRequestException(userInfoResponse.Message ?? CezMessagesConsts.GetUserError);

        var externalUserConnected = await cezUserRepo.GetSingleAsync(cu => cu.ExternalUserId == userInfoResponse.Data.ExternalUserId, ct);

        if (externalUserConnected != null && externalUserConnected.UserId != userId && !externalUserConnected.IsDisabled)
        {
            throw new ConflictException(CezMessagesConsts.CezAccountAlreadyLinkedToAnotherUser);
        }

        var userRepo = unitOfWork.Repository<IUserRepository>();
        var user = await userRepo.GetByIdAsync(userId, ct);
        if (user != null)
        {
            if (string.IsNullOrWhiteSpace(user.FullName) && !string.IsNullOrWhiteSpace(userInfoResponse.Data.FullName))
                user.FullName = userInfoResponse.Data.FullName;
            if (string.IsNullOrWhiteSpace(user.Email) && !string.IsNullOrWhiteSpace(userInfoResponse.Data.Email))
                user.Email = userInfoResponse.Data.Email;
        }

        if (existingCezUser != null)
        {
            existingCezUser.IsDisabled = false;
            existingCezUser.UserName = userInfoResponse.Data.UserName ?? userName;
            existingCezUser.FullName = userInfoResponse.Data.FullName;
            existingCezUser.Email = userInfoResponse.Data.Email;
            existingCezUser.Token = loginResponse.Data.Token ?? string.Empty;
            existingCezUser.PrivateToken = loginResponse.Data.PrivateToken ?? string.Empty;
            existingCezUser.ExternalUserId = userInfoResponse.Data.ExternalUserId;
        }
        else
        {
            var cezUser = new CezUser
            {
                UserId = userId,
                UserName = userInfoResponse.Data.UserName ?? userName,
                FullName = userInfoResponse.Data.FullName,
                Email = userInfoResponse.Data.Email,
                Token = loginResponse.Data.Token ?? string.Empty,
                PrivateToken = loginResponse.Data.PrivateToken ?? string.Empty,
                ExternalUserId = userInfoResponse.Data.ExternalUserId,
                IsDisabled = false
            };
            await cezUserRepo.AddAsync(cezUser, ct);
        }

        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task DisconnectCezAsync(Guid userId, CancellationToken ct = default)
    {
        var userRepo = unitOfWork.Repository<IUserRepository>();
        var user = await userRepo.GetByIdAsync(userId, ct, includes: u => u.CezUser!)
            ?? throw new NotFoundException(UserMessageConsts.UserNotFound);

        if (user.CezUser == null || user.CezUser.IsDisabled)
        {
            throw new BadRequestException(CezMessagesConsts.NotConnectedToCez);
        }

        if (string.IsNullOrEmpty(user.PasswordHash))
        {
            throw new BadRequestException(CezMessagesConsts.CannotDisconnectPureCezAccount);
        }

        user.CezUser.IsDisabled = true;
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task SyncUserCourses(Guid userId, CancellationToken ct = default)
    {
        var job = await jobService.GetLatestJobAsync(userId, JobType.CezSync, ct);
        if (job == null)
            throw new AppException(CezMessagesConsts.SyncCoursesError);

        await jobService.UpdateJobAsync(job, JobStatus.Processing, ct: ct);
        try
        {
            var cezUser = await GetCezUserAsync(userId, ct);

            var userInfoResponse = await cezApiClient.GetUser(new CezGetUserRequest
            {
                Token = cezUser.Token,
                Field = "id",
                Value = cezUser.ExternalUserId.ToString()
            });

            if (userInfoResponse != null && userInfoResponse.Success && userInfoResponse.Data != null)
            {
                if (!string.IsNullOrWhiteSpace(userInfoResponse.Data.FullName))
                    cezUser.FullName = userInfoResponse.Data.FullName;
                if (!string.IsNullOrWhiteSpace(userInfoResponse.Data.Email))
                    cezUser.Email = userInfoResponse.Data.Email;
                if (!string.IsNullOrWhiteSpace(userInfoResponse.Data.UserName))
                    cezUser.UserName = userInfoResponse.Data.UserName;
            }

            var externalCourses = await FetchExternalCoursesAsync(cezUser, ct);
            var localUser = await GetUserWithCoursesAsync(userId, ct);

            if (userInfoResponse != null && userInfoResponse.Success && userInfoResponse.Data != null)
            {
                if (string.IsNullOrWhiteSpace(localUser.FullName) && !string.IsNullOrWhiteSpace(userInfoResponse.Data.FullName))
                    localUser.FullName = userInfoResponse.Data.FullName;
                if (string.IsNullOrWhiteSpace(localUser.Email) && !string.IsNullOrWhiteSpace(userInfoResponse.Data.Email))
                    localUser.Email = userInfoResponse.Data.Email;
            }

            await SynchronizeCoursesAsync(localUser, externalCourses, ct);

            var enqueuedContentJobs = await EnqueueCourseSyncJobs(cezUser.Token, userId, job.Id, externalCourses, ct);

            if (enqueuedContentJobs == 0)
            {
                await jobService.UpdateJobAsync(job, JobStatus.Succeeded, ct: ct);
            }
        }
        catch
        {
            await jobService.UpdateJobAsync(job, JobStatus.Failed, ct: ct);
            throw;
        }
    }

    public async Task SyncStaleCezCoursesAsync(CancellationToken ct = default)
    {
        var thresholdStr = configuration["CezSync:StaleSyncDaysThreshold"]
            ?? throw new InvalidOperationException("Configuration 'CezSync:StaleSyncDaysThreshold' is missing or empty.");

        if (!int.TryParse(thresholdStr, out var staleDaysThreshold) || staleDaysThreshold < 0)
        {
            throw new InvalidOperationException("Configuration 'CezSync:StaleSyncDaysThreshold' must be a valid non-negative integer.");
        }

        var cezUserRepo = unitOfWork.Repository<ICezUserRepository>();
        var activeCezUsers = await cezUserRepo.Find(cu => !cu.IsDisabled).ToListAsync(ct);

        if (activeCezUsers.Count == 0)
        {
            return;
        }

        var cutoffDate = DateTime.UtcNow.AddDays(-staleDaysThreshold);
        var jobRepo = unitOfWork.Repository<IJobRepository>();

        foreach (var cezUser in activeCezUsers)
        {
            var latestSucceededJob = await jobRepo
                .Find(j => j.UserId == cezUser.UserId && j.Type == JobType.CezSync && j.Status == JobStatus.Succeeded)
                .OrderByDescending(j => j.CreatedAt)
                .FirstOrDefaultAsync(ct);

            if (latestSucceededJob == null || latestSucceededJob.CreatedAt <= cutoffDate)
            {
                var job = await jobService.CreateJobAsync(cezUser.UserId, JobType.CezSync, ct: ct);
                var jobId = jobScheduler.Enqueue<ICezService>(service => service.SyncUserCourses(cezUser.UserId, ct));
                await jobService.UpdateJobAsync(job, JobStatus.Enqueued, jobId, ct);
            }
        }
    }

    private async Task<CezUser> GetCezUserAsync(Guid userId, CancellationToken ct)
    {
        var repo = unitOfWork.Repository<ICezUserRepository>();
        return await repo.GetSingleAsync(cu => cu.UserId == userId && !cu.IsDisabled, ct)
            ?? throw new NotFoundException(CezMessagesConsts.CezUserNotFound);
    }

    private async Task<List<CezCourse>> FetchExternalCoursesAsync(CezUser cezUser, CancellationToken ct)
    {
        var request = new CezUserRequest
        {
            Token = cezUser.Token,
            UserId = cezUser.ExternalUserId
        };

        var response = await cezApiClient.GetUserCourses(request);

        if (!response.Success || response.Data is null)
            throw new BadRequestException(response.Message ?? CezMessagesConsts.GetUserCoursesError);

        return response.Data.ToList();
    }

    private async Task<User> GetUserWithCoursesAsync(Guid userId, CancellationToken ct)
    {
        var repo = unitOfWork.Repository<IUserRepository>();
        return await repo.GetByIdAsync(userId, ct, includes: x => x.Courses)
            ?? throw new NotFoundException(CezMessagesConsts.CezUserNotFound);
    }

    private async Task SynchronizeCoursesAsync(User user, List<CezCourse> externalCourses, CancellationToken ct)
    {
        var courseRepo = unitOfWork.Repository<ICourseRepository>();
        var incomingExternalIds = externalCourses.Select(c => c.ExternalId).ToList();

        var existingGlobalCourses = await courseRepo
            .Find(c => c.CezExternalId != null && incomingExternalIds.Contains(c.CezExternalId.Value))
            .ToListAsync(ct);

        var globalCoursesMap = existingGlobalCourses
            .Where(c => c.CezExternalId.HasValue)
            .ToDictionary(c => c.CezExternalId!.Value);

        foreach (var course in externalCourses)
        {
            if (!globalCoursesMap.TryGetValue(course.ExternalId, out var existingCourse))
            {
                var newCourse = new Course
                {
                    Users = new List<User> { user },
                    CezExternalId = course.ExternalId,
                    Name = course.DisplayName!,
                    Type = Domain.Enums.CourseType.Cez
                };

                await courseRepo.AddAsync(newCourse, ct);
                globalCoursesMap[course.ExternalId] = newCourse;
            }
            else
            {
                existingCourse.Name = course.DisplayName ?? existingCourse.Name;
                existingCourse.LastSynched = DateTime.UtcNow;

                if (!user.Courses.Any(c => c.CezExternalId == course.ExternalId))
                {
                    user.Courses.Add(existingCourse);
                }
            }
        }

        await unitOfWork.SaveChangesAsync(ct);
    }

    private async Task<int> EnqueueCourseSyncJobs(
        string token,
        Guid userId,
        Guid parentJobId,
        List<CezCourse> externalCourses,
        CancellationToken ct)
    {
        var enqueuedCount = 0;

        foreach (var course in externalCourses)
        {
            var contentJob = await jobService.CreateJobAsync(userId, JobType.CezContentSync, parentJobId, ct);

            var request = new CezCourseRequest
            {
                Token = token,
                CourseId = course.ExternalId,
                JobId = contentJob.Id
            };

            jobScheduler.Enqueue<ICezService>(job => job.SyncCourseContent(request, ct));

            enqueuedCount++;
        }

        return enqueuedCount;
    }

    public async Task SyncCourseContent(CezCourseRequest courseRequest, CancellationToken cancellationToken)
    {
        var contentJob = courseRequest.JobId.HasValue
            ? await jobService.GetJobAsync(courseRequest.JobId.Value, cancellationToken)
            : null;

        if (contentJob == null)
        {
            await SyncCourseContentInternal(courseRequest, cancellationToken);
            return;
        }

        await UpdateContentJobStatusAsync(contentJob, JobStatus.Processing, cancellationToken);

        try
        {
            await SyncCourseContentInternal(courseRequest, cancellationToken);
            await UpdateContentJobStatusAsync(contentJob, JobStatus.Succeeded, cancellationToken);
        }
        catch
        {
            await UpdateContentJobStatusAsync(contentJob, JobStatus.Failed, cancellationToken);
            throw;
        }
    }

    private async Task UpdateContentJobStatusAsync(Job contentJob, JobStatus status, CancellationToken ct)
    {
        try
        {
            await jobService.UpdateJobAsync(contentJob, status, ct: ct);

            if (contentJob.ParentJobId.HasValue)
            {
                await jobService.SyncParentJobStatusAsync(contentJob.ParentJobId.Value, ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[CEZ] Failed to update content sync job {JobId} to status {Status}.", contentJob.Id, status);
        }
    }

    private async Task SyncCourseContentInternal(CezCourseRequest courseRequest, CancellationToken cancellationToken)
    {
        var courseContentResponse = await cezApiClient.GetCourseContent(courseRequest);

        if (!courseContentResponse.Success)
            throw new BadRequestException(courseContentResponse.Message ?? CezMessagesConsts.GetCourseContentsError);

        if (courseContentResponse.Data is null || courseContentResponse.Data.Count == 0)
            return;

        var courseRepo = unitOfWork.Repository<ICourseRepository>();
        var course = await courseRepo.GetSingleAsync(x => x.CezExternalId == courseRequest.CourseId, cancellationToken)
                    ?? throw new NotFoundException(CezMessagesConsts.CezCourseNotFound);

        var resourceRepo = unitOfWork.Repository<ICezResourceRepository>();

        var fileContents = courseContentResponse.Data
            .Where(x => x.Type == Enums.CezResourceType.File)
            .Select(content => new { Content = content, ResourceName = BuildResourceName(content) })
            .GroupBy(x => x.ResourceName)
            .Select(group => group.First())
            .ToList();

        var resourcesByName = (await resourceRepo
                .Find(r => r.CourseId == course.Id)
                .ToListAsync(cancellationToken))
            .GroupBy(r => r.Name)
            .ToDictionary(group => group.Key, group => group.First());

        foreach (var item in fileContents)
        {
            var content = item.Content;
            var contentName = item.ResourceName;

            resourcesByName.TryGetValue(contentName, out var existingResource);

            if (existingResource != null && existingResource.CezLastModified == content.TimeModified)
                continue;

            var fileContent = await cezApiClient.DownloadCezFile(new CezFileRequest
            {
                Token = courseRequest.Token,
                FileUrl = content.FileUrl
            });

            using var memoryStream = new MemoryStream();
            if (fileContent.CanSeek) fileContent.Position = 0;
            await fileContent.CopyToAsync(memoryStream, cancellationToken);
            memoryStream.Position = 0;

            await fileService.UploadAsync(memoryStream, $"{course.Id}/{contentName}", _containerName, content.MimeType, cancellationToken);

            memoryStream.Position = 0;
            var estimatedTokens = await aiClient.EstimateTokenUsageAsync(new CezStudentAssistant.Application.Requests.AI.AIQuizRequest
            {
                QuestionCount = 0,
                Files = [new CezStudentAssistant.Application.Requests.AI.AIFile { Stream = memoryStream, MimeType = content.MimeType }]
            });

            if (existingResource != null)
            {
                existingResource.DisplayName = content.FileName;
                existingResource.CezLastModified = content.TimeModified;
                existingResource.MimeType = content.MimeType;
                existingResource.EstimatedTokens = estimatedTokens;
            }
            else
            {
                var newResource = new Resource
                {
                    Name = contentName,
                    DisplayName = content.FileName,
                    CezLastModified = content.TimeModified,
                    MimeType = content.MimeType,
                    EstimatedTokens = estimatedTokens,
                    CourseId = course.Id
                };

                await resourceRepo.AddAsync(newResource, cancellationToken);
                resourcesByName[contentName] = newResource;
            }
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private static string BuildResourceName(Dtos.Cez.CezCourseContent content)
    {
        var createdAt = ((DateTimeOffset)content.TimeCreated).ToUnixTimeSeconds();
        var extension = MimeTypesMap.GetExtension(content.MimeType);

        var baseName = ResourceNameForbiddenChars
            .Replace(Path.GetFileNameWithoutExtension(content.FileName), "_")
            .Trim('_');

        if (baseName.Length > MaxResourceNameFragmentLength)
            baseName = baseName[..MaxResourceNameFragmentLength];

        if (baseName.Length == 0)
            baseName = "file";

        return $"{content.ModuleId}_{createdAt}_{baseName}.{extension}";
    }
    private async Task<Guid> SyncCezUser(CezUserInfo cezUserInfo, CancellationToken ct = default)
    {
        var cezUserRepo = unitOfWork.Repository<ICezUserRepository>();
        var userRepo = unitOfWork.Repository<IUserRepository>();
        var siteInfoData = cezUserInfo.SiteInfo;
        var tokensData = cezUserInfo.Tokens;

        var existingUser = await userRepo.GetSingleAsync(u => u.UserName == siteInfoData.UserName, ct);
        if (existingUser == null)
        {
            var user = new User
            {
                UserName = siteInfoData.UserName
                    ?? throw new BadRequestException(CezMessagesConsts.GetUserError),
                FullName = siteInfoData.FullName,
                Email = siteInfoData.Email
            };

            await cezUserRepo.AddAsync(
                new CezUser
                {
                    UserName = siteInfoData.UserName,
                    FullName = siteInfoData.FullName,
                    Email = siteInfoData.Email,
                    Token = tokensData.Token ?? string.Empty,
                    PrivateToken = tokensData.PrivateToken ?? string.Empty,
                    ExternalUserId = siteInfoData.ExternalUserId,
                    User = user
                },
                ct
            );

            return user.Id;
        }

        if (string.IsNullOrWhiteSpace(existingUser.FullName) && !string.IsNullOrWhiteSpace(siteInfoData.FullName))
            existingUser.FullName = siteInfoData.FullName;
        if (string.IsNullOrWhiteSpace(existingUser.Email) && !string.IsNullOrWhiteSpace(siteInfoData.Email))
            existingUser.Email = siteInfoData.Email;

        var existingCezUser = await cezUserRepo.GetSingleAsync(cu => cu.UserId == existingUser.Id, ct);

        if (existingCezUser == null)
        {
            existingCezUser = new CezUser
            {
                UserName = siteInfoData.UserName,
                FullName = siteInfoData.FullName,
                Email = siteInfoData.Email,
                Token = tokensData.Token ?? string.Empty,
                PrivateToken = tokensData.PrivateToken ?? string.Empty,
                ExternalUserId = siteInfoData.ExternalUserId,
                UserId = existingUser.Id,
                IsDisabled = false
            };
            await cezUserRepo.AddAsync(existingCezUser, ct);
            return existingUser.Id;
        }

        existingCezUser.IsDisabled = false;
        existingCezUser.UserName = siteInfoData.UserName;
        existingCezUser.FullName = siteInfoData.FullName;
        existingCezUser.Email = siteInfoData.Email;
        existingCezUser.Token = tokensData.Token ?? string.Empty;
        existingCezUser.PrivateToken = tokensData.PrivateToken ?? string.Empty;
        existingCezUser.ExternalUserId = siteInfoData.ExternalUserId;

        await unitOfWork.SaveChangesAsync(ct);

        return existingUser.Id;
    }
}
