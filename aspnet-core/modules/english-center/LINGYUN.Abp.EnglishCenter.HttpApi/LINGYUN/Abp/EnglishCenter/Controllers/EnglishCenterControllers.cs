using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>Base controller CRUD English Center, route api/english-center/* theo CONTRACT.</summary>
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public abstract class EcCrudController<TService, TDto, TCreateUpdateDto> : AbpControllerBase
    where TService : IEcCrudAppService<TDto, TCreateUpdateDto>
{
    protected TService Service { get; }
    protected EcCrudController(TService service) => Service = service;

    [HttpGet] public virtual Task<PagedResultDto<TDto>> GetListAsync([FromQuery] EcListInput input) => Service.GetListAsync(input);
    [HttpGet("{id}")] public virtual Task<TDto> GetAsync(Guid id) => Service.GetAsync(id);
    [HttpPost] public virtual Task<TDto> CreateAsync(TCreateUpdateDto input) => Service.CreateAsync(input);
    [HttpPut("{id}")] public virtual Task<TDto> UpdateAsync(Guid id, TCreateUpdateDto input) => Service.UpdateAsync(id, input);
    [HttpDelete("{id}")] public virtual Task DeleteAsync(Guid id) => Service.DeleteAsync(id);
}


[Controller]
[Authorize(EnglishCenterPermissions.Branches.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/branches")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class BranchController : EcCrudController<IBranchProfileAppService, BranchProfileDto, BranchProfileCreateUpdateDto>
{
    public BranchController(IBranchProfileAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Rooms.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/rooms")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class RoomController : EcCrudController<IRoomAppService, RoomDto, RoomCreateUpdateDto>
{
    public RoomController(IRoomAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Shifts.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/shifts")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class ShiftController : EcCrudController<IShiftAppService, ShiftDto, ShiftCreateUpdateDto>
{
    public ShiftController(IShiftAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.AcademicTerms.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/academic-terms")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class AcademicTermController : EcCrudController<IAcademicTermAppService, AcademicTermDto, AcademicTermCreateUpdateDto>
{
    public AcademicTermController(IAcademicTermAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Leads.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/leads")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class LeadController : EcCrudController<ILeadAppService, LeadDto, LeadCreateUpdateDto>
{
    public LeadController(ILeadAppService service) : base(service) { }
    [HttpPost("{id}/move-stage")] public Task<LeadDto> MoveStageAsync(Guid id, MoveStageDto input) => Service.MoveStageAsync(id, input);
    [HttpPost("{id}/log-contact")] public Task<LeadDto> LogContactAsync(Guid id, LogLeadContactDto input) => Service.LogContactAsync(id, input);
    [HttpGet("follow-ups")] public Task<ListResultDto<LeadDto>> GetFollowUpsAsync([FromQuery] GetLeadFollowUpsInput input) => Service.GetFollowUpsAsync(input);
    [HttpGet("conversion-report")] public Task<LeadConversionReportDto> GetConversionReportAsync([FromQuery] GetLeadConversionReportInput input) => Service.GetConversionReportAsync(input);
    [HttpGet("check-duplicate")] public Task<LeadDuplicateCheckDto> CheckDuplicateAsync([FromQuery] string phone) => Service.CheckDuplicateAsync(phone);
}

[Controller]
[Authorize(EnglishCenterPermissions.Appointments.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/appointments")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class AppointmentController : EcCrudController<IAppointmentAppService, AppointmentDto, AppointmentCreateUpdateDto>
{
    public AppointmentController(IAppointmentAppService service) : base(service) { }
    [HttpPost("{id}/convert-to-student")] public Task<StudentProfileDto> ConvertToStudentAsync(Guid id, ConvertDto input) => Service.ConvertToStudentAsync(id, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Students.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/students")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class StudentController : EcCrudController<IStudentProfileAppService, StudentProfileDto, StudentProfileCreateUpdateDto>
{
    public StudentController(IStudentProfileAppService service) : base(service) { }
    [HttpGet("{id}/overview")] public Task<StudentOverviewDto> GetOverviewAsync(Guid id) => Service.GetOverviewAsync(id);
    [HttpPost("{id}/parents")] public Task<StudentParentDto> LinkParentAsync(Guid id, LinkParentDto input) => Service.LinkParentAsync(id, input);
    [HttpGet("{id}/parents")] public Task<ListResultDto<ParentProfileDto>> GetParentsAsync(Guid id) => Service.GetParentsAsync(id);
}

[Controller]
[Authorize(EnglishCenterPermissions.Parents.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/parents")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class ParentController : EcCrudController<IParentProfileAppService, ParentProfileDto, ParentProfileCreateUpdateDto>
{
    public ParentController(IParentProfileAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Teachers.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/teachers")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class TeacherController : EcCrudController<ITeacherProfileAppService, TeacherProfileDto, TeacherProfileCreateUpdateDto>
{
    public TeacherController(ITeacherProfileAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Courses.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/courses")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class CourseController : EcCrudController<ICourseAppService, CourseDto, CourseCreateUpdateDto>
{
    public CourseController(ICourseAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.CourseStages.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/course-stages")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class CourseStageController : EcCrudController<ICourseStageAppService, CourseStageDto, CourseStageCreateUpdateDto>
{
    public CourseStageController(ICourseStageAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Units.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/units")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class CourseUnitController : EcCrudController<ICourseUnitAppService, CourseUnitDto, CourseUnitCreateUpdateDto>
{
    public CourseUnitController(ICourseUnitAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Chapters.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/chapters")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class CourseChapterController : EcCrudController<ICourseChapterAppService, CourseChapterDto, CourseChapterCreateUpdateDto>
{
    public CourseChapterController(ICourseChapterAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Questions.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/questions")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class QuestionController : EcCrudController<IQuestionAppService, QuestionDto, QuestionCreateUpdateDto>
{
    public QuestionController(IQuestionAppService service) : base(service) { }
    [HttpPost("bulk")] public Task<ListResultDto<QuestionDto>> BulkCreateAsync(List<QuestionCreateUpdateDto> input) => Service.BulkCreateAsync(input);
    [HttpGet("{id}/preview")] public Task<QuestionDto> GetPreviewAsync(Guid id) => Service.GetPreviewAsync(id);

    // B16 duyệt nội dung + import ngân hàng câu hỏi
    [HttpGet("content-overview")] public Task<QuestionContentOverviewDto> GetContentOverviewAsync() => Service.GetContentOverviewAsync();
    [HttpGet("review-queue")] public Task<PagedResultDto<QuestionDto>> GetReviewQueueAsync([FromQuery] GetReviewQueueInput input) => Service.GetReviewQueueAsync(input);
    [HttpPost("{id}/submit-review")] public Task<QuestionDto> SubmitReviewAsync(Guid id) => Service.SubmitReviewAsync(id);
    [HttpPost("{id}/approve")] public Task<QuestionDto> ApproveAsync(Guid id) => Service.ApproveAsync(id);
    [HttpPost("{id}/reject")] public Task<QuestionDto> RejectAsync(Guid id, RejectQuestionDto input) => Service.RejectAsync(id, input);
    [HttpPost("bulk-approve")] public Task<BulkApproveQuestionsResultDto> BulkApproveAsync(BulkApproveQuestionsDto input) => Service.BulkApproveAsync(input);

    /// <summary>Import .xlsx/.csv qua multipart form, field tên "file".</summary>
    [HttpPost("import")]
    [Consumes("multipart/form-data")]
    public async Task<ImportQuestionsResultDto> ImportAsync(
        Microsoft.AspNetCore.Http.IFormFile file)
    {
        if (file == null || file.Length == 0)
        {
            throw new BusinessException(EnglishCenterErrorCodes.QuestionImportInvalid)
                .WithData("Reason",
                    "Vui lòng chọn file .xlsx hoặc .csv để import (field 'file').");
        }
        using var memory = new MemoryStream();
        await file.CopyToAsync(memory);
        return await Service.ImportAsync(memory.ToArray(), file.FileName);
    }
}

[Controller]
[Authorize(EnglishCenterPermissions.Classes.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/classes")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class ClassController : EcCrudController<IClassAppService, ClassDto, ClassCreateUpdateDto>
{
    public ClassController(IClassAppService service) : base(service) { }
    [HttpGet("{id}/students")] public Task<ListResultDto<ClassStudentDto>> GetStudentsAsync(Guid id) => Service.GetStudentsAsync(id);
    [HttpPost("{id}/students")] public Task<ClassStudentDto> EnrollStudentAsync(Guid id, EnrollStudentDto input) => Service.EnrollStudentAsync(id, input);
    [HttpDelete("{id}/students/{studentId}")] public Task RemoveStudentAsync(Guid id, Guid studentId) => Service.RemoveStudentAsync(id, studentId);
}

[Controller]
[Authorize(EnglishCenterPermissions.Sessions.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/sessions")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class SessionController : EcCrudController<ISessionAppService, SessionDto, SessionCreateUpdateDto>
{
    public SessionController(ISessionAppService service) : base(service) { }
    [HttpPost("generate")] public Task<GenerateSessionsResultDto> GenerateAsync(GenerateSessionsDto input) => Service.GenerateAsync(input);
    [HttpPut("{id}/reschedule")] public Task<SessionDto> RescheduleAsync(Guid id, RescheduleSessionDto input) => Service.RescheduleAsync(id, input);
    [HttpPut("{id}/cancel")] public Task<SessionDto> CancelAsync(Guid id, CancelSessionDto input) => Service.CancelAsync(id, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Attendance.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/attendance")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class AttendanceController : EcCrudController<IAttendanceAppService, AttendanceDto, AttendanceCreateUpdateDto>
{
    public AttendanceController(IAttendanceAppService service) : base(service) { }
    [HttpPost("mark")] public Task<ListResultDto<AttendanceDto>> MarkAsync(AttendanceMarkDto input) => Service.MarkAsync(input);
    [HttpGet("student/{studentId}")] public Task<PagedResultDto<AttendanceDto>> GetByStudentAsync(Guid studentId, [FromQuery] EcListInput input) => Service.GetByStudentAsync(studentId, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.MakeupCredits.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/makeup-credits")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class MakeupCreditController : EcCrudController<IMakeupCreditAppService, MakeupCreditDto, MakeupCreditCreateUpdateDto>
{
    public MakeupCreditController(IMakeupCreditAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.TuitionPackages.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/tuition-packages")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class TuitionPackageController : EcCrudController<ITuitionPackageAppService, TuitionPackageDto, TuitionPackageCreateUpdateDto>
{
    public TuitionPackageController(ITuitionPackageAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Invoices.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/invoices")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class InvoiceController : EcCrudController<IInvoiceAppService, InvoiceDto, InvoiceCreateUpdateDto>
{
    public InvoiceController(IInvoiceAppService service) : base(service) { }
    [HttpPost("{id}/pay")] public Task<PaymentDto> PayAsync(Guid id, PayInvoiceDto input) => Service.PayAsync(id, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Payments.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/payments")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class PaymentController : EcCrudController<IPaymentAppService, PaymentDto, PaymentCreateUpdateDto>
{
    public PaymentController(IPaymentAppService service) : base(service) { }
    [HttpPost("vietqr")] public Task<VietQrResultDto> CreateVietQrAsync(VietQrPaymentDto input) => Service.CreateVietQrAsync(input);
    [HttpPost("provider")] public Task<ProviderPaymentResultDto> CreateProviderPaymentAsync(ProviderPaymentDto input) => Service.CreateProviderPaymentAsync(input);
    [HttpPost("{id}/confirm")] public Task<PaymentDto> ConfirmAsync(Guid id, ConfirmPaymentDto input) => Service.ConfirmAsync(id, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Receipts.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/receipts")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class ReceiptController : EcCrudController<IReceiptAppService, ReceiptDto, ReceiptCreateUpdateDto>
{
    public ReceiptController(IReceiptAppService service) : base(service) { }
    [HttpGet("{id}/document")] public Task<ReceiptDocumentDto> GetDocumentAsync(Guid id) => Service.GetDocumentAsync(id);
}

[Controller]
[Authorize(EnglishCenterPermissions.Cashbook.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/cashbook")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class CashbookController : EcCrudController<ICashbookEntryAppService, CashbookEntryDto, CashbookEntryCreateUpdateDto>
{
    public CashbookController(ICashbookEntryAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Payroll.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/payroll")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class PayrollController : EcCrudController<IPayrollAppService, PayrollDto, PayrollCreateUpdateDto>
{
    public PayrollController(IPayrollAppService service) : base(service) { }
    [HttpPost("calculate")] public Task<ListResultDto<PayrollDto>> CalculateAsync(CalculatePayrollDto input) => Service.CalculateAsync(input);
    [HttpPost("{id}/approve")] public Task<PayrollDto> ApproveAsync(Guid id) => Service.ApproveAsync(id);
    [HttpPost("{id}/pay")] public Task<PayrollDto> MarkPaidAsync(Guid id) => Service.MarkPaidAsync(id);
}

[Controller]
[Authorize(EnglishCenterPermissions.Memberships.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/memberships")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class MembershipController : EcCrudController<IMembershipAppService, MembershipDto, MembershipCreateUpdateDto>
{
    public MembershipController(IMembershipAppService service) : base(service) { }
    [HttpPost("purchase")] public Task<PurchaseMembershipResultDto> PurchaseAsync(PurchaseMembershipDto input) => Service.PurchaseAsync(input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Lessons.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/lessons")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class LessonController : EcCrudController<ILessonAppService, LessonDto, LessonCreateUpdateDto>
{
    public LessonController(ILessonAppService service) : base(service) { }
}

[Controller]
[Authorize(EnglishCenterPermissions.Homeworks.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/homeworks")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class HomeworkController : EcCrudController<IHomeworkAppService, HomeworkDto, HomeworkCreateUpdateDto>
{
    public HomeworkController(IHomeworkAppService service) : base(service) { }
    [HttpPost("{id}/submit")] public Task<HomeworkSubmissionDto> SubmitAsync(Guid id, SubmitHomeworkDto input) => Service.SubmitAsync(id, input);
    [HttpPost("submit")] public Task<HomeworkSubmissionDto> SubmitByBodyAsync(SubmitHomeworkDto input) => Service.SubmitAsync(input.HomeworkId ?? Guid.Empty, input);
    [HttpGet("{id}/submissions")] public Task<ListResultDto<HomeworkSubmissionDto>> GetSubmissionsAsync(Guid id) => Service.GetSubmissionsAsync(id);
    [HttpPost("submissions/{submissionId}/grade")] public Task<HomeworkSubmissionDto> GradeAsync(Guid submissionId, GradeSubmissionDto input) => Service.GradeAsync(submissionId, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Exams.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/exams")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class ExamController : EcCrudController<IExamAppService, ExamDto, ExamCreateUpdateDto>
{
    public ExamController(IExamAppService service) : base(service) { }
    [HttpPost("{id}/submit")] public Task<ExamAttemptDto> SubmitAsync(Guid id, SubmitExamDto input) => Service.SubmitAsync(id, input);
}

[Controller]
[Authorize(EnglishCenterPermissions.Vocabulary.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/vocabulary")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class VocabularyController : EcCrudController<IVocabularyAppService, VocabularyDto, VocabularyCreateUpdateDto>
{
    public VocabularyController(IVocabularyAppService service) : base(service) { }
}

[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class EnglishCenterPortalController : AbpControllerBase
{
    private readonly IDashboardAppService _dashboard;
    private readonly IReportAppService _reports;
    private readonly IAiAppService _ai;
    private readonly IParentPortalAppService _parent;
    private readonly ISettingAppService _settings;
    private readonly ILeadAppService _leads;
    private readonly IInvoiceAppService _invoices;
    private readonly ISessionAppService _sessions;
    private readonly IExamAppService _exams;
    private readonly ISrsCardAppService _srs;
    private readonly IMasteryAppService _mastery;

    public EnglishCenterPortalController(
        IDashboardAppService dashboard, IReportAppService reports, IAiAppService ai,
        IParentPortalAppService parent, ISettingAppService settings, ILeadAppService leads,
        IInvoiceAppService invoices, ISessionAppService sessions, IExamAppService exams,
        ISrsCardAppService srs, IMasteryAppService mastery)
    {
        _dashboard = dashboard; _reports = reports; _ai = ai; _parent = parent;
        _settings = settings; _leads = leads; _invoices = invoices; _sessions = sessions;
        _exams = exams; _srs = srs; _mastery = mastery;
    }

    [HttpGet("dashboard/admin")] [Authorize(EnglishCenterPermissions.Dashboard.Default)]
    public Task<DashboardDto> DashboardAdminAsync() => _dashboard.GetAdminAsync();
    [HttpGet("dashboard/student")] [Authorize(EnglishCenterPermissions.StudentPortal.Default)]
    public Task<DashboardDto> DashboardStudentAsync() => _dashboard.GetStudentAsync();
    [HttpGet("dashboard/parent")] [Authorize(EnglishCenterPermissions.ParentPortal.Default)]
    public Task<DashboardDto> DashboardParentAsync() => _dashboard.GetParentAsync();
    [HttpGet("dashboard/teacher")] [Authorize(EnglishCenterPermissions.TeacherPortal.Default)]
    public Task<DashboardDto> DashboardTeacherAsync() => _dashboard.GetTeacherAsync();

    [HttpGet("crm/funnel")] [Authorize(EnglishCenterPermissions.Leads.Default)]
    public Task<FunnelDto> FunnelAsync([FromQuery] EcListInput input) => _leads.GetFunnelAsync(input);
    [HttpGet("debts")] [Authorize(EnglishCenterPermissions.Debts.Default)]
    public Task<PagedResultDto<DebtDto>> DebtsAsync([FromQuery] EcListInput input) => _invoices.GetDebtsAsync(input);
    [HttpGet("schedule/week")] [Authorize(EnglishCenterPermissions.Sessions.Default)]
    public Task<ListResultDto<SessionDto>> WeekScheduleAsync([FromQuery] EcListInput input) => _sessions.GetWeekScheduleAsync(input);

    [HttpPost("placement/start")] [Authorize(EnglishCenterPermissions.Placement.Default)]
    public Task<PlacementQuestionDto> PlacementStartAsync(PlacementStartDto input) => _exams.PlacementStartAsync(input);
    [HttpPost("placement/{id}/answer")] [Authorize(EnglishCenterPermissions.Placement.Default)]
    public Task<PlacementQuestionDto> PlacementAnswerAsync(Guid id, PlacementAnswerDto input) => _exams.PlacementAnswerAsync(id, input);
    [HttpGet("placement/{id}/result")] [Authorize(EnglishCenterPermissions.Placement.Default)]
    public Task<PlacementQuestionDto> PlacementResultAsync(Guid id) => _exams.PlacementResultAsync(id);

    [HttpGet("srs/queue")] [Authorize(EnglishCenterPermissions.Srs.Default)]
    public Task<ListResultDto<SrsCardDto>> SrsQueueAsync([FromQuery] EcListInput input) => _srs.GetQueueAsync(input);
    [HttpPost("srs/review")] [Authorize(EnglishCenterPermissions.Srs.Default)]
    public Task<SrsCardDto> SrsReviewAsync(SrsReviewDto input) => _srs.ReviewAsync(input);
    [HttpPost("srs/cards/from-vocabulary")] [Authorize(EnglishCenterPermissions.Srs.Create)]
    public Task<ListResultDto<SrsCardDto>> SrsFromVocabularyAsync(SrsFromVocabularyDto input) => _srs.CreateFromVocabularyAsync(input);
    [HttpGet("mastery/student/{studentId}")] [Authorize(EnglishCenterPermissions.Mastery.Default)]
    public Task<ListResultDto<MasteryDto>> MasteryAsync(Guid studentId) => _mastery.GetByStudentAsync(studentId);
    [HttpPost("mastery/recompute")] [Authorize(EnglishCenterPermissions.Mastery.Edit)]
    public Task<ListResultDto<MasteryDto>> MasteryRecomputeAsync([FromQuery] Guid studentId) => _mastery.RecomputeAsync(studentId);

    [HttpPost("ai/pronunciation")] [Authorize(EnglishCenterPermissions.Extra.AiUse)]
    public Task<AiResultDto> AiPronunciationAsync(AiTextDto input) => _ai.PronunciationAsync(input);
    [HttpPost("ai/writing")] [Authorize(EnglishCenterPermissions.Extra.AiUse)]
    public Task<AiResultDto> AiWritingAsync(AiTextDto input) => _ai.WritingAsync(input);
    [HttpPost("ai/generate-questions")] [Authorize(EnglishCenterPermissions.Extra.AiUse)]
    public Task<AiResultDto> AiGenerateQuestionsAsync(AiTextDto input) => _ai.GenerateQuestionsAsync(input);
    [HttpPost("ai/explain")] [Authorize(EnglishCenterPermissions.Extra.AiUse)]
    public Task<AiResultDto> AiExplainAsync(AiTextDto input) => _ai.ExplainAsync(input);
    [HttpGet("ai/quota")] [Authorize(EnglishCenterPermissions.Ai.Default)]
    public Task<AiQuotaDto> AiQuotaAsync() => _ai.GetQuotaAsync();

    [HttpGet("parent/children")] [Authorize(EnglishCenterPermissions.ParentPortal.Default)]
    public Task<ListResultDto<StudentProfileDto>> ParentChildrenAsync() => _parent.GetChildrenAsync();
    [HttpGet("parent/reports")] [Authorize(EnglishCenterPermissions.ParentPortal.Default)]
    public Task<ListResultDto<ParentReportDto>> ParentReportsAsync() => _parent.GetReportsAsync();
    [HttpGet("parent/reports/periodic")] [Authorize(EnglishCenterPermissions.ParentPortal.Default)]
    public Task<ListResultDto<PeriodicParentReportDto>> ParentPeriodicReportsAsync([FromQuery] string? period, [FromQuery] Guid? studentId)
        => _parent.GetPeriodicReportsAsync(period, studentId);
    // Nghỉ phép (B9): chỉ yêu cầu đăng nhập ở controller vì phạm vi
    // portal/nhân viên khác nhau; quyền chi tiết kiểm tra trong AppService,
    // riêng review khóa cứng Attendance.Edit (phụ huynh/học viên 403).
    [HttpGet("parent/leave-requests")]
    public Task<PagedResultDto<LeaveRequestDto>> LeaveRequestsAsync([FromQuery] LeaveRequestListInput input) => _parent.GetLeaveRequestsAsync(input);
    [HttpPost("parent/leave-requests")]
    public Task<LeaveRequestDto> CreateLeaveRequestAsync(CreateLeaveRequestDto input) => _parent.CreateLeaveRequestAsync(input);
    [HttpPut("parent/leave-requests/{id}/review")] [Authorize(EnglishCenterPermissions.Attendance.Edit)]
    public Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid id, ReviewLeaveRequestDto input) => _parent.ReviewLeaveRequestAsync(id, input);
    [HttpPut("parent/leave-requests/{id}/cancel")]
    public Task<LeaveRequestDto> CancelLeaveRequestAsync(Guid id) => _parent.CancelLeaveRequestAsync(id);

    [HttpGet("reports/overview")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ReportDto> ReportOverviewAsync([FromQuery] EcListInput input) => _reports.GetOverviewAsync(input);
    [HttpGet("reports/revenue")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ReportDto> ReportRevenueAsync([FromQuery] EcListInput input) => _reports.GetRevenueAsync(input);
    [HttpGet("reports/attendance")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ReportDto> ReportAttendanceAsync([FromQuery] EcListInput input) => _reports.GetAttendanceAsync(input);
    [HttpGet("reports/at-risk")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ReportDto> ReportAtRiskAsync([FromQuery] EcListInput input) => _reports.GetAtRiskAsync(input);
    [HttpGet("reports/at-risk/students")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ListResultDto<AtRiskStudentDto>> ReportAtRiskStudentsAsync(
        [FromQuery] Guid? branchId, [FromQuery] string? level, [FromQuery] string? search)
        => _reports.GetAtRiskStudentsAsync(branchId, level, search);
    [HttpPost("reports/at-risk/tasks")] [Authorize(EnglishCenterPermissions.Reports.Create)]
    public Task<StudentCareTaskDto> CreateCareTaskAsync(CreateStudentCareTaskDto input)
        => _reports.CreateCareTaskAsync(input);
    [HttpGet("reports/at-risk/tasks")] [Authorize(EnglishCenterPermissions.Reports.Default)]
    public Task<ListResultDto<StudentCareTaskDto>> CareTasksAsync(
        [FromQuery] string? status, [FromQuery] bool mineOnly, [FromQuery] Guid? studentId)
        => _reports.GetCareTasksAsync(status, mineOnly, studentId);
    [HttpPut("reports/at-risk/tasks/{id}")] [Authorize(EnglishCenterPermissions.Reports.Edit)]
    public Task<StudentCareTaskDto> UpdateCareTaskAsync(Guid id, UpdateStudentCareTaskDto input)
        => _reports.UpdateCareTaskAsync(id, input);
    [HttpPost("reports/at-risk/tasks/generate")] [Authorize(EnglishCenterPermissions.Reports.Create)]
    public Task<GenerateStudentCareTasksResultDto> GenerateCareTasksAsync(GenerateStudentCareTasksDto? input)
        => _reports.GenerateCareTasksAsync(input);

    [HttpGet("settings")] [Authorize(EnglishCenterPermissions.Settings.Default)]
    public Task<SettingsDto> GetSettingsAsync() => _settings.GetAsync();
    [HttpPut("settings")] [Authorize(EnglishCenterPermissions.Settings.Edit)]
    public Task<SettingsDto> UpdateSettingsAsync(UpdateSettingsDto input) => _settings.UpdateAsync(input);
    [HttpGet("settings/zalo-status")] [Authorize(EnglishCenterPermissions.Settings.Default)]
    public Task<ChannelStatusDto> ZaloStatusAsync() => _settings.GetZaloStatusAsync();
    [HttpGet("settings/payment-status")] [Authorize(EnglishCenterPermissions.Settings.Default)]
    public Task<ChannelStatusDto> PaymentStatusAsync() => _settings.GetPaymentStatusAsync();
    [HttpPost("settings/zalo/send")] [Authorize(EnglishCenterPermissions.Settings.Edit)]
    public Task<ZaloMessageLogDto> SendZaloAsync(ZaloSendDto input) => _settings.SendZaloAsync(input);
}
