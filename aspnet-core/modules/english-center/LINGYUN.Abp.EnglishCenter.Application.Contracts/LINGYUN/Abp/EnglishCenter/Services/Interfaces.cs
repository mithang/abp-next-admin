using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

public interface IEcCrudAppService<TDto, TCreateUpdateDto> : IApplicationService
{
    Task<PagedResultDto<TDto>> GetListAsync(EcListInput input);
    Task<TDto> GetAsync(Guid id);
    Task<TDto> CreateAsync(TCreateUpdateDto input);
    Task<TDto> UpdateAsync(Guid id, TCreateUpdateDto input);
    Task DeleteAsync(Guid id);
}

public interface IBranchProfileAppService : IEcCrudAppService<BranchProfileDto, BranchProfileCreateUpdateDto>
{
    
}
public interface IRoomAppService : IEcCrudAppService<RoomDto, RoomCreateUpdateDto>
{
    
}
public interface IShiftAppService : IEcCrudAppService<ShiftDto, ShiftCreateUpdateDto>
{
    
}
public interface IAcademicTermAppService : IEcCrudAppService<AcademicTermDto, AcademicTermCreateUpdateDto>
{
    
}
public interface ILeadAppService : IEcCrudAppService<LeadDto, LeadCreateUpdateDto>
{
    Task<LeadDto> MoveStageAsync(Guid id, MoveStageDto input);
    Task<FunnelDto> GetFunnelAsync(EcListInput input);
    Task<LeadDto> LogContactAsync(Guid id, LogLeadContactDto input);
    Task<ListResultDto<LeadDto>> GetFollowUpsAsync(GetLeadFollowUpsInput input);
    Task<LeadConversionReportDto> GetConversionReportAsync(GetLeadConversionReportInput input);
    Task<LeadDuplicateCheckDto> CheckDuplicateAsync(string phone);
}
public interface IAppointmentAppService : IEcCrudAppService<AppointmentDto, AppointmentCreateUpdateDto>
{
    Task<StudentProfileDto> ConvertToStudentAsync(Guid id, ConvertDto input);
}
public interface IStudentProfileAppService : IEcCrudAppService<StudentProfileDto, StudentProfileCreateUpdateDto>
{
    Task<StudentOverviewDto> GetOverviewAsync(Guid id);
    Task<StudentParentDto> LinkParentAsync(Guid id, LinkParentDto input);
    Task<ListResultDto<ParentProfileDto>> GetParentsAsync(Guid id);
}
public interface IParentProfileAppService : IEcCrudAppService<ParentProfileDto, ParentProfileCreateUpdateDto>
{
    
}
public interface IStudentParentAppService : IEcCrudAppService<StudentParentDto, StudentParentCreateUpdateDto>
{
    
}
public interface ITeacherProfileAppService : IEcCrudAppService<TeacherProfileDto, TeacherProfileCreateUpdateDto>
{
    
}
public interface ICourseAppService : IEcCrudAppService<CourseDto, CourseCreateUpdateDto>
{
    
}
public interface ICourseStageAppService : IEcCrudAppService<CourseStageDto, CourseStageCreateUpdateDto>
{
    
}
public interface ICourseUnitAppService : IEcCrudAppService<CourseUnitDto, CourseUnitCreateUpdateDto>
{
    
}
public interface ICourseChapterAppService : IEcCrudAppService<CourseChapterDto, CourseChapterCreateUpdateDto>
{
    
}
public interface IQuestionAppService : IEcCrudAppService<QuestionDto, QuestionCreateUpdateDto>
{
    Task<ListResultDto<QuestionDto>> BulkCreateAsync(List<QuestionCreateUpdateDto> input);
    Task<QuestionDto> GetPreviewAsync(Guid id);
    // B16 duyệt nội dung + import ngân hàng câu hỏi
    Task<QuestionContentOverviewDto> GetContentOverviewAsync();
    Task<PagedResultDto<QuestionDto>> GetReviewQueueAsync(GetReviewQueueInput input);
    Task<QuestionDto> SubmitReviewAsync(Guid id);
    Task<QuestionDto> ApproveAsync(Guid id);
    Task<QuestionDto> RejectAsync(Guid id, RejectQuestionDto input);
    Task<BulkApproveQuestionsResultDto> BulkApproveAsync(BulkApproveQuestionsDto input);
    Task<ImportQuestionsResultDto> ImportAsync(byte[] content, string fileName);
}
public interface IClassAppService : IEcCrudAppService<ClassDto, ClassCreateUpdateDto>
{
    Task<ListResultDto<ClassStudentDto>> GetStudentsAsync(Guid id);
    Task<ClassStudentDto> EnrollStudentAsync(Guid id, EnrollStudentDto input);
    Task RemoveStudentAsync(Guid id, Guid studentId);
}
public interface IClassStudentAppService : IEcCrudAppService<ClassStudentDto, ClassStudentCreateUpdateDto>
{
    
}
public interface ISessionAppService : IEcCrudAppService<SessionDto, SessionCreateUpdateDto>
{
    Task<GenerateSessionsResultDto> GenerateAsync(GenerateSessionsDto input);
    Task<SessionDto> RescheduleAsync(Guid id, RescheduleSessionDto input);
    Task<SessionDto> CancelAsync(Guid id, CancelSessionDto input);
    Task<ListResultDto<SessionDto>> GetWeekScheduleAsync(EcListInput input);
}
public interface IAttendanceAppService : IEcCrudAppService<AttendanceDto, AttendanceCreateUpdateDto>
{
    Task<ListResultDto<AttendanceDto>> MarkAsync(AttendanceMarkDto input);
    Task<PagedResultDto<AttendanceDto>> GetByStudentAsync(Guid studentId, EcListInput input);
}
public interface IMakeupCreditAppService : IEcCrudAppService<MakeupCreditDto, MakeupCreditCreateUpdateDto>
{
    
}
public interface ITuitionPackageAppService : IEcCrudAppService<TuitionPackageDto, TuitionPackageCreateUpdateDto>
{
    
}
public interface IInvoiceAppService : IEcCrudAppService<InvoiceDto, InvoiceCreateUpdateDto>
{
    Task<PaymentDto> PayAsync(Guid id, PayInvoiceDto input);
    Task<PagedResultDto<DebtDto>> GetDebtsAsync(EcListInput input);
}
public interface IPaymentAppService : IEcCrudAppService<PaymentDto, PaymentCreateUpdateDto>
{
    Task<VietQrResultDto> CreateVietQrAsync(VietQrPaymentDto input);
    Task<PaymentDto> ConfirmAsync(Guid id, ConfirmPaymentDto input);
    Task<ProviderPaymentResultDto> CreateProviderPaymentAsync(ProviderPaymentDto input);
}
public interface IReceiptAppService : IEcCrudAppService<ReceiptDto, ReceiptCreateUpdateDto>
{
    /// <summary>Biên lai in được (B4): số tiền bằng chữ, học viên/phụ huynh, cơ sở.</summary>
    Task<ReceiptDocumentDto> GetDocumentAsync(Guid id);
}
public interface ICashbookEntryAppService : IEcCrudAppService<CashbookEntryDto, CashbookEntryCreateUpdateDto>
{
    
}
public interface IPayrollAppService : IEcCrudAppService<PayrollDto, PayrollCreateUpdateDto>
{
    Task<ListResultDto<PayrollDto>> CalculateAsync(CalculatePayrollDto input);
    Task<PayrollDto> ApproveAsync(Guid id);
    Task<PayrollDto> MarkPaidAsync(Guid id);
}
public interface IMembershipAppService : IEcCrudAppService<MembershipDto, MembershipCreateUpdateDto>
{
    Task<PurchaseMembershipResultDto> PurchaseAsync(PurchaseMembershipDto input);
}
public interface ILessonAppService : IEcCrudAppService<LessonDto, LessonCreateUpdateDto>
{
    
}
public interface IHomeworkAppService : IEcCrudAppService<HomeworkDto, HomeworkCreateUpdateDto>
{
    Task<HomeworkSubmissionDto> SubmitAsync(Guid id, SubmitHomeworkDto input);
    Task<ListResultDto<HomeworkSubmissionDto>> GetSubmissionsAsync(Guid id);
    Task<HomeworkSubmissionDto> GradeAsync(Guid submissionId, GradeSubmissionDto input);
}
public interface IHomeworkSubmissionAppService : IEcCrudAppService<HomeworkSubmissionDto, HomeworkSubmissionCreateUpdateDto>
{
    
}
public interface IExamAppService : IEcCrudAppService<ExamDto, ExamCreateUpdateDto>
{
    Task<ExamAttemptDto> SubmitAsync(Guid id, SubmitExamDto input);
    Task<PlacementQuestionDto> PlacementStartAsync(PlacementStartDto input);
    Task<PlacementQuestionDto> PlacementAnswerAsync(Guid attemptId, PlacementAnswerDto input);
    Task<PlacementQuestionDto> PlacementResultAsync(Guid attemptId);
}
public interface IExamAttemptAppService : IEcCrudAppService<ExamAttemptDto, ExamAttemptCreateUpdateDto>
{
    
}
public interface IVocabularyAppService : IEcCrudAppService<VocabularyDto, VocabularyCreateUpdateDto>
{
    
}
public interface ISrsCardAppService : IEcCrudAppService<SrsCardDto, SrsCardCreateUpdateDto>
{
    Task<ListResultDto<SrsCardDto>> GetQueueAsync(EcListInput input);
    Task<SrsCardDto> ReviewAsync(SrsReviewDto input);
    Task<ListResultDto<SrsCardDto>> CreateFromVocabularyAsync(SrsFromVocabularyDto input);
}
public interface IMasteryAppService : IEcCrudAppService<MasteryDto, MasteryCreateUpdateDto>
{
    Task<ListResultDto<MasteryDto>> GetByStudentAsync(Guid studentId);
    Task<ListResultDto<MasteryDto>> RecomputeAsync(Guid studentId);
}
public interface IAiUsageAppService : IEcCrudAppService<AiUsageDto, AiUsageCreateUpdateDto>
{
    
}
public interface ILeaveRequestAppService : IEcCrudAppService<LeaveRequestDto, LeaveRequestCreateUpdateDto>
{
    
}
public interface IZaloMessageLogAppService : IEcCrudAppService<ZaloMessageLogDto, ZaloMessageLogCreateUpdateDto>
{
    
}

public interface IDashboardAppService : IApplicationService
{
    Task<DashboardDto> GetAdminAsync();
    Task<DashboardDto> GetStudentAsync();
    Task<DashboardDto> GetParentAsync();
    Task<DashboardDto> GetTeacherAsync();
}
public interface IReportAppService : IApplicationService
{
    Task<ReportDto> GetOverviewAsync(EcListInput input);
    Task<ReportDto> GetRevenueAsync(EcListInput input);
    Task<ReportDto> GetAttendanceAsync(EcListInput input);
    Task<ReportDto> GetAtRiskAsync(EcListInput input);
    /// <summary>Danh sách học viên nguy cơ chấm điểm (B8), chỉ Active và score &gt; 0.</summary>
    Task<ListResultDto<AtRiskStudentDto>> GetAtRiskStudentsAsync(Guid? branchId, string? level, string? search);
    Task<StudentCareTaskDto> CreateCareTaskAsync(CreateStudentCareTaskDto input);
    Task<ListResultDto<StudentCareTaskDto>> GetCareTasksAsync(string? status, bool mineOnly, Guid? studentId);
    Task<StudentCareTaskDto> UpdateCareTaskAsync(Guid id, UpdateStudentCareTaskDto input);
    Task<GenerateStudentCareTasksResultDto> GenerateCareTasksAsync(GenerateStudentCareTasksDto? input);
}
public interface IAiAppService : IApplicationService
{
    Task<AiResultDto> PronunciationAsync(AiTextDto input);
    Task<AiResultDto> WritingAsync(AiTextDto input);
    Task<AiResultDto> GenerateQuestionsAsync(AiTextDto input);
    Task<AiResultDto> ExplainAsync(AiTextDto input);
    Task<AiQuotaDto> GetQuotaAsync();
}
public interface IParentPortalAppService : IApplicationService
{
    Task<ListResultDto<StudentProfileDto>> GetChildrenAsync();
    Task<ListResultDto<ParentReportDto>> GetReportsAsync();
    /// <summary>Báo cáo định kỳ week/month (B7). studentId ngoài phạm vi quyền trả danh sách rỗng.</summary>
    Task<ListResultDto<PeriodicParentReportDto>> GetPeriodicReportsAsync(string? period, Guid? studentId);
    /// <summary>Đơn nghỉ phép (B9): phụ huynh chỉ con mình, học viên chỉ mình,
    /// nhân viên có Attendance.Default/admin xem tất cả.</summary>
    Task<PagedResultDto<LeaveRequestDto>> GetLeaveRequestsAsync(LeaveRequestListInput input);
    Task<LeaveRequestDto> CreateLeaveRequestAsync(CreateLeaveRequestDto input);
    /// <summary>Duyệt/từ chối: chỉ nhân viên Attendance.Edit; Approved kèm buổi
    /// học sinh MakeupCredit + Attendance Excused.</summary>
    Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid id, ReviewLeaveRequestDto input);
    Task<LeaveRequestDto> CancelLeaveRequestAsync(Guid id);
}
public interface ISettingAppService : IApplicationService
{
    Task<SettingsDto> GetAsync();
    Task<SettingsDto> UpdateAsync(UpdateSettingsDto input);
    Task<ChannelStatusDto> GetZaloStatusAsync();
    Task<ChannelStatusDto> GetPaymentStatusAsync();
    Task<ZaloMessageLogDto> SendZaloAsync(ZaloSendDto input);
}
