using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Stories;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Entities;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Thư viện truyện &amp; nghe hằng ngày (B12). Truyện của ngày chọn
/// deterministic theo ngày VN (VietnamTime của LearnerEngine) xoay vòng
/// published theo SortOrder/TitleEn/Id. Nộp bài chấm phía server bằng
/// StoryRules; XP/linh thạch chỉ thưởng lần đầu đạt passed, cộng vào
/// LearnerProfile qua LearnerEngine.AwardExperienceAsync (cùng cơ chế
/// CompleteAttemptAsync, không ledger song song) và ghi dấu trên
/// StoryCompletion để chống thưởng trùng khi làm lại.
/// </summary>
public class StoryAppService : EcAppServiceBase, IStoryAppService
{
    private readonly LearnerEngine _engine;

    public StoryAppService(LearnerEngine engine)
    {
        _engine = engine;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    private Guid CurrentUserId => CurrentUser.GetId();
    private string? CurrentDisplayName => CurrentUser.Name ?? CurrentUser.UserName;

    private async Task<bool> CanManageAsync()
        => await HasGrantedAsync(EnglishCenterPermissions.Stories.Manage);

    private async Task EnsureManageAsync()
    {
        if (!IsAdminUser) await CheckAsync(EnglishCenterPermissions.Stories.Manage);
    }

    private static BusinessException Invalid(string reason)
        => new BusinessException(EnglishCenterErrorCodes.StoryInvalid).WithData("Reason", reason);

    // ------------------------------------------------------------ học viên

    public async Task<PagedResultDto<StoryListItemDto>> GetListAsync(StoryListInput input)
    {
        var canManage = await CanManageAsync();
        var includeUnpublished = canManage && input.IncludeUnpublished;
        var stories = await Repo<ListeningStory>().GetListAsync(x =>
            (includeUnpublished || x.IsPublished)
            && (input.Stage == null || (int)x.Stage == input.Stage.Value));
        var ordered = OrderStories(stories);
        var total = ordered.Count;
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var page = ordered.Skip(Math.Max(0, input.SkipCount)).Take(max).ToList();
        var items = await ToListItemsAsync(page);
        return new PagedResultDto<StoryListItemDto>(total, items);
    }

    public async Task<StoryDetailDto> GetDailyAsync()
    {
        var published = OrderStories(await Repo<ListeningStory>().GetListAsync(x => x.IsPublished));
        if (published.Count == 0)
            throw new BusinessException(EnglishCenterErrorCodes.StoryNotAvailable);
        var story = published[StoryRules.DailyIndex(VietnamToday(), published.Count)];
        return await ToDetailAsync(story);
    }

    public async Task<StoryDetailDto> GetAsync(Guid id)
    {
        var story = await FindVisibleAsync(id);
        return await ToDetailAsync(story);
    }

    public async Task<CompleteStoryResultDto> CompleteAsync(Guid id, CompleteStoryDto input)
    {
        var story = await FindVisibleAsync(id);
        if (!StoryRules.TryParseQuestions(story.QuestionsJson, out var questions, out var parseError))
            throw Invalid(parseError ?? "Câu hỏi của truyện chưa hợp lệ, vui lòng báo giáo viên kiểm tra lại.");
        if (!StoryRules.TryGrade(questions, input?.Answers, out var correctCount, out var score, out var gradeError))
            throw Invalid(gradeError ?? "Bài nộp chưa hợp lệ, vui lòng thử lại.");

        var userId = CurrentUserId;
        var now = _engine.Now;
        var passed = StoryRules.IsPassed(score);
        var completion = await Repo<StoryCompletion>().FirstOrDefaultAsync(
            x => x.StoryId == story.Id && x.UserId == userId);
        var alreadyCompleted = completion != null && StoryRules.IsPassed(completion.BestScore);

        var xpAwarded = 0;
        var spiritStoneAwarded = 0;
        if (completion == null)
        {
            completion = new StoryCompletion(GuidGenerator.Create(), CurrentTenant.Id)
            {
                StoryId = story.Id,
                UserId = userId,
                LastCompletedAt = now
            };
            await Repo<StoryCompletion>().InsertAsync(completion, autoSave: true);
        }

        completion.AttemptCount++;
        completion.TotalQuestions = questions.Count;
        if (score > completion.BestScore)
        {
            completion.BestScore = score;
            completion.BestCorrectCount = correctCount;
        }
        completion.LastCompletedAt = now;

        if (passed && !alreadyCompleted)
        {
            xpAwarded = Math.Max(0, story.XpReward);
            spiritStoneAwarded = Math.Max(0, story.SpiritStoneReward);
            completion.XpAwarded += xpAwarded;
            completion.SpiritStoneAwarded += spiritStoneAwarded;
            completion.FirstCompletedAt ??= now;
            await _engine.AwardExperienceAsync(userId, xpAwarded, spiritStoneAwarded, CurrentDisplayName);
        }
        await Repo<StoryCompletion>().UpdateAsync(completion, autoSave: true);

        return new CompleteStoryResultDto
        {
            StoryId = story.Id,
            Score = score,
            TotalQuestions = questions.Count,
            CorrectCount = correctCount,
            XpAwarded = xpAwarded,
            SpiritStoneAwarded = spiritStoneAwarded,
            AlreadyCompleted = alreadyCompleted,
            BestScore = completion.BestScore,
            Passed = passed,
            AttemptCount = completion.AttemptCount
        };
    }

    // --------------------------------------------------------------- admin

    public async Task<StoryAdminDetailDto> GetAdminAsync(Guid id)
    {
        await EnsureManageAsync();
        var story = await Repo<ListeningStory>().FindAsync(id)
            ?? throw new EntityNotFoundException(typeof(ListeningStory), id);
        return await ToAdminDetailAsync(story);
    }

    public async Task<StoryAdminDetailDto> CreateAsync(CreateUpdateStoryDto input)
    {
        await EnsureManageAsync();
        var story = new ListeningStory(GuidGenerator.Create(), CurrentTenant.Id);
        ApplyInput(story, input);
        await Repo<ListeningStory>().InsertAsync(story, autoSave: true);
        return await ToAdminDetailAsync(story);
    }

    public async Task<StoryAdminDetailDto> UpdateAsync(Guid id, CreateUpdateStoryDto input)
    {
        await EnsureManageAsync();
        var story = await Repo<ListeningStory>().FindAsync(id)
            ?? throw new EntityNotFoundException(typeof(ListeningStory), id);
        ApplyInput(story, input);
        await Repo<ListeningStory>().UpdateAsync(story, autoSave: true);
        return await ToAdminDetailAsync(story);
    }

    public async Task DeleteAsync(Guid id)
    {
        await EnsureManageAsync();
        var story = await Repo<ListeningStory>().FindAsync(id)
            ?? throw new EntityNotFoundException(typeof(ListeningStory), id);
        // Xóa mềm truyện; StoryCompletion giữ lại làm lịch sử XP đã thưởng.
        await Repo<ListeningStory>().DeleteAsync(story, autoSave: true);
    }

    // ------------------------------------------------------------- helpers

    private DateOnly VietnamToday()
        => DateOnly.FromDateTime(VietnamTime.ToVietnam(_engine.Now));

    private static List<ListeningStory> OrderStories(IEnumerable<ListeningStory> stories)
        => stories.OrderBy(x => x.SortOrder)
            .ThenBy(x => x.TitleEn, StringComparer.OrdinalIgnoreCase)
            .ThenBy(x => x.Id)
            .ToList();

    /// <summary>Truyện published ai đăng nhập cũng xem; chưa published chỉ Stories.Manage, còn lại 404.</summary>
    private async Task<ListeningStory> FindVisibleAsync(Guid id)
    {
        var story = await Repo<ListeningStory>().FindAsync(id);
        if (story == null || (!story.IsPublished && !await CanManageAsync()))
            throw new EntityNotFoundException(typeof(ListeningStory), id);
        return story;
    }

    private async Task<Guid?> DailyStoryIdAsync()
    {
        var published = OrderStories(await Repo<ListeningStory>().GetListAsync(x => x.IsPublished));
        return published.Count == 0
            ? null
            : published[StoryRules.DailyIndex(VietnamToday(), published.Count)].Id;
    }

    private async Task<List<StoryListItemDto>> ToListItemsAsync(List<ListeningStory> stories)
    {
        if (stories.Count == 0) return [];
        var dailyId = await DailyStoryIdAsync();
        var storyIds = stories.Select(x => x.Id).ToList();
        var userId = CurrentUser.Id;
        var mine = userId == null
            ? new Dictionary<Guid, StoryCompletion>()
            : (await Repo<StoryCompletion>().GetListAsync(
                    x => x.UserId == userId.Value && storyIds.Contains(x.StoryId)))
                .ToDictionary(x => x.StoryId);
        var completionCounts = (await Repo<StoryCompletion>().GetListAsync(
                x => storyIds.Contains(x.StoryId) && x.BestScore >= StoryRules.PassScore))
            .GroupBy(x => x.StoryId)
            .ToDictionary(g => g.Key, g => g.Count());

        return stories.Select(story =>
        {
            mine.TryGetValue(story.Id, out var my);
            return new StoryListItemDto
            {
                Id = story.Id,
                TitleVi = story.TitleVi,
                TitleEn = story.TitleEn,
                Stage = (int)story.Stage,
                Level = story.Level,
                SummaryVi = story.SummaryVi,
                SummaryEn = story.SummaryEn,
                CoverIcon = story.CoverIcon,
                EstimatedMinutes = story.EstimatedMinutes,
                XpReward = story.XpReward,
                SpiritStoneReward = story.SpiritStoneReward,
                IsPublished = story.IsPublished,
                IsDailyToday = dailyId == story.Id,
                SortOrder = story.SortOrder,
                BubbleCount = StoryRules.CountJsonArray(story.ScriptJson),
                QuestionCount = StoryRules.CountJsonArray(story.QuestionsJson),
                MyBestScore = my?.BestScore,
                MyCompleted = my != null && StoryRules.IsPassed(my.BestScore),
                CompletionCount = completionCounts.GetValueOrDefault(story.Id)
            };
        }).ToList();
    }

    private async Task<StoryDetailDto> ToDetailAsync(ListeningStory story)
    {
        var item = (await ToListItemsAsync([story]))[0];
        var detail = new StoryDetailDto();
        CopyListItem(item, detail);
        detail.Script = ParseScriptOrEmpty(story);
        detail.Vocabulary = ParseVocabularyOrEmpty(story);
        detail.Questions = ParseQuestionsOrEmpty(story)
            .Select(q => new StoryQuestionDto
            {
                QuestionVi = q.QuestionVi,
                QuestionEn = q.QuestionEn,
                Options = q.Options
            }).ToList();
        return detail;
    }

    private async Task<StoryAdminDetailDto> ToAdminDetailAsync(ListeningStory story)
    {
        var item = (await ToListItemsAsync([story]))[0];
        var detail = new StoryAdminDetailDto();
        CopyListItem(item, detail);
        detail.Script = ParseScriptOrEmpty(story);
        detail.Vocabulary = ParseVocabularyOrEmpty(story);
        detail.Questions = ParseQuestionsOrEmpty(story)
            .Select(q => new StoryAdminQuestionDto
            {
                QuestionVi = q.QuestionVi,
                QuestionEn = q.QuestionEn,
                Options = q.Options,
                CorrectIndex = q.CorrectIndex
            }).ToList();
        detail.ScriptJson = story.ScriptJson;
        detail.VocabularyJson = story.VocabularyJson;
        detail.QuestionsJson = story.QuestionsJson;
        return detail;
    }

    private static void CopyListItem(StoryListItemDto source, StoryListItemDto target)
    {
        target.Id = source.Id;
        target.TitleVi = source.TitleVi;
        target.TitleEn = source.TitleEn;
        target.Stage = source.Stage;
        target.Level = source.Level;
        target.SummaryVi = source.SummaryVi;
        target.SummaryEn = source.SummaryEn;
        target.CoverIcon = source.CoverIcon;
        target.EstimatedMinutes = source.EstimatedMinutes;
        target.XpReward = source.XpReward;
        target.SpiritStoneReward = source.SpiritStoneReward;
        target.IsPublished = source.IsPublished;
        target.IsDailyToday = source.IsDailyToday;
        target.SortOrder = source.SortOrder;
        target.BubbleCount = source.BubbleCount;
        target.QuestionCount = source.QuestionCount;
        target.MyBestScore = source.MyBestScore;
        target.MyCompleted = source.MyCompleted;
        target.CompletionCount = source.CompletionCount;
    }

    // Nội dung đã validate khi ghi; đọc lỗi (dữ liệu cũ/sửa tay) thì trả rỗng
    // thay vì làm hỏng trang học viên. Riêng chấm bài vẫn báo lỗi rõ ràng.
    private static List<Dtos.StoryBubbleDto> ParseScriptOrEmpty(ListeningStory story)
        => StoryRules.TryParseScript(story.ScriptJson, out var bubbles, out _)
            ? bubbles.Select(b => new Dtos.StoryBubbleDto
            {
                Role = b.Role,
                TextEn = b.TextEn,
                TextVi = b.TextVi,
                TtsText = b.TtsText,
                VoicePitch = b.VoicePitch,
                VoiceRate = b.VoiceRate
            }).ToList()
            : [];

    private static List<StoryVocabularyDto> ParseVocabularyOrEmpty(ListeningStory story)
        => StoryRules.TryParseVocabulary(story.VocabularyJson, out var vocabulary, out _)
            ? vocabulary.Select(v => new StoryVocabularyDto
            {
                Word = v.Word,
                Phonetic = v.Phonetic,
                MeaningVi = v.MeaningVi,
                ExampleEn = v.ExampleEn
            }).ToList()
            : [];

    private static List<StoryQuestionContent> ParseQuestionsOrEmpty(ListeningStory story)
        => StoryRules.TryParseQuestions(story.QuestionsJson, out var questions, out _)
            ? questions
            : [];

    /// <summary>Validate + chuẩn hoá JSON camelCase trước khi lưu.</summary>
    private static void ApplyInput(ListeningStory story, CreateUpdateStoryDto input)
    {
        if (input == null) throw Invalid("Thiếu dữ liệu truyện.");
        if (string.IsNullOrWhiteSpace(input.TitleVi))
            throw Invalid("Tiêu đề tiếng Việt (titleVi) không được để trống.");
        if (string.IsNullOrWhiteSpace(input.TitleEn))
            throw Invalid("Tiêu đề tiếng Anh (titleEn) không được để trống.");
        if (!Enum.IsDefined(typeof(CourseStageLevel), input.Stage))
            throw Invalid("Học đoạn (stage) phải từ 1 đến 4.");
        if (string.IsNullOrWhiteSpace(input.Level))
            throw Invalid("Trình độ (level, vd A1/A2/B1) không được để trống.");
        if (input.EstimatedMinutes is < 1 or > 120)
            throw Invalid("Thời lượng ước tính (estimatedMinutes) phải từ 1 đến 120 phút.");
        if (input.XpReward is < 0 or > 500)
            throw Invalid("XP thưởng (xpReward) phải từ 0 đến 500.");
        if (input.SpiritStoneReward is < 0 or > 100)
            throw Invalid("Linh thạch thưởng (spiritStoneReward) phải từ 0 đến 100.");
        if (!StoryRules.TryParseScript(input.ScriptJson, out var script, out var scriptError))
            throw Invalid(scriptError!);
        if (!StoryRules.TryParseVocabulary(input.VocabularyJson, out var vocabulary, out var vocabularyError))
            throw Invalid(vocabularyError!);
        if (!StoryRules.TryParseQuestions(input.QuestionsJson, out var questions, out var questionsError))
            throw Invalid(questionsError!);

        story.TitleVi = input.TitleVi.Trim();
        story.TitleEn = input.TitleEn.Trim();
        story.Stage = (CourseStageLevel)input.Stage;
        story.Level = input.Level.Trim();
        story.SummaryVi = (input.SummaryVi ?? string.Empty).Trim();
        story.SummaryEn = (input.SummaryEn ?? string.Empty).Trim();
        story.CoverIcon = string.IsNullOrWhiteSpace(input.CoverIcon) ? "📖" : input.CoverIcon.Trim();
        story.EstimatedMinutes = input.EstimatedMinutes;
        story.XpReward = input.XpReward;
        story.SpiritStoneReward = input.SpiritStoneReward;
        story.ScriptJson = StoryRules.Serialize(script);
        story.VocabularyJson = StoryRules.Serialize(vocabulary);
        story.QuestionsJson = StoryRules.Serialize(questions);
        story.SortOrder = input.SortOrder;
        story.IsPublished = input.IsPublished;
    }
}
