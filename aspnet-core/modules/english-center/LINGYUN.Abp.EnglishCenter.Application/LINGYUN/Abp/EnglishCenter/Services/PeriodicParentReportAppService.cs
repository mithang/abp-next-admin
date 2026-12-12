using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.EnglishCenter.Reports;
using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Báo cáo định kỳ gửi phụ huynh (B7) — tính on-the-fly, không bảng/migration mới:
/// - Kỳ week = 7 ngày gần nhất, month = từ ngày 1 tháng hiện tại, theo ngày Việt Nam (UTC+7).
/// - Attendance lọc theo ClassSession.Date trong kỳ (không theo CreationTime).
/// - Homework total = bài giao cho lớp đang học (ClassStudent Active) có hạn nộp DueAt
///   (ngày VN) trong kỳ; submitted = số bài đó đã có submission (distinct), bất kể nộp sớm/muộn.
/// - LearningAttempt lọc UserId của học viên, CompletedAt (UTC) trong kỳ.
/// - Phân quyền EnglishCenter.ParentPortal như GetReportsAsync; studentId ngoài phạm vi
///   trả danh sách rỗng (không lộ tồn tại/dữ liệu học viên khác).
/// - Staff không chỉ định studentId: tối đa 50 học viên Active đầu tiên theo tên
///   (chặn tải nặng; muốn xem học viên cụ thể thì truyền studentId).
/// </summary>
public partial class ParentPortalAppService
{
    private const int MaxStaffPeriodicReports = 50;

    public async Task<ListResultDto<PeriodicParentReportDto>> GetPeriodicReportsAsync(string? period, Guid? studentId)
    {
        await CheckAsync("EnglishCenter.ParentPortal");
        var utcNow = DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc);
        var range = PeriodicReportRules.ResolvePeriod(period, utcNow);

        var students = await ResolvePeriodicScopeAsync(studentId);
        if (students.Count == 0)
            return new ListResultDto<PeriodicParentReportDto>([]);

        var studentIds = students.Select(x => x.Id).ToList();
        var userIds = students.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).ToList();

        // Nạp gộp một lần cho mọi học viên trong phạm vi, tính trong bộ nhớ.
        var classStudents = await Repo<ClassStudent>()
            .GetListAsync(x => studentIds.Contains(x.StudentId) && x.Status == "Active");
        var classIds = classStudents.Select(x => x.ClassId).Distinct().ToList();
        var attendance = await Repo<Attendance>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var sessionIds = attendance.Select(x => x.SessionId).Distinct().ToList();
        var sessions = await Repo<ClassSession>()
            .GetListAsync(x => classIds.Contains(x.ClassId) || sessionIds.Contains(x.Id));
        var homeworks = classIds.Count == 0
            ? new List<Homework>()
            : await Repo<Homework>().GetListAsync(x => x.ClassId.HasValue && classIds.Contains(x.ClassId.Value));
        var submissions = await Repo<HomeworkSubmission>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var invoices = await Repo<Invoice>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var mastery = await Repo<Mastery>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var attempts = userIds.Count == 0
            ? new List<LearningAttempt>()
            : await Repo<LearningAttempt>().GetListAsync(x => userIds.Contains(x.UserId));

        var reports = students.Select(student => BuildPeriodicReport(
            student, range, utcNow, classStudents, sessions, attendance,
            homeworks, submissions, invoices, mastery, attempts)).ToList();
        return new ListResultDto<PeriodicParentReportDto>(reports);
    }

    /// <summary>
    /// Phạm vi học viên được xem: staff thấy học viên chỉ định hoặc tối đa 50 Active;
    /// phụ huynh chỉ thấy con mình; học viên chỉ thấy chính mình (user vừa là phụ huynh
    /// vừa là học viên thì hợp của hai phạm vi). Ngoài phạm vi → rỗng.
    /// </summary>
    private async Task<List<StudentProfile>> ResolvePeriodicScopeAsync(Guid? studentId)
    {
        if (IsStaff)
        {
            if (studentId.HasValue)
            {
                var specified = await Repo<StudentProfile>().FindAsync(studentId.Value);
                return specified == null ? [] : [specified];
            }
            var active = await Repo<StudentProfile>().GetListAsync(x => x.Status == "Active");
            return active.OrderBy(x => x.FullName).Take(MaxStaffPeriodicReports).ToList();
        }

        var allowedIds = new List<Guid>();
        if (MyRoles.Contains(EnglishCenterRoles.Parent))
            allowedIds.AddRange(await ChildStudentIdsAsync());
        if (MyRoles.Contains(EnglishCenterRoles.Student))
        {
            var mine = await MyStudentAsync();
            if (mine != null) allowedIds.Add(mine.Id);
        }
        allowedIds = allowedIds.Distinct().ToList();
        if (studentId.HasValue)
            allowedIds = allowedIds.Contains(studentId.Value) ? [studentId.Value] : [];
        if (allowedIds.Count == 0) return [];
        var students = await Repo<StudentProfile>().GetListAsync(x => allowedIds.Contains(x.Id));
        return students.OrderBy(x => x.FullName).ToList();
    }

    private static PeriodicParentReportDto BuildPeriodicReport(
        StudentProfile student,
        PeriodicReportRules.PeriodRange range,
        DateTime utcNow,
        List<ClassStudent> classStudents,
        List<ClassSession> sessions,
        List<Attendance> attendance,
        List<Homework> homeworks,
        List<HomeworkSubmission> submissions,
        List<Invoice> invoices,
        List<Mastery> mastery,
        List<LearningAttempt> attempts)
    {
        var sessionById = sessions.ToDictionary(x => x.Id);
        var myClassIds = classStudents.Where(x => x.StudentId == student.Id)
            .Select(x => x.ClassId).ToHashSet();

        // Điểm danh trong kỳ theo ngày buổi học.
        var myAttendance = attendance
            .Where(x => x.StudentId == student.Id
                        && sessionById.TryGetValue(x.SessionId, out var session)
                        && session.Date.Date >= range.VnStartDate
                        && session.Date.Date <= range.VnEndDate)
            .ToList();
        var attendanceDto = new PeriodicAttendanceDto
        {
            Present = myAttendance.Count(x => x.Status == "Present"),
            Late = myAttendance.Count(x => x.Status == "Late"),
            Online = myAttendance.Count(x => x.Status == "Online"),
            AbsentExcused = myAttendance.Count(x => x.Status == "AbsentExcused"),
            AbsentUnexcused = myAttendance.Count(x => x.Status == "AbsentUnexcused"),
            Total = myAttendance.Count
        };
        attendanceDto.Rate = PeriodicReportRules.Rate(
            attendanceDto.Present + attendanceDto.Late + attendanceDto.Online, attendanceDto.Total);

        // Bài tập: hạn nộp (ngày VN) trong kỳ; submitted theo các bài đó.
        var periodHomeworks = homeworks
            .Where(x => x.ClassId.HasValue && myClassIds.Contains(x.ClassId.Value)
                        && PeriodicReportRules.VietnamDateOf(x.DueAt) >= range.VnStartDate
                        && PeriodicReportRules.VietnamDateOf(x.DueAt) <= range.VnEndDate)
            .ToList();
        var periodHomeworkIds = periodHomeworks.Select(x => x.Id).ToHashSet();
        var mySubmissions = submissions
            .Where(x => x.StudentId == student.Id && periodHomeworkIds.Contains(x.HomeworkId))
            .ToList();
        var gradedScores = mySubmissions.Where(x => x.Score.HasValue).Select(x => (double)x.Score!.Value).ToList();
        var homeworkDto = new PeriodicHomeworkDto
        {
            Submitted = mySubmissions.Select(x => x.HomeworkId).Distinct().Count(),
            Total = periodHomeworks.Count,
            AverageScore = gradedScores.Count == 0 ? null : Math.Round(gradedScores.Average(), 2)
        };
        homeworkDto.Rate = PeriodicReportRules.Rate(homeworkDto.Submitted, homeworkDto.Total);

        // Luyện tập app trong kỳ theo CompletedAt (UTC).
        var myAttempts = student.UserId.HasValue
            ? attempts.Where(x => x.UserId == student.UserId.Value
                                  && x.CompletedAt.HasValue
                                  && PeriodicReportRules.IsInPeriod(x.CompletedAt.Value, range))
                .ToList()
            : [];
        var learningDto = new PeriodicLearningDto
        {
            AttemptsCompleted = myAttempts.Count,
            QuestionsAnswered = myAttempts.Sum(x => x.TotalQuestions),
            CorrectCount = myAttempts.Sum(x => x.CorrectCount),
            StarsEarned = myAttempts.Sum(x => x.StarsEarned)
        };
        learningDto.CorrectRate = PeriodicReportRules.Rate(learningDto.CorrectCount, learningDto.QuestionsAnswered);
        learningDto.XpEarned = PeriodicReportRules.XpEarned(learningDto.CorrectCount);

        var myMastery = mastery.Where(x => x.StudentId == student.Id)
            .OrderByDescending(x => x.Score).ToList();
        var masteryTuples = myMastery.Select(x => (x.Skill, x.Topic, x.Score)).ToList();
        var strengths = PeriodicReportRules.StrengthsOf(masteryTuples);
        var weaknesses = PeriodicReportRules.WeaknessesOf(masteryTuples);

        // Nhận xét giáo viên trong kỳ: feedback bài tập + ghi chú điểm danh.
        var comments = new List<PeriodicTeacherCommentDto>();
        comments.AddRange(submissions
            .Where(x => x.StudentId == student.Id
                        && !string.IsNullOrWhiteSpace(x.Feedback)
                        && PeriodicReportRules.IsInPeriod(x.SubmittedAt, range))
            .Select(x => new PeriodicTeacherCommentDto
            {
                Date = x.SubmittedAt,
                Source = "homework",
                Text = x.Feedback!.Trim()
            }));
        comments.AddRange(myAttendance
            .Where(x => !string.IsNullOrWhiteSpace(x.Note))
            .Select(x => new PeriodicTeacherCommentDto
            {
                Date = sessionById[x.SessionId].Date,
                Source = "attendance",
                Text = x.Note!.Trim()
            }));
        comments = comments.OrderByDescending(x => x.Date).Take(10).ToList();

        var outstanding = invoices
            .Where(x => x.StudentId == student.Id
                        && x.Status != "Paid" && x.Status != "Cancelled")
            .Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount));

        var upcoming = sessions
            .Where(x => myClassIds.Contains(x.ClassId)
                        && x.Date.Date >= range.VnEndDate
                        && x.Status != "Cancelled")
            .OrderBy(x => x.Date).ThenBy(x => x.StartMinutes)
            .Take(5)
            .Select(EcMap.Map<SessionDto>)
            .ToList();

        var texts = PeriodicReportRules.BuildTexts(new PeriodicReportRules.Stats(
            student.FullName,
            range.Period,
            range.VnStartDate,
            range.VnEndDate,
            attendanceDto.Present,
            attendanceDto.Late,
            attendanceDto.Online,
            attendanceDto.AbsentExcused,
            attendanceDto.AbsentUnexcused,
            attendanceDto.Total,
            attendanceDto.Rate,
            homeworkDto.Submitted,
            homeworkDto.Total,
            homeworkDto.Rate,
            homeworkDto.AverageScore,
            learningDto.AttemptsCompleted,
            learningDto.QuestionsAnswered,
            learningDto.CorrectCount,
            learningDto.CorrectRate,
            learningDto.XpEarned,
            learningDto.StarsEarned,
            strengths,
            weaknesses,
            outstanding,
            student.RemainingSessions));

        return new PeriodicParentReportDto
        {
            Period = range.Period,
            PeriodStart = range.PeriodStart,
            PeriodEnd = range.PeriodEnd,
            GeneratedAt = utcNow,
            Student = EcMap.Map<StudentProfileDto>(student),
            Attendance = attendanceDto,
            Homework = homeworkDto,
            Learning = learningDto,
            Mastery = myMastery.Select(EcMap.Map<MasteryDto>).ToList(),
            Strengths = strengths,
            Weaknesses = weaknesses,
            TeacherComments = comments,
            OutstandingAmount = outstanding,
            RemainingSessions = student.RemainingSessions,
            UpcomingSessions = upcoming,
            HighlightsVi = texts.HighlightsVi,
            ConcernsVi = texts.ConcernsVi,
            RecommendationsVi = texts.RecommendationsVi,
            SummaryVi = texts.SummaryVi,
            SummaryEn = texts.SummaryEn,
            ShareTextVi = texts.ShareTextVi
        };
    }
}
