namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>4 học đoạn của khóa học game hoá.</summary>
public enum CourseStageLevel
{
    /// <summary>Nhập môn</summary>
    Beginner = 1,
    /// <summary>Sơ cấp</summary>
    Elementary = 2,
    /// <summary>Nâng cao</summary>
    Advanced = 3,
    /// <summary>Cao cấp</summary>
    Expert = 4
}

/// <summary>
/// 10 loại câu hỏi. Cách chấm dựa trên CorrectAnswerJson:
/// - optionIds: chọn 1/nhiều đáp án đúng trong OptionsJson.
/// - pairs: ghép cặp [leftId, rightId] (ghép nghĩa từ).
/// - sequence: thứ tự đúng của các mảnh (ghép câu).
/// - text: đáp án text tự do (so khớp không phân biệt hoa thường/dấu câu cuối).
/// </summary>
public enum QuestionType
{
    /// <summary>Ghép nghĩa từ (pairs)</summary>
    WordMeaningMatch = 1,
    /// <summary>Chọn từ vựng đúng (optionIds)</summary>
    VocabularyChoice = 2,
    /// <summary>Chọn nghĩa câu/từ (optionIds)</summary>
    MeaningChoice = 3,
    /// <summary>Hoàn thiện hội thoại (optionIds)</summary>
    DialogueCompletion = 4,
    /// <summary>Hiểu hội thoại/đoạn văn (optionIds, có Passage)</summary>
    ReadingComprehension = 5,
    /// <summary>Ngữ pháp/thì (optionIds)</summary>
    GrammarTense = 6,
    /// <summary>Ghép câu (sequence)</summary>
    SentenceBuilder = 7,
    /// <summary>Nghe hiểu (optionIds, AudioText để TTS / AudioUrl nếu có file)</summary>
    ListeningComprehension = 8,
    /// <summary>Phản hồi tình huống (optionIds)</summary>
    SituationResponse = 9,
    /// <summary>
    /// Truyện tương tác bong bóng: StoryScriptJson chứa các bong bóng thoại theo vai
    /// (role, textEn, textVi, ttsText); khi có TTS provider thì client phát giọng theo vai,
    /// chưa có provider thì hiển thị text. Câu hỏi chốt vẫn chấm bằng optionIds.
    /// </summary>
    InteractiveStory = 10
}

public enum AttemptStatus
{
    InProgress = 1,
    Completed = 2,
    Abandoned = 3
}

public enum AttemptSource
{
    Chapter = 1,
    Game = 2,
    Battle = 3,
    WrongAnswerPractice = 4,
    DailyChallenge = 5
}
