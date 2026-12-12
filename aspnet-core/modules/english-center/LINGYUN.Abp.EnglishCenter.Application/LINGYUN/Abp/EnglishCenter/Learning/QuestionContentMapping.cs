using System.Text.Json;
using Volo.Abp.Data;

namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>
/// Ánh xạ giữa Question của backend core (Type/Content/CorrectAnswer dạng string)
/// và mô hình chơi game hoá. Trường bổ sung lưu ở ExtraProperties của Question:
/// PromptEn, Passage, AudioText, StoryScriptJson, ExplanationEn, Difficulty.
/// OptionsJson: [{"id":"a","textVi":"...","textEn":"...","audioText":"..."}]
/// CorrectAnswer: {"optionIds":["a"]} | {"pairs":[["l1","r2"]]} | {"sequence":["a","b"]} | {"text":"..."}
/// </summary>
public static class QuestionContentMapping
{
    public const string ExtraPromptEn = "PromptEn";
    public const string ExtraPassage = "Passage";
    public const string ExtraAudioText = "AudioText";
    public const string ExtraStoryScriptJson = "StoryScriptJson";
    public const string ExtraExplanationEn = "ExplanationEn";
    public const string ExtraDifficulty = "Difficulty";
    public const string ExtraNameEn = "NameEn";
    public const string ExtraIcon = "Icon";
    public const string ExtraColor = "Color";
    public const string ExtraRewardSpiritStones = "RewardSpiritStones";

    /// <summary>Tên loại câu hỏi đúng EnglishCenterConsts.QuestionTypes của core.</summary>
    public static string TypeToString(QuestionType type) => type switch
    {
        QuestionType.WordMeaningMatch => "VocabularyMeaningMatch",
        QuestionType.VocabularyChoice => "VocabularyChoice",
        QuestionType.MeaningChoice => "MeaningChoice",
        QuestionType.DialogueCompletion => "DialogueCompletion",
        QuestionType.ReadingComprehension => "ReadingComprehension",
        QuestionType.GrammarTense => "GrammarTense",
        QuestionType.SentenceBuilder => "SentenceBuilding",
        QuestionType.ListeningComprehension => "ListeningComprehension",
        QuestionType.SituationResponse => "SituationResponse",
        QuestionType.InteractiveStory => "InteractiveStory",
        _ => "VocabularyChoice"
    };

    public static QuestionType StringToType(string? type) => type switch
    {
        "VocabularyMeaningMatch" => QuestionType.WordMeaningMatch,
        "VocabularyChoice" => QuestionType.VocabularyChoice,
        "MeaningChoice" => QuestionType.MeaningChoice,
        "DialogueCompletion" => QuestionType.DialogueCompletion,
        "ReadingComprehension" => QuestionType.ReadingComprehension,
        "GrammarTense" => QuestionType.GrammarTense,
        "SentenceBuilding" or "SentenceBuilder" => QuestionType.SentenceBuilder, // alias seed cũ
        "ListeningComprehension" => QuestionType.ListeningComprehension,
        "SituationResponse" => QuestionType.SituationResponse,
        "InteractiveStory" => QuestionType.InteractiveStory,
        _ => QuestionType.VocabularyChoice
    };

    public static List<QuestionOptionDto> ParseOptions(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<QuestionOptionDto>();
        try
        {
            var options = JsonSerializer.Deserialize<List<QuestionOptionDto>>(json,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            if (options != null && options.Count > 0 && options[0].Id != null) return options;
        }
        catch { /* thử định dạng mảng chuỗi của seed demo core */ }
        try
        {
            // Định dạng seed demo backend core: ["watch","watched","watches"]
            var texts = JsonSerializer.Deserialize<List<string>>(json);
            if (texts != null)
            {
                return texts.Select((text, i) => new QuestionOptionDto
                {
                    Id = ((char)('a' + i)).ToString(),
                    TextEn = text,
                    TextVi = text
                }).ToList();
            }
        }
        catch { }
        return new List<QuestionOptionDto>();
    }

    public static List<StoryBubbleDto> ParseStory(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<StoryBubbleDto>();
        try
        {
            return JsonSerializer.Deserialize<List<StoryBubbleDto>>(json,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
                ?? new List<StoryBubbleDto>();
        }
        catch { return new List<StoryBubbleDto>(); }
    }

    /// <summary>Câu hỏi khi chơi — không lộ đáp án đúng/giải thích.</summary>
    public static PlayQuestionDto ToPlayQuestion(Question q) => new PlayQuestionDto
    {
        Id = q.Id,
        Type = StringToType(q.Type),
        PromptVi = q.Content,
        PromptEn = q.GetProperty<string>(ExtraPromptEn) ?? q.Content,
        Passage = q.GetProperty<string>(ExtraPassage),
        AudioText = q.GetProperty<string>(ExtraAudioText),
        AudioUrl = q.AudioUrl,
        Options = ParseOptions(q.OptionsJson),
        StoryScript = ParseStory(q.GetProperty<string>(ExtraStoryScriptJson)),
        SkillTag = string.IsNullOrWhiteSpace(q.Skill) ? "general" : q.Skill,
        Difficulty = q.GetProperty<int?>(ExtraDifficulty) ?? 1
    };
}
