using System.Text.Json;
using LINGYUN.Abp.EnglishCenter.Learning;
using Volo.Abp;
using Volo.Abp.Data;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Guids;
using Volo.Abp.Linq;
using Volo.Abp.MultiTenancy;
using Volo.Abp.Timing;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>Ngày giờ nghiệp vụ theo múi giờ Việt Nam (điểm danh, tim hằng ngày, heatmap).</summary>
public static class VietnamTime
{
    private static readonly TimeZoneInfo Tz = LoadTz();

    private static TimeZoneInfo LoadTz()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh"); }
        catch { return TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time"); }
    }

    public static DateTime ToVietnam(DateTime utc)
    {
        var dt = utc.Kind == DateTimeKind.Utc ? utc : DateTime.SpecifyKind(utc, DateTimeKind.Utc);
        return TimeZoneInfo.ConvertTimeFromUtc(dt, Tz);
    }

    public static string DateKey(DateTime utc) => ToVietnam(utc).ToString("yyyy-MM-dd");
    public static string TodayKey(DateTime utcNow) => DateKey(utcNow);

    public static DateTime ParseDateKey(string key) =>
        DateTime.ParseExact(key, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
}

/// <summary>
/// Engine dùng chung Learning + Gamification: profile/tim/hội viên, chấm bài,
/// sao/linh thạch, sổ câu sai, thành tựu, thử thách ngày, kết quả battle.
/// Dùng generic IRepository (core cần AddDefaultRepositories(includeAllEntities: true)).
/// </summary>
public class LearnerEngine : ITransientDependency
{
    protected IRepository<GamificationConfig, Guid> ConfigRepo { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }
    protected IRepository<LevelDefinition, Guid> LevelRepo { get; }
    protected IRepository<LearnerMembership, Guid> MembershipRepo { get; }
    protected IRepository<FamilyMember, Guid> FamilyMemberRepo { get; }
    protected IRepository<Question, Guid> QuestionRepo { get; }
    protected IRepository<LearningAttempt, Guid> AttemptRepo { get; }
    protected IRepository<AttemptAnswer, Guid> AnswerRepo { get; }
    protected IRepository<ChapterProgress, Guid> ProgressRepo { get; }
    protected IRepository<WrongAnswer, Guid> WrongRepo { get; }
    protected IRepository<AchievementDefinition, Guid> AchievementDefRepo { get; }
    protected IRepository<UserAchievement, Guid> UserAchievementRepo { get; }
    protected IRepository<DailyCheckIn, Guid> CheckInRepo { get; }
    protected IRepository<DailyChallenge, Guid> DailyChallengeRepo { get; }
    protected IRepository<UserDailyChallengeProgress, Guid> DailyProgressRepo { get; }
    protected IRepository<Battle, Guid> BattleRepo { get; }
    protected IRepository<UserPet, Guid> UserPetRepo { get; }
    protected IRepository<UserInventoryItem, Guid> InventoryRepo { get; }
    protected IRepository<CourseChapter, Guid> ChapterRepo { get; }
    protected IGuidGenerator GuidGenerator { get; }
    protected IClock Clock { get; }
    protected ICurrentTenant CurrentTenant { get; }
    protected IAsyncQueryableExecuter AsyncExecuter { get; }

    public LearnerEngine(
        IRepository<GamificationConfig, Guid> configRepo,
        IRepository<LearnerProfile, Guid> profileRepo,
        IRepository<LevelDefinition, Guid> levelRepo,
        IRepository<LearnerMembership, Guid> membershipRepo,
        IRepository<FamilyMember, Guid> familyMemberRepo,
        IRepository<Question, Guid> questionRepo,
        IRepository<LearningAttempt, Guid> attemptRepo,
        IRepository<AttemptAnswer, Guid> answerRepo,
        IRepository<ChapterProgress, Guid> progressRepo,
        IRepository<WrongAnswer, Guid> wrongRepo,
        IRepository<AchievementDefinition, Guid> achievementDefRepo,
        IRepository<UserAchievement, Guid> userAchievementRepo,
        IRepository<DailyCheckIn, Guid> checkInRepo,
        IRepository<DailyChallenge, Guid> dailyChallengeRepo,
        IRepository<UserDailyChallengeProgress, Guid> dailyProgressRepo,
        IRepository<Battle, Guid> battleRepo,
        IRepository<UserPet, Guid> userPetRepo,
        IRepository<UserInventoryItem, Guid> inventoryRepo,
        IRepository<CourseChapter, Guid> chapterRepo,
        IGuidGenerator guidGenerator,
        IClock clock,
        ICurrentTenant currentTenant,
        IAsyncQueryableExecuter asyncExecuter)
    {
        ConfigRepo = configRepo; ProfileRepo = profileRepo; LevelRepo = levelRepo;
        MembershipRepo = membershipRepo; FamilyMemberRepo = familyMemberRepo;
        QuestionRepo = questionRepo; AttemptRepo = attemptRepo; AnswerRepo = answerRepo;
        ProgressRepo = progressRepo; WrongRepo = wrongRepo;
        AchievementDefRepo = achievementDefRepo; UserAchievementRepo = userAchievementRepo;
        CheckInRepo = checkInRepo; DailyChallengeRepo = dailyChallengeRepo;
        DailyProgressRepo = dailyProgressRepo; BattleRepo = battleRepo;
        UserPetRepo = userPetRepo; InventoryRepo = inventoryRepo; ChapterRepo = chapterRepo;
        GuidGenerator = guidGenerator; Clock = clock; CurrentTenant = currentTenant;
        AsyncExecuter = asyncExecuter;
    }

    public DateTime Now => Clock.Now.Kind == DateTimeKind.Utc
        ? Clock.Now
        : DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc);

    public async Task<GamificationConfig> GetOrCreateConfigAsync()
    {
        var config = await ConfigRepo.FirstOrDefaultAsync();
        if (config == null)
        {
            config = new GamificationConfig(GuidGenerator.Create()) { TenantId = CurrentTenant.Id };
            await ConfigRepo.InsertAsync(config, autoSave: true);
        }
        return config;
    }

    public async Task<LearnerProfile> GetOrCreateProfileAsync(Guid userId, string? displayName = null)
    {
        var profile = await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == userId);
        if (profile == null)
        {
            var config = await GetOrCreateConfigAsync();
            profile = new LearnerProfile(GuidGenerator.Create(), userId, Now)
            {
                TenantId = CurrentTenant.Id,
                DisplayName = displayName,
                Hearts = config.MaxHearts,
                LastDailyHeartGrantDate = VietnamTime.TodayKey(Now)
            };
            await ProfileRepo.InsertAsync(profile, autoSave: true);
            return profile;
        }
        if (!string.IsNullOrWhiteSpace(displayName) && profile.DisplayName != displayName)
        {
            profile.DisplayName = displayName;
        }
        await ApplyHeartRegenAndDailyGrantAsync(profile);
        return profile;
    }

    /// <summary>Hồi tim theo thời gian + bổ sung tim hằng ngày. Trả true nếu có thay đổi (đã lưu).</summary>
    public async Task ApplyHeartRegenAndDailyGrantAsync(LearnerProfile profile)
    {
        var config = await GetOrCreateConfigAsync();
        var now = Now;
        var changed = false;

        var today = VietnamTime.TodayKey(now);
        if (profile.LastDailyHeartGrantDate != today)
        {
            profile.Hearts = Math.Min(config.MaxHearts, profile.Hearts + config.DailyFreeHearts);
            profile.LastDailyHeartGrantDate = today;
            profile.LastHeartRegenAt = now;
            changed = true;
        }

        if (profile.Hearts < config.MaxHearts && config.HeartRefillMinutes > 0)
        {
            var elapsedMinutes = (now - profile.LastHeartRegenAt).TotalMinutes;
            var regenerated = (int)(elapsedMinutes / config.HeartRefillMinutes);
            if (regenerated > 0)
            {
                profile.Hearts = Math.Min(config.MaxHearts, profile.Hearts + regenerated);
                profile.LastHeartRegenAt = profile.Hearts >= config.MaxHearts
                    ? now
                    : profile.LastHeartRegenAt.AddMinutes(regenerated * config.HeartRefillMinutes);
                changed = true;
            }
        }
        else if (profile.Hearts >= config.MaxHearts)
        {
            profile.LastHeartRegenAt = now;
        }

        if (changed)
        {
            await ProfileRepo.UpdateAsync(profile, autoSave: true);
        }
    }

    public int? SecondsToNextHeart(LearnerProfile profile, GamificationConfig config)
    {
        if (profile.Hearts >= config.MaxHearts || config.HeartRefillMinutes <= 0) return null;
        var nextAt = profile.LastHeartRegenAt.AddMinutes(config.HeartRefillMinutes);
        var seconds = (int)Math.Ceiling((nextAt - Now).TotalSeconds);
        return Math.Max(0, seconds);
    }

    /// <summary>Quyền lợi hội viên: cá nhân của chính user, hoặc gia đình chia sẻ trong nhóm.</summary>
    public async Task<MembershipBenefitsDto> GetBenefitsAsync(Guid userId)
    {
        var config = await GetOrCreateConfigAsync();
        var now = Now;
        var benefits = new MembershipBenefitsDto
        {
            IsPremium = false,
            UnlimitedHearts = false,
            NoAds = false,
            WrongAnswerCapacity = config.WrongAnswerCapacityFree
        };

        var own = await MembershipRepo.FirstOrDefaultAsync(x =>
            x.UserId == userId && x.IsActive && x.StartsAt <= now && x.EndsAt >= now);
        if (own != null)
        {
            benefits.IsPremium = true;
            benefits.Type = own.Type;
            benefits.UnlimitedHearts = true;
            benefits.NoAds = true;
            benefits.WrongAnswerCapacity = config.WrongAnswerCapacityPremium;
            benefits.EndsAt = own.EndsAt;
            return benefits;
        }

        // Chia sẻ hội viên gia đình: user thuộc nhóm mà một thành viên có LearnerMembership Family còn hạn
        var myGroupIds = (await FamilyMemberRepo.GetListAsync(x => x.UserId == userId))
            .Select(x => x.FamilyGroupId).ToList();
        if (myGroupIds.Count > 0)
        {
            var shared = await MembershipRepo.FirstOrDefaultAsync(x =>
                x.Type == MembershipType.Family && x.IsActive && x.StartsAt <= now && x.EndsAt >= now
                && x.FamilyGroupId != null && myGroupIds.Contains(x.FamilyGroupId.Value));
            if (shared != null)
            {
                benefits.IsPremium = true;
                benefits.Type = MembershipType.Family;
                benefits.UnlimitedHearts = true;
                benefits.NoAds = true;
                benefits.WrongAnswerCapacity = config.WrongAnswerCapacityPremium;
                benefits.EndsAt = shared.EndsAt;
                benefits.IsSharedFromFamily = shared.UserId != userId;
            }
        }
        return benefits;
    }

    /// <summary>
    /// Cộng XP + linh thạch trực tiếp vào LearnerProfile (cùng cơ chế
    /// CompleteAttemptAsync dùng, không ledger song song). Dùng cho thưởng
    /// ngoài lượt chơi chương, vd hoàn thành truyện nghe (B12); việc chống
    /// thưởng trùng do caller đảm bảo (StoryCompletion.XpAwarded).
    /// </summary>
    public async Task<LearnerProfile> AwardExperienceAsync(
        Guid userId, int experiencePoints, int spiritStones, string? displayName = null)
    {
        var profile = await GetOrCreateProfileAsync(userId, displayName);
        profile.ExperiencePoints += Math.Max(0, experiencePoints);
        profile.SpiritStones += Math.Max(0, spiritStones);
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        return profile;
    }

    public async Task<int> ResolveLevelAsync(int totalStars)
    {
        var levels = await LevelRepo.GetListAsync();
        var reached = levels.Where(x => totalStars >= x.RequiredStars)
            .OrderByDescending(x => x.Level).FirstOrDefault();
        return reached?.Level ?? 1;
    }

    // ---------- Chấm bài ----------

    /// <summary>
    /// Chấm đáp án. Hỗ trợ cả CorrectAnswer text thuần của seed demo core
    /// (vd "watched" + OptionsJson ["watch","watched"]) bên cạnh schema JSON chuẩn.
    /// </summary>
    public static bool GradeAnswer(string correctAnswerJson, string userAnswerJson, string? optionsJson = null)
    {
        var trimmed = (correctAnswerJson ?? string.Empty).Trim();
        if (!trimmed.StartsWith("{"))
        {
            // Đáp án đúng dạng text thuần: so với option học viên chọn hoặc text nộp.
            try
            {
                using var userDoc = JsonDocument.Parse(
                    string.IsNullOrWhiteSpace(userAnswerJson) ? "{}" : userAnswerJson);
                var root = userDoc.RootElement;
                if (root.TryGetProperty("text", out var textAnswer))
                {
                    return NormalizeText(trimmed) == NormalizeText(textAnswer.GetString());
                }
                if (root.TryGetProperty("optionIds", out var optionIds))
                {
                    var options = QuestionContentMapping.ParseOptions(optionsJson);
                    var selectedTexts = optionIds.EnumerateArray()
                        .Select(id => options.FirstOrDefault(o => o.Id == id.GetString()))
                        .Where(o => o != null)
                        .Select(o => NormalizeText(o!.TextEn ?? o.TextVi))
                        .ToList();
                    return selectedTexts.Count == 1 && selectedTexts[0] == NormalizeText(trimmed);
                }
            }
            catch { return false; }
            return false;
        }

        try
        {
            using var correct = JsonDocument.Parse(string.IsNullOrWhiteSpace(correctAnswerJson) ? "{}" : correctAnswerJson);
            using var user = JsonDocument.Parse(string.IsNullOrWhiteSpace(userAnswerJson) ? "{}" : userAnswerJson);
            var c = correct.RootElement;
            var u = user.RootElement;

            if (c.TryGetProperty("optionIds", out var correctOptions))
            {
                if (!u.TryGetProperty("optionIds", out var userOptions)) return false;
                var cs = correctOptions.EnumerateArray().Select(x => x.GetString()).OrderBy(x => x).ToList();
                var us = userOptions.EnumerateArray().Select(x => x.GetString()).OrderBy(x => x).ToList();
                return cs.SequenceEqual(us);
            }
            if (c.TryGetProperty("pairs", out var correctPairs))
            {
                if (!u.TryGetProperty("pairs", out var userPairs)) return false;
                string Key(JsonElement pair) =>
                    pair[0].GetString() + "->" + pair[1].GetString();
                var cs = correctPairs.EnumerateArray().Select(Key).OrderBy(x => x).ToList();
                var us = userPairs.EnumerateArray().Select(Key).OrderBy(x => x).ToList();
                return cs.SequenceEqual(us);
            }
            if (c.TryGetProperty("sequence", out var correctSeq))
            {
                if (!u.TryGetProperty("sequence", out var userSeq)) return false;
                var cs = correctSeq.EnumerateArray().Select(x => x.GetString()).ToList();
                var us = userSeq.EnumerateArray().Select(x => x.GetString()).ToList();
                return cs.SequenceEqual(us);
            }
            if (c.TryGetProperty("text", out var correctText))
            {
                if (!u.TryGetProperty("text", out var userText)) return false;
                return NormalizeText(correctText.GetString()) == NormalizeText(userText.GetString());
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    private static string NormalizeText(string? text) =>
        (text ?? string.Empty).Trim().TrimEnd('.', '!', '?').ToLowerInvariant();

    public static int StarsForScore(int scorePercent) =>
        scorePercent >= 90 ? 3 : scorePercent >= 70 ? 2 : scorePercent >= 50 ? 1 : 0;

    /// <summary>Lấy mẫu câu hỏi đã xuất bản theo loại (cho game/battle), xáo trộn.</summary>
    public async Task<List<Question>> SampleQuestionsAsync(
        IReadOnlyCollection<QuestionType> types, int count, Guid? excludeChapterId = null)
    {
        var typeNames = types.Select(QuestionContentMapping.TypeToString).ToList();
        var queryable = await QuestionRepo.GetQueryableAsync();
        var candidates = await AsyncExecuter.ToListAsync(
            queryable.Where(x => x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved && typeNames.Contains(x.Type)));
        return candidates.OrderBy(_ => Random.Shared.Next()).Take(count).ToList();
    }

    public async Task<LearningAttempt> CreateAttemptAsync(
        Guid userId, AttemptSource source, List<Question> questions,
        Guid? chapterId = null, GameType? gameType = null, Guid? battleId = null)
    {
        var attempt = new LearningAttempt(GuidGenerator.Create(), userId, source, Now)
        {
            TenantId = CurrentTenant.Id,
            CourseChapterId = chapterId,
            GameType = gameType,
            BattleId = battleId,
            QuestionIdsJson = JsonSerializer.Serialize(questions.Select(x => x.Id).ToList()),
            TotalQuestions = questions.Count,
            Status = AttemptStatus.InProgress
        };
        await AttemptRepo.InsertAsync(attempt, autoSave: true);
        return attempt;
    }

    /// <summary>
    /// Feedback từng câu (B6): chấm bằng GradeAnswer và KHÓA đáp án lần kiểm tra
    /// đầu tiên vào ExtraProperties của attempt. Lần check sau cùng câu trả lại
    /// kết quả đã khóa (alreadyChecked), không chấm lại. Check không ghi
    /// AttemptAnswer, không trừ tim, không upsert sổ sai, không cộng sao/linh
    /// thạch — mọi hệ quả chỉ tính một lần ở CompleteAttemptAsync.
    /// Đọc-ghi ExtraProperties đơn giản: hai check song song khác câu có thể
    /// xung đột concurrency (409) — client gọi tuần tự theo từng câu.
    /// </summary>
    public async Task<CheckAnswerResultDto> CheckAnswerAsync(
        Guid userId, Guid attemptId, CheckAnswerInputDto input)
    {
        var attempt = await AttemptRepo.GetAsync(attemptId);
        if (attempt.UserId != userId)
        {
            throw new BusinessException(GamificationErrorCodes.AttemptNotOwned,
                "Lượt chơi không thuộc về bạn.");
        }
        if (attempt.Status == AttemptStatus.Completed)
        {
            throw new BusinessException(GamificationErrorCodes.AttemptAlreadyCompleted,
                "Lượt chơi này đã được nộp.");
        }

        var questionIds = JsonSerializer.Deserialize<List<Guid>>(attempt.QuestionIdsJson) ?? new List<Guid>();
        if (!questionIds.Contains(input.QuestionId))
        {
            throw new BusinessException(GamificationErrorCodes.QuestionNotInAttempt,
                "Câu hỏi không thuộc lượt chơi này.");
        }
        var question = await QuestionRepo.FindAsync(input.QuestionId);
        if (question == null || !QuestionReviewRules.IsStudentVisible(question.ReviewStatus, question.IsActive))
        {
            throw new BusinessException(GamificationErrorCodes.QuestionNotInAttempt,
                "Câu hỏi không thuộc lượt chơi này hoặc đã bị gỡ.");
        }

        var checkedAnswers = CheckedAnswerRules.Parse(
            attempt.GetProperty<string>(CheckedAnswerRules.ExtraPropertyKey));
        var alreadyChecked = checkedAnswers.TryGetValue(input.QuestionId, out var locked);
        if (!alreadyChecked)
        {
            var candidate = new CheckedAnswerEntry
            {
                UserAnswerJson = string.IsNullOrWhiteSpace(input.UserAnswerJson) ? "{}" : input.UserAnswerJson,
                IsCorrect = GradeAnswer(question.CorrectAnswer, input.UserAnswerJson ?? "{}", question.OptionsJson),
                TimeSpentSeconds = Math.Max(0, input.TimeSpentSeconds)
            };
            locked = CheckedAnswerRules.Lock(checkedAnswers, input.QuestionId, candidate, out alreadyChecked);
            attempt.SetProperty(CheckedAnswerRules.ExtraPropertyKey,
                CheckedAnswerRules.Serialize(checkedAnswers));
            await AttemptRepo.UpdateAsync(attempt, autoSave: true);
        }

        var (checkedCount, correctCount) = CheckedAnswerRules.Count(checkedAnswers);
        return new CheckAnswerResultDto
        {
            AttemptId = attempt.Id,
            QuestionId = input.QuestionId,
            IsCorrect = locked!.IsCorrect,
            CorrectAnswerJson = question.CorrectAnswer,
            ExplanationVi = question.Explanation,
            ExplanationEn = question.GetProperty<string>(QuestionContentMapping.ExtraExplanationEn),
            AlreadyChecked = alreadyChecked,
            CheckedCount = checkedCount,
            TotalQuestions = questionIds.Count,
            CorrectCount = correctCount
        };
    }

    /// <summary>
    /// Hoàn thành lượt chơi: chấm từng câu, trừ tim khi sai (trừ hội viên tim vô hạn),
    /// cộng sao/linh thạch, cập nhật sổ sai + tiến độ chương + thử thách ngày + battle + thành tựu.
    /// </summary>
    public async Task<SubmitAttemptResultDto> CompleteAttemptAsync(
        Guid userId, SubmitAttemptDto input, string? displayName = null)
    {
        var attempt = await AttemptRepo.GetAsync(input.AttemptId);
        if (attempt.UserId != userId)
        {
            throw new BusinessException(GamificationErrorCodes.AttemptNotOwned, "Lượt chơi không thuộc về bạn.");
        }
        if (attempt.Status == AttemptStatus.Completed)
        {
            throw new BusinessException(GamificationErrorCodes.AttemptAlreadyCompleted,
                "Lượt chơi này đã được nộp.");
        }

        var config = await GetOrCreateConfigAsync();
        var profile = await GetOrCreateProfileAsync(userId, displayName);
        var benefits = await GetBenefitsAsync(userId);
        var now = Now;

        var questionIds = JsonSerializer.Deserialize<List<Guid>>(attempt.QuestionIdsJson) ?? new List<Guid>();
        var questions = await QuestionRepo.GetListAsync(x => questionIds.Contains(x.Id) && x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved);
        var questionMap = questions.ToDictionary(x => x.Id);
        var answersByQuestion = input.Answers
            .GroupBy(x => x.QuestionId).ToDictionary(g => g.Key, g => g.First());
        // B6: câu đã check-feedback thì đáp án khóa thắng đáp án submit gửi lên
        // (chống xem đáp án đúng rồi sửa trước khi nộp). Attempt không check
        // (game/battle/sổ sai) có map rỗng — hành vi cũ giữ nguyên.
        var checkedAnswers = CheckedAnswerRules.Parse(
            attempt.GetProperty<string>(CheckedAnswerRules.ExtraPropertyKey));

        var results = new List<AnswerResultDto>();
        var correctCount = 0;
        var heartsLost = 0;

        foreach (var questionId in questionIds)
        {
            if (!questionMap.TryGetValue(questionId, out var question)) continue;
            answersByQuestion.TryGetValue(questionId, out var submitted);
            checkedAnswers.TryGetValue(questionId, out var lockedAnswer);
            var (userAnswerJson, timeSpentSeconds) = CheckedAnswerRules.ResolveForSubmit(
                lockedAnswer, submitted?.UserAnswerJson, submitted?.TimeSpentSeconds ?? 0);
            var isCorrect = GradeAnswer(question.CorrectAnswer, userAnswerJson, question.OptionsJson);
            if (isCorrect) correctCount++;
            else if (!benefits.UnlimitedHearts) heartsLost++;

            await AnswerRepo.InsertAsync(new AttemptAnswer(
                GuidGenerator.Create(), attempt.Id, userId, questionId, now)
            {
                TenantId = CurrentTenant.Id,
                QuestionType = QuestionContentMapping.StringToType(question.Type),
                SkillTag = string.IsNullOrWhiteSpace(question.Skill) ? "general" : question.Skill,
                UserAnswerJson = userAnswerJson,
                IsCorrect = isCorrect,
                TimeSpentSeconds = timeSpentSeconds
            });

            await UpsertWrongAnswerAsync(userId, question, isCorrect, benefits, now);

            results.Add(new AnswerResultDto
            {
                QuestionId = questionId,
                IsCorrect = isCorrect,
                CorrectAnswerJson = question.CorrectAnswer,
                ExplanationVi = question.Explanation,
                ExplanationEn = question.GetProperty<string>(QuestionContentMapping.ExtraExplanationEn)
            });
        }

        var total = questionIds.Count;
        var scorePercent = total == 0 ? 0 : (int)Math.Round(correctCount * 100.0 / total);
        var stars = attempt.Source == AttemptSource.Chapter ? StarsForScore(scorePercent) : 0;

        var stones = correctCount * config.SpiritStonesPerCorrectAnswer;
        var newStarsForProfile = 0;

        if (attempt.Source == AttemptSource.Chapter && attempt.CourseChapterId.HasValue)
        {
            var chapterId = attempt.CourseChapterId.Value;
            var progress = await ProgressRepo.FirstOrDefaultAsync(
                x => x.UserId == userId && x.CourseChapterId == chapterId);
            if (progress == null)
            {
                progress = new ChapterProgress(GuidGenerator.Create(), userId, chapterId)
                {
                    TenantId = CurrentTenant.Id
                };
                await ProgressRepo.InsertAsync(progress, autoSave: true);
            }
            var isFirstCompletion = progress.CompletedCount == 0;
            if (stars > progress.BestStars)
            {
                newStarsForProfile = stars - progress.BestStars;
                progress.BestStars = stars;
            }
            progress.BestScorePercent = Math.Max(progress.BestScorePercent, scorePercent);
            progress.CompletedCount++;
            progress.LastCompletedAt = now;
            await ProgressRepo.UpdateAsync(progress, autoSave: true);

            if (isFirstCompletion && stars >= 1)
            {
                var chapter = await ChapterRepo.FindAsync(chapterId);
                stones += chapter?.GetProperty<int?>(QuestionContentMapping.ExtraRewardSpiritStones) ?? 20;
            }
            stones += newStarsForProfile * config.SpiritStonesPerStar;
        }

        // Tim: trừ khi sai, không âm; hội viên không trừ.
        if (!benefits.UnlimitedHearts && heartsLost > 0)
        {
            var wasFull = profile.Hearts >= config.MaxHearts;
            profile.Hearts = Math.Max(0, profile.Hearts - heartsLost);
            if (wasFull) profile.LastHeartRegenAt = now;
        }

        profile.TotalStars += newStarsForProfile;
        profile.SpiritStones += stones;
        profile.ExperiencePoints += correctCount * 10;
        profile.Level = await ResolveLevelAsync(profile.TotalStars);
        await ProfileRepo.UpdateAsync(profile, autoSave: true);

        attempt.Status = AttemptStatus.Completed;
        attempt.CompletedAt = now;
        attempt.CorrectCount = correctCount;
        attempt.TotalQuestions = total;
        attempt.StarsEarned = stars;
        attempt.SpiritStonesEarned = stones;
        attempt.HeartsLost = benefits.UnlimitedHearts ? 0 : heartsLost;
        attempt.DurationSeconds = Math.Max(0, (int)(now - attempt.StartedAt).TotalSeconds);
        await AttemptRepo.UpdateAsync(attempt, autoSave: true);

        await UpdateDailyChallengeProgressAsync(userId, correctCount);
        if (attempt.BattleId.HasValue)
        {
            await ResolveBattleAfterSubmitAsync(attempt);
        }
        var unlocked = await EvaluateAchievementsAsync(userId, profile);

        return new SubmitAttemptResultDto
        {
            AttemptId = attempt.Id,
            TotalQuestions = total,
            CorrectCount = correctCount,
            ScorePercent = scorePercent,
            StarsEarned = stars,
            SpiritStonesEarned = stones,
            HeartsLost = attempt.HeartsLost,
            HeartsRemaining = benefits.UnlimitedHearts ? config.MaxHearts : profile.Hearts,
            UnlimitedHearts = benefits.UnlimitedHearts,
            TotalStars = profile.TotalStars,
            Level = profile.Level,
            Results = results,
            UnlockedAchievementCodes = unlocked
        };
    }

    private async Task UpsertWrongAnswerAsync(
        Guid userId, Question question, bool isCorrect, MembershipBenefitsDto benefits, DateTime now)
    {
        var existing = await WrongRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.QuestionId == question.Id);
        if (isCorrect)
        {
            if (existing != null && !existing.IsResolved)
            {
                existing.ReviewCount++;
                existing.IsResolved = true;
                existing.ResolvedAt = now;
                existing.NextReviewAt = null;
                await WrongRepo.UpdateAsync(existing, autoSave: true);
            }
            return;
        }

        if (existing == null)
        {
            var unresolvedCount = await WrongRepo.CountAsync(x => x.UserId == userId && !x.IsResolved);
            if (unresolvedCount >= benefits.WrongAnswerCapacity)
            {
                // Sổ đầy: không chặn việc học, chỉ không ghi thêm (client gợi ý nâng hội viên).
                return;
            }
            existing = new WrongAnswer(GuidGenerator.Create(), userId, question.Id,
                QuestionContentMapping.StringToType(question.Type), now)
            {
                TenantId = CurrentTenant.Id,
                SkillTag = string.IsNullOrWhiteSpace(question.Skill) ? "general" : question.Skill,
                WrongCount = 1,
                NextReviewAt = now.AddDays(1)
            };
            await WrongRepo.InsertAsync(existing, autoSave: true);
        }
        else
        {
            existing.WrongCount++;
            existing.IsResolved = false;
            existing.ResolvedAt = null;
            existing.LastWrongAt = now;
            existing.QuestionType = QuestionContentMapping.StringToType(question.Type);
            existing.SkillTag = string.IsNullOrWhiteSpace(question.Skill) ? "general" : question.Skill;
            var intervalDays = existing.ReviewCount switch
            {
                0 => 1,
                1 => 3,
                2 => 7,
                _ => 14
            };
            existing.NextReviewAt = now.AddDays(intervalDays);
            await WrongRepo.UpdateAsync(existing, autoSave: true);
        }
    }

    // ---------- Thử thách ngày ----------

    public async Task<DailyChallenge> GetOrCreateTodayChallengeAsync()
    {
        var today = VietnamTime.TodayKey(Now);
        var challenge = await DailyChallengeRepo.FirstOrDefaultAsync(x => x.Date == today);
        if (challenge != null) return challenge;

        var games = new[]
        {
            GameType.DailyListening, GameType.SentenceBuilder, GameType.WordMatch,
            GameType.VocabChallenge, GameType.GrammarBattle
        };
        var dayOfYear = VietnamTime.ToVietnam(Now).DayOfYear;
        var game = games[dayOfYear % games.Length];
        var (titleVi, titleEn) = game switch
        {
            GameType.DailyListening => ("Nghe hiểu mỗi ngày: trả lời đúng 10 câu", "Daily listening: get 10 correct answers"),
            GameType.SentenceBuilder => ("Ghép câu: trả lời đúng 10 câu", "Sentence builder: get 10 correct answers"),
            GameType.WordMatch => ("Ghép từ: trả lời đúng 10 câu", "Word match: get 10 correct answers"),
            GameType.GrammarBattle => ("Ngữ pháp: trả lời đúng 10 câu", "Grammar: get 10 correct answers"),
            _ => ("Từ vựng: trả lời đúng 10 câu", "Vocabulary: get 10 correct answers")
        };
        challenge = new DailyChallenge(GuidGenerator.Create(), today, game)
        {
            TenantId = CurrentTenant.Id,
            TitleVi = titleVi,
            TitleEn = titleEn,
            TargetCorrectCount = 10,
            RewardSpiritStones = 30
        };
        await DailyChallengeRepo.InsertAsync(challenge, autoSave: true);
        return challenge;
    }

    private async Task UpdateDailyChallengeProgressAsync(Guid userId, int correctCount)
    {
        if (correctCount <= 0) return;
        var challenge = await GetOrCreateTodayChallengeAsync();
        var progress = await DailyProgressRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.DailyChallengeId == challenge.Id);
        if (progress == null)
        {
            progress = new UserDailyChallengeProgress(GuidGenerator.Create(), userId, challenge.Id)
            {
                TenantId = CurrentTenant.Id
            };
            await DailyProgressRepo.InsertAsync(progress, autoSave: true);
        }
        progress.CorrectCount += correctCount;
        if (progress.CorrectCount >= challenge.TargetCorrectCount)
        {
            progress.IsCompleted = true;
        }
        await DailyProgressRepo.UpdateAsync(progress, autoSave: true);
    }

    // ---------- Battle ----------

    private async Task ResolveBattleAfterSubmitAsync(LearningAttempt attempt)
    {
        var battle = await BattleRepo.FindAsync(attempt.BattleId!.Value);
        if (battle == null) return;
        if (battle.CreatorAttemptId == attempt.Id) battle.CreatorScore = attempt.CorrectCount;
        if (battle.OpponentAttemptId == attempt.Id) battle.OpponentScore = attempt.CorrectCount;

        if (battle.CreatorScore.HasValue && battle.OpponentScore.HasValue)
        {
            battle.Status = BattleStatus.Completed;
            battle.WinnerUserId = battle.CreatorScore > battle.OpponentScore
                ? battle.CreatorUserId
                : battle.OpponentScore > battle.CreatorScore
                    ? battle.OpponentUserId
                    : null;
            // Thưởng linh thạch cho người thắng
            if (battle.WinnerUserId.HasValue)
            {
                var winner = await GetOrCreateProfileAsync(battle.WinnerUserId.Value);
                winner.SpiritStones += 30;
                await ProfileRepo.UpdateAsync(winner, autoSave: true);
            }
        }
        else if (battle.OpponentUserId.HasValue)
        {
            battle.Status = BattleStatus.Active;
        }
        await BattleRepo.UpdateAsync(battle, autoSave: true);
    }

    // ---------- Thành tựu ----------

    /// <summary>Đánh giá 4 loại thành tựu; mở khoá thì cộng linh thạch ngay. Trả mã thành tựu mới mở.</summary>
    public async Task<List<string>> EvaluateAchievementsAsync(Guid userId, LearnerProfile profile)
    {
        var definitions = await AchievementDefRepo.GetListAsync();
        if (definitions.Count == 0) return new List<string>();

        var totalCorrect = await AnswerRepo.CountAsync(x => x.UserId == userId && x.IsCorrect);
        var chaptersCompleted = await ProgressRepo.CountAsync(x => x.UserId == userId && x.CompletedCount > 0);
        var petCount = await UserPetRepo.CountAsync(x => x.UserId == userId);
        var inventoryCount = (await InventoryRepo.GetListAsync(x => x.UserId == userId)).Sum(x => x.Quantity);
        var battleWins = await BattleRepo.CountAsync(x => x.WinnerUserId == userId);
        var familyCount = await FamilyMemberRepo.CountAsync(x => x.UserId == userId);

        int ProgressFor(AchievementDefinition def) => def.Type switch
        {
            AchievementType.Learning => def.Code.Contains("chapter") ? chaptersCompleted : totalCorrect,
            AchievementType.Streak => Math.Max(profile.CurrentStreak, profile.LongestStreak),
            AchievementType.Collection => petCount + inventoryCount,
            AchievementType.Social => battleWins + familyCount,
            _ => 0
        };

        var unlocked = new List<string>();
        var existing = await UserAchievementRepo.GetListAsync(x => x.UserId == userId);
        var existingMap = existing.ToDictionary(x => x.AchievementDefinitionId);

        foreach (var def in definitions)
        {
            var progress = ProgressFor(def);
            if (!existingMap.TryGetValue(def.Id, out var userAchievement))
            {
                userAchievement = new UserAchievement(GuidGenerator.Create(), userId, def.Id)
                {
                    TenantId = CurrentTenant.Id
                };
                await UserAchievementRepo.InsertAsync(userAchievement, autoSave: true);
            }
            userAchievement.Progress = progress;
            if (!userAchievement.IsUnlocked && progress >= def.TargetValue)
            {
                userAchievement.IsUnlocked = true;
                userAchievement.UnlockedAt = Now;
                profile.SpiritStones += def.RewardSpiritStones;
                unlocked.Add(def.Code);
            }
            await UserAchievementRepo.UpdateAsync(userAchievement, autoSave: true);
        }
        if (unlocked.Count > 0)
        {
            await ProfileRepo.UpdateAsync(profile, autoSave: true);
        }
        return unlocked;
    }

    /// <summary>Tính lại streak từ lịch điểm danh (chuỗi ngày liên tiếp kết thúc hôm nay/hôm qua).</summary>
    public async Task RecalculateStreakAsync(LearnerProfile profile)
    {
        var checkIns = await CheckInRepo.GetListAsync(x => x.UserId == profile.UserId);
        var dates = new HashSet<string>(checkIns.Select(x => x.Date));
        var today = VietnamTime.ToVietnam(Now).Date;
        var cursor = dates.Contains(today.ToString("yyyy-MM-dd")) ? today : today.AddDays(-1);
        var streak = 0;
        while (dates.Contains(cursor.ToString("yyyy-MM-dd")))
        {
            streak++;
            cursor = cursor.AddDays(-1);
        }
        profile.CurrentStreak = streak;
        profile.LongestStreak = Math.Max(profile.LongestStreak, streak);
        profile.LastCheckInDate = checkIns.OrderByDescending(x => x.Date).FirstOrDefault()?.Date;
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
    }
}
