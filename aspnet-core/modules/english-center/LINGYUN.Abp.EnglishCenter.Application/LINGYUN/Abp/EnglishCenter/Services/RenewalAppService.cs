using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Providers;
using LINGYUN.Abp.EnglishCenter.Renewals;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Entities;
using Volo.Abp.Identity;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Tái đăng ký/gia hạn (B1): ứng viên từ ClassStudent (lớp sắp kết thúc hoặc
/// còn ≤3 buổi) và Membership sắp hết hạn; tạo hóa đơn gia hạn idempotent theo
/// marker trong Invoice.Note; nhắc phụ huynh ghi log vào ZaloMessageLog
/// (marker ở TemplateId); báo cáo tỉ lệ tái đăng ký theo lớp/giáo viên/tư vấn.
/// Không tạo bảng mới.
/// </summary>
public class RenewalAppService : EcAppServiceBase, IRenewalAppService
{
    private readonly IEcZaloChannel _zalo;

    public RenewalAppService(IEcZaloChannel zalo)
    {
        _zalo = zalo;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    public async Task<ListResultDto<RenewalCandidateDto>> GetCandidatesAsync(
        int withinDays = 30, string? bucket = null, Guid? branchId = null)
    {
        await CheckAsync(EnglishCenterPermissions.Renewals.Default);
        var candidates = await BuildCandidatesAsync(withinDays, studentIds: null);
        if (branchId.HasValue)
            candidates = candidates.Where(x => x.BranchId == branchId.Value).ToList();
        if (!string.IsNullOrWhiteSpace(bucket))
            candidates = candidates.Where(x => x.Bucket == bucket.Trim().ToLowerInvariant()).ToList();
        return new ListResultDto<RenewalCandidateDto>(candidates);
    }

    public async Task<ListResultDto<RenewalCandidateDto>> GetMyAsync()
    {
        // Chỉ [Authorize] ở controller; ownership kiểm tra chặt tại đây:
        // học viên chỉ thấy của mình, phụ huynh chỉ thấy của con (StudentParent).
        var studentIds = new HashSet<Guid>();
        var mine = await MyStudentAsync();
        if (mine != null) studentIds.Add(mine.Id);
        foreach (var childId in await ChildStudentIdsAsync()) studentIds.Add(childId);
        var parent = await MyParentAsync();
        if (studentIds.Count == 0 && parent == null)
            return new ListResultDto<RenewalCandidateDto>([]);
        var candidates = await BuildCandidatesAsync(30, studentIds, parent?.Id);
        return new ListResultDto<RenewalCandidateDto>(candidates);
    }

    public async Task<RenewalInvoiceResultDto> CreateInvoiceAsync(
        string sourceType, Guid sourceId, CreateRenewalInvoiceDto input)
    {
        await CheckAnyAsync(EnglishCenterPermissions.Renewals.Create, EnglishCenterPermissions.Renewals.Edit);
        var source = await ResolveSourceAsync(sourceType, sourceId);

        var marker = RenewalRules.InvoiceMarker(sourceType, sourceId);
        var existing = (await Repo<Invoice>().GetListAsync(x => x.Note != null && x.Note.Contains(marker)))
            .Where(x => RenewalRules.IsOpenInvoice(x.Status, x.Amount, x.Discount, x.PaidAmount))
            .OrderByDescending(x => x.CreationTime)
            .FirstOrDefault();
        if (existing != null)
            return new RenewalInvoiceResultDto { Invoice = MapInvoice(existing, source.Student), Created = false };

        TuitionPackage? package = null;
        if (input.TuitionPackageId.HasValue)
            package = await Repo<TuitionPackage>().GetAsync(input.TuitionPackageId.Value);

        var amount = input.Amount is > 0 ? input.Amount.Value
            : package?.Price
            ?? (source.Membership?.Price is > 0 ? source.Membership.Price : (decimal?)null)
            ?? await SuggestedAmountAsync(source.CourseId);
        if (amount is null or <= 0)
            throw new BusinessException(EnglishCenterErrorCodes.RenewalAmountRequired)
                .WithData("Message", "Chưa suy được số tiền gia hạn (chưa có gói học phí phù hợp), vui lòng nhập số tiền hoặc chọn gói học phí.");

        var dueDays = input.DueDays is > 0 ? Math.Min(input.DueDays.Value, 365) : 7;
        var dueDate = Clock.Now.Date.AddDays(dueDays);
        if (source.EndDate.Date > dueDate) dueDate = source.EndDate.Date;

        var note = string.IsNullOrWhiteSpace(input.Note)
            ? $"Hóa đơn gia hạn {source.Label} {marker}"
            : $"{input.Note.Trim()} {marker}";
        var invoice = new Invoice(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("INV"),
            StudentId = source.Student.Id,
            BranchId = source.BranchId,
            TuitionPackageId = package?.Id,
            MembershipId = source.Membership?.Id,
            Amount = amount.Value,
            Discount = 0,
            PaidAmount = 0,
            DueDate = dueDate,
            IssuedAt = Clock.Now,
            Status = "Unpaid",
            Note = note.Length > 4000 ? note[..4000] : note
        };
        invoice.Status = InvoiceStatusOf(invoice);
        await Repo<Invoice>().InsertAsync(invoice, autoSave: true);
        return new RenewalInvoiceResultDto { Invoice = MapInvoice(invoice, source.Student), Created = true };
    }

    public async Task<RenewalReminderResultDto> RemindAsync(
        string sourceType, Guid sourceId, SendRenewalReminderDto input)
    {
        await CheckAnyAsync(EnglishCenterPermissions.Renewals.Create, EnglishCenterPermissions.Renewals.Edit);
        var source = await ResolveSourceAsync(sourceType, sourceId);
        var channel = string.Equals(input.Channel, "zalo", StringComparison.OrdinalIgnoreCase) ? "zalo" : "in-app";
        var message = string.IsNullOrWhiteSpace(input.Message)
            ? DefaultMessage(source)
            : input.Message.Trim();
        var recipient = source.Student.GuardianPhone ?? source.Student.Phone ?? string.Empty;

        string status;
        string? error = null;
        if (channel == "in-app")
        {
            status = "sent";
        }
        else
        {
            var settings = await GetSettingsAsync();
            if (!_zalo.IsConfigured(settings))
            {
                // Chưa cấu hình OA: ghi log chờ, không bịa là đã gửi Zalo thật.
                status = "queued-not-configured";
                error = "Zalo OA/ZBS chưa cấu hình AccessToken, thông báo đang chờ cấu hình để gửi.";
            }
            else
            {
                try
                {
                    await _zalo.SendAsync(settings, recipient, Setting(settings, "Zalo:TemplateId"), message);
                    status = "sent";
                }
                catch (Exception ex)
                {
                    status = "failed";
                    error = ex.Message.Length > 4000 ? ex.Message[..4000] : ex.Message;
                }
            }
        }

        var log = new ZaloMessageLog(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Recipient = recipient,
            TemplateId = RenewalRules.ReminderMarker(sourceType, sourceId, channel),
            Content = message.Length > 4000 ? message[..4000] : message,
            Status = status,
            Error = error
        };
        await Repo<ZaloMessageLog>().InsertAsync(log, autoSave: true);
        return new RenewalReminderResultDto
        {
            LogId = log.Id,
            Channel = channel,
            Status = status,
            SentAt = log.CreationTime,
            Message = message
        };
    }

    public async Task<RenewalReportDto> GetReportAsync()
    {
        await CheckAsync(EnglishCenterPermissions.Renewals.Default);
        var candidates = await BuildCandidatesAsync(30, studentIds: null);
        var renewedIds = candidates.Where(IsRenewed).Select(x => x.Id).ToHashSet();

        var report = new RenewalReportDto
        {
            TotalCandidates = candidates.Count,
            Overdue = candidates.Count(x => x.Bucket == RenewalRules.BucketOverdue),
            Due7 = candidates.Count(x => x.Bucket == RenewalRules.BucketD7),
            Due14 = candidates.Count(x => x.Bucket == RenewalRules.BucketD14),
            Due30 = candidates.Count(x => x.Bucket == RenewalRules.BucketD30),
            WithInvoice = candidates.Count(x => x.HasRenewalInvoice),
            Renewed = renewedIds.Count,
            RenewalRate = RenewalRules.Rate(renewedIds.Count, candidates.Count),
            ByClass = GroupReport(candidates.Where(x => x.ClassId.HasValue),
                x => x.ClassId!.Value.ToString(), x => x.ClassName ?? "Lớp học", renewedIds),
            ByTeacher = GroupReport(candidates.Where(x => x.TeacherId.HasValue),
                x => x.TeacherId!.Value.ToString(), x => x.TeacherName ?? "Giáo viên", renewedIds),
            ByConsultant = await ConsultantReportAsync(candidates, renewedIds)
        };
        return report;
    }

    private static bool IsRenewed(RenewalCandidateDto candidate)
        => candidate.HasRenewalInvoice
           && string.Equals(candidate.RenewalInvoiceStatus, "Paid", StringComparison.OrdinalIgnoreCase);

    private static List<RenewalReportGroupDto> GroupReport(
        IEnumerable<RenewalCandidateDto> candidates,
        Func<RenewalCandidateDto, string> keyOf,
        Func<RenewalCandidateDto, string> nameOf,
        HashSet<Guid> renewedIds)
        => candidates.GroupBy(keyOf)
            .Select(g => new RenewalReportGroupDto
            {
                Key = g.Key,
                Name = nameOf(g.First()),
                Total = g.Count(),
                Renewed = g.Count(x => renewedIds.Contains(x.Id)),
                Rate = RenewalRules.Rate(g.Count(x => renewedIds.Contains(x.Id)), g.Count())
            })
            .OrderByDescending(x => x.Total).ThenBy(x => x.Name)
            .ToList();

    /// <summary>
    /// Tư vấn phụ trách lấy từ Lead.AssignedToUserId, khớp học viên qua
    /// Lead.ConvertedStudentId, hoặc số điện thoại lead trùng SĐT học viên/người
    /// giám hộ. Không khớp được thì ứng viên không vào nhóm nào (không bịa).
    /// </summary>
    private async Task<List<RenewalReportGroupDto>> ConsultantReportAsync(
        List<RenewalCandidateDto> candidates, HashSet<Guid> renewedIds)
    {
        var leads = await Repo<Lead>().GetListAsync(x => x.AssignedToUserId != null);
        if (leads.Count == 0) return [];

        var candidateStudentIds = candidates.Where(x => x.StudentId.HasValue)
            .Select(x => x.StudentId!.Value).Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => candidateStudentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var byStudent = new Dictionary<Guid, Guid>();
        foreach (var candidate in candidates.Where(x => x.StudentId.HasValue))
        {
            var studentId = candidate.StudentId!.Value;
            if (byStudent.ContainsKey(studentId)) continue;
            students.TryGetValue(studentId, out var student);
            var lead = leads.FirstOrDefault(x => x.ConvertedStudentId == studentId)
                ?? leads.FirstOrDefault(x => !string.IsNullOrWhiteSpace(x.Phone)
                    && (x.Phone == candidate.GuardianPhone
                        || x.Phone == student?.Phone
                        || x.Phone == student?.GuardianPhone));
            if (lead?.AssignedToUserId != null)
                byStudent[studentId] = lead.AssignedToUserId.Value;
        }
        if (byStudent.Count == 0) return [];

        var consultantIds = byStudent.Values.Distinct().ToList();
        var users = await Repo<IdentityUser>().GetListAsync(x => consultantIds.Contains(x.Id));
        var names = users.ToDictionary(x => x.Id,
            x => string.IsNullOrWhiteSpace($"{x.Surname} {x.Name}".Trim()) ? x.UserName : $"{x.Surname} {x.Name}".Trim());

        return GroupReport(
            candidates.Where(x => x.StudentId.HasValue && byStudent.ContainsKey(x.StudentId.Value)),
            x => byStudent[x.StudentId!.Value].ToString(),
            x => names.GetValueOrDefault(byStudent[x.StudentId!.Value], "Tư vấn viên"),
            renewedIds);
    }

    private async Task<List<RenewalCandidateDto>> BuildCandidatesAsync(int withinDays, HashSet<Guid>? studentIds, Guid? parentId = null)
    {
        var today = Clock.Now.Date;
        var window = withinDays <= 0 ? 30 : Math.Min(withinDays, 365);
        var from = today.AddDays(-30);
        var to = today.AddDays(window);

        var classStudents = (await Repo<ClassStudent>().GetListAsync(x => x.Status == "Active"))
            .Where(x => studentIds == null || studentIds.Contains(x.StudentId)).ToList();
        var classes = (await Repo<ClassGroup>().GetListAsync()).ToDictionary(x => x.Id);
        var memberships = (await Repo<Membership>().GetListAsync(x => x.Status == "Active"))
            .Where(x => x.EndDate.Date >= from && x.EndDate.Date <= to)
            .Where(x => studentIds == null
                || (x.StudentId.HasValue && studentIds.Contains(x.StudentId.Value))
                || MemberStudentIds(x).Any(studentIds.Contains)
                || (parentId.HasValue && x.ParentId == parentId.Value))
            .ToList();

        var neededStudentIds = classStudents.Select(x => x.StudentId)
            .Concat(memberships.Where(x => x.StudentId.HasValue).Select(x => x.StudentId!.Value))
            .Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => neededStudentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var courses = (await Repo<Course>().GetListAsync()).ToDictionary(x => x.Id);
        var teachers = (await Repo<TeacherProfile>().GetListAsync()).ToDictionary(x => x.Id);
        var packages = await Repo<TuitionPackage>().GetListAsync(x => x.IsActive);
        var renewalInvoices = await Repo<Invoice>().GetListAsync(x => x.Note != null && x.Note.Contains("[renewal:"));
        var reminderLogs = await Repo<ZaloMessageLog>().GetListAsync(
            x => x.TemplateId != null && x.TemplateId.StartsWith("renewal:"));

        var result = new List<RenewalCandidateDto>();

        foreach (var enrollment in classStudents)
        {
            if (!classes.TryGetValue(enrollment.ClassId, out var cls)) continue;
            var inWindow = cls.EndDate.Date >= from && cls.EndDate.Date <= to;
            if (!inWindow && enrollment.RemainingSessions > 3) continue;
            if (!students.TryGetValue(enrollment.StudentId, out var student)) continue;
            courses.TryGetValue(cls.CourseId, out var course);
            teachers.TryGetValue(cls.TeacherId, out var teacher);
            var days = RenewalRules.DaysRemaining(cls.EndDate, today);
            var dto = BaseCandidate(RenewalRules.SourceClass, enrollment.Id, student, cls.EndDate, days);
            dto.BranchId = cls.BranchId;
            dto.ClassId = cls.Id;
            dto.ClassName = cls.Name;
            dto.CourseName = course?.Name;
            dto.TeacherId = cls.TeacherId;
            dto.TeacherName = teacher?.FullName;
            dto.RemainingSessions = enrollment.RemainingSessions;
            dto.SuggestedAmount = SuggestedAmount(packages, cls.CourseId);
            FillInvoiceAndReminder(dto, renewalInvoices, reminderLogs);
            result.Add(dto);
        }

        foreach (var membership in memberships)
        {
            StudentProfile? student = null;
            if (membership.StudentId.HasValue)
                students.TryGetValue(membership.StudentId.Value, out student);
            if (student == null && studentIds != null)
            {
                // Gói gia đình: học viên của user nằm trong MemberStudentIdsJson.
                var memberId = MemberStudentIds(membership).FirstOrDefault(studentIds.Contains);
                if (memberId != Guid.Empty && !students.TryGetValue(memberId, out student))
                    student = await Repo<StudentProfile>().FindAsync(memberId);
            }
            var days = RenewalRules.DaysRemaining(membership.EndDate, today);
            var dto = BaseCandidate(RenewalRules.SourceMembership, membership.Id, student, membership.EndDate, days);
            dto.BranchId = student?.BranchId;
            dto.MembershipId = membership.Id;
            dto.PlanName = membership.PlanName;
            dto.RemainingSessions = student?.RemainingSessions;
            dto.SuggestedAmount = membership.Price > 0 ? membership.Price : null;
            if (dto.GuardianName == null && membership.ParentId.HasValue)
            {
                var parent = await Repo<ParentProfile>().FindAsync(membership.ParentId.Value);
                dto.GuardianName = parent?.FullName;
                dto.GuardianPhone ??= parent?.Phone;
            }
            FillInvoiceAndReminder(dto, renewalInvoices, reminderLogs);
            result.Add(dto);
        }

        return result.OrderBy(x => x.DaysRemaining).ThenBy(x => x.StudentName).ToList();
    }

    private static RenewalCandidateDto BaseCandidate(
        string sourceType, Guid id, StudentProfile? student, DateTime endDate, int daysRemaining)
        => new()
        {
            Id = id,
            SourceType = sourceType,
            StudentId = student?.Id,
            StudentName = student?.FullName,
            StudentCode = student?.Code,
            GuardianName = student?.GuardianName,
            GuardianPhone = student?.GuardianPhone ?? student?.Phone,
            EndDate = endDate,
            DaysRemaining = daysRemaining,
            Bucket = RenewalRules.BucketOf(daysRemaining)
        };

    private static void FillInvoiceAndReminder(
        RenewalCandidateDto dto, List<Invoice> renewalInvoices, List<ZaloMessageLog> reminderLogs)
    {
        var invoices = renewalInvoices
            .Where(x => RenewalRules.HasInvoiceMarker(x.Note, dto.SourceType, dto.Id)
                        && !string.Equals(x.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(x => RenewalRules.IsOpenInvoice(x.Status, x.Amount, x.Discount, x.PaidAmount))
            .ThenByDescending(x => x.CreationTime)
            .ToList();
        var invoice = invoices.FirstOrDefault();
        if (invoice != null)
        {
            dto.HasRenewalInvoice = true;
            dto.RenewalInvoiceId = invoice.Id;
            dto.RenewalInvoiceCode = invoice.Code;
            dto.RenewalInvoiceStatus = RenewalRules.IsPaidInvoice(invoice.Status, invoice.Amount, invoice.Discount, invoice.PaidAmount)
                ? "Paid"
                : invoice.Status;
        }
        var prefix = RenewalRules.ReminderMarkerPrefix(dto.SourceType, dto.Id);
        dto.LastReminderAt = reminderLogs
            .Where(x => x.TemplateId != null && x.TemplateId.StartsWith(prefix, StringComparison.Ordinal))
            .Select(x => (DateTime?)x.CreationTime)
            .Max();
    }

    private static decimal? SuggestedAmount(List<TuitionPackage> activePackages, Guid? courseId)
    {
        var coursePackage = courseId.HasValue
            ? activePackages.Where(x => x.CourseId == courseId.Value && x.Price > 0)
                .OrderBy(x => x.Price).FirstOrDefault()
            : null;
        if (coursePackage != null) return coursePackage.Price;
        return activePackages.Where(x => x.CourseId == null && x.Price > 0)
            .OrderBy(x => x.Price).Select(x => (decimal?)x.Price).FirstOrDefault();
    }

    private async Task<decimal?> SuggestedAmountAsync(Guid? courseId)
    {
        var packages = await Repo<TuitionPackage>().GetListAsync(x => x.IsActive);
        return SuggestedAmount(packages, courseId);
    }

    private static List<Guid> MemberStudentIds(Membership membership)
    {
        if (string.IsNullOrWhiteSpace(membership.MemberStudentIdsJson)) return [];
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<List<Guid>>(membership.MemberStudentIdsJson) ?? [];
        }
        catch
        {
            return [];
        }
    }

    private sealed record RenewalSource(
        StudentProfile Student, Guid? BranchId, Guid? CourseId, Membership? Membership,
        DateTime EndDate, int? RemainingSessions, string Label);

    private async Task<RenewalSource> ResolveSourceAsync(string sourceType, Guid sourceId)
    {
        if (sourceType == RenewalRules.SourceClass)
        {
            var enrollment = await Repo<ClassStudent>().FindAsync(sourceId)
                ?? throw new EntityNotFoundException(typeof(ClassStudent), sourceId);
            var cls = await Repo<ClassGroup>().FindAsync(enrollment.ClassId)
                ?? throw new EntityNotFoundException(typeof(ClassGroup), enrollment.ClassId);
            var student = await Repo<StudentProfile>().GetAsync(enrollment.StudentId);
            var course = await Repo<Course>().FindAsync(cls.CourseId);
            return new RenewalSource(student, cls.BranchId, cls.CourseId, null, cls.EndDate,
                enrollment.RemainingSessions,
                $"lớp {cls.Name}{(course != null ? $" ({course.Name})" : "")}");
        }
        if (sourceType == RenewalRules.SourceMembership)
        {
            var membership = await Repo<Membership>().FindAsync(sourceId)
                ?? throw new EntityNotFoundException(typeof(Membership), sourceId);
            StudentProfile? student = null;
            if (membership.StudentId.HasValue)
                student = await Repo<StudentProfile>().FindAsync(membership.StudentId.Value);
            if (student == null)
            {
                var memberId = MemberStudentIds(membership).FirstOrDefault();
                if (memberId != Guid.Empty)
                    student = await Repo<StudentProfile>().FindAsync(memberId);
            }
            if (student == null)
                throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
                    .WithData("Message", "Gói hội viên chưa gắn học viên nên chưa tạo được hóa đơn gia hạn, vui lòng gắn học viên trước.");
            return new RenewalSource(student, student.BranchId, null, membership, membership.EndDate,
                student.RemainingSessions, $"gói {membership.PlanName}");
        }
        throw new BusinessException(EnglishCenterErrorCodes.InvalidState)
            .WithData("Message", "Loại nguồn gia hạn không hợp lệ, chỉ chấp nhận \"class\" hoặc \"membership\".");
    }

    private string DefaultMessage(RenewalSource source)
    {
        var guardian = string.IsNullOrWhiteSpace(source.Student.GuardianName)
            ? "Quý phụ huynh"
            : source.Student.GuardianName;
        var days = RenewalRules.DaysRemaining(source.EndDate, Clock.Now.Date);
        var expiry = days < 0
            ? $"đã hết hạn vào ngày {source.EndDate:dd/MM/yyyy}"
            : $"sẽ hết hạn vào ngày {source.EndDate:dd/MM/yyyy} (còn {days} ngày)";
        var sessions = source.RemainingSessions.HasValue
            ? $", số buổi còn lại: {source.RemainingSessions.Value}"
            : string.Empty;
        return $"Kính gửi {guardian}, học viên {source.Student.FullName} đang học {source.Label} {expiry}{sessions}. " +
               "Quý phụ huynh vui lòng liên hệ trung tâm để tái đăng ký/gia hạn sớm, giữ chỗ lớp và nhận ưu đãi. Xin cảm ơn!";
    }

    private static InvoiceDto MapInvoice(Invoice invoice, StudentProfile student)
    {
        var dto = EcMap.Map<InvoiceDto>(invoice);
        dto.RemainingAmount = invoice.Amount - invoice.Discount - invoice.PaidAmount;
        dto.StudentName = student.FullName;
        return dto;
    }

    private async Task CheckAnyAsync(params string[] permissions)
    {
        foreach (var permission in permissions)
        {
            if (await AuthorizationService.IsGrantedAsync(permission)) return;
        }
        await AuthorizationService.CheckAsync(permissions[0]);
    }
}
