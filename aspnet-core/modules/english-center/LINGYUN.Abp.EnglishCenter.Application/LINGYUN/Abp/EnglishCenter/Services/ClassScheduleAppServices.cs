using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

public class ClassGroupAppService : EcCrudAppService<ClassGroup, ClassDto, ClassCreateUpdateDto>, IClassAppService
{
    public ClassGroupAppService(IRepository<ClassGroup, Guid> repository) : base(repository, "Classes") { }

    protected override async Task ValidateAsync(ClassGroup entity, ClassCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("LOP");
        if (string.IsNullOrWhiteSpace(entity.Status)) entity.Status = "Active";
        if (entity.EndMinutes <= entity.StartMinutes)
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Message", "Giờ kết thúc phải sau giờ bắt đầu.");
        // Chống trùng giáo viên/phòng với lớp khác cùng thứ, giao giờ, giao khoảng ngày.
        var days = ParseDays(entity.DaysOfWeek);
        var others = await Repository.GetListAsync(x => x.Id != entity.Id && x.Status == "Active" &&
            x.StartDate <= entity.EndDate && entity.StartDate <= x.EndDate &&
            x.StartMinutes < entity.EndMinutes && entity.StartMinutes < x.EndMinutes);
        foreach (var other in others)
        {
            if (!ParseDays(other.DaysOfWeek).Overlaps(days)) continue;
            if (other.TeacherId == entity.TeacherId || (entity.RoomId.HasValue && other.RoomId == entity.RoomId))
            {
                throw new BusinessException(EnglishCenterErrorCodes.ScheduleConflict)
                    .WithData("ConflictClass", other.Code);
            }
        }
    }

    protected override async Task EnrichAsync(List<ClassDto> dtos)
    {
        var courses = await Repo<Course>().GetListAsync();
        var teachers = await Repo<TeacherProfile>().GetListAsync();
        var rooms = await Repo<Room>().GetListAsync();
        var enrollments = await Repo<ClassStudent>().GetListAsync(x => x.Status == "Active");
        foreach (var dto in dtos)
        {
            dto.CourseName = courses.FirstOrDefault(x => x.Id == dto.CourseId)?.Name;
            dto.TeacherName = teachers.FirstOrDefault(x => x.Id == dto.TeacherId)?.FullName;
            dto.RoomName = rooms.FirstOrDefault(x => x.Id == dto.RoomId)?.Name;
            dto.StudentCount = enrollments.Count(x => x.ClassId == dto.Id);
        }
    }

    public async Task<ListResultDto<ClassStudentDto>> GetStudentsAsync(Guid id)
    {
        var list = await Repo<ClassStudent>().GetListAsync(x => x.ClassId == id);
        return new ListResultDto<ClassStudentDto>(list.Select(EcMap.Map<ClassStudentDto>).ToList());
    }

    public async Task<ClassStudentDto> EnrollStudentAsync(Guid id, EnrollStudentDto input)
    {
        await CheckAsync("EnglishCenter.Classes.Edit");
        var cls = await Repository.GetAsync(id);
        var student = await Repo<StudentProfile>().GetAsync(input.StudentId);
        var existing = await Repo<ClassStudent>().FirstOrDefaultAsync(x => x.ClassId == id && x.StudentId == input.StudentId);
        if (existing != null && existing.Status == "Active") return EcMap.Map<ClassStudentDto>(existing);

        var activeCount = await Repo<ClassStudent>().CountAsync(x => x.ClassId == id && x.Status == "Active");
        if (cls.MaxStudents > 0 && activeCount >= cls.MaxStudents)
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Message", "Lớp đã đủ sĩ số.");

        // Chống trùng lịch học viên với lớp khác đang học.
        var myEnrollments = await Repo<ClassStudent>().GetListAsync(x => x.StudentId == input.StudentId && x.Status == "Active" && x.ClassId != id);
        var days = ParseDays(cls.DaysOfWeek);
        foreach (var enrollment in myEnrollments)
        {
            var other = await Repository.FindAsync(enrollment.ClassId);
            if (other == null || other.Status != "Active") continue;
            if (other.StartDate <= cls.EndDate && cls.StartDate <= other.EndDate &&
                other.StartMinutes < cls.EndMinutes && cls.StartMinutes < other.EndMinutes &&
                ParseDays(other.DaysOfWeek).Overlaps(days))
            {
                throw new BusinessException(EnglishCenterErrorCodes.ScheduleConflict)
                    .WithData("ConflictClass", other.Code).WithData("Student", student.FullName);
            }
        }

        var record = existing ?? new ClassStudent(GuidGenerator.Create(), CurrentTenant.Id)
        {
            ClassId = id,
            StudentId = input.StudentId
        };
        record.EnrolledAt = Clock.Now;
        record.Status = "Active";
        record.RemainingSessions = student.RemainingSessions;
        if (existing == null) await Repo<ClassStudent>().InsertAsync(record, autoSave: true);
        else await Repo<ClassStudent>().UpdateAsync(record, autoSave: true);
        return EcMap.Map<ClassStudentDto>(record);
    }

    public async Task RemoveStudentAsync(Guid id, Guid studentId)
    {
        await CheckAsync("EnglishCenter.Classes.Edit");
        var record = await Repo<ClassStudent>().FirstOrDefaultAsync(x => x.ClassId == id && x.StudentId == studentId);
        if (record != null)
        {
            record.Status = "Left";
            await Repo<ClassStudent>().UpdateAsync(record, autoSave: true);
        }
    }
}

public class ClassSessionAppService : EcCrudAppService<ClassSession, SessionDto, SessionCreateUpdateDto>, ISessionAppService
{
    public ClassSessionAppService(IRepository<ClassSession, Guid> repository) : base(repository, "Sessions") { }

    protected override async Task ValidateAsync(ClassSession entity, SessionCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Status)) entity.Status = "Scheduled";
        entity.Date = entity.Date.Date;
        if (entity.Status != "Cancelled")
            await CheckSessionConflictAsync(entity.TeacherId, entity.RoomId, entity.Date, entity.StartMinutes, entity.EndMinutes, entity.Id);
    }

    protected override async Task EnrichAsync(List<SessionDto> dtos)
    {
        var classes = await Repo<ClassGroup>().GetListAsync();
        var teachers = await Repo<TeacherProfile>().GetListAsync();
        var rooms = await Repo<Room>().GetListAsync();
        foreach (var dto in dtos)
        {
            dto.ClassName = classes.FirstOrDefault(x => x.Id == dto.ClassId)?.Name;
            dto.TeacherName = teachers.FirstOrDefault(x => x.Id == dto.TeacherId)?.FullName;
            dto.RoomName = rooms.FirstOrDefault(x => x.Id == dto.RoomId)?.Name;
        }
    }

    /// <summary>Sinh lịch lặp theo thứ trong tuần của lớp, bỏ qua buổi đã có/trùng GV-phòng và báo conflicts.</summary>
    public async Task<GenerateSessionsResultDto> GenerateAsync(GenerateSessionsDto input)
    {
        await CheckAsync("EnglishCenter.Sessions.Generate");
        var cls = await Repo<ClassGroup>().GetAsync(input.ClassId);
        var from = (input.FromDate ?? cls.StartDate).Date;
        var to = (input.ToDate ?? cls.EndDate).Date;
        if (to < from) throw new BusinessException(EnglishCenterErrorCodes.InvalidState);
        var days = ParseDays(cls.DaysOfWeek);
        var result = new GenerateSessionsResultDto();
        for (var date = from; date <= to; date = date.AddDays(1))
        {
            if (!days.Contains(DayNumber(date))) continue;
            var exists = await Repository.AnyAsync(x => x.ClassId == cls.Id && x.Date == date && x.StartMinutes == cls.StartMinutes && x.Status != "Cancelled");
            if (exists) { result.SkippedCount++; continue; }
            try
            {
                await CheckSessionConflictAsync(cls.TeacherId, cls.RoomId, date, cls.StartMinutes, cls.EndMinutes);
            }
            catch (BusinessException)
            {
                result.SkippedCount++;
                result.Conflicts.Add($"{date:yyyy-MM-dd} trùng giáo viên/phòng");
                continue;
            }
            var session = new ClassSession(GuidGenerator.Create(), CurrentTenant.Id)
            {
                ClassId = cls.Id,
                BranchId = cls.BranchId,
                RoomId = cls.RoomId,
                TeacherId = cls.TeacherId,
                Date = date,
                StartMinutes = cls.StartMinutes,
                EndMinutes = cls.EndMinutes,
                Status = "Scheduled",
                Topic = cls.Name
            };
            await Repository.InsertAsync(session, autoSave: true);
            result.CreatedCount++;
            result.Sessions.Add(EcMap.Map<SessionDto>(session));
        }
        await EnrichAsync(result.Sessions);
        return result;
    }

    public async Task<SessionDto> RescheduleAsync(Guid id, RescheduleSessionDto input)
    {
        await CheckAsync("EnglishCenter.Sessions.Edit");
        var session = await Repository.GetAsync(id);
        var start = input.StartMinutes ?? session.StartMinutes;
        var end = input.EndMinutes ?? session.EndMinutes;
        await CheckSessionConflictAsync(input.TeacherId ?? session.TeacherId, input.RoomId ?? session.RoomId, input.Date, start, end, session.Id);
        session.Date = input.Date.Date;
        session.StartMinutes = start;
        session.EndMinutes = end;
        if (input.RoomId.HasValue) session.RoomId = input.RoomId;
        if (input.TeacherId.HasValue) session.TeacherId = input.TeacherId.Value;
        session.Status = "Rescheduled";
        session.Note = input.Note ?? session.Note;
        await Repository.UpdateAsync(session, autoSave: true);
        var dto = EcMap.Map<SessionDto>(session);
        await EnrichAsync([dto]);
        return dto;
    }

    public async Task<SessionDto> CancelAsync(Guid id, CancelSessionDto input)
    {
        await CheckAsync("EnglishCenter.Sessions.Edit");
        var session = await Repository.GetAsync(id);
        session.Status = "Cancelled";
        session.Note = input.Note ?? session.Note;
        await Repository.UpdateAsync(session, autoSave: true);
        return EcMap.Map<SessionDto>(session);
    }

    public async Task<ListResultDto<SessionDto>> GetWeekScheduleAsync(EcListInput input)
    {
        var start = (input.FromDate ?? Clock.Now).Date;
        // Tuần bắt đầu thứ 2
        start = start.AddDays(-(DayNumber(start) - 1));
        var end = start.AddDays(7);
        var sessions = await Repository.GetListAsync(x => x.Date >= start && x.Date < end &&
            (!input.BranchId.HasValue || x.BranchId == input.BranchId) &&
            (!input.TeacherId.HasValue || x.TeacherId == input.TeacherId) &&
            (!input.ClassId.HasValue || x.ClassId == input.ClassId));
        if (IsStudentOnly || IsParentOnly)
        {
            var studentIds = IsStudentOnly
                ? new List<Guid> { (await MyStudentAsync())?.Id ?? Guid.Empty }
                : await ChildStudentIdsAsync();
            var classIds = (await Repo<ClassStudent>().GetListAsync(x => studentIds.Contains(x.StudentId) && x.Status == "Active"))
                .Select(x => x.ClassId).ToHashSet();
            sessions = sessions.Where(x => classIds.Contains(x.ClassId)).ToList();
        }
        var dtos = sessions.OrderBy(x => x.Date).ThenBy(x => x.StartMinutes).Select(EcMap.Map<SessionDto>).ToList();
        await EnrichAsync(dtos);
        return new ListResultDto<SessionDto>(dtos);
    }
}

public class AttendanceAppService : EcCrudAppService<Attendance, AttendanceDto, AttendanceCreateUpdateDto>, IAttendanceAppService
{
    public AttendanceAppService(IRepository<Attendance, Guid> repository) : base(repository, "Attendance") { }

    protected override async Task EnrichAsync(List<AttendanceDto> dtos)
    {
        var students = await Repo<StudentProfile>().GetListAsync();
        foreach (var dto in dtos) dto.StudentName = students.FirstOrDefault(x => x.Id == dto.StudentId)?.FullName;
    }

    /// <summary>
    /// Điểm danh hàng loạt: Present/Late/Online trừ 1 buổi; vắng không phép trừ buổi
    /// (cấu hình Attendance:DeductUnexcusedAbsent, mặc định true); vắng có phép tạo
    /// credit học bù. Đổi trạng thái sẽ hoàn/trừ lại đúng một lần.
    /// </summary>
    public async Task<ListResultDto<AttendanceDto>> MarkAsync(AttendanceMarkDto input)
    {
        await CheckAsync("EnglishCenter.Attendance.Mark");
        var session = await Repo<ClassSession>().GetAsync(input.SessionId);
        var settings = await GetSettingsAsync();
        var deductUnexcused = Setting(settings, "Attendance:DeductUnexcusedAbsent") != "false";
        var results = new List<AttendanceDto>();

        foreach (var item in input.Items)
        {
            if (!EnglishCenterConsts.AttendanceStatuses.Contains(item.Status))
                throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Status", item.Status);
            var student = await Repo<StudentProfile>().GetAsync(item.StudentId);
            var record = await Repository.FirstOrDefaultAsync(x => x.SessionId == session.Id && x.StudentId == item.StudentId);
            var shouldDeduct = item.Status is "Present" or "Late" or "Online" ||
                               (item.Status == "AbsentUnexcused" && deductUnexcused);
            if (record == null)
            {
                record = new Attendance(GuidGenerator.Create(), CurrentTenant.Id)
                {
                    SessionId = session.Id,
                    StudentId = item.StudentId
                };
                record.Status = item.Status;
                record.Note = item.Note;
                record.MarkedByUserId = CurrentUser.Id;
                if (shouldDeduct)
                {
                    student.RemainingSessions = Math.Max(0, student.RemainingSessions - 1);
                    record.Deducted = true;
                    await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
                }
                await Repository.InsertAsync(record, autoSave: true);
            }
            else
            {
                if (shouldDeduct && !record.Deducted)
                {
                    student.RemainingSessions = Math.Max(0, student.RemainingSessions - 1);
                    record.Deducted = true;
                    await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
                }
                else if (!shouldDeduct && record.Deducted)
                {
                    student.RemainingSessions += 1;
                    record.Deducted = false;
                    await Repo<StudentProfile>().UpdateAsync(student, autoSave: true);
                }
                record.Status = item.Status;
                record.Note = item.Note ?? record.Note;
                record.MarkedByUserId = CurrentUser.Id;
                await Repository.UpdateAsync(record, autoSave: true);
            }

            if (item.Status == "AbsentExcused")
            {
                var creditExists = await Repo<MakeupCredit>().AnyAsync(x => x.StudentId == item.StudentId && x.SourceSessionId == session.Id);
                if (!creditExists)
                {
                    await Repo<MakeupCredit>().InsertAsync(new MakeupCredit(GuidGenerator.Create(), CurrentTenant.Id)
                    {
                        StudentId = item.StudentId,
                        SourceSessionId = session.Id,
                        Reason = item.Note ?? "Vắng có phép",
                        Status = "Available",
                        ExpiresAt = Clock.Now.AddDays(30)
                    }, autoSave: true);
                }
            }
            results.Add(EcMap.Map<AttendanceDto>(record));
        }

        if (session.Status == "Scheduled" && session.Date.Date <= Clock.Now.Date)
        {
            session.Status = "Completed";
            await Repo<ClassSession>().UpdateAsync(session, autoSave: true);
        }
        await EnrichAsync(results);
        return new ListResultDto<AttendanceDto>(results);
    }

    public async Task<PagedResultDto<AttendanceDto>> GetByStudentAsync(Guid studentId, EcListInput input)
    {
        input.StudentId = await ResolveStudentIdAsync(studentId);
        return await GetListAsync(input);
    }
}
