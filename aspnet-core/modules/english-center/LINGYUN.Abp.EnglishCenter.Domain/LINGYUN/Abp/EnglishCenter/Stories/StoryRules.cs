using System.Text.Json;
using System.Text.Json.Serialization;

namespace LINGYUN.Abp.EnglishCenter.Stories;

/// <summary>Một bong bóng thoại trong ScriptJson (cùng schema InteractiveStory).</summary>
public class StoryBubbleContent
{
    public string Role { get; set; } = string.Empty;
    public string TextEn { get; set; } = string.Empty;
    public string TextVi { get; set; } = string.Empty;
    public string? TtsText { get; set; }
    public double VoicePitch { get; set; } = 1;
    public double VoiceRate { get; set; } = 1;
}

/// <summary>Một từ vựng trọng tâm trong VocabularyJson.</summary>
public class StoryVocabularyContent
{
    public string Word { get; set; } = string.Empty;
    public string? Phonetic { get; set; }
    public string MeaningVi { get; set; } = string.Empty;
    public string? ExampleEn { get; set; }
}

/// <summary>Một câu hỏi hiểu bài trong QuestionsJson (correctIndex chỉ ở server/admin).</summary>
public class StoryQuestionContent
{
    public string QuestionVi { get; set; } = string.Empty;
    public string QuestionEn { get; set; } = string.Empty;
    public List<string> Options { get; set; } = [];
    public int CorrectIndex { get; set; }
}

/// <summary>
/// Luật thuần thư viện truyện (B12): parse/validate nội dung JSON, chấm bài
/// phía server, chọn truyện của ngày deterministic theo ngày Việt Nam.
/// Không phụ thuộc DB để test đơn vị được như CertificateRules.
/// </summary>
public static class StoryRules
{
    /// <summary>Điểm đạt để nhận thưởng lần đầu.</summary>
    public const int PassScore = 60;
    public const int MaxBubbles = 60;
    public const int MaxVocabulary = 40;
    public const int MaxQuestions = 30;
    public const int MinOptions = 2;
    public const int MaxOptions = 6;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public static string Serialize<T>(T value) => JsonSerializer.Serialize(value, JsonOptions);

    /// <summary>Parse ScriptJson; lỗi trả message tiếng Việt qua <paramref name="error"/>.</summary>
    public static bool TryParseScript(string? json, out List<StoryBubbleContent> bubbles, out string? error)
    {
        bubbles = [];
        error = null;
        if (!TryParseArray(json, out bubbles, out error))
        {
            error = $"Kịch bản truyện (script) không hợp lệ: {error}";
            return false;
        }
        if (bubbles.Count == 0)
        {
            error = "Kịch bản truyện (script) phải có ít nhất 1 bong bóng thoại.";
            return false;
        }
        if (bubbles.Count > MaxBubbles)
        {
            error = $"Kịch bản truyện (script) tối đa {MaxBubbles} bong bóng thoại.";
            return false;
        }
        for (var i = 0; i < bubbles.Count; i++)
        {
            var bubble = bubbles[i];
            if (string.IsNullOrWhiteSpace(bubble.Role)
                || string.IsNullOrWhiteSpace(bubble.TextEn)
                || string.IsNullOrWhiteSpace(bubble.TextVi))
            {
                error = $"Bong bóng thoại số {i + 1} phải có đủ role, textEn và textVi.";
                return false;
            }
            bubble.Role = bubble.Role.Trim();
            bubble.TextEn = bubble.TextEn.Trim();
            bubble.TextVi = bubble.TextVi.Trim();
            bubble.TtsText = string.IsNullOrWhiteSpace(bubble.TtsText) ? bubble.TextEn : bubble.TtsText.Trim();
            if (bubble.VoicePitch is < 0.5 or > 2)
            {
                error = $"Bong bóng thoại số {i + 1}: voicePitch phải từ 0.5 đến 2.";
                return false;
            }
            if (bubble.VoiceRate is < 0.5 or > 2)
            {
                error = $"Bong bóng thoại số {i + 1}: voiceRate phải từ 0.5 đến 2.";
                return false;
            }
        }
        return true;
    }

    /// <summary>Parse VocabularyJson (cho phép rỗng); lỗi trả message tiếng Việt.</summary>
    public static bool TryParseVocabulary(string? json, out List<StoryVocabularyContent> vocabulary, out string? error)
    {
        vocabulary = [];
        error = null;
        if (string.IsNullOrWhiteSpace(json)) return true;
        if (!TryParseArray(json, out vocabulary, out error))
        {
            error = $"Từ vựng truyện (vocabulary) không hợp lệ: {error}";
            return false;
        }
        if (vocabulary.Count > MaxVocabulary)
        {
            error = $"Từ vựng truyện (vocabulary) tối đa {MaxVocabulary} từ.";
            return false;
        }
        for (var i = 0; i < vocabulary.Count; i++)
        {
            var item = vocabulary[i];
            if (string.IsNullOrWhiteSpace(item.Word) || string.IsNullOrWhiteSpace(item.MeaningVi))
            {
                error = $"Từ vựng số {i + 1} phải có đủ word và meaningVi.";
                return false;
            }
            item.Word = item.Word.Trim();
            item.MeaningVi = item.MeaningVi.Trim();
            item.Phonetic = string.IsNullOrWhiteSpace(item.Phonetic) ? null : item.Phonetic.Trim();
            item.ExampleEn = string.IsNullOrWhiteSpace(item.ExampleEn) ? null : item.ExampleEn.Trim();
        }
        return true;
    }

    /// <summary>Parse QuestionsJson; correctIndex phải nằm trong khoảng options.</summary>
    public static bool TryParseQuestions(string? json, out List<StoryQuestionContent> questions, out string? error)
    {
        questions = [];
        error = null;
        if (!TryParseArray(json, out questions, out error))
        {
            error = $"Câu hỏi hiểu bài (questions) không hợp lệ: {error}";
            return false;
        }
        if (questions.Count == 0)
        {
            error = "Câu hỏi hiểu bài (questions) phải có ít nhất 1 câu.";
            return false;
        }
        if (questions.Count > MaxQuestions)
        {
            error = $"Câu hỏi hiểu bài (questions) tối đa {MaxQuestions} câu.";
            return false;
        }
        for (var i = 0; i < questions.Count; i++)
        {
            var question = questions[i];
            if (string.IsNullOrWhiteSpace(question.QuestionVi) && string.IsNullOrWhiteSpace(question.QuestionEn))
            {
                error = $"Câu hỏi số {i + 1} phải có questionVi hoặc questionEn.";
                return false;
            }
            question.QuestionVi = (question.QuestionVi ?? string.Empty).Trim();
            question.QuestionEn = (question.QuestionEn ?? string.Empty).Trim();
            question.Options = (question.Options ?? [])
                .Select(x => (x ?? string.Empty).Trim()).ToList();
            if (question.Options.Count is < MinOptions or > MaxOptions
                || question.Options.Any(string.IsNullOrWhiteSpace))
            {
                error = $"Câu hỏi số {i + 1} phải có từ {MinOptions} đến {MaxOptions} lựa chọn (options) không rỗng.";
                return false;
            }
            if (question.CorrectIndex < 0 || question.CorrectIndex >= question.Options.Count)
            {
                error = $"Câu hỏi số {i + 1}: correctIndex phải từ 0 đến {question.Options.Count - 1}.";
                return false;
            }
        }
        return true;
    }

    private static bool TryParseArray<T>(string? json, out List<T> items, out string? error)
    {
        items = [];
        error = null;
        if (string.IsNullOrWhiteSpace(json))
        {
            error = "nội dung JSON đang trống.";
            return false;
        }
        try
        {
            items = JsonSerializer.Deserialize<List<T>>(json, JsonOptions) ?? [];
            return true;
        }
        catch (JsonException)
        {
            error = "nội dung không phải mảng JSON hợp lệ.";
            return false;
        }
    }

    /// <summary>Đếm phần tử mảng JSON an toàn cho danh sách (JSON hỏng = 0).</summary>
    public static int CountJsonArray(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return 0;
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.ValueKind == JsonValueKind.Array
                ? doc.RootElement.GetArrayLength()
                : 0;
        }
        catch (JsonException)
        {
            return 0;
        }
    }

    /// <summary>
    /// Chấm bài phía server. answers phải khớp độ dài questions và từng đáp án
    /// nằm trong khoảng options; sai thì trả error tiếng Việt, không chấm.
    /// </summary>
    public static bool TryGrade(
        IReadOnlyList<StoryQuestionContent> questions,
        IReadOnlyList<int>? answers,
        out int correctCount,
        out int score,
        out string? error)
    {
        correctCount = 0;
        score = 0;
        error = null;
        if (answers == null || answers.Count != questions.Count)
        {
            error = $"Số câu trả lời ({answers?.Count ?? 0}) không khớp số câu hỏi của truyện ({questions.Count}), vui lòng trả lời đủ rồi nộp lại.";
            return false;
        }
        for (var i = 0; i < questions.Count; i++)
        {
            if (answers[i] < 0 || answers[i] >= questions[i].Options.Count)
            {
                error = $"Đáp án câu {i + 1} không hợp lệ, vui lòng chọn một lựa chọn trong danh sách.";
                return false;
            }
            if (answers[i] == questions[i].CorrectIndex) correctCount++;
        }
        score = questions.Count == 0
            ? 0
            : (int)Math.Round(correctCount * 100.0 / questions.Count);
        return true;
    }

    public static bool IsPassed(int score) => score >= PassScore;

    /// <summary>
    /// Chỉ số truyện của ngày: deterministic theo ngày (giờ VN) xoay vòng danh
    /// sách published đã sắp SortOrder. Cùng một ngày mọi học viên thấy một
    /// truyện; sang ngày mới chuyển truyện kế tiếp.
    /// </summary>
    public static int DailyIndex(DateOnly vietnamDate, int publishedCount)
    {
        if (publishedCount <= 0) return -1;
        return vietnamDate.DayNumber % publishedCount;
    }
}
