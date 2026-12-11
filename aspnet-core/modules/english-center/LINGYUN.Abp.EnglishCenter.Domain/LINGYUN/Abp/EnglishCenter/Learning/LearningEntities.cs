using LINGYUN.Abp.EnglishCenter.Gamification;
using Volo.Abp.Data;
using Volo.Abp.Domain.Entities.Auditing;
using Volo.Abp.MultiTenancy;

namespace LINGYUN.Abp.EnglishCenter.Learning;

// GHI CHÚ GỘP CODE: CourseStage/CourseUnit/CourseChapter/Question thuộc backend core
// (namespace LINGYUN.Abp.EnglishCenter, Entities.cs) — agent Learning/Gamification KHÔNG tạo trùng,
// chỉ bổ sung attempt/answer/progress/wrong-answer và dùng entity core cho lộ trình/chấm bài.
// Trường song ngữ/TTS/story của Question core lưu ở ExtraProperties:
// PromptEn, Passage, AudioText, StoryScriptJson, ExplanationEn, Difficulty.

/// <summary>Một lượt chơi: chương / game / battle / luyện sổ sai / thử thách ngày.</summary>
public class LearningAttempt : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public AttemptSource Source { get; set; }
    public Guid? CourseChapterId { get; set; }
    public GameType? GameType { get; set; }
    public Guid? BattleId { get; set; }
    /// <summary>Danh sách QuestionId của lượt chơi (JSON array Guid) — chốt tại thời điểm start.</summary>
    public string QuestionIdsJson { get; set; } = "[]";
    public AttemptStatus Status { get; set; } = AttemptStatus.InProgress;
    public DateTime StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public int TotalQuestions { get; set; }
    public int CorrectCount { get; set; }
    public int StarsEarned { get; set; }
    public int SpiritStonesEarned { get; set; }
    public int HeartsLost { get; set; }
    public int DurationSeconds { get; set; }

    protected LearningAttempt() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LearningAttempt(Guid id, Guid userId, AttemptSource source, DateTime startedAt)
        : base(id)
    {
        UserId = userId; Source = source; StartedAt = startedAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Sự kiện trả lời từng câu (answer event) — nền cho lịch sử/heatmap/phân tích điểm yếu.</summary>
public class AttemptAnswer : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid AttemptId { get; set; }
    public Guid UserId { get; set; }
    public Guid QuestionId { get; set; }
    public QuestionType QuestionType { get; set; }
    public string SkillTag { get; set; } = "general";
    /// <summary>Đáp án học viên nộp, cùng schema CorrectAnswerJson.</summary>
    public string UserAnswerJson { get; set; } = "{}";
    public bool IsCorrect { get; set; }
    public int TimeSpentSeconds { get; set; }
    public DateTime AnsweredAt { get; set; }

    protected AttemptAnswer() { ExtraProperties = new ExtraPropertyDictionary(); }

    public AttemptAnswer(Guid id, Guid attemptId, Guid userId, Guid questionId, DateTime answeredAt)
        : base(id)
    {
        AttemptId = attemptId; UserId = userId; QuestionId = questionId; AnsweredAt = answeredAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Tiến độ chương của học viên (sao cao nhất, số lần hoàn thành).</summary>
public class ChapterProgress : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid CourseChapterId { get; set; }
    public int BestStars { get; set; }
    public int BestScorePercent { get; set; }
    public int CompletedCount { get; set; }
    public DateTime? LastCompletedAt { get; set; }

    protected ChapterProgress() { ExtraProperties = new ExtraPropertyDictionary(); }

    public ChapterProgress(Guid id, Guid userId, Guid courseChapterId) : base(id)
    {
        UserId = userId; CourseChapterId = courseChapterId;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Sổ câu làm sai: lọc theo loại, luyện lại, nhắc ôn theo lịch giãn cách.</summary>
public class WrongAnswer : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid QuestionId { get; set; }
    public QuestionType QuestionType { get; set; }
    public string SkillTag { get; set; } = "general";
    public int WrongCount { get; set; } = 1;
    public int ReviewCount { get; set; }
    public bool IsResolved { get; set; }
    public DateTime LastWrongAt { get; set; }
    public DateTime? NextReviewAt { get; set; }
    public DateTime? ResolvedAt { get; set; }

    protected WrongAnswer() { ExtraProperties = new ExtraPropertyDictionary(); }

    public WrongAnswer(Guid id, Guid userId, Guid questionId, QuestionType type, DateTime lastWrongAt)
        : base(id)
    {
        UserId = userId; QuestionId = questionId; QuestionType = type; LastWrongAt = lastWrongAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}
