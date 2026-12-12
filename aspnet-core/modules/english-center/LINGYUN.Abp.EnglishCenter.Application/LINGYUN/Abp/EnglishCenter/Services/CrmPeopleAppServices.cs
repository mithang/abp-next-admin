using LINGYUN.Abp.EnglishCenter.Crm;
using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Identity;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// CRM lead (B5): nguồn chuẩn + chống trùng SĐT chuẩn hoá, SLA liên hệ đầu
/// tiên 4 giờ, ghi nhận liên hệ, danh sách follow-up và báo cáo chuyển đổi
/// theo nguồn/tư vấn. Mọi mốc SLA/follow-up tính theo UTC.
/// </summary>
public class LeadAppService : EcCrudAppService<Lead, LeadDto, LeadCreateUpdateDto>, ILeadAppService
{
    public LeadAppService(IRepository<Lead, Guid> repository) : base(repository, "Leads") { }

    protected override async Task ValidateAsync(Lead entity, LeadCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Stage)) entity.Stage = "New";
        if (!EnglishCenterConsts.LeadStages.Contains(entity.Stage))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Stage", entity.Stage);
        var source = LeadRules.NormalizeSource(entity.Source);
        if (source == null)
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Source", entity.Source);
        entity.Source = source;
        entity.NormalizedPhone = LeadRules.NormalizePhone(entity.Phone);
        var duplicate = await FindDuplicateAsync(entity.NormalizedPhone, entity.Id);
        if (duplicate != null)
            throw new BusinessException(EnglishCenterErrorCodes.DuplicateLeadPhone)
                .WithData("ExistingLeadId", duplicate.Id.ToString())
                .WithData("ExistingLeadName", duplicate.FullName)
                .WithData("ExistingStage", duplicate.Stage);
    }

    /// <summary>Lead khác cùng SĐT chuẩn hoá, Stage != Lost. Lead cũ chưa có
    /// NormalizedPhone (trước migration B5) được so qua Phone chuẩn hoá tại chỗ.</summary>
    private async Task<Lead?> FindDuplicateAsync(string normalizedPhone, Guid? excludeLeadId)
    {
        if (string.IsNullOrEmpty(normalizedPhone)) return null;
        var candidates = await Repository.GetListAsync(x =>
            x.Stage != "Lost" &&
            (x.NormalizedPhone == normalizedPhone || x.NormalizedPhone == null || x.NormalizedPhone == ""));
        return candidates.FirstOrDefault(x =>
            x.Id != excludeLeadId &&
            (x.NormalizedPhone == normalizedPhone
             || LeadRules.NormalizePhone(x.Phone) == normalizedPhone));
    }

    protected override async Task EnrichAsync(List<LeadDto> dtos)
    {
        var branches = await Repo<BranchProfile>().GetListAsync();
        var assigneeIds = dtos.Where(x => x.AssignedToUserId.HasValue)
            .Select(x => x.AssignedToUserId!.Value).Distinct().ToList();
        var users = assigneeIds.Count == 0
            ? new List<IdentityUser>()
            : await Repo<IdentityUser>().GetListAsync(x => assigneeIds.Contains(x.Id));
        var names = users.ToDictionary(x => x.Id,
            x => string.IsNullOrWhiteSpace($"{x.Surname} {x.Name}".Trim()) ? x.UserName : $"{x.Surname} {x.Name}".Trim());
        var now = DateTime.UtcNow;
        foreach (var dto in dtos)
        {
            dto.BranchName = branches.FirstOrDefault(x => x.Id == dto.BranchId)?.Name;
            dto.AssignedToUserName = dto.AssignedToUserId.HasValue
                ? names.GetValueOrDefault(dto.AssignedToUserId.Value) : null;
            FillSla(dto, now);
        }
    }

    internal static void FillSla(LeadDto dto, DateTime nowUtc)
    {
        if (string.IsNullOrEmpty(dto.NormalizedPhone))
            dto.NormalizedPhone = LeadRules.NormalizePhone(dto.Phone);
        dto.SlaDueAt = LeadRules.SlaDueAt(dto.CreationTime);
        dto.SlaStatus = LeadRules.SlaStatus(dto.CreationTime, dto.FirstContactedAt, dto.Stage, nowUtc);
    }

    private async Task<LeadDto> ToDtoAsync(Lead lead)
    {
        var dto = EcMap.Map<LeadDto>(lead);
        await EnrichAsync([dto]);
        return dto;
    }

    public async Task<LeadDto> MoveStageAsync(Guid id, MoveStageDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Leads.Edit);
        if (!EnglishCenterConsts.LeadStages.Contains(input.Stage))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Stage", input.Stage);
        var lead = await Repository.GetAsync(id);
        lead.Stage = input.Stage;
        if (!string.IsNullOrWhiteSpace(input.Note)) lead.Note = input.Note;
        if (input.Stage == "Lost" && !string.IsNullOrWhiteSpace(input.Note)) lead.LostReason = input.Note;
        await Repository.UpdateAsync(lead, autoSave: true);
        return await ToDtoAsync(lead);
    }

    public async Task<LeadDto> LogContactAsync(Guid id, LogLeadContactDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Leads.Edit);
        var lead = await Repository.GetAsync(id);
        var now = DateTime.UtcNow;
        lead.ContactAttempts++;
        lead.FirstContactedAt ??= now;
        lead.LastContactedAt = now;
        if (input.ClearNextFollowUp) lead.NextFollowUpAt = null;
        else if (input.NextFollowUpAt.HasValue) lead.NextFollowUpAt = input.NextFollowUpAt;
        if (!string.IsNullOrWhiteSpace(input.Note))
        {
            lead.FollowUpNote = input.Note.Trim().Length > 2000
                ? input.Note.Trim()[..2000] : input.Note.Trim();
            // Note gốc không bị ghi đè: nối dòng nhật ký (giờ VN = UTC+7).
            lead.Note = LeadRules.AppendContactNote(lead.Note, input.Channel, input.Note, now.AddHours(7));
        }
        if (lead.Stage == "New") lead.Stage = "Contacted";
        await Repository.UpdateAsync(lead, autoSave: true);
        return await ToDtoAsync(lead);
    }

    public async Task<ListResultDto<LeadDto>> GetFollowUpsAsync(GetLeadFollowUpsInput input)
    {
        await CheckAsync(EnglishCenterPermissions.Leads.Default);
        var now = DateTime.UtcNow;
        var leads = await Repository.GetListAsync(x =>
            x.Stage != "Lost" && x.Stage != "Enrolled" &&
            (!input.BranchId.HasValue || x.BranchId == input.BranchId) &&
            (!input.MineOnly || x.AssignedToUserId == CurrentUser.Id));
        var matched = leads
            .Where(x => LeadRules.IsFollowUpMatch(input.Filter, x.Stage, x.CreationTime,
                x.FirstContactedAt, x.NextFollowUpAt, now))
            .OrderBy(x => LeadRules.FollowUpSortKey(x.CreationTime, x.FirstContactedAt, x.NextFollowUpAt))
            .ToList();
        var dtos = matched.Select(EcMap.Map<LeadDto>).ToList();
        await EnrichAsync(dtos);
        return new ListResultDto<LeadDto>(dtos);
    }

    public async Task<LeadConversionReportDto> GetConversionReportAsync(GetLeadConversionReportInput input)
    {
        await CheckAsync(EnglishCenterPermissions.Leads.Default);
        var leads = await Repository.GetListAsync(x =>
            (!input.BranchId.HasValue || x.BranchId == input.BranchId) &&
            (!input.FromDate.HasValue || x.CreationTime >= input.FromDate) &&
            (!input.ToDate.HasValue || x.CreationTime <= input.ToDate));
        var items = leads.Select(x => new LeadConversionInput
        {
            Source = x.Source,
            AssignedToUserId = x.AssignedToUserId,
            Stage = x.Stage,
            CreationTimeUtc = x.CreationTime,
            FirstContactedAtUtc = x.FirstContactedAt
        }).ToList();
        var now = DateTime.UtcNow;

        var bySource = LeadRules.AggregateConversion(items, x =>
        {
            var key = LeadRules.NormalizeSource(x.Source) ?? "Other";
            return (key, LeadRules.SourceLabelVi(key));
        }, now);

        // Tên tư vấn lấy từ IdentityUser (như báo cáo gia hạn B1).
        var assigneeIds = items.Where(x => x.AssignedToUserId.HasValue)
            .Select(x => x.AssignedToUserId!.Value).Distinct().ToList();
        var users = assigneeIds.Count == 0
            ? new List<IdentityUser>()
            : await Repo<IdentityUser>().GetListAsync(x => assigneeIds.Contains(x.Id));
        var names = users.ToDictionary(x => x.Id,
            x => string.IsNullOrWhiteSpace($"{x.Surname} {x.Name}".Trim()) ? x.UserName : $"{x.Surname} {x.Name}".Trim());
        var byAssignee = LeadRules.AggregateConversion(items, x =>
            x.AssignedToUserId.HasValue
                ? (x.AssignedToUserId.Value.ToString(),
                   names.GetValueOrDefault(x.AssignedToUserId.Value,
                       x.AssignedToUserId.Value.ToString()[..8]))
                : ("Unassigned", "Chưa phân công"), now);

        static List<LeadConversionRowDto> Map(List<LeadConversionRow> rows) =>
            rows.Select(r => EcMap.Map<LeadConversionRowDto>(r)).ToList();
        return new LeadConversionReportDto { BySource = Map(bySource), ByAssignee = Map(byAssignee) };
    }

    public async Task<LeadDuplicateCheckDto> CheckDuplicateAsync(string phone)
    {
        await CheckAsync(EnglishCenterPermissions.Leads.Default);
        var normalized = LeadRules.NormalizePhone(phone);
        var duplicate = await FindDuplicateAsync(normalized, excludeLeadId: null);
        return new LeadDuplicateCheckDto
        {
            IsDuplicate = duplicate != null,
            NormalizedPhone = normalized,
            ExistingLeadId = duplicate?.Id,
            ExistingLeadName = duplicate?.FullName,
            ExistingStage = duplicate?.Stage
        };
    }

    public async Task<FunnelDto> GetFunnelAsync(EcListInput input)
    {
        var leads = await Repository.GetListAsync(x =>
            (!input.BranchId.HasValue || x.BranchId == input.BranchId) &&
            (!input.FromDate.HasValue || x.CreationTime >= input.FromDate) &&
            (!input.ToDate.HasValue || x.CreationTime <= input.ToDate));
        var stages = EnglishCenterConsts.LeadStages
            .Select(s => new FunnelStageDto { Stage = s, Count = leads.Count(x => x.Stage == s) }).ToList();
        return new FunnelDto
        {
            Stages = stages,
            TotalLeads = leads.Count,
            ConversionRate = leads.Count == 0 ? 0 : Math.Round(100.0 * leads.Count(x => x.Stage == "Enrolled") / leads.Count, 2)
        };
    }
}

public class AppointmentAppService : EcCrudAppService<Appointment, AppointmentDto, AppointmentCreateUpdateDto>, IAppointmentAppService
{
    public AppointmentAppService(IRepository<Appointment, Guid> repository) : base(repository, "Appointments") { }

    protected override async Task ValidateAsync(Appointment entity, AppointmentCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Status)) entity.Status = "Scheduled";
        if (entity.DurationMinutes <= 0) entity.DurationMinutes = 45;
        // Chống trùng lịch hẹn cùng giáo viên / cùng số điện thoại trong khung giờ.
        var start = entity.ScheduledAt;
        var end = start.AddMinutes(entity.DurationMinutes);
        var sameDay = await Repository.GetListAsync(x =>
            x.Id != entity.Id && x.Status == "Scheduled" &&
            x.ScheduledAt >= start.Date && x.ScheduledAt < start.Date.AddDays(1));
        foreach (var other in sameDay)
        {
            var otherEnd = other.ScheduledAt.AddMinutes(other.DurationMinutes);
            if (start < otherEnd && other.ScheduledAt < end &&
                ((entity.TeacherId.HasValue && other.TeacherId == entity.TeacherId) || other.Phone == entity.Phone))
            {
                throw new BusinessException(EnglishCenterErrorCodes.ScheduleConflict);
            }
        }
    }

    public async Task<StudentProfileDto> ConvertToStudentAsync(Guid id, ConvertDto input)
    {
        await CheckAsync("EnglishCenter.Appointments.Edit");
        await CheckAsync("EnglishCenter.Students.Create");
        var appointment = await Repository.GetAsync(id);
        if (appointment.ConvertedStudentId.HasValue)
        {
            var existing = await Repo<StudentProfile>().GetAsync(appointment.ConvertedStudentId.Value);
            return EcMap.Map<StudentProfileDto>(existing);
        }
        Lead? lead = appointment.LeadId.HasValue ? await Repo<Lead>().FindAsync(appointment.LeadId.Value) : null;
        var student = new StudentProfile(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = string.IsNullOrWhiteSpace(input.Code) ? NewCode("HV") : input.Code!,
            FullName = appointment.FullName,
            Phone = appointment.Phone,
            Email = lead?.Email,
            BranchId = input.BranchId ?? appointment.BranchId ?? lead?.BranchId,
            CefrLevel = input.CefrLevel,
            Status = "Trial",
            EnrollmentDate = Clock.Now,
            ConsentData = true
        };
        await Repo<StudentProfile>().InsertAsync(student, autoSave: true);
        appointment.ConvertedStudentId = student.Id;
        appointment.Status = "Completed";
        await Repository.UpdateAsync(appointment, autoSave: true);
        if (lead != null)
        {
            lead.ConvertedStudentId = student.Id;
            lead.Stage = "Enrolled";
            await Repo<Lead>().UpdateAsync(lead, autoSave: true);
        }
        return EcMap.Map<StudentProfileDto>(student);
    }
}

public class StudentProfileAppService : EcCrudAppService<StudentProfile, StudentProfileDto, StudentProfileCreateUpdateDto>, IStudentProfileAppService
{
    public StudentProfileAppService(IRepository<StudentProfile, Guid> repository) : base(repository, "Students") { }

    protected override async Task<IQueryable<StudentProfile>> ApplyScopeAsync(IQueryable<StudentProfile> query)
    {
        if (IsStudentOnly)
        {
            var mine = await MyStudentAsync();
            var myId = mine?.Id ?? Guid.Empty;
            query = query.Where(x => x.Id == myId);
        }
        else if (IsParentOnly)
        {
            var children = await ChildStudentIdsAsync();
            query = query.Where(x => children.Contains(x.Id));
        }
        return query;
    }

    protected override Task ValidateAsync(StudentProfile entity, StudentProfileCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("HV");
        if (string.IsNullOrWhiteSpace(entity.Status)) entity.Status = "Active";
        if (string.IsNullOrWhiteSpace(entity.CefrLevel)) entity.CefrLevel = "A1";
        return Task.CompletedTask;
    }

    protected override async Task EnrichAsync(List<StudentProfileDto> dtos)
    {
        var branches = await Repo<BranchProfile>().GetListAsync();
        foreach (var dto in dtos) dto.BranchName = branches.FirstOrDefault(x => x.Id == dto.BranchId)?.Name;
    }

    public async Task<StudentOverviewDto> GetOverviewAsync(Guid id)
    {
        var student = await GetAsync(id);
        var links = await Repo<StudentParent>().GetListAsync(x => x.StudentId == id);
        var parents = new List<ParentProfileDto>();
        foreach (var link in links)
        {
            var parent = await Repo<ParentProfile>().FindAsync(link.ParentId);
            if (parent != null) parents.Add(EcMap.Map<ParentProfileDto>(parent));
        }
        var enrollments = await Repo<ClassStudent>().GetListAsync(x => x.StudentId == id && x.Status == "Active");
        var classes = new List<ClassDto>();
        foreach (var enrollment in enrollments)
        {
            var cls = await Repo<ClassGroup>().FindAsync(enrollment.ClassId);
            if (cls != null) classes.Add(EcMap.Map<ClassDto>(cls));
        }
        var invoices = (await Repo<Invoice>().GetListAsync(x => x.StudentId == id))
            .Select(x => { var d = EcMap.Map<InvoiceDto>(x); d.RemainingAmount = x.Amount - x.Discount - x.PaidAmount; return d; }).ToList();
        var attendance = await Repo<Attendance>().GetListAsync(x => x.StudentId == id);
        var present = attendance.Count(x => x.Status is "Present" or "Late" or "Online");
        var absent = attendance.Count(x => x.Status.StartsWith("Absent"));
        var mastery = (await Repo<Mastery>().GetListAsync(x => x.StudentId == id)).Select(EcMap.Map<MasteryDto>).ToList();
        return new StudentOverviewDto
        {
            Student = student,
            Parents = parents,
            Classes = classes,
            Invoices = IsStaff || IsParentOnly ? invoices : invoices,
            AttendancePresent = present,
            AttendanceAbsent = absent,
            AttendanceRate = present + absent == 0 ? 0 : Math.Round(100.0 * present / (present + absent), 2),
            Mastery = mastery
        };
    }

    public async Task<StudentParentDto> LinkParentAsync(Guid id, LinkParentDto input)
    {
        await CheckAsync("EnglishCenter.Students.Edit");
        _ = await Repository.GetAsync(id);
        _ = await Repo<ParentProfile>().GetAsync(input.ParentId);
        var existing = await Repo<StudentParent>().FirstOrDefaultAsync(x => x.StudentId == id && x.ParentId == input.ParentId);
        if (existing != null) return EcMap.Map<StudentParentDto>(existing);
        var link = new StudentParent(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = id,
            ParentId = input.ParentId,
            Relationship = input.Relationship,
            IsPrimary = input.IsPrimary,
            CanViewFinance = input.CanViewFinance,
            CanViewReports = input.CanViewReports
        };
        await Repo<StudentParent>().InsertAsync(link, autoSave: true);
        return EcMap.Map<StudentParentDto>(link);
    }

    public async Task<ListResultDto<ParentProfileDto>> GetParentsAsync(Guid id)
    {
        var overview = await GetOverviewAsync(id);
        return new ListResultDto<ParentProfileDto>(overview.Parents);
    }
}

public partial class QuestionAppService : EcCrudAppService<Question, QuestionDto, QuestionCreateUpdateDto>, IQuestionAppService
{
    public QuestionAppService(IRepository<Question, Guid> repository) : base(repository, "Questions") { }

    protected override Task ValidateAsync(Question entity, QuestionCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.OptionsJson)) entity.OptionsJson = "[]";
        if (entity.Score <= 0) entity.Score = 1;
        if (isNew)
        {
            // B16: tạo mới qua CRUD/bulk luôn là Draft chờ duyệt
            // (seed mới là Approved); client không tự đặt được ReviewStatus.
            entity.ReviewStatus = Learning.QuestionReviewStatuses.Draft;
            entity.ReviewNote = null;
            entity.ReviewedAt = null;
            entity.ReviewedByUserId = null;
        }
        return Task.CompletedTask;
    }

    public async Task<ListResultDto<QuestionDto>> BulkCreateAsync(List<QuestionCreateUpdateDto> input)
    {
        await CheckAsync("EnglishCenter.Questions.Create");
        var created = new List<QuestionDto>();
        foreach (var item in input)
        {
            created.Add(await CreateAsync(item));
        }
        return new ListResultDto<QuestionDto>(created);
    }

    public async Task<QuestionDto> GetPreviewAsync(Guid id)
    {
        var dto = await GetAsync(id);
        dto.CorrectAnswer = string.Empty; // preview cho học viên không lộ đáp án
        return dto;
    }
}
