using CezStudentAssistant.Application.Dtos.AI;

namespace CezStudentAssistant.Application.Requests.AI;

public class AIFile
{
    public Stream? Stream { get; set; }
    public required string MimeType { get; set; }
    public ProcessedFileContent? ProcessedContent { get; set; }
}
