using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.StudentRequests;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Entities;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Yêu cầu học viên (B4): hoàn phí / bảo lưu / chuyển lớp.
/// Tái sử dụng ClassStudent (Status/RemainingSessions), ClassGroup.MaxStudents,
/// Invoice/Payment/Receipt/CashbookEntry hiện có; duyệt là thực thi thật + audit.
/// Học viên/phụ huynh tự gửi/xem qua My* nhờ mapping portal sẵn có
/// (StudentProfile.UserId, ParentProfile.UserId + StudentParent).
/// </summary>
public class StudentChangeRequestAppService : EcAppServiceBase, IStudentChangeRequestAppService
{
    private readonly IRepository<StudentChangeRequest, Guid> _repository;

    public StudentChangeRequestAppService(IRepository<StudentChangeRequest, Guid> repository)
    {
        _repository = repository;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    public async Task<PagedResultDto<StudentChangeRequestDto>> GetListAsync(StudentChangeRequestListInput input)
    {
        await CheckAsync(EnglishCenterPermissions.StudentRequests.Default);
        var scopeIds = await PortalStudentIdsAsync();
        return await QueryListAsync(input, scopeIds);
    }

    public async Task<PagedResultDto<StudentChangeRequestDto>> GetMyListAsync(StudentChangeRequestListInput input)
    {
        var scopeIds = await PortalStudentIdsAsync();
        if (scopeIds == null)
        {
            // Không phải học viên/phụ huynh portal: /my không được lách quyền
            // quản trị — nhân viên xem toàn bộ vẫn cần StudentRequests.Default.
            await CheckAsync(EnglishCenterPermissions.StudentRequests.Default);
            if (!IsStaff)
                throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        }
        return await QueryListAsync(input, scopeIds);
    }

    public async Task<StudentChangeRequestDto> CreateAsync(CreateStudentChangeRequestDto input)
    {
        await CheckAsync(EnglishCenterPermissions.StudentRequests.Create);
        var studentId = input.StudentId;
        if (IsStudentOnly || IsParentOnly)
            studentId = await ResolveStudentIdAsync(studentId == Guid.Empty ? null : studentId);
        return await CreateCoreAsync(studentId, input);
    }

    public async Task<StudentChangeRequestDto> CreateMyAsync(CreateStudentChangeRequestDto input)
    {
        // Học viên/phụ huynh tự gửi theo mapping portal; người ngoài portal
        // (kể cả nhân viên) gọi /my vẫn phải có quyền Create như tạo thường.
        if (!IsStudentOnly && !IsParentOnly)
            await CheckAsync(EnglishCenterPermissions.StudentRequests.Create);
        var studentId = await ResolveMyStudentIdAsync(input.StudentId);
        return await CreateCoreAsync(studentId, input);
    }

    public async Task<StudentChangeRequestDto> ApproveAsync(Guid id, ApproveStudentChangeRequestDto input)
    {
        await CheckAsync(EnglishCenterPermissions.StudentRequests.Approve);
        var request = await _repository.GetAsync(id);
        EnsurePending(request);

        // Thực thi thật trước; lỗi thì yêu cầu vẫn Pending để xử lý lại.
        var executionNote = request.Type switch
        {
            StudentRequestRules.TypeTransfer => await ExecuteTransferAsync(request),
            StudentRequestRules.TypeReserve => await ExecuteReserveAsync(request),
            StudentRequestRules.TypeRefund => await ExecuteRefundAsync(request, input),
            _ => throw Invalid($"Loại yêu cầu '{request.Type}' không hỗ trợ duyệt.")
        };

        request.Status = StudentRequestRules.StatusApproved;
        request.ReviewedByUserId = CurrentUser.Id;
        request.ReviewNote = TrimOrNull(input.ReviewNote);
        request.ReviewedAt = Clock.Now;
        request.ExecutedAt = Clock.Now;
        request.ExecutionNote = executionNote;
        await _repository.UpdateAsync(request, autoSave: true);
        return await ToDtoAsync(request);
    }

    public async Task<StudentChangeRequestDto> RejectAsync(Guid id, RejectStudentChangeRequestDto input)
    {
        await CheckAsync(EnglishCenterPermissions.StudentRequests.Approve);
        var request = await _repository.GetAsync(id);
        EnsurePending(request);
        request.Status = StudentRequestRules.StatusRejected;
        request.ReviewedByUserId = CurrentUser.Id;
        request.ReviewNote = TrimOrNull(input.ReviewNote);
        request.ReviewedAt = Clock.Now;
        await _repository.UpdateAsync(request, autoSave: true);
        return await ToDtoAsync(request);
    }

    public async Task<StudentChangeRequestDto> CancelAsync(Guid id)
    {
        var request = await _repository.GetAsync(id);
        EnsurePending(request);
        var scopeIds = await PortalStudentIdsAsync();
        if (scopeIds == null || !scopeIds.Contains(request.StudentId))
            await CheckAsync(EnglishCenterPermissions.StudentRequests.Edit);
        request.Status = StudentRequestRules.StatusCancelled;
        request.ExecutionNote = "Đã hủy yêu cầu khi đang chờ duyệt.";
        await _repository.UpdateAsync(request, autoSave: true);
        return await ToDtoAsync(request);
    }

    // ---- Tạo yêu cầu ----

    private async Task<StudentChangeRequestDto> CreateCoreAsync(Guid studentId, CreateStudentChangeRequestDto input)
    {
        var student = await Repo<StudentProfile>().FindAsync(studentId)
            ?? throw Invalid("Không tìm thấy học viên.");
        var type = StudentRequestRules.NormalizeType(input.Type);
        var fromClassId = input.FromClassId;

        // Bảo lưu không chọn lớp: suy từ enrollment Active duy nhất.
        if (type == StudentRequestRules.TypeReserve && !fromClassId.HasValue)
        {
            var actives = await Repo<ClassStudent>().GetListAsync(x =>
                x.StudentId == studentId && x.Status == "Active");
            if (actives.Count == 1) fromClassId = actives[0].ClassId;
            else if (actives.Count > 1)
                throw Invalid("Học viên đang học nhiều lớp, vui lòng chọn lớp cần bảo lưu.");
        }

        var activeInFrom = fromClassId.HasValue && await Repo<ClassStudent>().AnyAsync(x =>
            x.StudentId == studentId && x.ClassId == fromClassId.Value && x.Status == "Active");
        Invoice? invoice = input.InvoiceId.HasValue
            ? await Repo<Invoice>().FindAsync(input.InvoiceId.Value)
            : null;

        var error = StudentRequestRules.ValidateCreate(
            input.Type, input.Reason, fromClassId, input.ToClassId, activeInFrom,
            input.InvoiceId, invoice?.StudentId == studentId,
            input.RequestedAmount, invoice?.PaidAmount ?? 0,
            input.EffectiveDate, input.ResumeDate);
        if (error != null) throw Invalid(error);

        if (input.ToClassId.HasValue && await Repo<ClassGroup>().FindAsync(input.ToClassId.Value) == null)
            throw Invalid("Không tìm thấy lớp muốn chuyển đến.");

        var pendings = await _repository.GetListAsync(x =>
            x.StudentId == studentId && x.Status == StudentRequestRules.StatusPending);
        if (pendings.Any(x => StudentRequestRules.IsDuplicatePending(
                x.Type, x.Status, x.FromClassId, type!, fromClassId)))
            throw new BusinessException(EnglishCenterErrorCodes.StudentRequestDuplicatePending);

        var request = new StudentChangeRequest(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = student.Id,
            Type = type!,
            Status = StudentRequestRules.StatusPending,
            Reason = input.Reason.Trim(),
            FromClassId = fromClassId,
            ToClassId = type == StudentRequestRules.TypeTransfer ? input.ToClassId : null,
            InvoiceId = type == StudentRequestRules.TypeRefund ? input.InvoiceId : null,
            RequestedAmount = type == StudentRequestRules.TypeRefund ? input.RequestedAmount : null,
            EffectiveDate = input.EffectiveDate,
            ResumeDate = type == StudentRequestRules.TypeReserve ? input.ResumeDate : null
        };
        await _repository.InsertAsync(request, autoSave: true);
        return await ToDtoAsync(request);
    }

    // ---- Thực thi khi duyệt ----

    private async Task<string> ExecuteTransferAsync(StudentChangeRequest request)
    {
        var fromEnrollment = await Repo<ClassStudent>().FirstOrDefaultAsync(x =>
            x.StudentId == request.StudentId && x.ClassId == request.FromClassId && x.Status == "Active")
            ?? throw Invalid("Học viên không còn học (Active) ở lớp hiện tại nên không chuyển lớp được.");
        var toClass = await Repo<ClassGroup>().FindAsync(request.ToClassId!.Value)
            ?? throw Invalid("Không tìm thấy lớp muốn chuyển đến.");
        var fromClass = await Repo<ClassGroup>().FindAsync(request.FromClassId!.Value);

        var existingTo = await Repo<ClassStudent>().FirstOrDefaultAsync(x =>
            x.StudentId == request.StudentId && x.ClassId == toClass.Id);
        if (existingTo?.Status == "Active")
            throw Invalid("Học viên đã đang học ở lớp đích.");

        var activeCount = await Repo<ClassStudent>().CountAsync(x =>
            x.ClassId == toClass.Id && x.Status == "Active");
        if (!StudentRequestRules.HasCapacity(toClass.MaxStudents, activeCount))
            throw new BusinessException(EnglishCenterErrorCodes.ClassFull);

        var remaining = fromEnrollment.RemainingSessions;
        fromEnrollment.Status = "Transferred";
        await Repo<ClassStudent>().UpdateAsync(fromEnrollment, autoSave: true);

        if (existingTo != null)
        {
            existingTo.Status = "Active";
            existingTo.RemainingSessions = remaining;
            existingTo.EnrolledAt = Clock.Now;
            await Repo<ClassStudent>().UpdateAsync(existingTo, autoSave: true);
        }
        else
        {
            await Repo<ClassStudent>().InsertAsync(new ClassStudent(GuidGenerator.Create(), CurrentTenant.Id)
            {
                ClassId = toClass.Id,
                StudentId = request.StudentId,
                EnrolledAt = Clock.Now,
                Status = "Active",
                RemainingSessions = remaining
            }, autoSave: true);
        }
        return $"Đã chuyển học viên từ lớp {fromClass?.Name ?? request.FromClassId.ToString()} " +
               $"sang lớp {toClass.Name}, mang theo {remaining} buổi còn lại.";
    }

    private async Task<string> ExecuteReserveAsync(StudentChangeRequest request)
    {
        var enrollment = await Repo<ClassStudent>().FirstOrDefaultAsync(x =>
            x.StudentId == request.StudentId && x.ClassId == request.FromClassId && x.Status == "Active")
            ?? throw Invalid("Học viên không còn học (Active) ở lớp đã chọn nên không bảo lưu được.");
        var cls = await Repo<ClassGroup>().FindAsync(request.FromClassId!.Value);
        enrollment.Status = "Reserved";
        await Repo<ClassStudent>().UpdateAsync(enrollment, autoSave: true);
        var resume = request.ResumeDate.HasValue
            ? $", dự kiến học lại ngày {request.ResumeDate.Value:dd/MM/yyyy}"
            : "";
        return $"Đã bảo lưu học viên ở lớp {cls?.Name ?? request.FromClassId.ToString()}, " +
               $"giữ nguyên {enrollment.RemainingSessions} buổi còn lại{resume}.";
    }

    private async Task<string> ExecuteRefundAsync(StudentChangeRequest request, ApproveStudentChangeRequestDto input)
    {
        var invoice = await Repo<Invoice>().FindAsync(request.InvoiceId!.Value)
            ?? throw Invalid("Không tìm thấy hóa đơn của yêu cầu hoàn phí.");
        var approved = input.ApprovedAmount ?? request.RequestedAmount;
        if (!StudentRequestRules.IsRefundAmountValid(approved, invoice.PaidAmount))
            throw Invalid("Số tiền duyệt hoàn phải lớn hơn 0 và không vượt số tiền đã thu của hóa đơn.");

        var amount = approved!.Value;
        var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("RF"),
            InvoiceId = invoice.Id,
            StudentId = request.StudentId,
            Amount = -amount,
            Method = "Refund",
            Status = "Refunded",
            PaidAt = Clock.Now,
            ConfirmedByUserId = CurrentUser.Id,
            Note = $"Hoàn phí theo yêu cầu: {request.Reason}"
        };
        await Repo<Payment>().InsertAsync(payment, autoSave: true);

        invoice.PaidAmount -= amount;
        invoice.Status = InvoiceStatusOf(invoice);
        await Repo<Invoice>().UpdateAsync(invoice, autoSave: true);

        await Repo<CashbookEntry>().InsertAsync(new CashbookEntry(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Date = Clock.Now,
            Type = "Expense",
            Category = "Refund",
            Amount = amount,
            Description = $"Chi hoàn phí {payment.Code} hóa đơn {invoice.Code}",
            BranchId = invoice.BranchId,
            RelatedPaymentId = payment.Id
        }, autoSave: true);

        request.ApprovedAmount = amount;
        return $"Đã hoàn {amount:N0} đ cho học viên (phiếu chi {payment.Code}), " +
               $"hóa đơn {invoice.Code} còn đã thu {invoice.PaidAmount:N0} đ, trạng thái {invoice.Status}.";
    }

    // ---- Truy vấn / mapping ----

    /// <summary>Ids học viên thuộc portal hiện tại; null nếu là nhân viên (không giới hạn).</summary>
    private async Task<List<Guid>?> PortalStudentIdsAsync()
    {
        if (IsStudentOnly)
        {
            var mine = await MyStudentAsync();
            return mine == null ? [] : [mine.Id];
        }
        if (IsParentOnly) return await ChildStudentIdsAsync();
        return null;
    }

    private async Task<Guid> ResolveMyStudentIdAsync(Guid requestedStudentId)
    {
        if (IsStudentOnly)
        {
            var mine = await MyStudentAsync()
                ?? throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
            return mine.Id;
        }
        if (IsParentOnly)
        {
            var children = await ChildStudentIdsAsync();
            if (requestedStudentId != Guid.Empty && children.Contains(requestedStudentId))
                return requestedStudentId;
            if (requestedStudentId == Guid.Empty && children.Count == 1)
                return children[0];
            throw Invalid("Vui lòng chọn học viên thuộc phụ huynh hiện tại.");
        }
        // Nhân viên gọi /my: vẫn phải chỉ rõ học viên như tạo thường.
        if (requestedStudentId == Guid.Empty)
            throw Invalid("Vui lòng chọn học viên.");
        return requestedStudentId;
    }

    private async Task<PagedResultDto<StudentChangeRequestDto>> QueryListAsync(
        StudentChangeRequestListInput input, List<Guid>? scopeIds)
    {
        var query = await _repository.GetQueryableAsync();
        if (scopeIds != null)
            query = query.Where(x => scopeIds.Contains(x.StudentId));
        if (input.StudentId.HasValue)
            query = query.Where(x => x.StudentId == input.StudentId.Value);
        if (!string.IsNullOrWhiteSpace(input.Status))
            query = query.Where(x => x.Status == input.Status);
        if (!string.IsNullOrWhiteSpace(input.Type))
        {
            var type = StudentRequestRules.NormalizeType(input.Type) ?? input.Type;
            query = query.Where(x => x.Type == type);
        }
        var total = await AsyncExecuter.CountAsync(query);
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var items = await AsyncExecuter.ToListAsync(
            query.OrderByDescending(x => x.CreationTime).Skip(input.SkipCount).Take(max));
        var dtos = new List<StudentChangeRequestDto>();
        foreach (var item in items) dtos.Add(await ToDtoAsync(item));
        return new PagedResultDto<StudentChangeRequestDto>(total, dtos);
    }

    private async Task<StudentChangeRequestDto> ToDtoAsync(StudentChangeRequest request)
    {
        var dto = EcMap.Map<StudentChangeRequestDto>(request);
        dto.StudentName = (await Repo<StudentProfile>().FindAsync(request.StudentId))?.FullName;
        if (request.FromClassId.HasValue)
            dto.FromClassName = (await Repo<ClassGroup>().FindAsync(request.FromClassId.Value))?.Name;
        if (request.ToClassId.HasValue)
            dto.ToClassName = (await Repo<ClassGroup>().FindAsync(request.ToClassId.Value))?.Name;
        if (request.InvoiceId.HasValue)
            dto.InvoiceCode = (await Repo<Invoice>().FindAsync(request.InvoiceId.Value))?.Code;
        return dto;
    }

    private static void EnsurePending(StudentChangeRequest request)
    {
        if (!StudentRequestRules.CanReview(request.Status))
            throw new BusinessException(EnglishCenterErrorCodes.StudentRequestNotPending);
    }

    private static BusinessException Invalid(string reason)
        => new BusinessException(EnglishCenterErrorCodes.StudentRequestInvalid).WithData("Reason", reason);

    private static string? TrimOrNull(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
