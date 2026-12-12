using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Providers;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

public class DashboardAppService : EcAppServiceBase, IDashboardAppService
{
    public DashboardAppService() => LocalizationResource = typeof(Localization.EnglishCenterResource);

    public async Task<DashboardDto> GetAdminAsync()
    {
        await CheckAsync("EnglishCenter.Dashboard");
        var now = Clock.Now;
        var monthStart = new DateTime(now.Year, now.Month, 1);
        var students = await Repo<StudentProfile>().GetListAsync();
        var leads = await Repo<Lead>().GetListAsync();
        var invoices = await Repo<Invoice>().GetListAsync();
        var payments = await Repo<Payment>().GetListAsync(x => x.Status == "Confirmed");
        var sessions = await Repo<ClassSession>().GetListAsync(x => x.Date >= now.Date && x.Status != "Cancelled");
        var attendance = await Repo<Attendance>().GetListAsync(x => x.CreationTime >= monthStart);
        var present = attendance.Count(x => x.Status is "Present" or "Late" or "Online");
        var dto = new DashboardDto
        {
            Metrics = new Dictionary<string, double>
            {
                ["totalStudents"] = students.Count(x => x.Status == "Active"),
                ["totalTeachers"] = await Repo<TeacherProfile>().CountAsync(x => x.Status == "Active"),
                ["totalClasses"] = await Repo<ClassGroup>().CountAsync(x => x.Status == "Active"),
                ["totalBranches"] = await Repo<BranchProfile>().CountAsync(),
                ["newLeadsThisMonth"] = leads.Count(x => x.CreationTime >= monthStart),
                ["revenueThisMonth"] = (double)payments.Where(x => x.PaidAt >= monthStart).Sum(x => x.Amount),
                ["outstandingDebt"] = (double)invoices.Where(x => x.Status != "Paid" && x.Status != "Cancelled")
                    .Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount)),
                ["attendanceRateThisMonth"] = attendance.Count == 0 ? 0 : Math.Round(100.0 * present / attendance.Count, 2),
                ["sessionsToday"] = sessions.Count(x => x.Date.Date == now.Date),
                ["overdueInvoices"] = invoices.Count(x => x.Status == "Overdue")
            },
            UpcomingSessions = sessions.OrderBy(x => x.Date).ThenBy(x => x.StartMinutes).Take(10)
                .Select(EcMap.Map<SessionDto>).ToList(),
            OutstandingInvoices = invoices.Where(x => x.Status is "Overdue" or "Partial" or "Unpaid")
                .OrderBy(x => x.DueDate).Take(10)
                .Select(x => { var d = EcMap.Map<InvoiceDto>(x); d.RemainingAmount = x.Amount - x.Discount - x.PaidAmount; return d; }).ToList(),
            RecentLeads = leads.OrderByDescending(x => x.CreationTime).Take(10)
                .Select(x => { var d = EcMap.Map<LeadDto>(x); LeadAppService.FillSla(d, DateTime.UtcNow); return d; }).ToList(),
            AtRiskStudents = students.Where(x => x.Status == "Active" && x.RemainingSessions <= 2).Take(10)
                .Select(EcMap.Map<StudentProfileDto>).ToList()
        };
        return dto;
    }

    public async Task<DashboardDto> GetStudentAsync()
    {
        await CheckAsync("EnglishCenter.StudentPortal");
        var student = await MyStudentAsync() ?? throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        var classIds = (await Repo<ClassStudent>().GetListAsync(x => x.StudentId == student.Id && x.Status == "Active"))
            .Select(x => x.ClassId).ToHashSet();
        var sessions = await Repo<ClassSession>().GetListAsync(x =>
            classIds.Contains(x.ClassId) && x.Date >= Clock.Now.Date && x.Status != "Cancelled");
        var invoices = await Repo<Invoice>().GetListAsync(x => x.StudentId == student.Id && x.Status != "Paid");
        var cardsDue = await Repo<SrsCard>().CountAsync(x => x.StudentId == student.Id && x.DueAt <= Clock.Now);
        var homeworks = await Repo<Homework>().GetListAsync(x => x.ClassId.HasValue && classIds.Contains(x.ClassId.Value));
        var submitted = await Repo<HomeworkSubmission>().GetListAsync(x => x.StudentId == student.Id);
        return new DashboardDto
        {
            MyStudent = EcMap.Map<StudentProfileDto>(student),
            Metrics = new Dictionary<string, double>
            {
                ["remainingSessions"] = student.RemainingSessions,
                ["srsDueCount"] = cardsDue,
                ["homeworkPending"] = homeworks.Count(h => submitted.All(s => s.HomeworkId != h.Id)),
                ["outstandingDebt"] = (double)invoices.Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount)),
                ["upcomingSessions"] = sessions.Count
            },
            UpcomingSessions = sessions.OrderBy(x => x.Date).ThenBy(x => x.StartMinutes).Take(10)
                .Select(EcMap.Map<SessionDto>).ToList(),
            OutstandingInvoices = invoices.Select(x =>
            {
                var d = EcMap.Map<InvoiceDto>(x);
                d.RemainingAmount = x.Amount - x.Discount - x.PaidAmount;
                return d;
            }).ToList()
        };
    }

    public async Task<DashboardDto> GetParentAsync()
    {
        await CheckAsync("EnglishCenter.ParentPortal");
        var childIds = await ChildStudentIdsAsync();
        var children = await Repo<StudentProfile>().GetListAsync(x => childIds.Contains(x.Id));
        var classIds = (await Repo<ClassStudent>().GetListAsync(x => childIds.Contains(x.StudentId) && x.Status == "Active"))
            .Select(x => x.ClassId).ToHashSet();
        var sessions = await Repo<ClassSession>().GetListAsync(x =>
            classIds.Contains(x.ClassId) && x.Date >= Clock.Now.Date && x.Status != "Cancelled");
        var invoices = await Repo<Invoice>().GetListAsync(x => childIds.Contains(x.StudentId) && x.Status != "Paid");
        return new DashboardDto
        {
            Children = children.Select(EcMap.Map<StudentProfileDto>).ToList(),
            Metrics = new Dictionary<string, double>
            {
                ["childrenCount"] = children.Count,
                ["outstandingDebt"] = (double)invoices.Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount)),
                ["upcomingSessions"] = sessions.Count
            },
            UpcomingSessions = sessions.OrderBy(x => x.Date).ThenBy(x => x.StartMinutes).Take(10)
                .Select(EcMap.Map<SessionDto>).ToList(),
            OutstandingInvoices = invoices.Select(x =>
            {
                var d = EcMap.Map<InvoiceDto>(x);
                d.RemainingAmount = x.Amount - x.Discount - x.PaidAmount;
                return d;
            }).ToList()
        };
    }

    public async Task<DashboardDto> GetTeacherAsync()
    {
        await CheckAsync("EnglishCenter.TeacherPortal");
        var teacher = await MyTeacherAsync() ?? throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        var sessions = await Repo<ClassSession>().GetListAsync(x =>
            x.TeacherId == teacher.Id && x.Date >= Clock.Now.Date && x.Status != "Cancelled");
        var monthStart = new DateTime(Clock.Now.Year, Clock.Now.Month, 1);
        var taught = await Repo<ClassSession>().CountAsync(x =>
            x.TeacherId == teacher.Id && x.Date >= monthStart && x.Date < monthStart.AddMonths(1) && x.Status == "Completed");
        return new DashboardDto
        {
            MyTeacher = EcMap.Map<TeacherProfileDto>(teacher),
            Metrics = new Dictionary<string, double>
            {
                ["sessionsToday"] = sessions.Count(x => x.Date.Date == Clock.Now.Date),
                ["upcomingSessions"] = sessions.Count,
                ["taughtThisMonth"] = taught,
                ["myClasses"] = await Repo<ClassGroup>().CountAsync(x => x.TeacherId == teacher.Id && x.Status == "Active")
            },
            UpcomingSessions = sessions.OrderBy(x => x.Date).ThenBy(x => x.StartMinutes).Take(10)
                .Select(EcMap.Map<SessionDto>).ToList()
        };
    }
}

public partial class ReportAppService : EcAppServiceBase, IReportAppService
{
    public ReportAppService() => LocalizationResource = typeof(Localization.EnglishCenterResource);

    public async Task<ReportDto> GetOverviewAsync(EcListInput input)
    {
        await CheckAsync("EnglishCenter.Reports");
        var students = await Repo<StudentProfile>().GetListAsync(x => !input.BranchId.HasValue || x.BranchId == input.BranchId);
        var leads = await Repo<Lead>().GetListAsync(x => !input.BranchId.HasValue || x.BranchId == input.BranchId);
        return new ReportDto
        {
            Metrics = new Dictionary<string, double>
            {
                ["totalStudents"] = students.Count,
                ["activeStudents"] = students.Count(x => x.Status == "Active"),
                ["totalLeads"] = leads.Count,
                ["enrolledLeads"] = leads.Count(x => x.Stage == "Enrolled"),
                ["conversionRate"] = leads.Count == 0 ? 0 : Math.Round(100.0 * leads.Count(x => x.Stage == "Enrolled") / leads.Count, 2)
            },
            Rows = students.GroupBy(x => x.CefrLevel)
                .Select(g => new ReportRowDto { Key = g.Key, Label = $"Học viên {g.Key}", Value = g.Count() }).ToList()
        };
    }

    public async Task<ReportDto> GetRevenueAsync(EcListInput input)
    {
        await CheckAsync("EnglishCenter.Reports");
        var payments = await Repo<Payment>().GetListAsync(x => x.Status == "Confirmed" &&
            (!input.FromDate.HasValue || x.PaidAt >= input.FromDate) &&
            (!input.ToDate.HasValue || x.PaidAt <= input.ToDate));
        var invoices = await Repo<Invoice>().GetListAsync();
        return new ReportDto
        {
            Metrics = new Dictionary<string, double>
            {
                ["totalRevenue"] = (double)payments.Sum(x => x.Amount),
                ["paymentCount"] = payments.Count,
                ["outstandingDebt"] = (double)invoices.Where(x => x.Status != "Paid" && x.Status != "Cancelled")
                    .Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount))
            },
            Rows = payments.GroupBy(x => x.Method)
                .Select(g => new ReportRowDto { Key = g.Key, Label = g.Key, Value = (double)g.Sum(x => x.Amount), Value2 = g.Count() })
                .Concat(payments.Where(x => x.PaidAt.HasValue)
                    .GroupBy(x => x.PaidAt!.Value.ToString("yyyy-MM"))
                    .Select(g => new ReportRowDto { Key = g.Key, Label = $"Tháng {g.Key}", Value = (double)g.Sum(x => x.Amount), Value2 = g.Count() }))
                .ToList()
        };
    }

    public async Task<ReportDto> GetAttendanceAsync(EcListInput input)
    {
        await CheckAsync("EnglishCenter.Reports");
        var attendance = await Repo<Attendance>().GetListAsync(x =>
            (!input.FromDate.HasValue || x.CreationTime >= input.FromDate) &&
            (!input.ToDate.HasValue || x.CreationTime <= input.ToDate));
        var sessions = await Repo<ClassSession>().GetListAsync();
        var classes = await Repo<ClassGroup>().GetListAsync();
        var present = attendance.Count(x => x.Status is "Present" or "Late" or "Online");
        return new ReportDto
        {
            Metrics = new Dictionary<string, double>
            {
                ["totalRecords"] = attendance.Count,
                ["attendanceRate"] = attendance.Count == 0 ? 0 : Math.Round(100.0 * present / attendance.Count, 2),
                ["absentExcused"] = attendance.Count(x => x.Status == "AbsentExcused"),
                ["absentUnexcused"] = attendance.Count(x => x.Status == "AbsentUnexcused")
            },
            Rows = attendance
                .GroupBy(x => sessions.FirstOrDefault(s => s.Id == x.SessionId)?.ClassId ?? Guid.Empty)
                .Select(g => new ReportRowDto
                {
                    Key = g.Key.ToString(),
                    Label = classes.FirstOrDefault(c => c.Id == g.Key)?.Name ?? "Không rõ lớp",
                    Value = g.Count() == 0 ? 0 : Math.Round(100.0 * g.Count(x => x.Status is "Present" or "Late" or "Online") / g.Count(), 2),
                    Value2 = g.Count()
                }).ToList()
        };
    }

    public async Task<ReportDto> GetAtRiskAsync(EcListInput input)
    {
        await CheckAsync("EnglishCenter.Reports");
        var students = await Repo<StudentProfile>().GetListAsync(x => x.Status == "Active" &&
            (!input.BranchId.HasValue || x.BranchId == input.BranchId));
        var attendance = await Repo<Attendance>().GetListAsync(x => x.CreationTime >= Clock.Now.AddDays(-30));
        var invoices = await Repo<Invoice>().GetListAsync(x => x.Status == "Overdue");
        var mastery = await Repo<Mastery>().GetListAsync();
        var rows = new List<ReportRowDto>();
        foreach (var student in students)
        {
            var reasons = new List<string>();
            var absent = attendance.Count(x => x.StudentId == student.Id && x.Status.StartsWith("Absent"));
            if (absent >= 3) reasons.Add($"Vắng {absent} buổi/30 ngày");
            if (student.RemainingSessions <= 2) reasons.Add($"Còn {student.RemainingSessions} buổi");
            if (invoices.Any(x => x.StudentId == student.Id)) reasons.Add("Hóa đơn quá hạn");
            var scores = mastery.Where(x => x.StudentId == student.Id).Select(x => x.Score).ToList();
            if (scores.Count > 0 && scores.Average() < 50) reasons.Add($"Mastery thấp {scores.Average():0}");
            if (reasons.Count > 0)
            {
                rows.Add(new ReportRowDto
                {
                    Key = student.Id.ToString(),
                    Label = student.FullName,
                    Value = reasons.Count,
                    Note = string.Join("; ", reasons)
                });
            }
        }
        return new ReportDto
        {
            Metrics = new Dictionary<string, double> { ["atRiskCount"] = rows.Count, ["activeStudents"] = students.Count },
            Rows = rows.OrderByDescending(x => x.Value).ToList()
        };
    }
}

public partial class ParentPortalAppService : EcAppServiceBase, IParentPortalAppService
{
    public ParentPortalAppService() => LocalizationResource = typeof(Localization.EnglishCenterResource);

    public async Task<ListResultDto<StudentProfileDto>> GetChildrenAsync()
    {
        await CheckAsync("EnglishCenter.ParentPortal");
        var childIds = await ChildStudentIdsAsync();
        var children = await Repo<StudentProfile>().GetListAsync(x => childIds.Contains(x.Id));
        return new ListResultDto<StudentProfileDto>(children.Select(EcMap.Map<StudentProfileDto>).ToList());
    }

    public async Task<ListResultDto<ParentReportDto>> GetReportsAsync()
    {
        await CheckAsync("EnglishCenter.ParentPortal");
        var childIds = IsStaff
            ? (await Repo<StudentProfile>().GetListAsync(x => x.Status == "Active")).Select(x => x.Id).ToList()
            : await ChildStudentIdsAsync();
        var reports = new List<ParentReportDto>();
        foreach (var childId in childIds)
        {
            var student = await Repo<StudentProfile>().FindAsync(childId);
            if (student == null) continue;
            var attendance = await Repo<Attendance>().GetListAsync(x => x.StudentId == childId);
            var present = attendance.Count(x => x.Status is "Present" or "Late" or "Online");
            var classIds = (await Repo<ClassStudent>().GetListAsync(x => x.StudentId == childId && x.Status == "Active"))
                .Select(x => x.ClassId).ToHashSet();
            var homeworks = await Repo<Homework>().GetListAsync(x => x.ClassId.HasValue && classIds.Contains(x.ClassId.Value));
            var submissions = await Repo<HomeworkSubmission>().GetListAsync(x => x.StudentId == childId);
            var invoices = await Repo<Invoice>().GetListAsync(x => x.StudentId == childId && x.Status != "Paid");
            var sessions = await Repo<ClassSession>().GetListAsync(x =>
                classIds.Contains(x.ClassId) && x.Date >= Clock.Now.Date && x.Status != "Cancelled");
            reports.Add(new ParentReportDto
            {
                Student = EcMap.Map<StudentProfileDto>(student),
                PresentCount = present,
                AbsentCount = attendance.Count - present,
                AttendanceRate = attendance.Count == 0 ? 0 : Math.Round(100.0 * present / attendance.Count, 2),
                HomeworkSubmitted = submissions.Count,
                HomeworkTotal = homeworks.Count,
                OutstandingAmount = invoices.Sum(x => Math.Max(0, x.Amount - x.Discount - x.PaidAmount)),
                Mastery = (await Repo<Mastery>().GetListAsync(x => x.StudentId == childId)).Select(EcMap.Map<MasteryDto>).ToList(),
                UpcomingSessions = sessions.OrderBy(x => x.Date).Take(5).Select(EcMap.Map<SessionDto>).ToList()
            });
        }
        return new ListResultDto<ParentReportDto>(reports);
    }

    public async Task<PagedResultDto<LeaveRequestDto>> GetLeaveRequestsAsync(EcListInput input)
    {
        await CheckAsync("EnglishCenter.ParentPortal");
        var list = await Repo<LeaveRequest>().GetListAsync();
        if (IsParentOnly)
        {
            var childIds = await ChildStudentIdsAsync();
            list = list.Where(x => childIds.Contains(x.StudentId)).ToList();
        }
        else if (IsStudentOnly)
        {
            var mine = await MyStudentAsync();
            list = list.Where(x => x.StudentId == mine?.Id).ToList();
        }
        if (input.StudentId.HasValue) list = list.Where(x => x.StudentId == input.StudentId).ToList();
        if (!string.IsNullOrWhiteSpace(input.Status)) list = list.Where(x => x.Status == input.Status).ToList();
        var total = list.Count;
        var max = input.MaxResultCount <= 0 ? 10 : input.MaxResultCount;
        return new PagedResultDto<LeaveRequestDto>(total,
            list.OrderByDescending(x => x.CreationTime).Skip(input.SkipCount).Take(max).Select(EcMap.Map<LeaveRequestDto>).ToList());
    }

    public async Task<LeaveRequestDto> CreateLeaveRequestAsync(LeaveRequestCreateUpdateDto input)
    {
        await CheckAsync("EnglishCenter.ParentPortal.Create");
        var studentId = await ResolveStudentIdAsync(input.StudentId == Guid.Empty ? null : input.StudentId);
        var request = new LeaveRequest(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = studentId,
            ParentId = (await MyParentAsync())?.Id ?? input.ParentId,
            SessionId = input.SessionId,
            FromDate = input.FromDate,
            ToDate = input.ToDate,
            Reason = input.Reason,
            Status = "Pending"
        };
        await Repo<LeaveRequest>().InsertAsync(request, autoSave: true);
        return EcMap.Map<LeaveRequestDto>(request);
    }

    public async Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid id, LeaveReviewDto input)
    {
        await CheckAsync("EnglishCenter.ParentPortal.Edit");
        var request = await Repo<LeaveRequest>().GetAsync(id);
        request.Status = input.Approved ? "Approved" : "Rejected";
        request.ReviewedByUserId = CurrentUser.Id;
        request.ReviewNote = input.Note;
        await Repo<LeaveRequest>().UpdateAsync(request, autoSave: true);
        return EcMap.Map<LeaveRequestDto>(request);
    }
}

public class AiAppService : EcAppServiceBase, IAiAppService
{
    private readonly IEcAiProvider _provider;
    public AiAppService(IEcAiProvider provider)
    {
        _provider = provider;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    private async Task<(int Used, int Limit, Dictionary<string, string?> Settings)> QuotaStateAsync()
    {
        var settings = await GetSettingsAsync();
        var limit = int.TryParse(Setting(settings, "Ai:MonthlyQuotaPerStudent"), out var parsed) ? parsed : 100;
        var monthStart = new DateTime(Clock.Now.Year, Clock.Now.Month, 1);
        var used = await Repo<AiUsage>().CountAsync(x => x.UserId == CurrentUser.Id && x.CreationTime >= monthStart && x.Success);
        return (used, limit, settings);
    }

    private async Task<AiResultDto> RunAsync(string feature, Func<Dictionary<string, string?>, Task<string>> action, bool speech = false)
    {
        await CheckAsync("EnglishCenter.Ai.Use");
        var (used, limit, settings) = await QuotaStateAsync();
        var configured = speech ? _provider.IsSpeechConfigured(settings) : _provider.IsConfigured(settings);
        if (!configured) throw new BusinessException(EnglishCenterErrorCodes.AiNotConfigured);
        if (used >= limit) throw new BusinessException(EnglishCenterErrorCodes.AiQuotaExceeded);
        var result = await action(settings);
        var student = await MyStudentAsync();
        await Repo<AiUsage>().InsertAsync(new AiUsage(GuidGenerator.Create(), CurrentTenant.Id)
        {
            UserId = CurrentUser.Id,
            StudentId = student?.Id,
            Feature = feature,
            TokensUsed = Math.Max(1, result.Length / 4),
            Success = true
        }, autoSave: true);
        return new AiResultDto { Feature = feature, Result = result, QuotaUsed = used + 1, QuotaLimit = limit };
    }

    public Task<AiResultDto> PronunciationAsync(AiTextDto input) => RunAsync("Pronunciation",
        settings => _provider.PronunciationAsync(settings, input.TargetText ?? input.Text, input.AudioBase64, input.Text),
        speech: true);

    public Task<AiResultDto> WritingAsync(AiTextDto input) => RunAsync("Writing", settings => _provider.CompleteAsync(settings,
        "Bạn là giáo viên tiếng Anh. Chấm bài viết theo rubric CEFR/IELTS: điểm tổng, ngữ pháp, từ vựng, mạch lạc, gợi ý sửa. Trả lời tiếng Việt, kèm ví dụ tiếng Anh.",
        $"Trình độ mục tiêu: {input.CefrLevel ?? "B1"}. Bài viết:\n{input.Text}"));

    public Task<AiResultDto> GenerateQuestionsAsync(AiTextDto input) => RunAsync("GenerateQuestions", settings => _provider.CompleteAsync(settings,
        "Bạn tạo câu hỏi tiếng Anh cho trung tâm. Trả về JSON array gồm type, cefrLevel, skill, content, options, correctAnswer, explanation. Chỉ trả JSON.",
        $"Tạo {Math.Clamp(input.Count, 1, 20)} câu hỏi trình độ {input.CefrLevel ?? "A2"} chủ đề {input.Topic ?? "general"}."));

    public Task<AiResultDto> ExplainAsync(AiTextDto input) => RunAsync("Explain", settings => _provider.CompleteAsync(settings,
        "Giải thích đáp án tiếng Anh bằng tiếng Việt dễ hiểu cho học viên, nêu quy tắc và ví dụ tương tự.",
        $"Câu hỏi: {input.Question ?? input.Text}\nĐáp án đúng: {input.CorrectAnswer}\nHọc viên trả lời: {input.StudentAnswer}"));

    public async Task<AiQuotaDto> GetQuotaAsync()
    {
        await CheckAsync("EnglishCenter.Ai");
        var (used, limit, settings) = await QuotaStateAsync();
        return new AiQuotaDto
        {
            UsedThisMonth = used,
            MonthlyLimit = limit,
            Remaining = Math.Max(0, limit - used),
            IsConfigured = _provider.IsConfigured(settings)
        };
    }
}

public class SettingAppService : EcAppServiceBase, ISettingAppService
{
    private readonly IEcZaloChannel _zalo;
    private readonly IEnumerable<IEcPaymentProvider> _paymentProviders;

    public SettingAppService(IEcZaloChannel zalo, IEnumerable<IEcPaymentProvider> paymentProviders)
    {
        _zalo = zalo;
        _paymentProviders = paymentProviders;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    public static readonly (string Key, string Description, bool IsSecret)[] KnownSettings =
    [
        ("Payment:VietQrBankBin", "BIN ngân hàng VietQR mặc định", false),
        ("Payment:VietQrAccountNo", "Số tài khoản VietQR mặc định", false),
        ("Payment:VietQrAccountName", "Tên tài khoản VietQR", false),
        ("Payment:VnPay:TmnCode", "VNPay TmnCode", false),
        ("Payment:VnPay:HashSecret", "VNPay HashSecret", true),
        ("Payment:VnPay:ReturnUrl", "VNPay ReturnUrl", false),
        ("Payment:MoMo:PartnerCode", "MoMo PartnerCode", false),
        ("Payment:MoMo:AccessKey", "MoMo AccessKey", true),
        ("Payment:MoMo:SecretKey", "MoMo SecretKey", true),
        ("Payment:MoMo:ReturnUrl", "MoMo ReturnUrl", false),
        ("Ai:ApiKey", "Khóa API AI (OpenAI-compatible/AIManagement)", true),
        ("Ai:BaseUrl", "AI BaseUrl", false),
        ("Ai:Model", "AI Model", false),
        ("Ai:SpeechEndpoint", "Endpoint chấm phát âm", false),
        ("Ai:SpeechApiKey", "Khóa API chấm phát âm", true),
        ("Ai:MonthlyQuotaPerStudent", "Hạn mức AI mỗi học viên/tháng", false),
        ("Ai:WorkspaceName", "AIManagement workspace", false),
        ("Zalo:Enabled", "Bật kênh Zalo (true/false)", false),
        ("Zalo:AccessToken", "Zalo OA AccessToken", true),
        ("Zalo:Endpoint", "Zalo OA/ZBS endpoint", false),
        ("Zalo:TemplateId", "Zalo ZBS template mặc định", false),
        ("Attendance:DeductUnexcusedAbsent", "Vắng không phép có trừ buổi (true/false)", false),
        ("Gamification:HeartsPerDay", "Số tim mỗi ngày", false),
        ("Gamification:RewardVideoEnabled", "Bật video thưởng tim", false)
    ];

    public async Task<SettingsDto> GetAsync()
    {
        await CheckAsync("EnglishCenter.Settings");
        var settings = await GetSettingsAsync();
        var dto = new SettingsDto();
        foreach (var (key, description, isSecret) in KnownSettings)
        {
            var raw = Setting(settings, key);
            var display = isSecret ? (raw == null ? "" : "***") : raw;
            dto.Values[key] = display;
            dto.Items.Add(new SettingDto { Key = key, Value = display, Description = description, IsSecret = isSecret });
        }
        return dto;
    }

    public async Task<SettingsDto> UpdateAsync(UpdateSettingsDto input)
    {
        await CheckAsync("EnglishCenter.Settings.Edit");
        var repo = Repo<EcSetting>();
        foreach (var (key, value) in input.Values)
        {
            if (value == "***") continue; // giữ nguyên secret cũ
            var known = KnownSettings.FirstOrDefault(x => x.Key == key);
            var existing = await repo.FirstOrDefaultAsync(x => x.Key == key);
            if (existing == null)
            {
                await repo.InsertAsync(new EcSetting(GuidGenerator.Create(), CurrentTenant.Id)
                {
                    Key = key,
                    Value = value,
                    Description = known.Description,
                    IsSecret = known.IsSecret
                }, autoSave: true);
            }
            else
            {
                existing.Value = value;
                existing.IsSecret = known.IsSecret;
                await repo.UpdateAsync(existing, autoSave: true);
            }
        }
        return await GetAsync();
    }

    public async Task<ChannelStatusDto> GetZaloStatusAsync()
    {
        await CheckAsync("EnglishCenter.Settings");
        var settings = await GetSettingsAsync();
        var configured = _zalo.IsConfigured(settings);
        return new ChannelStatusDto
        {
            Channel = "Zalo",
            IsConfigured = configured,
            IsEnabled = configured,
            Message = configured ? "Zalo OA/ZBS đã cấu hình." : "Zalo OA/ZBS chưa cấu hình AccessToken, kênh đang tắt an toàn."
        };
    }

    public async Task<ChannelStatusDto> GetPaymentStatusAsync()
    {
        await CheckAsync("EnglishCenter.Settings");
        var settings = await GetSettingsAsync();
        var parts = _paymentProviders.Select(p => $"{p.Name}: {(p.IsConfigured(settings) ? "đã cấu hình" : "chưa cấu hình")}");
        var vietQr = Setting(settings, "Payment:VietQrAccountNo") != null;
        return new ChannelStatusDto
        {
            Channel = "Payment",
            IsConfigured = vietQr || _paymentProviders.Any(p => p.IsConfigured(settings)),
            IsEnabled = true,
            Message = $"VietQR mặc định: {(vietQr ? "đã cấu hình" : "theo từng cơ sở")}; " + string.Join("; ", parts)
        };
    }

    public async Task<ZaloMessageLogDto> SendZaloAsync(ZaloSendDto input)
    {
        await CheckAsync("EnglishCenter.Settings.Edit");
        var settings = await GetSettingsAsync();
        var log = new ZaloMessageLog(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Recipient = input.Recipient,
            TemplateId = input.TemplateId ?? Setting(settings, "Zalo:TemplateId"),
            Content = input.Content,
            Status = "Queued"
        };
        if (!_zalo.IsConfigured(settings))
        {
            log.Status = "Disabled";
            log.Error = "Zalo OA/ZBS chưa cấu hình, không gửi.";
        }
        else
        {
            try
            {
                await _zalo.SendAsync(settings, input.Recipient, log.TemplateId, input.Content);
                log.Status = "Sent";
            }
            catch (Exception ex)
            {
                log.Status = "Failed";
                log.Error = ex.Message;
            }
        }
        await Repo<ZaloMessageLog>().InsertAsync(log, autoSave: true);
        return EcMap.Map<ZaloMessageLogDto>(log);
    }
}
