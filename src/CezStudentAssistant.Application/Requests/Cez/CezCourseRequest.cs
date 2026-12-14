namespace CezStudentAssistant.Application.Requests.Cez;

public class CezCourseRequest : CezBaseRequest
{
    public long CourseId { get; set; }

    public Guid? JobId { get; set; }
}
