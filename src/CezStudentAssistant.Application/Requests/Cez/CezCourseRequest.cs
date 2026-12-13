namespace CezStudentAssistant.Application.Requests.Cez;

public class CezCourseRequest : CezBaseRequest
{
    public long CourseId { get; set; }

    /// <summary>
    /// Identifier of the <see cref="Domain.Entities.Job"/> row tracking this course content sync.
    /// Null when the sync is triggered outside of a tracked background job.
    /// </summary>
    public Guid? JobId { get; set; }
}
