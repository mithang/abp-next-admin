using LINGYUN.Abp.EnglishCenter.Gamification;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Data;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace LINGYUN.Abp.EnglishCenter.Learning;

[Authorize(LearningPermissions.Learning.Play)]
public class LearningAppService : ApplicationService, ILearningAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<CourseStage, Guid> StageRepo { get; }
    protected IRepository<CourseUnit, Guid> UnitRepo { get; }
    protected IRepository<CourseChapter, Guid> ChapterRepo { get; }
    protected IRepository<Question, Guid> QuestionRepo { get; }
    protected IRepository<ChapterProgress, Guid> ProgressRepo { get; }
    protected IRepository<WrongAnswer, Guid> WrongRepo { get; }
    protected IRepository<AttemptAnswer, Guid> AnswerRepo { get; }
    protected IRepository<LearningAttempt, Guid> AttemptRepo { get; }
    protected IRepository<DailyCheckIn, Guid> CheckInRepo { get; }

    public LearningAppService(
        LearnerEngine engine,
        IRepository<CourseStage, Guid> stageRepo,
        IRepository<CourseUnit, Guid> unitRepo,
        IRepository<CourseChapter, Guid> chapterRepo,
        IRepository<Question, Guid> questionRepo,
        IRepository<ChapterProgress, Guid> progressRepo,
        IRepository<WrongAnswer, Guid> wrongRepo,
        IRepository<AttemptAnswer, Guid> answerRepo,
        IRepository<LearningAttempt, Guid> attemptRepo,
        IRepository<DailyCheckIn, Guid> checkInRepo)
    {
        Engine = engine; StageRepo = stageRepo; UnitRepo = unitRepo; ChapterRepo = chapterRepo;
        QuestionRepo = questionRepo; ProgressRepo = progressRepo; WrongRepo = wrongRepo;
        AnswerRepo = answerRepo; AttemptRepo = attemptRepo; CheckInRepo = checkInRepo;
    }

    private Guid CurrentUserId => CurrentUser.GetId();
    private string? CurrentDisplayName => CurrentUser.Name ?? CurrentUser.UserName;

    /// <summary>Lộ trình học đoạn → unit → chương kèm sao/tiến độ/mở khoá tuần tự.</summary>
    public virtual async Task<List<LearningPathStageDto>> GetPathAsync()
    {
        var userId = CurrentUserId;
        await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);

        var stages = (await StageRepo.GetListAsync(x => x.IsActive)).OrderBy(x => x.Order).ToList();
        var units = (await UnitRepo.GetListAsync(x => x.IsActive)).OrderBy(x => x.Order).ToList();
        var chapters = (await ChapterRepo.GetListAsync(x => x.IsActive)).OrderBy(x => x.Order).ToList();
        var questions = await QuestionRepo.GetListAsync(x => x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved && x.ChapterId != null);
        var questionCounts = questions.GroupBy(x => x.ChapterId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());
        var progresses = (await ProgressRepo.GetListAsync(x => x.UserId == userId))
            .ToDictionary(x => x.CourseChapterId);

        var result = new List<LearningPathStageDto>();
        var previousChapterCompleted = true; // chương đầu tiên luôn mở
        foreach (var stage in stages)
        {
            var stageDto = new LearningPathStageDto
            {
                Id = stage.Id,
                Level = ParseStageLevel(stage),
                NameVi = stage.Name,
                NameEn = stage.GetProperty<string>(QuestionContentMapping.ExtraNameEn) ?? stage.Name,
                Icon = stage.GetProperty<string>(QuestionContentMapping.ExtraIcon),
                Color = stage.GetProperty<string>(QuestionContentMapping.ExtraColor),
                SortOrder = stage.Order
            };
            foreach (var unit in units.Where(u => u.StageId == stage.Id))
            {
                var unitDto = new LearningPathUnitDto
                {
                    Id = unit.Id,
                    TitleVi = unit.Name,
                    TitleEn = unit.GetProperty<string>(QuestionContentMapping.ExtraNameEn) ?? unit.Name,
                    Icon = unit.GetProperty<string>(QuestionContentMapping.ExtraIcon),
                    SortOrder = unit.Order
                };
                foreach (var chapter in chapters.Where(c => c.UnitId == unit.Id))
                {
                    progresses.TryGetValue(chapter.Id, out var progress);
                    var bestStars = progress?.BestStars ?? 0;
                    var isCompleted = bestStars >= 1;
                    unitDto.Chapters.Add(new LearningPathChapterDto
                    {
                        Id = chapter.Id,
                        TitleVi = chapter.Name,
                        TitleEn = chapter.GetProperty<string>(QuestionContentMapping.ExtraNameEn) ?? chapter.Name,
                        SortOrder = chapter.Order,
                        QuestionCount = questionCounts.GetValueOrDefault(chapter.Id),
                        RewardSpiritStones = chapter.GetProperty<int?>(QuestionContentMapping.ExtraRewardSpiritStones) ?? 20,
                        BestStars = bestStars,
                        IsCompleted = isCompleted,
                        IsUnlocked = previousChapterCompleted || isCompleted
                    });
                    stageDto.TotalStars += 3;
                    stageDto.EarnedStars += bestStars;
                    previousChapterCompleted = isCompleted;
                }
                stageDto.Units.Add(unitDto);
            }
            result.Add(stageDto);
        }
        return result;
    }

    private static CourseStageLevel ParseStageLevel(CourseStage stage)
    {
        var code = (stage.Code ?? string.Empty).ToLowerInvariant();
        if (code.Contains("expert") || code.Contains("cao-cap") || stage.Order >= 4) return CourseStageLevel.Expert;
        if (code.Contains("advanced") || code.Contains("nang-cao") || stage.Order == 3) return CourseStageLevel.Advanced;
        if (code.Contains("elementary") || code.Contains("so-cap") || stage.Order == 2) return CourseStageLevel.Elementary;
        return CourseStageLevel.Beginner;
    }

    public virtual async Task<StartAttemptResultDto> StartChapterAsync(Guid chapterId)
    {
        var userId = CurrentUserId;
        var chapter = await ChapterRepo.GetAsync(chapterId);
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var benefits = await Engine.GetBenefitsAsync(userId);
        if (!benefits.UnlimitedHearts && profile.Hearts <= 0)
        {
            throw new BusinessException(GamificationErrorCodes.OutOfHearts,
                "Bạn đã hết tim. Hãy chờ tim hồi, xem video thưởng hoặc nâng cấp hội viên.");
        }

        var questions = (await QuestionRepo.GetListAsync(x => x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved && x.ChapterId == chapterId))
            .OrderBy(x => x.CreationTime).ToList();
        if (questions.Count == 0)
        {
            throw new BusinessException("EnglishCenter:ChapterHasNoQuestions",
                "Chương này chưa có câu hỏi.");
        }

        var attempt = await Engine.CreateAttemptAsync(
            userId, AttemptSource.Chapter, questions, chapterId: chapter.Id);
        return new StartAttemptResultDto
        {
            AttemptId = attempt.Id,
            Source = AttemptSource.Chapter,
            CourseChapterId = chapter.Id,
            Questions = questions.Select(q => QuestionContentMapping.ToPlayQuestion(q)).ToList(),
            Hearts = benefits.UnlimitedHearts ? (await Engine.GetOrCreateConfigAsync()).MaxHearts : profile.Hearts,
            UnlimitedHearts = benefits.UnlimitedHearts
        };
    }

    public virtual Task<SubmitAttemptResultDto> SubmitAttemptAsync(SubmitAttemptDto input) =>
        Engine.CompleteAttemptAsync(CurrentUserId, input, CurrentDisplayName);

    public virtual Task<CheckAnswerResultDto> CheckAnswerAsync(Guid attemptId, CheckAnswerInputDto input) =>
        Engine.CheckAnswerAsync(CurrentUserId, attemptId, input);

    public virtual async Task<PagedResultDto<WrongAnswerDto>> GetWrongAnswersAsync(GetWrongAnswerListInput input)
    {
        var userId = CurrentUserId;
        var now = Engine.Now;
        var queryable = await WrongRepo.GetQueryableAsync();
        var query = queryable.Where(x => x.UserId == userId);
        if (!input.IncludeResolved) query = query.Where(x => !x.IsResolved);
        if (input.Type.HasValue) query = query.Where(x => x.QuestionType == input.Type.Value);
        if (!string.IsNullOrWhiteSpace(input.SkillTag)) query = query.Where(x => x.SkillTag == input.SkillTag);
        if (input.OnlyDue) query = query.Where(x => x.NextReviewAt != null && x.NextReviewAt <= now);

        var totalCount = await AsyncExecuter.CountAsync(query);
        var items = await AsyncExecuter.ToListAsync(
            query.OrderByDescending(x => x.LastWrongAt)
                .Skip(input.SkipCount).Take(input.MaxResultCount));

        var questionIds = items.Select(x => x.QuestionId).ToList();
        var questions = (await QuestionRepo.GetListAsync(x => questionIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);

        return new PagedResultDto<WrongAnswerDto>(totalCount, items.Select(x =>
        {
            questions.TryGetValue(x.QuestionId, out var q);
            return new WrongAnswerDto
            {
                Id = x.Id,
                QuestionId = x.QuestionId,
                QuestionType = x.QuestionType,
                SkillTag = x.SkillTag,
                PromptVi = q?.Content ?? string.Empty,
                PromptEn = q?.GetProperty<string>(QuestionContentMapping.ExtraPromptEn) ?? q?.Content ?? string.Empty,
                WrongCount = x.WrongCount,
                ReviewCount = x.ReviewCount,
                IsResolved = x.IsResolved,
                IsDueForReview = !x.IsResolved && x.NextReviewAt.HasValue && x.NextReviewAt <= now,
                LastWrongAt = x.LastWrongAt,
                NextReviewAt = x.NextReviewAt
            };
        }).ToList());
    }

    /// <summary>Luyện lại sổ câu sai (ưu tiên câu đến hạn ôn), chấm qua learning/attempts.</summary>
    public virtual async Task<StartAttemptResultDto> PracticeWrongAnswersAsync(PracticeWrongAnswersDto input)
    {
        var userId = CurrentUserId;
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var benefits = await Engine.GetBenefitsAsync(userId);
        if (!benefits.UnlimitedHearts && profile.Hearts <= 0)
        {
            throw new BusinessException(GamificationErrorCodes.OutOfHearts,
                "Bạn đã hết tim. Hãy chờ tim hồi hoặc nâng cấp hội viên.");
        }

        var count = Math.Clamp(input.Count, 1, 20);
        var queryable = await WrongRepo.GetQueryableAsync();
        var query = queryable.Where(x => x.UserId == userId && !x.IsResolved);
        if (input.Type.HasValue) query = query.Where(x => x.QuestionType == input.Type.Value);
        var wrongs = await AsyncExecuter.ToListAsync(
            query.OrderBy(x => x.NextReviewAt).ThenByDescending(x => x.WrongCount).Take(count));
        if (wrongs.Count == 0)
        {
            throw new BusinessException("EnglishCenter:NoWrongAnswers",
                "Sổ câu sai đang trống. Làm tốt lắm!");
        }

        var questionIds = wrongs.Select(x => x.QuestionId).ToList();
        var questions = await QuestionRepo.GetListAsync(x => questionIds.Contains(x.Id) && x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved);
        var ordered = questionIds
            .Select(id => questions.FirstOrDefault(q => q.Id == id))
            .Where(q => q != null).Cast<Question>().ToList();

        var attempt = await Engine.CreateAttemptAsync(userId, AttemptSource.WrongAnswerPractice, ordered);
        return new StartAttemptResultDto
        {
            AttemptId = attempt.Id,
            Source = AttemptSource.WrongAnswerPractice,
            Questions = ordered.Select(q => QuestionContentMapping.ToPlayQuestion(q)).ToList(),
            Hearts = benefits.UnlimitedHearts ? (await Engine.GetOrCreateConfigAsync()).MaxHearts : profile.Hearts,
            UnlimitedHearts = benefits.UnlimitedHearts
        };
    }

    /// <summary>Lịch sử học theo tuần/tháng/heatmap 365 ngày (ngày giờ VN).</summary>
    public virtual async Task<LearningHistoryDto> GetHistoryAsync(string range = "week")
    {
        var userId = CurrentUserId;
        var days = range?.ToLowerInvariant() switch
        {
            "month" => 30,
            "heatmap" => 365,
            _ => 7
        };
        var todayVn = VietnamTime.ToVietnam(Engine.Now).Date;
        var fromUtc = Engine.Now.AddDays(-days - 1);

        var answers = await AnswerRepo.GetListAsync(x => x.UserId == userId && x.AnsweredAt >= fromUtc);
        var attempts = await AttemptRepo.GetListAsync(x =>
            x.UserId == userId && x.Status == AttemptStatus.Completed && x.CompletedAt >= fromUtc);
        var checkIns = await CheckInRepo.GetListAsync(x => x.UserId == userId);
        var checkInDates = new HashSet<string>(checkIns.Select(x => x.Date));

        var answersByDate = answers.GroupBy(x => VietnamTime.DateKey(x.AnsweredAt))
            .ToDictionary(g => g.Key, g => g.ToList());
        var attemptsByDate = attempts.Where(x => x.CompletedAt.HasValue)
            .GroupBy(x => VietnamTime.DateKey(x.CompletedAt!.Value))
            .ToDictionary(g => g.Key, g => g.ToList());

        var result = new LearningHistoryDto { Range = range ?? "week" };
        for (var i = days - 1; i >= 0; i--)
        {
            var date = todayVn.AddDays(-i);
            var key = date.ToString("yyyy-MM-dd");
            answersByDate.TryGetValue(key, out var dayAnswers);
            attemptsByDate.TryGetValue(key, out var dayAttempts);
            var day = new LearningHistoryDayDto
            {
                Date = key,
                QuestionsAnswered = dayAnswers?.Count ?? 0,
                CorrectCount = dayAnswers?.Count(x => x.IsCorrect) ?? 0,
                AttemptsCompleted = dayAttempts?.Count ?? 0,
                StarsEarned = dayAttempts?.Sum(x => x.StarsEarned) ?? 0,
                CheckedIn = checkInDates.Contains(key)
            };
            result.Days.Add(day);
            result.TotalQuestions += day.QuestionsAnswered;
            result.TotalCorrect += day.CorrectCount;
            if (day.QuestionsAnswered > 0 || day.CheckedIn) result.ActiveDays++;
        }
        return result;
    }

    /// <summary>Phân tích điểm yếu theo chủ điểm/loại câu hỏi + gợi ý nhiệm vụ.</summary>
    public virtual async Task<WeaknessAnalysisDto> GetWeaknessAnalysisAsync()
    {
        var userId = CurrentUserId;
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var answers = await AnswerRepo.GetListAsync(x => x.UserId == userId);
        var now = Engine.Now;
        var wrongDue = await WrongRepo.CountAsync(x =>
            x.UserId == userId && !x.IsResolved && x.NextReviewAt != null && x.NextReviewAt <= now);

        var bySkill = answers.GroupBy(x => x.SkillTag)
            .Select(g => new SkillWeaknessDto
            {
                SkillTag = g.Key,
                TotalAnswered = g.Count(),
                CorrectCount = g.Count(x => x.IsCorrect),
                AccuracyPercent = (int)Math.Round(g.Count(x => x.IsCorrect) * 100.0 / g.Count())
            })
            .OrderBy(x => x.AccuracyPercent).ThenByDescending(x => x.TotalAnswered)
            .ToList();

        var byType = answers.GroupBy(x => x.QuestionType)
            .Select(g => new SkillWeaknessDto
            {
                SkillTag = g.Key.ToString(),
                QuestionType = g.Key,
                TotalAnswered = g.Count(),
                CorrectCount = g.Count(x => x.IsCorrect),
                AccuracyPercent = (int)Math.Round(g.Count(x => x.IsCorrect) * 100.0 / g.Count())
            })
            .OrderBy(x => x.AccuracyPercent)
            .ToList();

        var result = new WeaknessAnalysisDto
        {
            TotalAnswered = answers.Count,
            OverallAccuracyPercent = answers.Count == 0
                ? 0
                : (int)Math.Round(answers.Count(x => x.IsCorrect) * 100.0 / answers.Count),
            WeakestSkills = bySkill.Take(3).ToList(),
            ByQuestionType = byType,
            WrongAnswersDue = wrongDue
        };

        if (wrongDue > 0)
        {
            result.SuggestedTasks.Add(new SuggestedTaskDto
            {
                TitleVi = $"Ôn {wrongDue} câu sai đến hạn trong sổ câu sai",
                TitleEn = $"Review {wrongDue} due wrong answers",
                Kind = "wrong-answers"
            });
        }
        var weakest = bySkill.FirstOrDefault(x => x.TotalAnswered >= 3);
        if (weakest != null)
        {
            var game = weakest.SkillTag.Contains("listen") ? "daily-listening"
                : weakest.SkillTag.Contains("grammar") ? "grammar-battle"
                : weakest.SkillTag.Contains("sentence") ? "sentence-builder"
                : "vocab-challenge";
            result.SuggestedTasks.Add(new SuggestedTaskDto
            {
                TitleVi = $"Luyện chủ điểm yếu nhất: {weakest.SkillTag} ({weakest.AccuracyPercent}% đúng)",
                TitleEn = $"Practice your weakest skill: {weakest.SkillTag} ({weakest.AccuracyPercent}% correct)",
                Kind = "game",
                ReferenceId = game
            });
        }
        var todayKey = VietnamTime.TodayKey(now);
        if (profile.LastCheckInDate != todayKey)
        {
            result.SuggestedTasks.Add(new SuggestedTaskDto
            {
                TitleVi = "Điểm danh hôm nay để giữ chuỗi học",
                TitleEn = "Check in today to keep your streak",
                Kind = "check-in"
            });
        }
        if (result.SuggestedTasks.Count == 0)
        {
            result.SuggestedTasks.Add(new SuggestedTaskDto
            {
                TitleVi = "Tiếp tục chương tiếp theo trên lộ trình",
                TitleEn = "Continue with the next chapter on your path",
                Kind = "chapter"
            });
        }
        return result;
    }
}
