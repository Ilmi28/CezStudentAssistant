using CezStudentAssistant.Domain.Enums;
using System;

namespace CezStudentAssistant.Application.Dtos.Cez;

public class CezStatusDto
{
    public bool IsConnected { get; set; }

    /// <summary>
    /// When the last fully finished synchronization ended (course list plus all course content jobs).
    /// </summary>
    public DateTime? LastSyncAt { get; set; }
    public JobStatus? LastSyncStatus { get; set; }

    /// <summary>
    /// True while the course list or any course content is still being synchronized.
    /// </summary>
    public bool IsSyncing { get; set; }

    /// <summary>
    /// Number of course content jobs in the synchronization currently in progress.
    /// </summary>
    public int SyncTotalCourses { get; set; }

    /// <summary>
    /// Number of course content jobs already finished (succeeded or failed).
    /// </summary>
    public int SyncCompletedCourses { get; set; }
}
