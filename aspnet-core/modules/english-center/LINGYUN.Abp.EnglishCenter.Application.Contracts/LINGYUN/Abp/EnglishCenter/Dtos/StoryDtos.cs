using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Thư viện truyện &amp; nghe hằng ngày (B12). stage: 1=Beginner, 2=Elementary,
/// 3=Advanced, 4=Expert. Câu hỏi phía học viên không có correctIndex; chỉ
/// chi tiết admin (stories/{id}/admin) mới kèm correctIndex + JSON gốc.
/// </summary>
public class StoryListInput : PagedResultRequestDto
{
    /// <summary>Lọc theo học đoạn 1-4; bỏ trống = tất cả.</summary>
    public int? Stage { get; set; }
    /// <summary>Chỉ có tác dụng khi có quyền EnglishCenter.Stories.Manage.</summary>
    public bool IncludeUnpublished { get; set; }
}

public class StoryListItemDto
{
    public Guid Id { get; set; }
    public string TitleVi { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public int Stage { get; set; }
    public string Level { get; set; } = string.Empty;
    public string SummaryVi { get; set; } = string.Empty;
    public string SummaryEn { get; set; } = string.Empty;
    public string CoverIcon { get; set; } = string.Empty;
    public int EstimatedMinutes { get; set; }
    public int XpReward { get; set; }
    public int SpiritStoneReward { get; set; }
    public bool IsPublished { get; set; }
    /// <summary>Đúng truyện nghe của ngày hôm nay (giờ VN).</summary>
    public bool IsDailyToday { get; set; }
    public int SortOrder { get; set; }
    public int BubbleCount { get; set; }
    public int QuestionCount { get; set; }
    /// <summary>Điểm cao nhất của tôi; null nếu chưa làm lần nào.</summary>
    public int? MyBestScore { get; set; }
    /// <summary>Tôi đã hoàn thành đạt (&gt;=60) ít nhất một lần.</summary>
    public bool MyCompleted { get; set; }
    /// <summary>Số học viên đã hoàn thành đạt truyện này.</summary>
    public int CompletionCount { get; set; }
}

public class StoryBubbleDto
{
    public string Role { get; set; } = string.Empty;
    public string TextEn { get; set; } = string.Empty;
    public string TextVi { get; set; } = string.Empty;
    public string? TtsText { get; set; }
    public double VoicePitch { get; set; } = 1;
    public double VoiceRate { get; set; } = 1;
}

public class StoryVocabularyDto
{
    public string Word { get; set; } = string.Empty;
    public string? Phonetic { get; set; }
    public string MeaningVi { get; set; } = string.Empty;
    public string? ExampleEn { get; set; }
}

/// <summary>Câu hỏi phía học viên: không lộ correctIndex.</summary>
public class StoryQuestionDto
{
    public string QuestionVi { get; set; } = string.Empty;
    public string QuestionEn { get; set; } = string.Empty;
    public List<string> Options { get; set; } = [];
}

/// <summary>Câu hỏi phía admin: kèm correctIndex để sửa nội dung.</summary>
public class StoryAdminQuestionDto : StoryQuestionDto
{
    public int CorrectIndex { get; set; }
}

public abstract class StoryDetailBaseDto : StoryListItemDto
{
    public List<StoryBubbleDto> Script { get; set; } = [];
    public List<StoryVocabularyDto> Vocabulary { get; set; } = [];
}

public class StoryDetailDto : StoryDetailBaseDto
{
    public List<StoryQuestionDto> Questions { get; set; } = [];
}

public class StoryAdminDetailDto : StoryDetailBaseDto
{
    public List<StoryAdminQuestionDto> Questions { get; set; } = [];
    /// <summary>JSON gốc đã chuẩn hoá camelCase để form admin sửa trực tiếp.</summary>
    public string ScriptJson { get; set; } = "[]";
    public string VocabularyJson { get; set; } = "[]";
    public string QuestionsJson { get; set; } = "[]";
}

/// <summary>
/// Tạo/sửa truyện (Stories.Manage). scriptJson/vocabularyJson/questionsJson là
/// chuỗi JSON mảng camelCase; server validate và lưu bản chuẩn hoá.
/// </summary>
public class CreateUpdateStoryDto
{
    public string TitleVi { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public int Stage { get; set; } = 1;
    public string Level { get; set; } = string.Empty;
    public string? SummaryVi { get; set; }
    public string? SummaryEn { get; set; }
    public string? CoverIcon { get; set; }
    public int EstimatedMinutes { get; set; } = 5;
    public int XpReward { get; set; }
    public int SpiritStoneReward { get; set; }
    public string ScriptJson { get; set; } = "[]";
    public string? VocabularyJson { get; set; }
    public string QuestionsJson { get; set; } = "[]";
    public int SortOrder { get; set; }
    public bool IsPublished { get; set; }
}

public class CompleteStoryDto
{
    /// <summary>Chỉ số lựa chọn theo thứ tự câu hỏi, độ dài phải khớp số câu.</summary>
    public List<int> Answers { get; set; } = [];
}

public class CompleteStoryResultDto
{
    public Guid StoryId { get; set; }
    /// <summary>Điểm lần làm này, thang 0-100.</summary>
    public int Score { get; set; }
    public int TotalQuestions { get; set; }
    public int CorrectCount { get; set; }
    /// <summary>XP thưởng lần này (chỉ lần đầu đạt, làm lại = 0).</summary>
    public int XpAwarded { get; set; }
    public int SpiritStoneAwarded { get; set; }
    /// <summary>Đã từng hoàn thành đạt trước lần làm này.</summary>
    public bool AlreadyCompleted { get; set; }
    public int BestScore { get; set; }
    /// <summary>score &gt;= 60.</summary>
    public bool Passed { get; set; }
    public int AttemptCount { get; set; }
}
