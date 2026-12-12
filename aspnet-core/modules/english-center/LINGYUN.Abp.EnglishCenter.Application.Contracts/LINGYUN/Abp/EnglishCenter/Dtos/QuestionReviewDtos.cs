using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>B16: duyệt nội dung + import ngân hàng câu hỏi.</summary>
public class GetReviewQueueInput : PagedResultRequestDto
{
    /// <summary>Draft/PendingReview/Approved/Rejected; trống = PendingReview.</summary>
    public string? ReviewStatus { get; set; }
}

public class RejectQuestionDto
{
    /// <summary>Lý do từ chối, bắt buộc.</summary>
    public string? Note { get; set; }
}

public class BulkApproveQuestionsDto
{
    public List<Guid> Ids { get; set; } = [];
}

public class BulkApproveQuestionsResultDto
{
    public int Approved { get; set; }
    public int Skipped { get; set; }
}

public class QuestionContentOverviewDto
{
    public int TotalQuestions { get; set; }
    public QuestionReviewStatusCountsDto ByStatus { get; set; } = new();
    public List<QuestionContentStageDto> Stages { get; set; } = [];
}

public class QuestionReviewStatusCountsDto
{
    public int Draft { get; set; }
    public int PendingReview { get; set; }
    public int Approved { get; set; }
    public int Rejected { get; set; }
}

public class QuestionContentStageDto
{
    public Guid StageId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string NameVi { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public int QuestionCount { get; set; }
    public int ApprovedCount { get; set; }
    public List<QuestionContentUnitDto> Units { get; set; } = [];
}

public class QuestionContentUnitDto
{
    public Guid UnitId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string NameVi { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public int QuestionCount { get; set; }
    public int ApprovedCount { get; set; }
    public List<QuestionContentChapterDto> Chapters { get; set; } = [];
}

public class QuestionContentChapterDto
{
    public Guid ChapterId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string NameVi { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public int QuestionCount { get; set; }
    public int ApprovedCount { get; set; }
}

public class ImportQuestionsResultDto
{
    /// <summary>Số dòng dữ liệu (không tính header và dòng trống).</summary>
    public int TotalRows { get; set; }
    public int Created { get; set; }
    /// <summary>Dòng trùng chapterId+promptVi đã tồn tại (kể cả trùng trong file).</summary>
    public int Skipped { get; set; }
    public List<ImportQuestionErrorDto> Errors { get; set; } = [];
}

public class ImportQuestionErrorDto
{
    /// <summary>Số dòng trong file (header = dòng 1, dữ liệu đầu tiên = dòng 2).</summary>
    public int Row { get; set; }
    public string Message { get; set; } = string.Empty;
}
