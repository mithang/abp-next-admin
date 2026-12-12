using System;
using System.Collections.Generic;
using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Learning;

// Nội dung course-stages/units/chapters/questions: DTO + CRUD thuộc backend core.

public class QuestionOptionDto
{
    public string Id { get; set; } = default!;
    public string? TextVi { get; set; }
    public string? TextEn { get; set; }
    public string? AudioText { get; set; }
}

public class StoryBubbleDto
{
    public string Role { get; set; } = default!;
    public string TextEn { get; set; } = default!;
    public string? TextVi { get; set; }
    /// <summary>Text đưa vào TTS theo vai khi có provider; null = dùng TextEn.</summary>
    public string? TtsText { get; set; }
}

/// <summary>Câu hỏi phía quản trị (có đáp án đúng + giải thích).</summary>
public class QuestionDto : AuditedEntityDto<Guid>
{
    public Guid? CourseChapterId { get; set; }
    public QuestionType Type { get; set; }
    public string PromptVi { get; set; } = default!;
    public string PromptEn { get; set; } = default!;
    public string? Passage { get; set; }
    public string? AudioText { get; set; }
    public string? AudioUrl { get; set; }
    public List<QuestionOptionDto> Options { get; set; } = new List<QuestionOptionDto>();
    public string CorrectAnswerJson { get; set; } = "{}";
    public string? ExplanationVi { get; set; }
    public string? ExplanationEn { get; set; }
    public List<StoryBubbleDto> StoryScript { get; set; } = new List<StoryBubbleDto>();
    public string SkillTag { get; set; } = "general";
    public int Difficulty { get; set; }
    public int SortOrder { get; set; }
    public bool IsPublished { get; set; }
}

public class CreateUpdateQuestionDto
{
    public Guid? CourseChapterId { get; set; }
    public QuestionType Type { get; set; }
    public string PromptVi { get; set; } = default!;
    public string PromptEn { get; set; } = default!;
    public string? Passage { get; set; }
    public string? AudioText { get; set; }
    public string? AudioUrl { get; set; }
    public List<QuestionOptionDto> Options { get; set; } = new List<QuestionOptionDto>();
    public string CorrectAnswerJson { get; set; } = "{}";
    public string? ExplanationVi { get; set; }
    public string? ExplanationEn { get; set; }
    public List<StoryBubbleDto> StoryScript { get; set; } = new List<StoryBubbleDto>();
    public string SkillTag { get; set; } = "general";
    public int Difficulty { get; set; } = 1;
    public int SortOrder { get; set; }
    public bool IsPublished { get; set; } = true;
}

public class BulkCreateQuestionsDto
{
    public List<CreateUpdateQuestionDto> Questions { get; set; } = new List<CreateUpdateQuestionDto>();
}

public class GetQuestionListInput : PagedAndSortedResultRequestDto
{
    public string? Filter { get; set; }
    public Guid? CourseChapterId { get; set; }
    public QuestionType? Type { get; set; }
    public string? SkillTag { get; set; }
}

/// <summary>Câu hỏi khi chơi — KHÔNG chứa đáp án đúng/giải thích.</summary>
public class PlayQuestionDto
{
    public Guid Id { get; set; }
    public QuestionType Type { get; set; }
    public string PromptVi { get; set; } = default!;
    public string PromptEn { get; set; } = default!;
    public string? Passage { get; set; }
    public string? AudioText { get; set; }
    public string? AudioUrl { get; set; }
    public List<QuestionOptionDto> Options { get; set; } = new List<QuestionOptionDto>();
    public List<StoryBubbleDto> StoryScript { get; set; } = new List<StoryBubbleDto>();
    public string SkillTag { get; set; } = "general";
    public int Difficulty { get; set; }
}

// ---------- Lộ trình & chơi ----------

public class LearningPathChapterDto
{
    public Guid Id { get; set; }
    public string TitleVi { get; set; } = default!;
    public string TitleEn { get; set; } = default!;
    public int SortOrder { get; set; }
    public int QuestionCount { get; set; }
    public int RewardSpiritStones { get; set; }
    public int BestStars { get; set; }
    public bool IsCompleted { get; set; }
    public bool IsUnlocked { get; set; }
}

public class LearningPathUnitDto
{
    public Guid Id { get; set; }
    public string TitleVi { get; set; } = default!;
    public string TitleEn { get; set; } = default!;
    public string? Icon { get; set; }
    public int SortOrder { get; set; }
    public List<LearningPathChapterDto> Chapters { get; set; } = new List<LearningPathChapterDto>();
}

public class LearningPathStageDto
{
    public Guid Id { get; set; }
    public CourseStageLevel Level { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? Icon { get; set; }
    public string? Color { get; set; }
    public int SortOrder { get; set; }
    public int TotalStars { get; set; }
    public int EarnedStars { get; set; }
    public List<LearningPathUnitDto> Units { get; set; } = new List<LearningPathUnitDto>();
}

public class StartAttemptResultDto
{
    public Guid AttemptId { get; set; }
    public AttemptSource Source { get; set; }
    public Guid? CourseChapterId { get; set; }
    public List<PlayQuestionDto> Questions { get; set; } = new List<PlayQuestionDto>();
    public int Hearts { get; set; }
    public bool UnlimitedHearts { get; set; }
}

public class SubmitAnswerDto
{
    public Guid QuestionId { get; set; }
    /// <summary>Cùng schema CorrectAnswerJson: {"optionIds":[...]} | {"pairs":[[..]]} | {"sequence":[..]} | {"text":".."}</summary>
    public string UserAnswerJson { get; set; } = "{}";
    public int TimeSpentSeconds { get; set; }
}

public class SubmitAttemptDto
{
    public Guid AttemptId { get; set; }
    public List<SubmitAnswerDto> Answers { get; set; } = new List<SubmitAnswerDto>();
}

/// <summary>Kiểm tra feedback từng câu trong lúc chơi (B6) — đáp án lần đầu bị khóa.</summary>
public class CheckAnswerInputDto
{
    public Guid QuestionId { get; set; }
    /// <summary>Cùng schema CorrectAnswerJson như SubmitAnswerDto.</summary>
    public string UserAnswerJson { get; set; } = "{}";
    public int TimeSpentSeconds { get; set; }
}

/// <summary>
/// Kết quả kiểm tra từng câu. alreadyChecked = câu đã khóa từ lần kiểm tra
/// trước (kết quả trả lại nguyên trạng, không chấm lại đáp án mới).
/// checkedCount/correctCount tính trên các câu đã khóa của lượt chơi.
/// </summary>
public class CheckAnswerResultDto
{
    public Guid AttemptId { get; set; }
    public Guid QuestionId { get; set; }
    public bool IsCorrect { get; set; }
    public string CorrectAnswerJson { get; set; } = "{}";
    public string? ExplanationVi { get; set; }
    public string? ExplanationEn { get; set; }
    public bool AlreadyChecked { get; set; }
    public int CheckedCount { get; set; }
    public int TotalQuestions { get; set; }
    public int CorrectCount { get; set; }
}

public class AnswerResultDto
{
    public Guid QuestionId { get; set; }
    public bool IsCorrect { get; set; }
    public string CorrectAnswerJson { get; set; } = "{}";
    public string? ExplanationVi { get; set; }
    public string? ExplanationEn { get; set; }
}

public class SubmitAttemptResultDto
{
    public Guid AttemptId { get; set; }
    public int TotalQuestions { get; set; }
    public int CorrectCount { get; set; }
    public int ScorePercent { get; set; }
    public int StarsEarned { get; set; }
    public int SpiritStonesEarned { get; set; }
    public int HeartsLost { get; set; }
    public int HeartsRemaining { get; set; }
    public bool UnlimitedHearts { get; set; }
    public int TotalStars { get; set; }
    public int Level { get; set; }
    public List<AnswerResultDto> Results { get; set; } = new List<AnswerResultDto>();
    public List<string> UnlockedAchievementCodes { get; set; } = new List<string>();
}

// ---------- Sổ câu sai / lịch sử / phân tích ----------

public class WrongAnswerDto
{
    public Guid Id { get; set; }
    public Guid QuestionId { get; set; }
    public QuestionType QuestionType { get; set; }
    public string SkillTag { get; set; } = "general";
    public string PromptVi { get; set; } = default!;
    public string PromptEn { get; set; } = default!;
    public int WrongCount { get; set; }
    public int ReviewCount { get; set; }
    public bool IsResolved { get; set; }
    public bool IsDueForReview { get; set; }
    public DateTime LastWrongAt { get; set; }
    public DateTime? NextReviewAt { get; set; }
}

public class GetWrongAnswerListInput : PagedAndSortedResultRequestDto
{
    public QuestionType? Type { get; set; }
    public string? SkillTag { get; set; }
    public bool OnlyDue { get; set; }
    public bool IncludeResolved { get; set; }
}

public class PracticeWrongAnswersDto
{
    public QuestionType? Type { get; set; }
    public int Count { get; set; } = 5;
}

public class LearningHistoryDayDto
{
    public string Date { get; set; } = default!;
    public int QuestionsAnswered { get; set; }
    public int CorrectCount { get; set; }
    public int AttemptsCompleted { get; set; }
    public int StarsEarned { get; set; }
    public bool CheckedIn { get; set; }
}

public class LearningHistoryDto
{
    public string Range { get; set; } = "week";
    public List<LearningHistoryDayDto> Days { get; set; } = new List<LearningHistoryDayDto>();
    public int TotalQuestions { get; set; }
    public int TotalCorrect { get; set; }
    public int ActiveDays { get; set; }
}

public class SkillWeaknessDto
{
    public string SkillTag { get; set; } = "general";
    public QuestionType? QuestionType { get; set; }
    public int TotalAnswered { get; set; }
    public int CorrectCount { get; set; }
    public int AccuracyPercent { get; set; }
}

public class SuggestedTaskDto
{
    public string TitleVi { get; set; } = default!;
    public string TitleEn { get; set; } = default!;
    /// <summary>chapter | game | wrong-answers | check-in</summary>
    public string Kind { get; set; } = default!;
    public string? ReferenceId { get; set; }
}

public class WeaknessAnalysisDto
{
    public int TotalAnswered { get; set; }
    public int OverallAccuracyPercent { get; set; }
    public List<SkillWeaknessDto> WeakestSkills { get; set; } = new List<SkillWeaknessDto>();
    public List<SkillWeaknessDto> ByQuestionType { get; set; } = new List<SkillWeaknessDto>();
    public int WrongAnswersDue { get; set; }
    public List<SuggestedTaskDto> SuggestedTasks { get; set; } = new List<SuggestedTaskDto>();
}
