using System.Text.Json;

namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>
/// Logic thuần feedback từng câu (B6): đáp án kiểm tra đầu tiên bị KHÓA trong
/// ExtraProperties của LearningAttempt (JSON map questionId -&gt; entry), các lần
/// check sau trả lại bản đã khóa (chống xem đáp án rồi sửa). Khi nộp bài, đáp
/// án đã khóa thắng đáp án submit gửi lên. Không chạm DB/tim/sao ở đây —
/// mọi hệ quả kinh tế chỉ tính một lần ở submit (LearnerEngine.CompleteAttemptAsync).
/// </summary>
public static class CheckedAnswerRules
{
    /// <summary>Key ExtraProperties trên LearningAttempt lưu map đáp án đã khóa (JSON string).</summary>
    public const string ExtraPropertyKey = "CheckedAnswersJson";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    /// <summary>Đọc map đã khóa; dữ liệu thiếu/hỏng trả map rỗng (không chặn việc học).</summary>
    public static Dictionary<Guid, CheckedAnswerEntry> Parse(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new Dictionary<Guid, CheckedAnswerEntry>();
        try
        {
            return JsonSerializer.Deserialize<Dictionary<Guid, CheckedAnswerEntry>>(json, JsonOptions)
                ?? new Dictionary<Guid, CheckedAnswerEntry>();
        }
        catch
        {
            return new Dictionary<Guid, CheckedAnswerEntry>();
        }
    }

    public static string Serialize(IReadOnlyDictionary<Guid, CheckedAnswerEntry> map) =>
        JsonSerializer.Serialize(map, JsonOptions);

    /// <summary>
    /// Khóa đáp án lần đầu cho một câu. Đã có bản khóa thì giữ nguyên bản cũ
    /// (không ghi đè, không chấm lại) và alreadyChecked = true.
    /// Trả entry có hiệu lực (bản khóa).
    /// </summary>
    public static CheckedAnswerEntry Lock(
        IDictionary<Guid, CheckedAnswerEntry> map,
        Guid questionId,
        CheckedAnswerEntry candidate,
        out bool alreadyChecked)
    {
        if (map.TryGetValue(questionId, out var locked))
        {
            alreadyChecked = true;
            return locked;
        }
        alreadyChecked = false;
        map[questionId] = candidate;
        return candidate;
    }

    /// <summary>
    /// Đáp án hiệu lực khi nộp bài: câu đã khóa thì userAnswerJson của bản khóa
    /// thắng đáp án submit; timeSpentSeconds lấy bản submit nếu &gt; 0, thiếu/0
    /// thì lấy bản khóa. Câu chưa khóa giữ nguyên đáp án submit.
    /// </summary>
    public static (string UserAnswerJson, int TimeSpentSeconds) ResolveForSubmit(
        CheckedAnswerEntry? locked,
        string? submittedUserAnswerJson,
        int submittedTimeSpentSeconds)
    {
        if (locked == null)
        {
            return (string.IsNullOrWhiteSpace(submittedUserAnswerJson) ? "{}" : submittedUserAnswerJson,
                Math.Max(0, submittedTimeSpentSeconds));
        }
        return (string.IsNullOrWhiteSpace(locked.UserAnswerJson) ? "{}" : locked.UserAnswerJson,
            submittedTimeSpentSeconds > 0 ? submittedTimeSpentSeconds : Math.Max(0, locked.TimeSpentSeconds));
    }

    public static (int CheckedCount, int CorrectCount) Count(
        IReadOnlyDictionary<Guid, CheckedAnswerEntry> map) =>
        (map.Count, map.Values.Count(x => x.IsCorrect));
}

/// <summary>Một đáp án đã khóa tại lần kiểm tra đầu tiên.</summary>
public class CheckedAnswerEntry
{
    public string UserAnswerJson { get; set; } = "{}";
    public bool IsCorrect { get; set; }
    public int TimeSpentSeconds { get; set; }
}
