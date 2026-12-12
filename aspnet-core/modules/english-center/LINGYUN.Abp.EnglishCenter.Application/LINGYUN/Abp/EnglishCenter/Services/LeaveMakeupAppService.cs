using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.LeaveMakeup;
using LINGYUN.Abp.EnglishCenter.Permissions;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Nền dùng chung nghỉ phép + học bù (B9): phạm vi portal/nhân viên, enrich
/// DTO, upsert Attendance. Tái sử dụng LeaveRequest/MakeupCredit/ClassSession/
/// ClassGroup/ClassStudent/Attendance hiện có, không bảng/migration mới.
/// </summary>
public abstract class LeaveMakeupAppServiceBase : EcAppServiceBase
{
    protected LeaveMakeupAppServiceBase()
        => LocalizationResource = typeof(Localization.EnglishCenterResource);

    protected DateTime VnNow => LeaveMakeupRules.VietnamNow(Clock.Now);
    protected DateTime VnToday => VnNow.Date;

    protected static BusinessException InvalidLeave(string reason)
        => new BusinessException(EnglishCenterErrorCodes.LeaveRequestInvalid).WithData("Reason", reason);

    protected static BusinessException InvalidMakeup(string reason)
        => new BusinessException(EnglishCenterErrorCodes.MakeupCreditInvalid).WithData("Reason", reason);

    protected static BusinessException SlotUnavailable(string reason)
        => new BusinessException(EnglishCenterErrorCodes.MakeupSlotUnavailable).WithData("Reason", reason);

    /// <summary>Nhân viên xem tất cả đơn nghỉ: admin hoặc staff có Attendance.Default
    /// (học viên/phụ huynh cũng có Attendance.Default nên bắt buộc kèm role staff).</summary>
    protected async Task<bool> IsAttendanceStaffAsync()
        => IsAdminUser || (IsStaff && await HasGrantedAsync(EnglishCenterPermissions.Attendance.Default));

    /// <summary>Nhân viên xem/đặt học bù hộ: admin hoặc staff có Attendance/MakeupCredits.</summary>
    protected async Task<bool> IsMakeupStaffAsync()
        => IsAdminUser || (IsStaff && (await HasGrantedAsync(EnglishCenterPermissions.Attendance.Default)
                                       || await HasGrantedAsync(EnglishCenterPermissions.MakeupCredits.Default)));

    /// <summary>
    /// Phạm vi đơn nghỉ: (true, []) = nhân viên xem tất cả; (false, ids) =
    /// học viên/phụ huynh chỉ các học viên của mình. Ngoài hai nhóm → 403.
    /// </summary>
    protected async Task<(bool StaffAll, List<Guid> StudentIds)> LeaveScopeAsync()
    {
        if (await IsAttendanceStaffAsync()) return (true, []);
        await CheckAsync(EnglishCenterPermissions.ParentPortal.Default);
        return (false, await MyPortalStudentIdsAsync());
    }

    protected async Task<(bool StaffAll, List<Guid> StudentIds)> MakeupScopeAsync()
    {
        if (await IsMakeupStaffAsync()) return (true, []);
        await CheckAsync(EnglishCenterPermissions.ParentPortal.Default);
        return (false, await MyPortalStudentIdsAsync());
    }

    protected static void EnsureInScope((bool StaffAll, List<Guid> StudentIds) scope, Guid studentId)
    {
        if (!scope.StaffAll && !scope.StudentIds.Contains(studentId))
            throw new AbpAuthorizationException();
    }

    protected async Task<List<LeaveRequestDto>> EnrichLeaveAsync(List<LeaveRequest> requests)
    {
        var studentIds = requests.Select(x => x.StudentId).Distinct().ToList();
        var sessionIds = requests.Where(x => x.SessionId.HasValue)
            .Select(x => x.SessionId!.Value).Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => studentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var sessions = sessionIds.Count == 0
            ? new Dictionary<Guid, ClassSession>()
            : (await Repo<ClassSession>().GetListAsync(x => sessionIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var classIds = sessions.Values.Select(x => x.ClassId).Distinct().ToList();
        var classes = classIds.Count == 0
            ? new Dictionary<Guid, ClassGroup>()
            : (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id))).ToDictionary(x => x.Id);

        return requests.Select(request =>
        {
            var dto = EcMap.Map<LeaveRequestDto>(request);
            dto.StudentName = students.GetValueOrDefault(request.StudentId)?.FullName;
            if (request.SessionId.HasValue && sessions.TryGetValue(request.SessionId.Value, out var session))
            {
                dto.SessionDate = session.Date;
                dto.SessionTopic = session.Topic;
                dto.ClassName = classes.GetValueOrDefault(session.ClassId)?.Name;
            }
            return dto;
        }).ToList();
    }

    protected async Task<List<MakeupCreditDto>> EnrichCreditsAsync(List<MakeupCredit> credits)
    {
        var studentIds = credits.Select(x => x.StudentId).Distinct().ToList();
        var sessionIds = credits.SelectMany(x => new[] { x.SourceSessionId, x.UsedSessionId })
            .Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => studentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var sessions = sessionIds.Count == 0
            ? new Dictionary<Guid, ClassSession>()
            : (await Repo<ClassSession>().GetListAsync(x => sessionIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var classIds = sessions.Values.Select(x => x.ClassId).Distinct().ToList();
        var classes = classIds.Count == 0
            ? new Dictionary<Guid, ClassGroup>()
            : (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var today = VnToday;

        return credits.Select(credit =>
        {
            var dto = EcMap.Map<MakeupCreditDto>(credit);
            dto.Status = LeaveMakeupRules.EffectiveCreditStatus(credit.Status, credit.ExpiresAt, today);
            dto.StudentName = students.GetValueOrDefault(credit.StudentId)?.FullName;
            if (credit.SourceSessionId.HasValue
                && sessions.TryGetValue(credit.SourceSessionId.Value, out var source))
            {
                dto.SourceSessionDate = source.Date;
                dto.SourceClassName = classes.GetValueOrDefault(source.ClassId)?.Name;
            }
            if (credit.UsedSessionId.HasValue
                && sessions.TryGetValue(credit.UsedSessionId.Value, out var used))
            {
                dto.UsedSessionDate = used.Date;
                dto.UsedSessionStartMinutes = used.StartMinutes;
                dto.UsedSessionEndMinutes = used.EndMinutes;
                dto.UsedClassName = classes.GetValueOrDefault(used.ClassId)?.Name;
            }
            return dto;
        }).ToList();
    }

    /// <summary>
    /// Tạo/cập nhật Attendance cho một buổi + học viên, không trừ buổi.
    /// Bản ghi cũ đã trừ buổi thì hoàn lại 1 buổi cho học viên (nhất quán
    /// AttendanceAppService.MarkAsync).
    /// </summary>
    protected async Task UpsertAttendanceAsync(Guid sessionId, Guid studentId, string status, string note)
    {
        var record = await Repo<Attendance>().FirstOrDefaultAsync(
            x => x.SessionId == sessionId && x.StudentId == studentId);
        if (record == null)
        {
            await Repo<Attendance>().InsertAsync(new Attendance(GuidGenerator.Create(), CurrentTenant.Id)
            {
                SessionId = sessionId,
                StudentId = studentId,
                Status = status,
                Note = note,
                MarkedByUserId = CurrentUser.Id,
                Deducted = false
            }, autoSave: true);
            return;
        }
        if (record.Deducted)
        {
            var student = await Repo<StudentProfile>().FindAsync(studentId);
            if (student != null)
            {
                student.RemainingSessions += 1;
                await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
            }
            record.Deducted = false;
        }
        record.Status = status;
        record.Note = note;
        record.MarkedByUserId = CurrentUser.Id;
        await Repo<Attendance>().UpdateAsync(record, autoSave: true);
    }

    /// <summary>
    /// Khóa học được học bù: khóa của lớp buổi nguồn nếu credit có buổi nguồn,
    /// ngược lại các khóa học viên đang enrolled (ClassStudent Active).
    /// </summary>
    protected async Task<List<Guid>> CourseIdsForCreditAsync(MakeupCredit credit)
    {
        if (credit.SourceSessionId.HasValue)
        {
            var source = await Repo<ClassSession>().FindAsync(credit.SourceSessionId.Value);
            var sourceClass = source == null
                ? null
                : await Repo<ClassGroup>().FindAsync(source.ClassId);
            if (sourceClass != null) return [sourceClass.CourseId];
        }
        var classIds = (await Repo<ClassStudent>().GetListAsync(
                x => x.StudentId == credit.StudentId && x.Status == "Active"))
            .Select(x => x.ClassId).Distinct().ToList();
        if (classIds.Count == 0) return [];
        return (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id)))
            .Select(x => x.CourseId).Distinct().ToList();
    }

    /// <summary>
    /// Các buổi học viên đã có lịch trong khoảng ngày: buổi của lớp đang
    /// enrolled (Active) + buổi học bù đã Booked. Dùng để loại trùng giờ.
    /// </summary>
    protected async Task<List<ClassSession>> ConflictSessionsAsync(
        Guid studentId, DateTime fromDate, DateTime toDateExclusive)
    {
        var enrolledClassIds = (await Repo<ClassStudent>().GetListAsync(
                x => x.StudentId == studentId && x.Status == "Active"))
            .Select(x => x.ClassId).Distinct().ToList();
        var conflicts = enrolledClassIds.Count == 0
            ? new List<ClassSession>()
            : await Repo<ClassSession>().GetListAsync(x =>
                enrolledClassIds.Contains(x.ClassId)
                && x.Date >= fromDate && x.Date < toDateExclusive
                && x.Status != "Cancelled");
        var bookedSessionIds = (await Repo<MakeupCredit>().GetListAsync(
                x => x.StudentId == studentId && x.Status == LeaveMakeupRules.CreditBooked
                     && x.UsedSessionId.HasValue))
            .Select(x => x.UsedSessionId!.Value).Distinct()
            .Where(id => conflicts.All(x => x.Id != id)).ToList();
        if (bookedSessionIds.Count > 0)
        {
            conflicts.AddRange(await Repo<ClassSession>().GetListAsync(x =>
                bookedSessionIds.Contains(x.Id)
                && x.Date >= fromDate && x.Date < toDateExclusive
                && x.Status != "Cancelled"));
        }
        return conflicts;
    }
}

/// <summary>
/// Đơn nghỉ phép (B9) trên ParentPortal: tạo/xem/hủy theo phạm vi portal,
/// duyệt chỉ nhân viên Attendance.Edit (phụ huynh/học viên không tự duyệt),
/// duyệt kèm buổi học thì cấp MakeupCredit + Attendance Excused.
/// </summary>
public partial class ParentPortalAppService
{
    public async Task<PagedResultDto<LeaveRequestDto>> GetLeaveRequestsAsync(LeaveRequestListInput input)
    {
        var scope = await LeaveScopeAsync();
        if (!LeaveMakeupRules.TryNormalizeLeaveStatus(input.Status, out var status))
            return new PagedResultDto<LeaveRequestDto>(0, []);

        var list = await Repo<LeaveRequest>().GetListAsync();
        if (!scope.StaffAll)
            list = list.Where(x => scope.StudentIds.Contains(x.StudentId)).ToList();
        if (input.StudentId.HasValue)
            list = list.Where(x => x.StudentId == input.StudentId.Value).ToList();
        if (status != null)
            list = list.Where(x => string.Equals(x.Status, status, StringComparison.OrdinalIgnoreCase)).ToList();

        var total = list.Count;
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var page = list.OrderByDescending(x => x.CreationTime)
            .Skip(Math.Max(0, input.SkipCount)).Take(max).ToList();
        return new PagedResultDto<LeaveRequestDto>(total, await EnrichLeaveAsync(page));
    }

    public async Task<LeaveRequestDto> CreateLeaveRequestAsync(CreateLeaveRequestDto input)
    {
        if (string.IsNullOrWhiteSpace(input.Reason))
            throw InvalidLeave("Vui lòng nhập lý do nghỉ phép.");

        Guid studentId;
        Guid? parentId;
        var staffCreate = IsAdminUser || (IsStaff
            && (await HasGrantedAsync(EnglishCenterPermissions.Attendance.Create)
                || await HasGrantedAsync(EnglishCenterPermissions.Attendance.Edit)));
        if (staffCreate)
        {
            if (input.StudentId == Guid.Empty)
                throw InvalidLeave("Vui lòng chọn học viên xin nghỉ phép.");
            studentId = input.StudentId;
            parentId = input.ParentId;
        }
        else
        {
            await CheckAsync(EnglishCenterPermissions.ParentPortal.Create);
            var scopeIds = await MyPortalStudentIdsAsync();
            if (scopeIds.Count == 0)
                throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
            if (input.StudentId == Guid.Empty)
            {
                if (scopeIds.Count > 1)
                    throw InvalidLeave("Vui lòng chọn học viên xin nghỉ phép.");
                studentId = scopeIds[0];
            }
            else
            {
                if (!scopeIds.Contains(input.StudentId))
                    throw new AbpAuthorizationException();
                studentId = input.StudentId;
            }
            parentId = (await MyParentAsync())?.Id;
        }

        if (await Repo<StudentProfile>().FindAsync(studentId) == null)
            throw InvalidLeave("Không tìm thấy học viên.");

        ClassSession? session = null;
        if (input.SessionId.HasValue)
        {
            session = await Repo<ClassSession>().FindAsync(input.SessionId.Value)
                      ?? throw InvalidLeave("Không tìm thấy buổi học xin nghỉ.");
            var enrolled = await Repo<ClassStudent>().AnyAsync(
                x => x.ClassId == session.ClassId && x.StudentId == studentId);
            if (!enrolled)
                throw InvalidLeave("Học viên không thuộc lớp của buổi học này.");
            var duplicate = (await Repo<LeaveRequest>().GetListAsync(x =>
                    x.StudentId == studentId && x.SessionId == session.Id))
                .Any(x => LeaveMakeupRules.BlocksDuplicateLeave(x.Status));
            if (duplicate)
                throw new BusinessException(EnglishCenterErrorCodes.LeaveRequestDuplicate);
        }

        var fromDate = input.FromDate is { } from && from != default
            ? from.Date
            : session?.Date.Date;
        var toDate = input.ToDate is { } to && to != default
            ? to.Date
            : fromDate;
        if (!fromDate.HasValue || !toDate.HasValue)
            throw InvalidLeave("Vui lòng chọn buổi học hoặc khoảng ngày nghỉ.");
        if (toDate.Value < fromDate.Value)
            throw InvalidLeave("Ngày kết thúc nghỉ không được trước ngày bắt đầu.");

        var request = new LeaveRequest(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = studentId,
            ParentId = parentId,
            SessionId = session?.Id,
            FromDate = fromDate.Value,
            ToDate = toDate.Value,
            Reason = input.Reason.Trim(),
            Status = LeaveMakeupRules.LeavePending
        };
        await Repo<LeaveRequest>().InsertAsync(request, autoSave: true);
        return (await EnrichLeaveAsync([request]))[0];
    }

    public async Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid id, ReviewLeaveRequestDto input)
    {
        // Chỉ nhân viên điểm danh duyệt; phụ huynh/học viên gọi sẽ 403 ở cả
        // controller ([Authorize(Attendance.Edit)]) lẫn kiểm tra này.
        await CheckAsync(EnglishCenterPermissions.Attendance.Edit);
        var status = LeaveMakeupRules.NormalizeReviewStatus(input.Status)
                     ?? (input.Approved.HasValue
                         ? input.Approved.Value
                             ? LeaveMakeupRules.LeaveApproved
                             : LeaveMakeupRules.LeaveRejected
                         : null)
                     ?? throw InvalidLeave("Kết quả duyệt phải là Approved hoặc Rejected.");

        var request = await Repo<LeaveRequest>().GetAsync(id);
        if (!LeaveMakeupRules.CanReviewOrCancel(request.Status))
            throw new BusinessException(EnglishCenterErrorCodes.LeaveRequestNotPending);

        if (status == LeaveMakeupRules.LeaveApproved && request.SessionId.HasValue)
        {
            var session = await Repo<ClassSession>().FindAsync(request.SessionId.Value)
                          ?? throw InvalidLeave("Buổi học của đơn nghỉ không còn tồn tại.");
            // Cấp credit học bù (chống cấp trùng cùng học viên + buổi nguồn).
            var creditExists = (await Repo<MakeupCredit>().GetListAsync(x =>
                    x.StudentId == request.StudentId && x.SourceSessionId == session.Id))
                .Any(x => LeaveMakeupRules.BlocksDuplicateCredit(x.Status));
            if (!creditExists)
            {
                await Repo<MakeupCredit>().InsertAsync(new MakeupCredit(GuidGenerator.Create(), CurrentTenant.Id)
                {
                    StudentId = request.StudentId,
                    SourceSessionId = session.Id,
                    Reason = "Nghỉ có phép: " + request.Reason,
                    Status = LeaveMakeupRules.CreditAvailable,
                    ExpiresAt = LeaveMakeupRules.CreditExpiresAt(session.Date)
                }, autoSave: true);
            }
            await UpsertAttendanceAsync(session.Id, request.StudentId,
                LeaveMakeupRules.AttendanceExcused, "Nghỉ có phép: " + request.Reason);
        }

        request.Status = status;
        request.ReviewedByUserId = CurrentUser.Id;
        var note = string.IsNullOrWhiteSpace(input.ReviewNote) ? input.Note : input.ReviewNote;
        request.ReviewNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        await Repo<LeaveRequest>().UpdateAsync(request, autoSave: true);
        return (await EnrichLeaveAsync([request]))[0];
    }

    public async Task<LeaveRequestDto> CancelLeaveRequestAsync(Guid id)
    {
        var request = await Repo<LeaveRequest>().GetAsync(id);
        var scope = await LeaveScopeAsync();
        if (!scope.StaffAll)
        {
            EnsureInScope(scope, request.StudentId);
        }
        else if (!IsAdminUser)
        {
            // Nhân viên hủy hộ cần quyền sửa điểm danh như duyệt đơn.
            await CheckAsync(EnglishCenterPermissions.Attendance.Edit);
        }
        if (!LeaveMakeupRules.CanReviewOrCancel(request.Status))
            throw new BusinessException(EnglishCenterErrorCodes.LeaveRequestNotPending);
        request.Status = LeaveMakeupRules.LeaveCancelled;
        await Repo<LeaveRequest>().UpdateAsync(request, autoSave: true);
        return (await EnrichLeaveAsync([request]))[0];
    }
}

/// <summary>
/// Học bù (B9): credit khả dụng, slot cùng khóa còn ghế không trùng lịch,
/// đặt/hủy đặt kèm Attendance Makeup/Cancelled.
/// </summary>
public class MakeupAppService : LeaveMakeupAppServiceBase, IMakeupAppService
{
    public async Task<ListResultDto<MakeupCreditDto>> GetCreditsAsync(Guid? studentId)
    {
        var scope = await MakeupScopeAsync();
        if (studentId.HasValue && !scope.StaffAll && !scope.StudentIds.Contains(studentId.Value))
            return new ListResultDto<MakeupCreditDto>([]);

        var list = await Repo<MakeupCredit>().GetListAsync();
        if (!scope.StaffAll)
            list = list.Where(x => scope.StudentIds.Contains(x.StudentId)).ToList();
        if (studentId.HasValue)
            list = list.Where(x => x.StudentId == studentId.Value).ToList();

        var today = VnToday;
        list = list
            .OrderByDescending(x => LeaveMakeupRules.IsCreditUsable(x.Status, x.ExpiresAt, today))
            .ThenBy(x => x.ExpiresAt ?? DateTime.MaxValue)
            .ThenByDescending(x => x.CreationTime)
            .ToList();
        return new ListResultDto<MakeupCreditDto>(await EnrichCreditsAsync(list));
    }

    public async Task<ListResultDto<MakeupSlotDto>> GetSlotsAsync(Guid creditId, int? days)
    {
        var credit = await GetUsableCreditAsync(creditId);
        var courseIds = await CourseIdsForCreditAsync(credit);
        if (courseIds.Count == 0) return new ListResultDto<MakeupSlotDto>([]);

        var vnNow = VnNow;
        var windowDays = LeaveMakeupRules.NormalizeSlotDays(days);
        var from = vnNow.Date;
        var to = from.AddDays(windowDays);

        var sessions = (await Repo<ClassSession>().GetListAsync(x => x.Date >= from && x.Date < to))
            .Where(x => LeaveMakeupRules.IsOpenSessionStatus(x.Status)
                        && LeaveMakeupRules.IsInSlotWindow(x.Date, x.StartMinutes, vnNow, windowDays))
            .ToList();
        if (sessions.Count == 0) return new ListResultDto<MakeupSlotDto>([]);

        var classIds = sessions.Select(x => x.ClassId).Distinct().ToList();
        var classes = (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        sessions = sessions.Where(x =>
            classes.TryGetValue(x.ClassId, out var cls)
            && courseIds.Contains(cls.CourseId)
            && !string.Equals(cls.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)).ToList();
        if (sessions.Count == 0) return new ListResultDto<MakeupSlotDto>([]);

        var candidateClassIds = sessions.Select(x => x.ClassId).Distinct().ToList();
        var activeCounts = (await Repo<ClassStudent>().GetListAsync(
                x => candidateClassIds.Contains(x.ClassId) && x.Status == "Active"))
            .GroupBy(x => x.ClassId).ToDictionary(g => g.Key, g => g.Count());
        var sessionIds = sessions.Select(x => x.Id).ToList();
        var bookedCounts = (await Repo<MakeupCredit>().GetListAsync(x =>
                x.Status == LeaveMakeupRules.CreditBooked
                && x.UsedSessionId.HasValue && sessionIds.Contains(x.UsedSessionId.Value)))
            .GroupBy(x => x.UsedSessionId!.Value).ToDictionary(g => g.Key, g => g.Count());
        var conflicts = await ConflictSessionsAsync(credit.StudentId, from, to);

        var slots = new List<(ClassSession Session, ClassGroup Class, int Remaining)>();
        foreach (var session in sessions)
        {
            var cls = classes[session.ClassId];
            var remaining = LeaveMakeupRules.RemainingSeats(cls.MaxStudents,
                activeCounts.GetValueOrDefault(cls.Id), bookedCounts.GetValueOrDefault(session.Id));
            if (remaining <= 0) continue;
            if (conflicts.Any(c => LeaveMakeupRules.ConflictsWith(
                    session.Date, session.StartMinutes, session.EndMinutes,
                    c.Date, c.StartMinutes, c.EndMinutes)))
                continue;
            slots.Add((session, cls, remaining));
        }

        var courseNames = (await Repo<Course>().GetListAsync(x => courseIds.Contains(x.Id)))
            .ToDictionary(x => x.Id, x => x.Name);
        var teacherIds = slots.Select(x => x.Session.TeacherId).Distinct().ToList();
        var teacherNames = teacherIds.Count == 0
            ? new Dictionary<Guid, string>()
            : (await Repo<TeacherProfile>().GetListAsync(x => teacherIds.Contains(x.Id)))
                .ToDictionary(x => x.Id, x => x.FullName);
        var roomIds = slots.Where(x => x.Session.RoomId.HasValue)
            .Select(x => x.Session.RoomId!.Value).Distinct().ToList();
        var roomNames = roomIds.Count == 0
            ? new Dictionary<Guid, string>()
            : (await Repo<Room>().GetListAsync(x => roomIds.Contains(x.Id)))
                .ToDictionary(x => x.Id, x => x.Name);

        var items = slots
            .OrderBy(x => x.Session.Date).ThenBy(x => x.Session.StartMinutes)
            .ThenBy(x => x.Class.Name)
            .Select(x => new MakeupSlotDto
            {
                SessionId = x.Session.Id,
                ClassId = x.Class.Id,
                ClassName = x.Class.Name,
                CourseName = courseNames.GetValueOrDefault(x.Class.CourseId),
                Date = x.Session.Date,
                StartMinutes = x.Session.StartMinutes,
                EndMinutes = x.Session.EndMinutes,
                TeacherName = teacherNames.GetValueOrDefault(x.Session.TeacherId),
                RoomName = x.Session.RoomId.HasValue
                    ? roomNames.GetValueOrDefault(x.Session.RoomId.Value)
                    : null,
                Topic = x.Session.Topic,
                RemainingSeats = x.Remaining,
                MaxStudents = x.Class.MaxStudents
            }).ToList();
        return new ListResultDto<MakeupSlotDto>(items);
    }

    public async Task<MakeupCreditDto> BookAsync(BookMakeupDto input)
    {
        var credit = await GetUsableCreditAsync(input.CreditId);
        var session = await Repo<ClassSession>().FindAsync(input.SessionId)
                      ?? throw SlotUnavailable("Không tìm thấy buổi học muốn đặt học bù.");
        await ValidateBookableAsync(credit, session);

        credit.Status = LeaveMakeupRules.CreditBooked;
        credit.UsedSessionId = session.Id;
        await Repo<MakeupCredit>().UpdateAsync(credit, autoSave: true);
        await UpsertAttendanceAsync(session.Id, credit.StudentId,
            LeaveMakeupRules.AttendanceMakeup, "Đặt học bù");
        return (await EnrichCreditsAsync([credit]))[0];
    }

    public async Task<MakeupCreditDto> CancelBookingAsync(Guid creditId)
    {
        var scope = await MakeupScopeAsync();
        var credit = await Repo<MakeupCredit>().GetAsync(creditId);
        EnsureInScope(scope, credit.StudentId);
        if (!string.Equals(credit.Status, LeaveMakeupRules.CreditBooked, StringComparison.OrdinalIgnoreCase)
            || !credit.UsedSessionId.HasValue)
            throw InvalidMakeup("Chỉ hủy được lượt học bù đang ở trạng thái đã đặt (Booked).");

        var session = await Repo<ClassSession>().FindAsync(credit.UsedSessionId.Value);
        if (session != null && !LeaveMakeupRules.IsFutureSession(session.Date, session.StartMinutes, VnNow))
            throw InvalidMakeup("Buổi học bù đã bắt đầu nên không hủy đặt được nữa.");

        if (session != null)
        {
            var attendance = await Repo<Attendance>().FirstOrDefaultAsync(
                x => x.SessionId == session.Id && x.StudentId == credit.StudentId);
            if (attendance != null
                && string.Equals(attendance.Status, LeaveMakeupRules.AttendanceMakeup, StringComparison.OrdinalIgnoreCase))
            {
                attendance.Status = LeaveMakeupRules.AttendanceCancelled;
                attendance.Note = "Hủy đặt học bù";
                attendance.Deducted = false;
                await Repo<Attendance>().UpdateAsync(attendance, autoSave: true);
            }
        }

        credit.Status = LeaveMakeupRules.CreditAvailable;
        credit.UsedSessionId = null;
        await Repo<MakeupCredit>().UpdateAsync(credit, autoSave: true);
        return (await EnrichCreditsAsync([credit]))[0];
    }

    /// <summary>Credit thuộc phạm vi người gọi và còn dùng được, ngược lại 403/BusinessException.</summary>
    private async Task<MakeupCredit> GetUsableCreditAsync(Guid creditId)
    {
        var scope = await MakeupScopeAsync();
        var credit = await Repo<MakeupCredit>().GetAsync(creditId);
        EnsureInScope(scope, credit.StudentId);
        if (!LeaveMakeupRules.IsCreditUsable(credit.Status, credit.ExpiresAt, VnToday))
            throw new BusinessException(EnglishCenterErrorCodes.MakeupCreditNotAvailable);
        return credit;
    }

    /// <summary>Kiểm tra lại toàn bộ điều kiện slot khi đặt (tương lai/khóa/trùng giờ/ghế).</summary>
    private async Task ValidateBookableAsync(MakeupCredit credit, ClassSession session)
    {
        if (!LeaveMakeupRules.IsOpenSessionStatus(session.Status))
            throw SlotUnavailable("Buổi học đã bị hủy hoặc đã hoàn thành.");
        if (!LeaveMakeupRules.IsFutureSession(session.Date, session.StartMinutes, VnNow))
            throw SlotUnavailable("Buổi học đã bắt đầu hoặc đã qua.");
        var cls = await Repo<ClassGroup>().FindAsync(session.ClassId)
                  ?? throw SlotUnavailable("Không tìm thấy lớp của buổi học.");
        if (string.Equals(cls.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            throw SlotUnavailable("Lớp của buổi học đã bị hủy.");
        var courseIds = await CourseIdsForCreditAsync(credit);
        if (!courseIds.Contains(cls.CourseId))
            throw SlotUnavailable("Buổi học không cùng khóa học với lượt học bù.");

        var conflicts = await ConflictSessionsAsync(
            credit.StudentId, session.Date.Date, session.Date.Date.AddDays(1));
        if (conflicts.Any(c => LeaveMakeupRules.ConflictsWith(
                session.Date, session.StartMinutes, session.EndMinutes,
                c.Date, c.StartMinutes, c.EndMinutes)))
            throw SlotUnavailable("Buổi học trùng giờ với lịch học hiện tại của học viên.");

        var activeCount = await Repo<ClassStudent>().CountAsync(
            x => x.ClassId == cls.Id && x.Status == "Active");
        var bookedCount = await Repo<MakeupCredit>().CountAsync(x =>
            x.Status == LeaveMakeupRules.CreditBooked && x.UsedSessionId == session.Id);
        if (!LeaveMakeupRules.HasSeat(cls.MaxStudents, activeCount, bookedCount))
            throw SlotUnavailable("Buổi học đã đủ sĩ số.");
    }
}
