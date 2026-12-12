using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.EnglishCenter.Reports;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Entities;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Học viên nguy cơ bỏ học + việc chăm sóc (B8), bổ sung cạnh endpoint cũ
/// GET reports/at-risk (giữ nguyên):
/// - Chấm điểm thuần bằng AtRiskRules từ số liệu gom một lần cho mọi học viên
///   trong phạm vi (không N+1): vắng/chuyên cần 30 ngày theo ClassSession.Date
///   (fallback CreationTime khi không có session), bài tập quá hạn chưa nộp
///   của lớp đang học, mastery trung bình, lần luyện tập gần nhất
///   (LearningAttempt theo UserId), học phí quá hạn, buổi còn lại.
/// - Việc chăm sóc chống trùng: còn việc Open/InProgress cùng học viên và cùng
///   tập mã lý do hiện tại thì trả việc cũ (alreadyExisted=true).
/// </summary>
public partial class ReportAppService
{
    public async Task<ListResultDto<AtRiskStudentDto>> GetAtRiskStudentsAsync(
        Guid? branchId, string? level, string? search)
    {
        await CheckAsync("EnglishCenter.Reports");
        if (!AtRiskRules.TryNormalizeLevel(level, out var normalizedLevel))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("Level", level ?? string.Empty);

        var students = await Repo<StudentProfile>().GetListAsync(x =>
            x.Status == "Active" && (!branchId.HasValue || x.BranchId == branchId));
        if (!string.IsNullOrWhiteSpace(search))
        {
            var keyword = search.Trim();
            students = students.Where(x =>
                x.FullName.Contains(keyword, StringComparison.OrdinalIgnoreCase) ||
                x.Code.Contains(keyword, StringComparison.OrdinalIgnoreCase) ||
                (x.Phone != null && x.Phone.Contains(keyword, StringComparison.OrdinalIgnoreCase)))
                .ToList();
        }

        var dtos = await ComputeAtRiskAsync(students);
        var result = dtos
            .Where(x => x.Score > 0)
            .Where(x => normalizedLevel == null || x.Level == normalizedLevel)
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.FullName)
            .ToList();
        return new ListResultDto<AtRiskStudentDto>(result);
    }

    public async Task<StudentCareTaskDto> CreateCareTaskAsync(CreateStudentCareTaskDto input)
    {
        await CheckAsync("EnglishCenter.Reports.Create");
        if (input == null || input.StudentId == Guid.Empty)
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("StudentId", input?.StudentId.ToString() ?? string.Empty);
        if (!AtRiskRules.TryNormalizePriority(input.Priority, out var priority))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("Priority", input.Priority ?? string.Empty);

        var student = await Repo<StudentProfile>().FindAsync(input.StudentId)
            ?? throw new EntityNotFoundException(typeof(StudentProfile), input.StudentId);
        var risk = (await ComputeAtRiskAsync([student])).First();
        var reasonCodes = risk.Reasons.Select(r => r.Code).ToList();

        var openTasks = await Repo<StudentCareTask>().GetListAsync(x =>
            x.StudentId == student.Id && AtRiskRules.OpenTaskStatuses.Contains(x.Status));
        var existing = openTasks
            .Where(x => AtRiskRules.SameReasonSet(AtRiskRules.ParseReasonCodes(x.ReasonCodes), reasonCodes))
            .OrderByDescending(x => x.CreationTime)
            .FirstOrDefault();
        if (existing != null)
            return ToCareTaskDto(existing, student, alreadyExisted: true);

        var task = new StudentCareTask(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = student.Id,
            Title = string.IsNullOrWhiteSpace(input.Title)
                ? $"Chăm sóc học viên nguy cơ: {student.FullName}"
                : input.Title.Trim(),
            ReasonCodes = AtRiskRules.JoinReasonCodes(reasonCodes),
            RiskScore = risk.Score,
            RiskLevel = risk.Level,
            Priority = priority ?? AtRiskRules.PriorityForLevel(risk.Level),
            Status = "Open",
            AssigneeUserId = input.AssigneeUserId,
            AssigneeName = string.IsNullOrWhiteSpace(input.AssigneeName) ? null : input.AssigneeName.Trim(),
            DueAt = input.DueAt ?? Clock.Now.AddDays(2),
            Note = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim()
        };
        await Repo<StudentCareTask>().InsertAsync(task, autoSave: true);
        return ToCareTaskDto(task, student, alreadyExisted: false);
    }

    public async Task<ListResultDto<StudentCareTaskDto>> GetCareTasksAsync(
        string? status, bool mineOnly, Guid? studentId)
    {
        await CheckAsync("EnglishCenter.Reports");
        if (!AtRiskRules.TryNormalizeTaskStatus(status, out var normalizedStatus))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("Status", status ?? string.Empty);

        var tasks = await Repo<StudentCareTask>().GetListAsync(x =>
            (!studentId.HasValue || x.StudentId == studentId) &&
            (normalizedStatus == null || x.Status == normalizedStatus));
        if (mineOnly)
            tasks = tasks.Where(x => CurrentUser.Id.HasValue && x.AssigneeUserId == CurrentUser.Id).ToList();

        var studentIds = tasks.Select(x => x.StudentId).Distinct().ToList();
        var students = studentIds.Count == 0
            ? new List<StudentProfile>()
            : await Repo<StudentProfile>().GetListAsync(x => studentIds.Contains(x.Id));
        var studentById = students.ToDictionary(x => x.Id);

        var result = tasks
            .OrderBy(x => x.DueAt.HasValue ? 0 : 1)
            .ThenBy(x => x.DueAt)
            .ThenByDescending(x => x.CreationTime)
            .Select(x => ToCareTaskDto(x, studentById.GetValueOrDefault(x.StudentId), alreadyExisted: false))
            .ToList();
        return new ListResultDto<StudentCareTaskDto>(result);
    }

    public async Task<StudentCareTaskDto> UpdateCareTaskAsync(Guid id, UpdateStudentCareTaskDto input)
    {
        await CheckAsync("EnglishCenter.Reports.Edit");
        input ??= new UpdateStudentCareTaskDto();
        if (!AtRiskRules.TryNormalizeTaskStatus(input.Status, out var newStatus))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("Status", input.Status ?? string.Empty);
        if (!AtRiskRules.TryNormalizePriority(input.Priority, out var priority))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("Priority", input.Priority ?? string.Empty);

        var task = await Repo<StudentCareTask>().FindAsync(id)
            ?? throw new EntityNotFoundException(typeof(StudentCareTask), id);

        if (newStatus != null && newStatus != task.Status)
        {
            if (!AtRiskRules.CanTransition(task.Status, newStatus))
                throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                    .WithData("FromStatus", task.Status)
                    .WithData("ToStatus", newStatus);
            task.Status = newStatus;
            if (newStatus == "Done")
            {
                task.CompletedAt = Clock.Now;
                task.CompletedByUserId = CurrentUser.Id;
            }
        }
        if (input.AssigneeUserId.HasValue) task.AssigneeUserId = input.AssigneeUserId;
        if (input.AssigneeName != null)
            task.AssigneeName = string.IsNullOrWhiteSpace(input.AssigneeName) ? null : input.AssigneeName.Trim();
        if (input.DueAt.HasValue) task.DueAt = input.DueAt;
        if (priority != null) task.Priority = priority;
        if (input.Note != null) task.Note = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim();
        if (input.Outcome != null)
            task.Outcome = string.IsNullOrWhiteSpace(input.Outcome) ? null : input.Outcome.Trim();

        await Repo<StudentCareTask>().UpdateAsync(task, autoSave: true);
        var student = await Repo<StudentProfile>().FindAsync(task.StudentId);
        return ToCareTaskDto(task, student, alreadyExisted: false);
    }

    public async Task<GenerateStudentCareTasksResultDto> GenerateCareTasksAsync(
        GenerateStudentCareTasksDto? input)
    {
        await CheckAsync("EnglishCenter.Reports.Create");
        var minLevelRaw = string.IsNullOrWhiteSpace(input?.MinLevel) ? AtRiskRules.LevelHigh : input!.MinLevel;
        if (!AtRiskRules.TryNormalizeLevel(minLevelRaw, out var minLevel) || minLevel == null ||
            minLevel == AtRiskRules.LevelLow)
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                .WithData("MinLevel", input?.MinLevel ?? string.Empty);

        var students = await Repo<StudentProfile>().GetListAsync(x => x.Status == "Active");
        var studentById = students.ToDictionary(x => x.Id);
        var risks = (await ComputeAtRiskAsync(students))
            .Where(x => x.Score > 0 && AtRiskRules.MeetsMinLevel(x.Level, minLevel))
            .OrderByDescending(x => x.Score)
            .ToList();

        var items = new List<StudentCareTaskDto>();
        var skipped = 0;
        foreach (var risk in risks)
        {
            if (risk.OpenTaskCount > 0)
            {
                skipped++;
                continue;
            }
            var student = studentById[risk.StudentId];
            var task = new StudentCareTask(GuidGenerator.Create(), CurrentTenant.Id)
            {
                StudentId = student.Id,
                Title = $"Chăm sóc học viên nguy cơ: {student.FullName}",
                ReasonCodes = AtRiskRules.JoinReasonCodes(risk.Reasons.Select(r => r.Code)),
                RiskScore = risk.Score,
                RiskLevel = risk.Level,
                Priority = AtRiskRules.PriorityForLevel(risk.Level),
                Status = "Open",
                DueAt = Clock.Now.AddDays(2)
            };
            await Repo<StudentCareTask>().InsertAsync(task, autoSave: true);
            items.Add(ToCareTaskDto(task, student, alreadyExisted: false));
        }

        return new GenerateStudentCareTasksResultDto
        {
            CreatedCount = items.Count,
            SkippedCount = skipped,
            Items = items
        };
    }

    private static StudentCareTaskDto ToCareTaskDto(
        StudentCareTask task, StudentProfile? student, bool alreadyExisted)
        => new()
        {
            Id = task.Id,
            StudentId = task.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            StudentCode = student?.Code ?? string.Empty,
            Title = task.Title,
            ReasonCodes = AtRiskRules.ParseReasonCodes(task.ReasonCodes),
            RiskScore = task.RiskScore,
            RiskLevel = task.RiskLevel,
            Priority = task.Priority,
            Status = task.Status,
            AssigneeUserId = task.AssigneeUserId,
            AssigneeName = task.AssigneeName,
            DueAt = task.DueAt,
            Note = task.Note,
            Outcome = task.Outcome,
            CompletedAt = task.CompletedAt,
            CreationTime = task.CreationTime,
            AlreadyExisted = alreadyExisted
        };

    /// <summary>
    /// Chấm điểm cho danh sách học viên bất kỳ (kể cả score 0 — dùng cho tạo
    /// việc tay). Nạp gộp từng bảng một lần theo studentIds/userIds/classIds.
    /// </summary>
    private async Task<List<AtRiskStudentDto>> ComputeAtRiskAsync(List<StudentProfile> students)
    {
        if (students.Count == 0) return [];
        var now = Clock.Now;
        var cutoff = now.AddDays(-30);
        var studentIds = students.Select(x => x.Id).ToList();
        var userIds = students.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().ToList();

        var classStudents = await Repo<ClassStudent>()
            .GetListAsync(x => studentIds.Contains(x.StudentId) && x.Status == "Active");
        var classIds = classStudents.Select(x => x.ClassId).Distinct().ToList();
        var classes = classIds.Count == 0
            ? new List<ClassGroup>()
            : await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id));
        var classNameById = classes.ToDictionary(x => x.Id, x => x.Name);

        // Buổi học trong cửa sổ 30 ngày để join Attendance theo ngày buổi học.
        var sessions = await Repo<ClassSession>().GetListAsync(x =>
            x.Date >= cutoff.Date && x.Date <= now.Date.AddDays(1));
        var sessionDateById = sessions.ToDictionary(x => x.Id, x => x.Date);
        var sessionIdsInWindow = sessionDateById.Keys.ToList();
        var attendance = await Repo<Attendance>().GetListAsync(x =>
            studentIds.Contains(x.StudentId) &&
            (sessionIdsInWindow.Contains(x.SessionId) || x.CreationTime >= cutoff));

        var homeworks = classIds.Count == 0
            ? new List<Homework>()
            : await Repo<Homework>().GetListAsync(x =>
                x.ClassId.HasValue && classIds.Contains(x.ClassId.Value) && x.DueAt < now);
        var homeworkIds = homeworks.Select(x => x.Id).ToList();
        var submissions = homeworkIds.Count == 0
            ? new List<HomeworkSubmission>()
            : await Repo<HomeworkSubmission>().GetListAsync(x =>
                studentIds.Contains(x.StudentId) && homeworkIds.Contains(x.HomeworkId));

        var invoices = await Repo<Invoice>().GetListAsync(x =>
            studentIds.Contains(x.StudentId) && x.Status != "Paid" && x.Status != "Cancelled");
        var mastery = await Repo<Mastery>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var attempts = userIds.Count == 0
            ? new List<LearningAttempt>()
            : await Repo<LearningAttempt>().GetListAsync(x => userIds.Contains(x.UserId));
        var openTasks = await Repo<StudentCareTask>().GetListAsync(x =>
            studentIds.Contains(x.StudentId) && AtRiskRules.OpenTaskStatuses.Contains(x.Status));

        var classIdsByStudent = classStudents
            .GroupBy(x => x.StudentId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.ClassId).Distinct().ToList());
        var submittedByStudent = submissions
            .GroupBy(x => x.StudentId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.HomeworkId).ToHashSet());
        var lastLearningByUser = attempts
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Max(x => x.CompletedAt ?? x.StartedAt));

        return students.Select(student =>
        {
            var myClassIds = classIdsByStudent.GetValueOrDefault(student.Id) ?? [];
            var classNames = myClassIds
                .Select(id => classNameById.GetValueOrDefault(id))
                .Where(name => !string.IsNullOrWhiteSpace(name))
                .Select(name => name!)
                .Distinct()
                .OrderBy(name => name)
                .ToList();

            // Điểm danh 30 ngày: ngày buổi học nếu có session, không thì CreationTime.
            var attendance30 = attendance
                .Where(x => x.StudentId == student.Id)
                .Where(x => sessionDateById.TryGetValue(x.SessionId, out var sessionDate)
                    ? sessionDate.Date >= cutoff.Date && sessionDate.Date <= now.Date
                    : x.CreationTime >= cutoff && x.CreationTime <= now)
                .ToList();
            var absent30 = attendance30.Count(x => x.Status.StartsWith("Absent"));
            var present30 = attendance30.Count(x => x.Status is "Present" or "Late" or "Online");
            double? attendanceRate30 = attendance30.Count == 0
                ? null
                : Math.Round(100.0 * present30 / attendance30.Count, 2);

            var submitted = submittedByStudent.GetValueOrDefault(student.Id) ?? [];
            var homeworkMissing = homeworks.Count(h =>
                h.ClassId.HasValue && myClassIds.Contains(h.ClassId.Value) && !submitted.Contains(h.Id));

            var masteryScores = mastery.Where(x => x.StudentId == student.Id).Select(x => x.Score).ToList();
            double? masteryAvg = masteryScores.Count == 0
                ? null
                : Math.Round(masteryScores.Average(), 2);

            DateTime? lastLearningAt = student.UserId.HasValue &&
                lastLearningByUser.TryGetValue(student.UserId.Value, out var last)
                    ? last
                    : null;
            int? daysSinceLearning = lastLearningAt.HasValue
                ? Math.Max(0, (now.Date - lastLearningAt.Value.Date).Days)
                : null;
            var enrolledFrom = student.EnrollmentDate ?? student.CreationTime;
            var enrolledDays = Math.Max(0, (now.Date - enrolledFrom.Date).Days);

            var myInvoices = invoices
                .Select(x => new
                {
                    Invoice = x,
                    Remaining = Math.Max(0, x.Amount - x.Discount - x.PaidAmount)
                })
                .Where(x => x.Invoice.StudentId == student.Id && x.Remaining > 0)
                .ToList();
            var outstanding = myInvoices.Sum(x => x.Remaining);
            var overdueInvoices = myInvoices
                .Where(x => x.Invoice.Status == "Overdue" || x.Invoice.DueDate < now)
                .ToList();
            var overdue = overdueInvoices.Sum(x => x.Remaining);

            var result = AtRiskRules.Evaluate(new AtRiskRules.Input(
                absent30, attendanceRate30, homeworkMissing, masteryAvg,
                daysSinceLearning, enrolledDays, overdue, overdueInvoices.Count,
                student.RemainingSessions));

            var myOpenTasks = openTasks.Where(x => x.StudentId == student.Id).ToList();
            return new AtRiskStudentDto
            {
                StudentId = student.Id,
                StudentCode = student.Code,
                FullName = student.FullName,
                BranchId = student.BranchId,
                ClassNames = classNames,
                Score = result.Score,
                Level = result.Level,
                Reasons = result.Reasons.Select(r => new AtRiskReasonDto
                {
                    Code = r.Code,
                    LabelVi = r.LabelVi,
                    LabelEn = r.LabelEn,
                    Points = r.Points
                }).ToList(),
                Absent30 = absent30,
                AttendanceRate30 = attendanceRate30,
                HomeworkMissing = homeworkMissing,
                MasteryAvg = masteryAvg,
                OutstandingAmount = outstanding,
                OverdueAmount = overdue,
                RemainingSessions = student.RemainingSessions,
                LastLearningAt = lastLearningAt,
                OpenTaskCount = myOpenTasks.Count,
                LatestOpenTaskId = myOpenTasks
                    .OrderByDescending(x => x.CreationTime)
                    .Select(x => (Guid?)x.Id)
                    .FirstOrDefault()
            };
        }).ToList();
    }
}
