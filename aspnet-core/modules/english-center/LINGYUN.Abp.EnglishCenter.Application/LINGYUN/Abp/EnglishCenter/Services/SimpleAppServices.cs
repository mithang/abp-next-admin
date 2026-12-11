using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;


public class BranchProfileAppService : EcCrudAppService<BranchProfile, BranchProfileDto, BranchProfileCreateUpdateDto>, IBranchProfileAppService
{
    public BranchProfileAppService(IRepository<BranchProfile, Guid> repository) : base(repository, "Branches") { }

    protected override async Task ValidateAsync(BranchProfile entity, BranchProfileCreateUpdateDto input, bool isNew)
    {
        if (await Repository.AnyAsync(x => x.OrganizationUnitId == input.OrganizationUnitId && x.Id != entity.Id))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Message", "OrganizationUnit đã gắn với một cơ sở khác.");
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("BR");
    }
}

public class RoomAppService : EcCrudAppService<Room, RoomDto, RoomCreateUpdateDto>, IRoomAppService
{
    public RoomAppService(IRepository<Room, Guid> repository) : base(repository, "Rooms") { }
}

public class ShiftAppService : EcCrudAppService<Shift, ShiftDto, ShiftCreateUpdateDto>, IShiftAppService
{
    public ShiftAppService(IRepository<Shift, Guid> repository) : base(repository, "Shifts") { }
}

public class AcademicTermAppService : EcCrudAppService<AcademicTerm, AcademicTermDto, AcademicTermCreateUpdateDto>, IAcademicTermAppService
{
    public AcademicTermAppService(IRepository<AcademicTerm, Guid> repository) : base(repository, "AcademicTerms") { }
}

public class ParentProfileAppService : EcCrudAppService<ParentProfile, ParentProfileDto, ParentProfileCreateUpdateDto>, IParentProfileAppService
{
    public ParentProfileAppService(IRepository<ParentProfile, Guid> repository) : base(repository, "Parents") { }

    protected override async Task<IQueryable<ParentProfile>> ApplyScopeAsync(IQueryable<ParentProfile> query)
    {
        if (IsParentOnly)
        {
            var mine = await MyParentAsync();
            var myId = mine?.Id ?? Guid.Empty;
            query = query.Where(x => x.Id == myId);
        }
        return query;
    }
}

public class StudentParentAppService : EcCrudAppService<StudentParent, StudentParentDto, StudentParentCreateUpdateDto>, IStudentParentAppService
{
    public StudentParentAppService(IRepository<StudentParent, Guid> repository) : base(repository, "Students") { }
}

public class TeacherProfileAppService : EcCrudAppService<TeacherProfile, TeacherProfileDto, TeacherProfileCreateUpdateDto>, ITeacherProfileAppService
{
    public TeacherProfileAppService(IRepository<TeacherProfile, Guid> repository) : base(repository, "Teachers") { }
}

public class CourseAppService : EcCrudAppService<Course, CourseDto, CourseCreateUpdateDto>, ICourseAppService
{
    public CourseAppService(IRepository<Course, Guid> repository) : base(repository, "Courses") { }

    protected override Task ValidateAsync(Course entity, CourseCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("EC");
        return Task.CompletedTask;
    }
}

public class CourseStageAppService : EcCrudAppService<CourseStage, CourseStageDto, CourseStageCreateUpdateDto>, ICourseStageAppService
{
    public CourseStageAppService(IRepository<CourseStage, Guid> repository) : base(repository, "CourseStages") { }
}

public class CourseUnitAppService : EcCrudAppService<CourseUnit, CourseUnitDto, CourseUnitCreateUpdateDto>, ICourseUnitAppService
{
    public CourseUnitAppService(IRepository<CourseUnit, Guid> repository) : base(repository, "Units") { }
}

public class CourseChapterAppService : EcCrudAppService<CourseChapter, CourseChapterDto, CourseChapterCreateUpdateDto>, ICourseChapterAppService
{
    public CourseChapterAppService(IRepository<CourseChapter, Guid> repository) : base(repository, "Chapters") { }
}

public class ClassStudentAppService : EcCrudAppService<ClassStudent, ClassStudentDto, ClassStudentCreateUpdateDto>, IClassStudentAppService
{
    public ClassStudentAppService(IRepository<ClassStudent, Guid> repository) : base(repository, "Classes") { }
}

public class MakeupCreditAppService : EcCrudAppService<MakeupCredit, MakeupCreditDto, MakeupCreditCreateUpdateDto>, IMakeupCreditAppService
{
    public MakeupCreditAppService(IRepository<MakeupCredit, Guid> repository) : base(repository, "MakeupCredits") { }
}

public class TuitionPackageAppService : EcCrudAppService<TuitionPackage, TuitionPackageDto, TuitionPackageCreateUpdateDto>, ITuitionPackageAppService
{
    public TuitionPackageAppService(IRepository<TuitionPackage, Guid> repository) : base(repository, "TuitionPackages") { }

    protected override Task ValidateAsync(TuitionPackage entity, TuitionPackageCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("EC");
        return Task.CompletedTask;
    }
}

public class ReceiptAppService : EcCrudAppService<Receipt, ReceiptDto, ReceiptCreateUpdateDto>, IReceiptAppService
{
    public ReceiptAppService(IRepository<Receipt, Guid> repository) : base(repository, "Receipts") { }

    protected override Task ValidateAsync(Receipt entity, ReceiptCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("RCPT");
        return Task.CompletedTask;
    }
}

public class CashbookEntryAppService : EcCrudAppService<CashbookEntry, CashbookEntryDto, CashbookEntryCreateUpdateDto>, ICashbookEntryAppService
{
    public CashbookEntryAppService(IRepository<CashbookEntry, Guid> repository) : base(repository, "Cashbook") { }
}

public class LessonAppService : EcCrudAppService<Lesson, LessonDto, LessonCreateUpdateDto>, ILessonAppService
{
    public LessonAppService(IRepository<Lesson, Guid> repository) : base(repository, "Lessons") { }
}

public class HomeworkSubmissionAppService : EcCrudAppService<HomeworkSubmission, HomeworkSubmissionDto, HomeworkSubmissionCreateUpdateDto>, IHomeworkSubmissionAppService
{
    public HomeworkSubmissionAppService(IRepository<HomeworkSubmission, Guid> repository) : base(repository, "Homeworks") { }
}

public class ExamAttemptAppService : EcCrudAppService<ExamAttempt, ExamAttemptDto, ExamAttemptCreateUpdateDto>, IExamAttemptAppService
{
    public ExamAttemptAppService(IRepository<ExamAttempt, Guid> repository) : base(repository, "Exams") { }
}

public class VocabularyAppService : EcCrudAppService<Vocabulary, VocabularyDto, VocabularyCreateUpdateDto>, IVocabularyAppService
{
    public VocabularyAppService(IRepository<Vocabulary, Guid> repository) : base(repository, "Vocabulary") { }
}

public class AiUsageAppService : EcCrudAppService<AiUsage, AiUsageDto, AiUsageCreateUpdateDto>, IAiUsageAppService
{
    public AiUsageAppService(IRepository<AiUsage, Guid> repository) : base(repository, "Ai") { }
}

public class LeaveRequestAppService : EcCrudAppService<LeaveRequest, LeaveRequestDto, LeaveRequestCreateUpdateDto>, ILeaveRequestAppService
{
    public LeaveRequestAppService(IRepository<LeaveRequest, Guid> repository) : base(repository, "ParentPortal") { }
}

public class ZaloMessageLogAppService : EcCrudAppService<ZaloMessageLog, ZaloMessageLogDto, ZaloMessageLogCreateUpdateDto>, IZaloMessageLogAppService
{
    public ZaloMessageLogAppService(IRepository<ZaloMessageLog, Guid> repository) : base(repository, "Settings") { }
}