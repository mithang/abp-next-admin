using System.Text.Json;
using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Providers;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

public class HomeworkAppService : EcCrudAppService<Homework, HomeworkDto, HomeworkCreateUpdateDto>, IHomeworkAppService
{
    public HomeworkAppService(IRepository<Homework, Guid> repository) : base(repository, "Homeworks") { }

    public async Task<HomeworkSubmissionDto> SubmitAsync(Guid id, SubmitHomeworkDto input)
    {
        await CheckAsync("EnglishCenter.Homeworks");
        var homework = await Repository.GetAsync(id);
        var studentId = await ResolveStudentIdAsync(input.StudentId);
        var submission = await Repo<HomeworkSubmission>().FirstOrDefaultAsync(x => x.HomeworkId == id && x.StudentId == studentId);
        if (submission == null)
        {
            submission = new HomeworkSubmission(GuidGenerator.Create(), CurrentTenant.Id)
            {
                HomeworkId = id,
                StudentId = studentId
            };
            submission.Content = input.Content;
            submission.AttachmentUrl = input.AttachmentUrl;
            submission.SubmittedAt = Clock.Now;
            submission.Status = Clock.Now > homework.DueAt ? "Late" : "Submitted";
            await Repo<HomeworkSubmission>().InsertAsync(submission, autoSave: true);
        }
        else
        {
            submission.Content = input.Content ?? submission.Content;
            submission.AttachmentUrl = input.AttachmentUrl ?? submission.AttachmentUrl;
            submission.SubmittedAt = Clock.Now;
            submission.Status = Clock.Now > homework.DueAt ? "Late" : "Submitted";
            await Repo<HomeworkSubmission>().UpdateAsync(submission, autoSave: true);
        }
        return EcMap.Map<HomeworkSubmissionDto>(submission);
    }

    public async Task<ListResultDto<HomeworkSubmissionDto>> GetSubmissionsAsync(Guid id)
    {
        var list = await Repo<HomeworkSubmission>().GetListAsync(x => x.HomeworkId == id);
        if (IsStudentOnly)
        {
            var mine = await MyStudentAsync();
            list = list.Where(x => x.StudentId == mine?.Id).ToList();
        }
        return new ListResultDto<HomeworkSubmissionDto>(list.Select(EcMap.Map<HomeworkSubmissionDto>).ToList());
    }

    public async Task<HomeworkSubmissionDto> GradeAsync(Guid submissionId, GradeSubmissionDto input)
    {
        await CheckAsync("EnglishCenter.Homeworks.Edit");
        var submission = await Repo<HomeworkSubmission>().GetAsync(submissionId);
        submission.Score = input.Score;
        submission.Feedback = input.Feedback;
        submission.Status = "Graded";
        await Repo<HomeworkSubmission>().UpdateAsync(submission, autoSave: true);
        return EcMap.Map<HomeworkSubmissionDto>(submission);
    }
}

public class ExamAppService : EcCrudAppService<Exam, ExamDto, ExamCreateUpdateDto>, IExamAppService
{
    public ExamAppService(IRepository<Exam, Guid> repository) : base(repository, "Exams") { }

    protected override Task ValidateAsync(Exam entity, ExamCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.QuestionIdsJson)) entity.QuestionIdsJson = "[]";
        if (entity.DurationMinutes <= 0) entity.DurationMinutes = 45;
        return Task.CompletedTask;
    }

    private static bool IsCorrect(Question question, string answer)
    {
        var expected = question.CorrectAnswer.Trim();
        var actual = (answer ?? "").Trim();
        if (string.Equals(expected, actual, StringComparison.OrdinalIgnoreCase)) return true;
        try
        {
            var expectedList = JsonSerializer.Deserialize<List<string>>(expected);
            if (expectedList != null)
                return expectedList.Any(x => string.Equals(x.Trim(), actual, StringComparison.OrdinalIgnoreCase));
        }
        catch { /* đáp án dạng text thường */ }
        return false;
    }

    public async Task<ExamAttemptDto> SubmitAsync(Guid id, SubmitExamDto input)
    {
        await CheckAsync("EnglishCenter.Exams");
        var exam = await Repository.GetAsync(id);
        var studentId = await ResolveStudentIdAsync(input.StudentId);
        var questionIds = JsonSerializer.Deserialize<List<Guid>>(exam.QuestionIdsJson) ?? [];
        var questions = await Repo<Question>().GetListAsync(x => questionIds.Contains(x.Id));
        decimal score = 0, maxScore = 0;
        var answerRecords = new List<object>();
        foreach (var question in questions)
        {
            maxScore += question.Score;
            var answer = input.Answers.FirstOrDefault(a => a.QuestionId == question.Id)?.Answer ?? "";
            var correct = IsCorrect(question, answer);
            if (correct) score += question.Score;
            answerRecords.Add(new { questionId = question.Id, answer, correct, skill = question.Skill });
        }
        var attempt = new ExamAttempt(GuidGenerator.Create(), CurrentTenant.Id)
        {
            ExamId = exam.Id,
            StudentId = studentId,
            Type = exam.Type,
            StartedAt = Clock.Now,
            SubmittedAt = Clock.Now,
            Score = score,
            MaxScore = maxScore,
            AnswersJson = JsonSerializer.Serialize(answerRecords),
            Status = "Submitted",
            CefrResult = CefrFromPercent(maxScore == 0 ? 0 : (double)(score / maxScore) * 100)
        };
        await Repo<ExamAttempt>().InsertAsync(attempt, autoSave: true);
        return EcMap.Map<ExamAttemptDto>(attempt);
    }

    private static string CefrFromPercent(double percent) => percent switch
    {
        < 30 => "A1", < 45 => "A2", < 60 => "B1", < 75 => "B2", < 90 => "C1", _ => "C2"
    };

    // ---- Placement thích ứng: đúng tăng cấp CEFR, sai giảm cấp, tối đa 10 câu ----
    private record PlacementAnswerRecord(Guid QuestionId, string Answer, bool Correct, string Level);

    public async Task<PlacementQuestionDto> PlacementStartAsync(PlacementStartDto input)
    {
        await CheckAsync("EnglishCenter.Placement");
        var studentId = await ResolveStudentIdAsync(input.StudentId);
        var attempt = new ExamAttempt(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = studentId,
            Type = "Placement",
            StartedAt = Clock.Now,
            AnswersJson = "[]",
            Status = "InProgress",
            CurrentLevel = "A2",
            MaxScore = 100
        };
        await Repo<ExamAttempt>().InsertAsync(attempt, autoSave: true);
        return await NextPlacementQuestionAsync(attempt);
    }

    public async Task<PlacementQuestionDto> PlacementAnswerAsync(Guid attemptId, PlacementAnswerDto input)
    {
        await CheckAsync("EnglishCenter.Placement");
        var attempt = await Repo<ExamAttempt>().GetAsync(attemptId);
        if (attempt.Status == "Submitted") return await PlacementResultAsync(attemptId);
        var question = await Repo<Question>().GetAsync(input.QuestionId);
        if (!question.IsActive
            || question.ReviewStatus != Learning.QuestionReviewStatuses.Approved)
        {
            throw new BusinessException(EnglishCenterErrorCodes.QuestionNotAvailable);
        }
        var records = JsonSerializer.Deserialize<List<PlacementAnswerRecord>>(attempt.AnswersJson) ?? [];
        var correct = IsCorrect(question, input.Answer);
        records.Add(new PlacementAnswerRecord(question.Id, input.Answer, correct, question.CefrLevel));
        attempt.AnswersJson = JsonSerializer.Serialize(records);
        var levelIndex = Array.IndexOf(EnglishCenterConsts.CefrLevels, attempt.CurrentLevel ?? "A2");
        levelIndex = Math.Clamp(levelIndex + (correct ? 1 : -1), 0, EnglishCenterConsts.CefrLevels.Length - 1);
        attempt.CurrentLevel = EnglishCenterConsts.CefrLevels[levelIndex];
        await Repo<ExamAttempt>().UpdateAsync(attempt, autoSave: true);
        if (records.Count >= 10) return await FinishPlacementAsync(attempt, records);
        return await NextPlacementQuestionAsync(attempt);
    }

    public async Task<PlacementQuestionDto> PlacementResultAsync(Guid attemptId)
    {
        var attempt = await Repo<ExamAttempt>().GetAsync(attemptId);
        var records = JsonSerializer.Deserialize<List<PlacementAnswerRecord>>(attempt.AnswersJson) ?? [];
        if (attempt.Status != "Submitted" && records.Count >= 10)
            return await FinishPlacementAsync(attempt, records);
        var recommended = attempt.CefrResult == null ? null
            : (await Repo<Course>().GetListAsync(x => x.CefrLevel == attempt.CefrResult && x.IsActive)).FirstOrDefault();
        return new PlacementQuestionDto
        {
            AttemptId = attempt.Id,
            Finished = attempt.Status == "Submitted",
            AnsweredCount = records.Count,
            CurrentLevel = attempt.CurrentLevel ?? "A2",
            CefrResult = attempt.CefrResult,
            Score = attempt.Score,
            RecommendedCourseId = recommended?.Id,
            RecommendedCourseName = recommended?.Name
        };
    }

    private async Task<PlacementQuestionDto> NextPlacementQuestionAsync(ExamAttempt attempt)
    {
        var records = JsonSerializer.Deserialize<List<PlacementAnswerRecord>>(attempt.AnswersJson) ?? [];
        var answeredIds = records.Select(x => x.QuestionId).ToHashSet();
        var level = attempt.CurrentLevel ?? "A2";
        var pool = await Repo<Question>().GetListAsync(x => x.IsActive && x.ReviewStatus == Learning.QuestionReviewStatuses.Approved && !answeredIds.Contains(x.Id));
        var question = pool.FirstOrDefault(x => x.CefrLevel == level)
            ?? pool.OrderBy(x => Math.Abs(Array.IndexOf(EnglishCenterConsts.CefrLevels, x.CefrLevel) -
                                         Array.IndexOf(EnglishCenterConsts.CefrLevels, level))).FirstOrDefault();
        if (question == null) return await FinishPlacementAsync(attempt, records);
        var dto = EcMap.Map<QuestionDto>(question);
        dto.CorrectAnswer = string.Empty;
        return new PlacementQuestionDto
        {
            AttemptId = attempt.Id,
            Finished = false,
            Question = dto,
            AnsweredCount = records.Count,
            CurrentLevel = level
        };
    }

    private async Task<PlacementQuestionDto> FinishPlacementAsync(ExamAttempt attempt, List<PlacementAnswerRecord> records)
    {
        var correctLevels = records.Where(x => x.Correct)
            .Select(x => Array.IndexOf(EnglishCenterConsts.CefrLevels, x.Level)).DefaultIfEmpty(0).Max();
        attempt.CefrResult = EnglishCenterConsts.CefrLevels[Math.Clamp(correctLevels, 0, 5)];
        attempt.Score = records.Count == 0 ? 0 : Math.Round(100m * records.Count(x => x.Correct) / records.Count, 2);
        attempt.Status = "Submitted";
        attempt.SubmittedAt = Clock.Now;
        await Repo<ExamAttempt>().UpdateAsync(attempt, autoSave: true);
        var student = await Repo<StudentProfile>().FindAsync(attempt.StudentId);
        if (student != null)
        {
            student.CefrLevel = attempt.CefrResult;
            await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
        }
        return await PlacementResultAsync(attempt.Id);
    }
}

public class SrsCardAppService : EcCrudAppService<SrsCard, SrsCardDto, SrsCardCreateUpdateDto>, ISrsCardAppService
{
    public SrsCardAppService(IRepository<SrsCard, Guid> repository) : base(repository, "Srs") { }

    public async Task<ListResultDto<SrsCardDto>> GetQueueAsync(EcListInput input)
    {
        var studentId = await ResolveStudentIdAsync(input.StudentId);
        var max = input.MaxResultCount <= 0 ? 20 : Math.Min(input.MaxResultCount, 200);
        var cards = await Repository.GetListAsync(x => x.StudentId == studentId && x.DueAt <= Clock.Now);
        var dtos = cards.OrderBy(x => x.DueAt).Take(max).Select(EcMap.Map<SrsCardDto>).ToList();
        return new ListResultDto<SrsCardDto>(dtos);
    }

    public async Task<SrsCardDto> ReviewAsync(SrsReviewDto input)
    {
        await CheckAsync("EnglishCenter.Srs");
        var card = await Repository.GetAsync(input.CardId);
        if (IsStudentOnly)
        {
            var mine = await MyStudentAsync();
            if (card.StudentId != mine?.Id) throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        }
        var result = FsrsScheduler.Review(card, input.Rating, Clock.Now);
        card.Stability = result.Stability;
        card.Difficulty = result.Difficulty;
        card.DueAt = result.DueAt;
        card.State = result.State;
        card.LastReviewAt = Clock.Now;
        card.Reps += 1;
        if (input.Rating <= 1) card.Lapses += 1;
        await Repository.UpdateAsync(card, autoSave: true);
        return EcMap.Map<SrsCardDto>(card);
    }

    public async Task<ListResultDto<SrsCardDto>> CreateFromVocabularyAsync(SrsFromVocabularyDto input)
    {
        await CheckAsync("EnglishCenter.Srs.Create");
        var studentId = await ResolveStudentIdAsync(input.StudentId);
        var vocabulary = input.VocabularyIds.Count > 0
            ? await Repo<Vocabulary>().GetListAsync(x => input.VocabularyIds.Contains(x.Id))
            : await Repo<Vocabulary>().GetListAsync();
        var created = new List<SrsCardDto>();
        foreach (var word in vocabulary)
        {
            var exists = await Repository.AnyAsync(x => x.StudentId == studentId && x.VocabularyId == word.Id);
            if (exists) continue;
            var card = new SrsCard(GuidGenerator.Create(), CurrentTenant.Id)
            {
                StudentId = studentId,
                VocabularyId = word.Id,
                Front = word.Word,
                Back = word.MeaningVi + (string.IsNullOrWhiteSpace(word.Example) ? "" : $" — {word.Example}"),
                DueAt = Clock.Now,
                State = "New"
            };
            await Repository.InsertAsync(card, autoSave: true);
            created.Add(EcMap.Map<SrsCardDto>(card));
        }
        return new ListResultDto<SrsCardDto>(created);
    }
}

public class MasteryAppService : EcCrudAppService<Mastery, MasteryDto, MasteryCreateUpdateDto>, IMasteryAppService
{
    public MasteryAppService(IRepository<Mastery, Guid> repository) : base(repository, "Mastery") { }

    public async Task<ListResultDto<MasteryDto>> GetByStudentAsync(Guid studentId)
    {
        var resolved = await ResolveStudentIdAsync(studentId);
        var list = await Repository.GetListAsync(x => x.StudentId == resolved);
        return new ListResultDto<MasteryDto>(list.Select(EcMap.Map<MasteryDto>).ToList());
    }

    /// <summary>Tính lại mastery theo kỹ năng từ bài thi, bài tập, chuyên cần và SRS.</summary>
    public async Task<ListResultDto<MasteryDto>> RecomputeAsync(Guid studentId)
    {
        await CheckAsync("EnglishCenter.Mastery.Edit");
        var resolved = await ResolveStudentIdAsync(studentId);
        var student = await Repo<StudentProfile>().GetAsync(resolved);
        var attempts = await Repo<ExamAttempt>().GetListAsync(x => x.StudentId == resolved && x.Status == "Submitted");
        var submissions = await Repo<HomeworkSubmission>().GetListAsync(x => x.StudentId == resolved && x.Score.HasValue);
        var attendance = await Repo<Attendance>().GetListAsync(x => x.StudentId == resolved);
        var cards = await Repo<SrsCard>().GetListAsync(x => x.StudentId == resolved);

        var examAvg = attempts.Count == 0 ? 0 : attempts.Average(x => x.MaxScore == 0 ? 0 : (double)(x.Score / x.MaxScore) * 100);
        var homeworkAvg = submissions.Count == 0 ? 0 : submissions.Average(x => (double)x.Score!.Value);
        var present = attendance.Count(x => x.Status is "Present" or "Late" or "Online");
        var attendanceRate = attendance.Count == 0 ? 0 : 100.0 * present / attendance.Count;
        var srsRetention = cards.Count == 0 ? 0
            : 100.0 * cards.Count(x => x.Reps > 0 && x.Lapses == 0) / Math.Max(1, cards.Count(x => x.Reps > 0));

        var skillScores = new Dictionary<string, double>
        {
            ["Listening"] = examAvg * 0.7 + attendanceRate * 0.3,
            ["Speaking"] = examAvg * 0.5 + attendanceRate * 0.5,
            ["Reading"] = examAvg * 0.8 + homeworkAvg * 0.2,
            ["Writing"] = homeworkAvg > 0 ? homeworkAvg : examAvg * 0.6,
            ["Grammar"] = examAvg,
            ["Vocabulary"] = cards.Count > 0 ? srsRetention : examAvg * 0.7
        };
        var results = new List<MasteryDto>();
        foreach (var (skill, score) in skillScores)
        {
            var row = await Repository.FirstOrDefaultAsync(x => x.StudentId == resolved && x.Skill == skill && x.Topic == "General");
            if (row == null)
            {
                row = new Mastery(GuidGenerator.Create(), CurrentTenant.Id)
                {
                    StudentId = resolved, Skill = skill, Topic = "General"
                };
                row.CefrLevel = student.CefrLevel;
                row.Score = Math.Round(Math.Clamp(score, 0, 100), 2);
                await Repository.InsertAsync(row, autoSave: true);
            }
            else
            {
                row.CefrLevel = student.CefrLevel;
                row.Score = Math.Round(Math.Clamp(score, 0, 100), 2);
                await Repository.UpdateAsync(row, autoSave: true);
            }
            results.Add(EcMap.Map<MasteryDto>(row));
        }
        return new ListResultDto<MasteryDto>(results);
    }
}
