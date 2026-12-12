using System.Linq.Dynamic.Core;
using System.Reflection;
using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Permissions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Entities;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

public static class EcMap
{
    public static TDest Map<TDest>(object source) where TDest : new()
    {
        var dest = new TDest();
        Copy(source, dest);
        return dest;
    }

    public static void Copy(object source, object dest)
    {
        var destProps = dest.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Where(p => p.CanWrite).ToDictionary(p => p.Name);
        foreach (var prop in source.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance))
        {
            if (!prop.CanRead || !destProps.TryGetValue(prop.Name, out var target)) continue;
            if (prop.Name is "TenantId" or "ExtraProperties" or "ConcurrencyStamp") continue;
            var value = prop.GetValue(source);
            if (value == null)
            {
                if (Nullable.GetUnderlyingType(target.PropertyType) != null || !target.PropertyType.IsValueType)
                    target.SetValue(dest, null);
                continue;
            }
            if (target.PropertyType.IsAssignableFrom(prop.PropertyType))
                target.SetValue(dest, value);
        }
    }
}

public abstract class EcAppServiceBase : ApplicationService
{
    protected IRepository<T, Guid> Repo<T>() where T : class, IEntity<Guid>
        => LazyServiceProvider.LazyGetRequiredService<IRepository<T, Guid>>();

    protected string[] MyRoles => CurrentUser.Roles ?? [];
    protected bool IsStaff => MyRoles.Any(r => EnglishCenterRoles.Staff.Contains(r) || r == "admin");
    protected bool IsStudentOnly => !IsStaff && MyRoles.Contains(EnglishCenterRoles.Student);
    protected bool IsParentOnly => !IsStaff && MyRoles.Contains(EnglishCenterRoles.Parent);

    protected async Task CheckAsync(string permission) => await AuthorizationService.CheckAsync(permission);

    protected static string NewCode(string prefix)
        => $"{prefix}-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

    protected async Task<StudentProfile?> MyStudentAsync()
    {
        if (CurrentUser.Id == null) return null;
        var q = await Repo<StudentProfile>().GetQueryableAsync();
        return await AsyncExecuter.FirstOrDefaultAsync(q.Where(x => x.UserId == CurrentUser.Id));
    }

    protected async Task<ParentProfile?> MyParentAsync()
    {
        if (CurrentUser.Id == null) return null;
        var q = await Repo<ParentProfile>().GetQueryableAsync();
        return await AsyncExecuter.FirstOrDefaultAsync(q.Where(x => x.UserId == CurrentUser.Id));
    }

    protected async Task<TeacherProfile?> MyTeacherAsync()
    {
        if (CurrentUser.Id == null) return null;
        var q = await Repo<TeacherProfile>().GetQueryableAsync();
        return await AsyncExecuter.FirstOrDefaultAsync(q.Where(x => x.UserId == CurrentUser.Id));
    }

    protected async Task<List<Guid>> ChildStudentIdsAsync()
    {
        var parent = await MyParentAsync();
        if (parent == null) return [];
        var links = await Repo<StudentParent>().GetListAsync(x => x.ParentId == parent.Id);
        return links.Select(x => x.StudentId).ToList();
    }

    protected async Task<Guid> ResolveStudentIdAsync(Guid? studentId)
    {
        if (studentId.HasValue && IsStaff) return studentId.Value;
        if (studentId.HasValue && !IsStudentOnly && !IsParentOnly) return studentId.Value;
        var mine = await MyStudentAsync();
        if (mine != null) return mine.Id;
        if (studentId.HasValue)
        {
            var children = await ChildStudentIdsAsync();
            if (children.Contains(studentId.Value)) return studentId.Value;
        }
        throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
    }

    protected bool IsAdminUser => MyRoles.Any(r => string.Equals(r, "admin", StringComparison.OrdinalIgnoreCase));

    protected async Task<bool> HasGrantedAsync(string permission)
        => IsAdminUser || await AuthorizationService.IsGrantedAsync(permission);

    /// <summary>
    /// Phạm vi học viên portal (B9): học viên = chính mình, phụ huynh = các con,
    /// user mang cả hai role thì hợp hai phạm vi. Rỗng nếu không có mapping.
    /// </summary>
    protected async Task<List<Guid>> MyPortalStudentIdsAsync()
    {
        var ids = new List<Guid>();
        if (MyRoles.Contains(EnglishCenterRoles.Student))
        {
            var mine = await MyStudentAsync();
            if (mine != null) ids.Add(mine.Id);
        }
        if (MyRoles.Contains(EnglishCenterRoles.Parent))
            ids.AddRange(await ChildStudentIdsAsync());
        return ids.Distinct().ToList();
    }

    /// <summary>Settings: DB (EcSetting) ghi đè appsettings EnglishCenter:*; secret không trả ra client.</summary>
    protected async Task<Dictionary<string, string?>> GetSettingsAsync()
    {
        var result = new Dictionary<string, string?>();
        var configuration = LazyServiceProvider.LazyGetRequiredService<IConfiguration>();
        foreach (var section in configuration.GetSection("EnglishCenter").GetChildren())
        {
            Flatten(section, section.Key, result);
        }
        var dbSettings = await Repo<EcSetting>().GetListAsync();
        foreach (var setting in dbSettings)
        {
            result[setting.Key] = setting.Value;
        }
        return result;
    }

    private static void Flatten(IConfigurationSection section, string prefix, Dictionary<string, string?> result)
    {
        if (section.Value != null) result[prefix] = section.Value;
        foreach (var child in section.GetChildren())
        {
            Flatten(child, $"{prefix}:{child.Key}", result);
        }
    }

    protected static string? Setting(IReadOnlyDictionary<string, string?> settings, string key)
        => settings.TryGetValue(key, out var value) && !string.IsNullOrWhiteSpace(value) ? value : null;

    /// <summary>Xác nhận thanh toán: cập nhật hóa đơn, cộng buổi học, phiếu thu, sổ quỹ, kích hoạt hội viên.</summary>
    protected async Task ConfirmPaymentCoreAsync(Payment payment, string? transactionRef = null, string? note = null)
    {
        if (payment.Status == "Confirmed") return;
        if (payment.Status is "Failed" or "Refunded")
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState);
        payment.Status = "Confirmed";
        payment.PaidAt ??= Clock.Now;
        payment.ConfirmedByUserId = CurrentUser.Id;
        if (!string.IsNullOrWhiteSpace(transactionRef)) payment.TransactionRef = transactionRef;
        if (!string.IsNullOrWhiteSpace(note)) payment.Note = note;
        await Repo<Payment>().UpdateAsync(payment, autoSave: true);

        Invoice? invoice = null;
        if (payment.InvoiceId.HasValue)
        {
            invoice = await Repo<Invoice>().FindAsync(payment.InvoiceId.Value);
            if (invoice != null)
            {
                var firstConfirmation = invoice.PaidAmount <= 0;
                invoice.PaidAmount += payment.Amount;
                invoice.Status = InvoiceStatusOf(invoice);
                await Repo<Invoice>().UpdateAsync(invoice, autoSave: true);

                if (firstConfirmation && invoice.TuitionPackageId.HasValue)
                {
                    var package = await Repo<TuitionPackage>().FindAsync(invoice.TuitionPackageId.Value);
                    var student = await Repo<StudentProfile>().FindAsync(invoice.StudentId);
                    if (package != null && student != null && package.SessionCount > 0)
                    {
                        student.RemainingSessions += package.SessionCount;
                        student.TotalSessions += package.SessionCount;
                        if (student.Status is "New" or "Trial") student.Status = "Active";
                        await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
                    }
                }
            }
        }

        var membershipId = payment.MembershipId ?? invoice?.MembershipId;
        if (membershipId.HasValue)
        {
            var membership = await Repo<Membership>().FindAsync(membershipId.Value);
            if (membership != null && membership.Status != "Active")
            {
                membership.Status = "Active";
                await Repo<Membership>().UpdateAsync(membership, autoSave: true);
                await ActivateLearnerMembershipAsync(membership);
            }
        }

        var receiptRepo = Repo<Receipt>();
        if (!await receiptRepo.AnyAsync(x => x.PaymentId == payment.Id))
        {
            await receiptRepo.InsertAsync(new Receipt(GuidGenerator.Create(), CurrentTenant.Id)
            {
                Code = NewCode("RCPT"),
                PaymentId = payment.Id,
                StudentId = payment.StudentId ?? invoice?.StudentId,
                Amount = payment.Amount,
                IssuedAt = Clock.Now,
                IssuedByUserId = CurrentUser.Id,
                Note = payment.Note
            }, autoSave: true);
        }

        var cashbookRepo = Repo<CashbookEntry>();
        if (!await cashbookRepo.AnyAsync(x => x.RelatedPaymentId == payment.Id))
        {
            await cashbookRepo.InsertAsync(new CashbookEntry(GuidGenerator.Create(), CurrentTenant.Id)
            {
                Date = Clock.Now,
                Type = "Income",
                Category = payment.Method == "VietQR" ? "VietQR" : "Tuition",
                Amount = payment.Amount,
                Description = $"Thu tiền {payment.Code}" + (invoice != null ? $" hóa đơn {invoice.Code}" : ""),
                BranchId = invoice?.BranchId,
                RelatedPaymentId = payment.Id
            }, autoSave: true);
        }
    }


    /// <summary>
    /// Sau khi hội viên thanh toán thành công: kích hoạt LearnerMembership
    /// (quyền lợi gamification) cho học viên chính và thành viên gia đình.
    /// Idempotent theo SourceOrderId = Membership.Id.
    /// </summary>
    protected async Task ActivateLearnerMembershipAsync(Membership membership)
    {
        var studentIds = new List<Guid>();
        if (membership.StudentId.HasValue) studentIds.Add(membership.StudentId.Value);
        if (!string.IsNullOrWhiteSpace(membership.MemberStudentIdsJson))
        {
            try
            {
                var members = System.Text.Json.JsonSerializer.Deserialize<List<Guid>>(membership.MemberStudentIdsJson) ?? [];
                studentIds.AddRange(members);
            }
            catch { /* JSON thành viên không hợp lệ thì chỉ kích hoạt học viên chính */ }
        }
        var durationDays = Math.Max(1, (membership.EndDate.Date - membership.StartDate.Date).Days);
        var gamification = LazyServiceProvider.LazyGetRequiredService<IGamificationAppService>();
        foreach (var studentId in studentIds.Distinct())
        {
            var student = await Repo<StudentProfile>().FindAsync(studentId);
            if (student?.UserId == null) continue;
            var already = await Repo<LearnerMembership>().AnyAsync(x =>
                x.UserId == student.UserId.Value && x.SourceOrderId == membership.Id.ToString());
            if (already) continue;
            await gamification.ActivateMembershipAsync(new ActivateMembershipInputDto
            {
                UserId = student.UserId.Value,
                Type = string.Equals(membership.Type, "Family", StringComparison.OrdinalIgnoreCase)
                    ? MembershipType.Family : MembershipType.Personal,
                DurationDays = durationDays,
                SourceOrderId = membership.Id.ToString()
            });
        }
    }

    protected string InvoiceStatusOf(Invoice invoice)
    {
        var net = invoice.Amount - invoice.Discount;
        if (invoice.PaidAmount >= net) return "Paid";
        if (invoice.PaidAmount > 0) return invoice.DueDate < Clock.Now ? "Overdue" : "Partial";
        return invoice.DueDate < Clock.Now ? "Overdue" : "Unpaid";
    }

    protected async Task CheckSessionConflictAsync(Guid teacherId, Guid? roomId, DateTime date, int start, int end, Guid? excludeSessionId = null)
    {
        var day = date.Date;
        var sessions = await Repo<ClassSession>().GetListAsync(x =>
            x.Date >= day && x.Date < day.AddDays(1) && x.Status != "Cancelled" &&
            x.StartMinutes < end && start < x.EndMinutes);
        foreach (var s in sessions)
        {
            if (excludeSessionId.HasValue && s.Id == excludeSessionId.Value) continue;
            if (s.TeacherId == teacherId || (roomId.HasValue && s.RoomId == roomId.Value))
            {
                throw new BusinessException(EnglishCenterErrorCodes.ScheduleConflict)
                    .WithData("Date", day.ToString("yyyy-MM-dd"))
                    .WithData("ConflictSessionId", s.Id.ToString());
            }
        }
    }

    protected static int DayNumber(DateTime date) => ((int)date.DayOfWeek + 6) % 7 + 1; // 1=Thứ 2 .. 7=Chủ nhật
    protected static HashSet<int> ParseDays(string? days)
        => (days ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => int.TryParse(x, out var n) ? n : 0).Where(n => n is >= 1 and <= 7).ToHashSet();
}

public abstract class EcCrudAppService<TEntity, TDto, TCreateUpdateDto> : EcAppServiceBase, IEcCrudAppService<TDto, TCreateUpdateDto>
    where TEntity : EcEntity
    where TDto : AuditedEntityDto<Guid>, new()
    where TCreateUpdateDto : class
{
    protected IRepository<TEntity, Guid> Repository { get; }
    protected string Feature { get; }

    protected EcCrudAppService(IRepository<TEntity, Guid> repository, string feature)
    {
        Repository = repository;
        Feature = feature;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    protected virtual Task ValidateAsync(TEntity entity, TCreateUpdateDto input, bool isNew) => Task.CompletedTask;
    protected virtual Task AfterSaveAsync(TEntity entity, bool isNew) => Task.CompletedTask;
    protected virtual Task EnrichAsync(List<TDto> dtos) => Task.CompletedTask;

    protected virtual async Task<IQueryable<TEntity>> ApplyScopeAsync(IQueryable<TEntity> query)
    {
        var studentIdProp = typeof(TEntity).GetProperty("StudentId");
        if (IsStudentOnly && studentIdProp != null)
        {
            var mine = await MyStudentAsync();
            var myId = mine?.Id ?? Guid.Empty;
            query = query.Where("StudentId == @0", myId);
        }
        else if (IsParentOnly && studentIdProp != null)
        {
            var children = await ChildStudentIdsAsync();
            query = children.Count == 0
                ? query.Where(x => false)
                : query.Where(string.Join(" || ", children.Select((_, i) => $"StudentId == @{i}")),
                    children.Cast<object>().ToArray());
        }
        return query;
    }

    public virtual async Task<PagedResultDto<TDto>> GetListAsync(EcListInput input)
    {
        var query = await Repository.GetQueryableAsync();
        query = await ApplyScopeAsync(query);
        query = ApplyFilters(query, input);
        var total = await AsyncExecuter.CountAsync(query);
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        List<TEntity> items;
        try
        {
            items = await AsyncExecuter.ToListAsync(
                query.OrderBy(string.IsNullOrWhiteSpace(input.Sorting) ? "CreationTime desc" : input.Sorting)
                     .Skip(input.SkipCount).Take(max));
        }
        catch
        {
            items = await AsyncExecuter.ToListAsync(
                query.OrderByDescending(x => x.CreationTime).Skip(input.SkipCount).Take(max));
        }
        var dtos = items.Select(x => EcMap.Map<TDto>(x)).ToList();
        await EnrichAsync(dtos);
        return new PagedResultDto<TDto>(total, dtos);
    }

    public virtual async Task<TDto> GetAsync(Guid id)
    {
        var entity = await Repository.GetAsync(id);
        var scoped = await ApplyScopeAsync(await Repository.GetQueryableAsync());
        if (!await AsyncExecuter.AnyAsync(scoped.Where(x => x.Id == id)) && (IsStudentOnly || IsParentOnly))
        {
            throw new EntityNotFoundException(typeof(TEntity), id);
        }
        var dto = EcMap.Map<TDto>(entity);
        await EnrichAsync([dto]);
        return dto;
    }

    public virtual async Task<TDto> CreateAsync(TCreateUpdateDto input)
    {
        await CheckAsync($"EnglishCenter.{Feature}.Create");
        var entity = (TEntity)Activator.CreateInstance(typeof(TEntity), GuidGenerator.Create(), CurrentTenant.Id)!;
        EcMap.Copy(input, entity);
        await ValidateAsync(entity, input, true);
        await Repository.InsertAsync(entity, autoSave: true);
        await AfterSaveAsync(entity, true);
        var dto = EcMap.Map<TDto>(entity);
        await EnrichAsync([dto]);
        return dto;
    }

    public virtual async Task<TDto> UpdateAsync(Guid id, TCreateUpdateDto input)
    {
        await CheckAsync($"EnglishCenter.{Feature}.Edit");
        var entity = await Repository.GetAsync(id);
        EcMap.Copy(input, entity);
        await ValidateAsync(entity, input, false);
        await Repository.UpdateAsync(entity, autoSave: true);
        await AfterSaveAsync(entity, false);
        var dto = EcMap.Map<TDto>(entity);
        await EnrichAsync([dto]);
        return dto;
    }

    public virtual async Task DeleteAsync(Guid id)
    {
        await CheckAsync($"EnglishCenter.{Feature}.Delete");
        await Repository.DeleteAsync(id, autoSave: true);
    }

    protected virtual IQueryable<TEntity> ApplyFilters(IQueryable<TEntity> query, EcListInput input)
    {
        void Eq(string prop, object? value)
        {
            if (value == null || typeof(TEntity).GetProperty(prop) == null) return;
            query = query.Where($"{prop} == @0", value);
        }
        Eq("BranchId", input.BranchId);
        Eq("StudentId", input.StudentId);
        Eq("TeacherId", input.TeacherId);
        Eq("ClassId", input.ClassId);
        Eq("CourseId", input.CourseId);
        Eq("SessionId", input.SessionId);
        Eq("ParentId", input.ParentId);
        Eq("LeadId", input.LeadId);
        Eq("InvoiceId", input.InvoiceId);
        Eq("HomeworkId", input.HomeworkId);
        Eq("UnitId", input.UnitId);
        Eq("ChapterId", input.ChapterId);
        Eq("StageId", input.StageId);
        Eq("Status", input.Status);
        Eq("Stage", input.Stage);
        Eq("CefrLevel", input.CefrLevel);
        Eq("Type", input.Type);
        var dateProp = new[] { "Date", "ScheduledAt", "StartDate", "DueAt", "DueDate", "CreationTime" }
            .FirstOrDefault(p => typeof(TEntity).GetProperty(p) != null);
        if (dateProp != null && input.FromDate.HasValue) query = query.Where($"{dateProp} >= @0", input.FromDate.Value);
        if (dateProp != null && input.ToDate.HasValue) query = query.Where($"{dateProp} <= @0", input.ToDate.Value);
        if (!string.IsNullOrWhiteSpace(input.Filter))
        {
            var textProps = new[] { "Name", "FullName", "Code", "Title", "Word", "Phone", "Email", "PlanName", "Content" }
                .Where(p => typeof(TEntity).GetProperty(p)?.PropertyType == typeof(string)).ToList();
            if (textProps.Count > 0)
            {
                var predicate = string.Join(" || ", textProps.Select(p => $"{p}.Contains(@0)"));
                query = query.Where(predicate, input.Filter);
            }
        }
        return query;
    }
}
