using LINGYUN.Abp.EnglishCenter.Learning;
using Volo.Abp.Domain.Entities.Auditing;
using Volo.Abp.MultiTenancy;

namespace LINGYUN.Abp.EnglishCenter;

/// <summary>Base entity English Center: audit đầy đủ, soft-delete, multi-tenant.</summary>
public abstract class EcEntity : FullAuditedAggregateRoot<Guid>, IMultiTenant
{
    public virtual Guid? TenantId { get; protected set; }
    protected EcEntity() { }
    protected EcEntity(Guid id, Guid? tenantId = null) : base(id) { TenantId = tenantId; }
}

public class BranchProfile : EcEntity
{
    protected BranchProfile() { }
    public BranchProfile(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid OrganizationUnitId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual string? Address { get; set; }
    public virtual string? Phone { get; set; }
    public virtual string? Email { get; set; }
    public virtual Guid? ManagerUserId { get; set; }
    public virtual string? OpeningHours { get; set; }
    public virtual string? VietQrBankBin { get; set; }
    public virtual string? VietQrAccountNo { get; set; }
    public virtual string? VietQrAccountName { get; set; }
    public virtual bool IsActive { get; set; }
}

public class Room : EcEntity
{
    protected Room() { }
    public Room(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid BranchId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual int Capacity { get; set; }
    public virtual string? Floor { get; set; }
    public virtual bool IsActive { get; set; }
}

public class Shift : EcEntity
{
    protected Shift() { }
    public Shift(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? BranchId { get; set; }
    public virtual string Name { get; set; } = string.Empty;
    public virtual int StartMinutes { get; set; }
    public virtual int EndMinutes { get; set; }
    public virtual bool IsActive { get; set; }
}

public class AcademicTerm : EcEntity
{
    protected AcademicTerm() { }
    public AcademicTerm(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual DateTime StartDate { get; set; }
    public virtual DateTime EndDate { get; set; }
    public virtual bool IsCurrent { get; set; }
}

public class Lead : EcEntity
{
    protected Lead() { }
    public Lead(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string FullName { get; set; } = string.Empty;
    public virtual string Phone { get; set; } = string.Empty;
    public virtual string? Email { get; set; }
    public virtual string Source { get; set; } = string.Empty;
    public virtual string Stage { get; set; } = string.Empty;
    public virtual Guid? BranchId { get; set; }
    public virtual Guid? CourseId { get; set; }
    public virtual Guid? AssignedToUserId { get; set; }
    public virtual string? Note { get; set; }
    public virtual DateTime? ExpectedStartDate { get; set; }
    public virtual Guid? ConvertedStudentId { get; set; }
    public virtual string? LostReason { get; set; }
    /// <summary>SĐT chuẩn hoá VN (B5) để chống trùng; tự tính khi lưu/seed.</summary>
    public virtual string? NormalizedPhone { get; set; }
    public virtual DateTime? FirstContactedAt { get; set; }
    public virtual DateTime? LastContactedAt { get; set; }
    public virtual DateTime? NextFollowUpAt { get; set; }
    public virtual string? FollowUpNote { get; set; }
    public virtual int ContactAttempts { get; set; }
}

public class Appointment : EcEntity
{
    protected Appointment() { }
    public Appointment(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? LeadId { get; set; }
    public virtual string FullName { get; set; } = string.Empty;
    public virtual string Phone { get; set; } = string.Empty;
    public virtual Guid? BranchId { get; set; }
    public virtual string Type { get; set; } = string.Empty;
    public virtual DateTime ScheduledAt { get; set; }
    public virtual int DurationMinutes { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual Guid? TeacherId { get; set; }
    public virtual string? ResultNote { get; set; }
    public virtual Guid? ConvertedStudentId { get; set; }
}

public class StudentProfile : EcEntity
{
    protected StudentProfile() { }
    public StudentProfile(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? UserId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string FullName { get; set; } = string.Empty;
    public virtual string? Phone { get; set; }
    public virtual string? Email { get; set; }
    public virtual DateTime? DateOfBirth { get; set; }
    public virtual Guid? BranchId { get; set; }
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Goal { get; set; }
    public virtual int RemainingSessions { get; set; }
    public virtual int TotalSessions { get; set; }
    public virtual string? GuardianName { get; set; }
    public virtual string? GuardianPhone { get; set; }
    public virtual bool ConsentMedia { get; set; }
    public virtual bool ConsentData { get; set; }
    public virtual DateTime? EnrollmentDate { get; set; }
}

public class ParentProfile : EcEntity
{
    protected ParentProfile() { }
    public ParentProfile(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? UserId { get; set; }
    public virtual string FullName { get; set; } = string.Empty;
    public virtual string Phone { get; set; } = string.Empty;
    public virtual string? Email { get; set; }
    public virtual string? Address { get; set; }
    public virtual string? Occupation { get; set; }
}

public class StudentParent : EcEntity
{
    protected StudentParent() { }
    public StudentParent(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual Guid ParentId { get; set; }
    public virtual string Relationship { get; set; } = string.Empty;
    public virtual bool IsPrimary { get; set; }
    public virtual bool CanViewFinance { get; set; }
    public virtual bool CanViewReports { get; set; }
}

public class TeacherProfile : EcEntity
{
    protected TeacherProfile() { }
    public TeacherProfile(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? UserId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string FullName { get; set; } = string.Empty;
    public virtual string? Phone { get; set; }
    public virtual string? Email { get; set; }
    public virtual Guid? BranchId { get; set; }
    public virtual string? Specialties { get; set; }
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual decimal HourlyRate { get; set; }
    public virtual decimal RatePerSession { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Bio { get; set; }
}

public class Course : EcEntity
{
    protected Course() { }
    public Course(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual string? StageName { get; set; }
    public virtual string? Description { get; set; }
    public virtual int TotalSessions { get; set; }
    public virtual int DurationWeeks { get; set; }
    public virtual decimal TuitionFee { get; set; }
    public virtual bool IsActive { get; set; }
}

public class CourseStage : EcEntity
{
    protected CourseStage() { }
    public CourseStage(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? CourseId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual int Order { get; set; }
    public virtual string? Description { get; set; }
    public virtual bool IsActive { get; set; }
}

public class CourseUnit : EcEntity
{
    protected CourseUnit() { }
    public CourseUnit(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? CourseId { get; set; }
    public virtual Guid? StageId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual int Order { get; set; }
    public virtual string? Description { get; set; }
    public virtual bool IsActive { get; set; }
}

public class CourseChapter : EcEntity
{
    protected CourseChapter() { }
    public CourseChapter(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid UnitId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual int Order { get; set; }
    public virtual string? Description { get; set; }
    public virtual bool IsActive { get; set; }
}

public class Question : EcEntity
{
    protected Question() { }
    public Question(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? CourseId { get; set; }
    public virtual Guid? ChapterId { get; set; }
    public virtual string Type { get; set; } = string.Empty;
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual string Skill { get; set; } = string.Empty;
    public virtual string Content { get; set; } = string.Empty;
    public virtual string OptionsJson { get; set; } = string.Empty;
    public virtual string CorrectAnswer { get; set; } = string.Empty;
    public virtual string? Explanation { get; set; }
    public virtual string? AudioUrl { get; set; }
    public virtual string? ImageUrl { get; set; }
    public virtual decimal Score { get; set; }
    public virtual bool IsActive { get; set; }
    /// <summary>
    /// Duyệt nội dung (B16): Draft/PendingReview/Approved/Rejected.
    /// Mặc định Approved cho seed + dữ liệu cũ; tạo mới qua CRUD/import
    /// bị ép về Draft ở QuestionAppService. Học viên chỉ thấy Approved.
    /// </summary>
    public virtual string ReviewStatus { get; set; } = QuestionReviewStatuses.Approved;
    /// <summary>Lý do từ chối gần nhất (xoá khi duyệt).</summary>
    public virtual string? ReviewNote { get; set; }
    public virtual DateTime? ReviewedAt { get; set; }
    public virtual Guid? ReviewedByUserId { get; set; }
}

public class ClassGroup : EcEntity
{
    protected ClassGroup() { }
    public ClassGroup(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual Guid CourseId { get; set; }
    public virtual Guid BranchId { get; set; }
    public virtual Guid? RoomId { get; set; }
    public virtual Guid TeacherId { get; set; }
    public virtual Guid? AcademicTermId { get; set; }
    public virtual DateTime StartDate { get; set; }
    public virtual DateTime EndDate { get; set; }
    public virtual int MaxStudents { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual string DaysOfWeek { get; set; } = string.Empty;
    public virtual int StartMinutes { get; set; }
    public virtual int EndMinutes { get; set; }
}

public class ClassStudent : EcEntity
{
    protected ClassStudent() { }
    public ClassStudent(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid ClassId { get; set; }
    public virtual Guid StudentId { get; set; }
    public virtual DateTime EnrolledAt { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual int RemainingSessions { get; set; }
}

public class ClassSession : EcEntity
{
    protected ClassSession() { }
    public ClassSession(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid ClassId { get; set; }
    public virtual Guid BranchId { get; set; }
    public virtual Guid? RoomId { get; set; }
    public virtual Guid TeacherId { get; set; }
    public virtual DateTime Date { get; set; }
    public virtual int StartMinutes { get; set; }
    public virtual int EndMinutes { get; set; }
    public virtual string? Topic { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual Guid? LessonId { get; set; }
    public virtual string? Note { get; set; }
}

public class Attendance : EcEntity
{
    protected Attendance() { }
    public Attendance(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid SessionId { get; set; }
    public virtual Guid StudentId { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Note { get; set; }
    public virtual Guid? MarkedByUserId { get; set; }
    public virtual bool Deducted { get; set; }
}

public class MakeupCredit : EcEntity
{
    protected MakeupCredit() { }
    public MakeupCredit(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual Guid? SourceSessionId { get; set; }
    public virtual string? Reason { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual DateTime? ExpiresAt { get; set; }
    public virtual Guid? UsedSessionId { get; set; }
}

public class TuitionPackage : EcEntity
{
    protected TuitionPackage() { }
    public TuitionPackage(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string Name { get; set; } = string.Empty;
    public virtual Guid? CourseId { get; set; }
    public virtual string Type { get; set; } = string.Empty;
    public virtual int SessionCount { get; set; }
    public virtual decimal Price { get; set; }
    public virtual int DurationDays { get; set; }
    public virtual string? Description { get; set; }
    public virtual bool IsActive { get; set; }
}

public class Invoice : EcEntity
{
    protected Invoice() { }
    public Invoice(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual Guid StudentId { get; set; }
    public virtual Guid? BranchId { get; set; }
    public virtual Guid? TuitionPackageId { get; set; }
    public virtual Guid? MembershipId { get; set; }
    public virtual decimal Amount { get; set; }
    public virtual decimal Discount { get; set; }
    public virtual decimal PaidAmount { get; set; }
    public virtual DateTime DueDate { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Note { get; set; }
    public virtual DateTime IssuedAt { get; set; }
}

public class Payment : EcEntity
{
    protected Payment() { }
    public Payment(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual Guid? InvoiceId { get; set; }
    public virtual Guid? StudentId { get; set; }
    public virtual Guid? MembershipId { get; set; }
    public virtual decimal Amount { get; set; }
    public virtual string Method { get; set; } = string.Empty;
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Provider { get; set; }
    public virtual string? TransactionRef { get; set; }
    public virtual string? QrPayload { get; set; }
    public virtual DateTime? PaidAt { get; set; }
    public virtual Guid? ConfirmedByUserId { get; set; }
    public virtual string? Note { get; set; }
}

public class Receipt : EcEntity
{
    protected Receipt() { }
    public Receipt(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Code { get; set; } = string.Empty;
    public virtual Guid PaymentId { get; set; }
    public virtual Guid? StudentId { get; set; }
    public virtual decimal Amount { get; set; }
    public virtual DateTime IssuedAt { get; set; }
    public virtual Guid? IssuedByUserId { get; set; }
    public virtual string? Note { get; set; }
}

public class CashbookEntry : EcEntity
{
    protected CashbookEntry() { }
    public CashbookEntry(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual DateTime Date { get; set; }
    public virtual string Type { get; set; } = string.Empty;
    public virtual string Category { get; set; } = string.Empty;
    public virtual decimal Amount { get; set; }
    public virtual string? Description { get; set; }
    public virtual Guid? BranchId { get; set; }
    public virtual Guid? RelatedPaymentId { get; set; }
}

public class Payroll : EcEntity
{
    protected Payroll() { }
    public Payroll(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid TeacherId { get; set; }
    public virtual string Period { get; set; } = string.Empty;
    public virtual int SessionCount { get; set; }
    public virtual double Hours { get; set; }
    public virtual decimal RatePerSession { get; set; }
    public virtual decimal GrossAmount { get; set; }
    public virtual decimal Bonus { get; set; }
    public virtual decimal Deduction { get; set; }
    public virtual decimal NetAmount { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual DateTime CalculatedAt { get; set; }
}

public class Membership : EcEntity
{
    protected Membership() { }
    public Membership(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? StudentId { get; set; }
    public virtual Guid? ParentId { get; set; }
    public virtual string PlanName { get; set; } = string.Empty;
    public virtual string Type { get; set; } = string.Empty;
    public virtual decimal Price { get; set; }
    public virtual DateTime StartDate { get; set; }
    public virtual DateTime EndDate { get; set; }
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? MemberStudentIdsJson { get; set; }
}

public class Lesson : EcEntity
{
    protected Lesson() { }
    public Lesson(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? CourseId { get; set; }
    public virtual Guid? UnitId { get; set; }
    public virtual Guid? ChapterId { get; set; }
    public virtual string Title { get; set; } = string.Empty;
    public virtual string? Content { get; set; }
    public virtual string? VideoUrl { get; set; }
    public virtual string? MaterialUrl { get; set; }
    public virtual int Order { get; set; }
    public virtual string CefrLevel { get; set; } = string.Empty;
}

public class Homework : EcEntity
{
    protected Homework() { }
    public Homework(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? ClassId { get; set; }
    public virtual Guid? LessonId { get; set; }
    public virtual string Title { get; set; } = string.Empty;
    public virtual string? Description { get; set; }
    public virtual DateTime DueAt { get; set; }
    public virtual decimal MaxScore { get; set; }
    public virtual string? AttachmentUrl { get; set; }
}

public class HomeworkSubmission : EcEntity
{
    protected HomeworkSubmission() { }
    public HomeworkSubmission(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid HomeworkId { get; set; }
    public virtual Guid StudentId { get; set; }
    public virtual string? Content { get; set; }
    public virtual string? AttachmentUrl { get; set; }
    public virtual DateTime SubmittedAt { get; set; }
    public virtual decimal? Score { get; set; }
    public virtual string? Feedback { get; set; }
    public virtual string Status { get; set; } = string.Empty;
}

public class Exam : EcEntity
{
    protected Exam() { }
    public Exam(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Title { get; set; } = string.Empty;
    public virtual string Type { get; set; } = string.Empty;
    public virtual Guid? CourseId { get; set; }
    public virtual int DurationMinutes { get; set; }
    public virtual decimal TotalScore { get; set; }
    public virtual string QuestionIdsJson { get; set; } = string.Empty;
    public virtual bool IsActive { get; set; }
}

public class ExamAttempt : EcEntity
{
    protected ExamAttempt() { }
    public ExamAttempt(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? ExamId { get; set; }
    public virtual Guid StudentId { get; set; }
    public virtual string Type { get; set; } = string.Empty;
    public virtual DateTime StartedAt { get; set; }
    public virtual DateTime? SubmittedAt { get; set; }
    public virtual decimal Score { get; set; }
    public virtual decimal MaxScore { get; set; }
    public virtual string? CefrResult { get; set; }
    public virtual string AnswersJson { get; set; } = string.Empty;
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? CurrentLevel { get; set; }
}

public class Vocabulary : EcEntity
{
    protected Vocabulary() { }
    public Vocabulary(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Word { get; set; } = string.Empty;
    public virtual string MeaningVi { get; set; } = string.Empty;
    public virtual string? Pronunciation { get; set; }
    public virtual string? Example { get; set; }
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual string? AudioUrl { get; set; }
    public virtual string? Topic { get; set; }
}

public class SrsCard : EcEntity
{
    protected SrsCard() { }
    public SrsCard(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual Guid? VocabularyId { get; set; }
    public virtual string Front { get; set; } = string.Empty;
    public virtual string Back { get; set; } = string.Empty;
    public virtual double Stability { get; set; }
    public virtual double Difficulty { get; set; }
    public virtual DateTime DueAt { get; set; }
    public virtual DateTime? LastReviewAt { get; set; }
    public virtual int Reps { get; set; }
    public virtual int Lapses { get; set; }
    public virtual string State { get; set; } = string.Empty;
}

public class Mastery : EcEntity
{
    protected Mastery() { }
    public Mastery(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual string Skill { get; set; } = string.Empty;
    public virtual string Topic { get; set; } = string.Empty;
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual double Score { get; set; }
}

public class AiUsage : EcEntity
{
    protected AiUsage() { }
    public AiUsage(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid? UserId { get; set; }
    public virtual Guid? StudentId { get; set; }
    public virtual string Feature { get; set; } = string.Empty;
    public virtual int TokensUsed { get; set; }
    public virtual decimal Cost { get; set; }
    public virtual bool Success { get; set; }
    public virtual string? Note { get; set; }
}

public class LeaveRequest : EcEntity
{
    protected LeaveRequest() { }
    public LeaveRequest(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual Guid? ParentId { get; set; }
    public virtual Guid? SessionId { get; set; }
    public virtual DateTime FromDate { get; set; }
    public virtual DateTime ToDate { get; set; }
    public virtual string Reason { get; set; } = string.Empty;
    public virtual string Status { get; set; } = string.Empty;
    public virtual Guid? ReviewedByUserId { get; set; }
    public virtual string? ReviewNote { get; set; }
}

/// <summary>
/// Yêu cầu học viên (B4): hoàn phí (Refund) / bảo lưu (Reserve) / chuyển lớp
/// (Transfer). Duyệt xong thực thi thật trên ClassStudent/Invoice/Payment/
/// CashbookEntry hiện có, ghi audit Reviewed*/Executed*.
/// </summary>
public class StudentChangeRequest : EcEntity
{
    protected StudentChangeRequest() { }
    public StudentChangeRequest(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    /// <summary>Refund | Reserve | Transfer</summary>
    public virtual string Type { get; set; } = string.Empty;
    /// <summary>Pending | Approved | Rejected | Cancelled</summary>
    public virtual string Status { get; set; } = string.Empty;
    public virtual string Reason { get; set; } = string.Empty;
    public virtual Guid? FromClassId { get; set; }
    public virtual Guid? ToClassId { get; set; }
    public virtual Guid? InvoiceId { get; set; }
    public virtual decimal? RequestedAmount { get; set; }
    public virtual decimal? ApprovedAmount { get; set; }
    public virtual DateTime? EffectiveDate { get; set; }
    public virtual DateTime? ResumeDate { get; set; }
    public virtual Guid? ReviewedByUserId { get; set; }
    public virtual string? ReviewNote { get; set; }
    public virtual DateTime? ReviewedAt { get; set; }
    public virtual DateTime? ExecutedAt { get; set; }
    public virtual string? ExecutionNote { get; set; }
}

/// <summary>
/// Việc chăm sóc học viên nguy cơ bỏ học (B8): tạo tay từ danh sách at-risk
/// hoặc sinh hàng loạt theo ngưỡng; ReasonCodes phân tách ";" chống tạo trùng
/// cùng tập lý do khi còn việc đang mở.
/// </summary>
public class StudentCareTask : EcEntity
{
    protected StudentCareTask() { }
    public StudentCareTask(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual string Title { get; set; } = string.Empty;
    /// <summary>Mã lý do nguy cơ tại thời điểm tạo, phân tách ";".</summary>
    public virtual string ReasonCodes { get; set; } = string.Empty;
    public virtual int RiskScore { get; set; }
    /// <summary>low | medium | high | critical</summary>
    public virtual string RiskLevel { get; set; } = string.Empty;
    /// <summary>Low | Normal | High | Urgent</summary>
    public virtual string Priority { get; set; } = string.Empty;
    /// <summary>Open | InProgress | Done | Cancelled</summary>
    public virtual string Status { get; set; } = string.Empty;
    public virtual Guid? AssigneeUserId { get; set; }
    public virtual string? AssigneeName { get; set; }
    public virtual DateTime? DueAt { get; set; }
    public virtual string? Note { get; set; }
    public virtual string? Outcome { get; set; }
    public virtual DateTime? CompletedAt { get; set; }
    public virtual Guid? CompletedByUserId { get; set; }
}

/// <summary>
/// Chứng chỉ hoàn thành khóa (B10): ảnh chụp điểm tại thời điểm cấp
/// (chuyên cần/bài tập/thi/mastery + điểm tổng kết + xếp loại), số hiệu theo
/// năm và mã xác thực công khai khó đoán để chia sẻ/kiểm chứng không cần
/// đăng nhập. Thu hồi (Revoked) giữ nguyên bản ghi + lý do, không xóa.
/// </summary>
public class CourseCertificate : EcEntity
{
    protected CourseCertificate() { }
    public CourseCertificate(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StudentId { get; set; }
    public virtual Guid? ClassId { get; set; }
    public virtual Guid CourseId { get; set; }
    /// <summary>Số hiệu tăng dần theo năm, vd EC-2026-0001 (duy nhất).</summary>
    public virtual string CertificateNo { get; set; } = string.Empty;
    /// <summary>Mã xác thực ngắn khó đoán, duy nhất, dùng cho verify công khai.</summary>
    public virtual string VerificationCode { get; set; } = string.Empty;
    /// <summary>Issued | Revoked</summary>
    public virtual string Status { get; set; } = string.Empty;
    public virtual DateTime IssuedAt { get; set; }
    public virtual Guid? IssuedByUserId { get; set; }
    /// <summary>Điểm tổng kết 0-100 tại thời điểm cấp.</summary>
    public virtual double FinalScore { get; set; }
    /// <summary>Excellent | Good | Fair | Pass</summary>
    public virtual string Grade { get; set; } = string.Empty;
    public virtual string CefrLevel { get; set; } = string.Empty;
    public virtual double AttendancePercent { get; set; }
    public virtual double? HomeworkPercent { get; set; }
    public virtual double? ExamPercent { get; set; }
    public virtual double? MasteryPercent { get; set; }
    public virtual string? RevokeReason { get; set; }
    public virtual string? Note { get; set; }
}

/// <summary>
/// Truyện nghe song ngữ trong thư viện truyện (B12): kịch bản bong bóng thoại
/// theo vai (ScriptJson: role/textEn/textVi/ttsText/voicePitch/voiceRate —
/// cùng schema bong bóng của QuestionType.InteractiveStory), từ vựng trọng
/// tâm (VocabularyJson) và câu hỏi hiểu bài (QuestionsJson, correctIndex chỉ
/// lộ ở API admin). Truyện của ngày chọn deterministic theo ngày VN xoay
/// vòng các truyện IsPublished theo SortOrder.
/// </summary>
public class ListeningStory : EcEntity
{
    protected ListeningStory() { }
    public ListeningStory(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string TitleVi { get; set; } = string.Empty;
    public virtual string TitleEn { get; set; } = string.Empty;
    /// <summary>Học đoạn 1=Beginner, 2=Elementary, 3=Advanced, 4=Expert.</summary>
    public virtual CourseStageLevel Stage { get; set; } = CourseStageLevel.Beginner;
    /// <summary>Nhãn trình độ hiển thị, vd A1/A2/B1/B2.</summary>
    public virtual string Level { get; set; } = string.Empty;
    public virtual string SummaryVi { get; set; } = string.Empty;
    public virtual string SummaryEn { get; set; } = string.Empty;
    /// <summary>Tên icon hoặc emoji ngắn cho bìa truyện.</summary>
    public virtual string CoverIcon { get; set; } = string.Empty;
    public virtual int EstimatedMinutes { get; set; }
    /// <summary>XP thưởng lần đầu hoàn thành đạt (&gt;=60 điểm).</summary>
    public virtual int XpReward { get; set; }
    /// <summary>Linh thạch thưởng lần đầu hoàn thành đạt.</summary>
    public virtual int SpiritStoneReward { get; set; }
    public virtual string ScriptJson { get; set; } = "[]";
    public virtual string VocabularyJson { get; set; } = "[]";
    public virtual string QuestionsJson { get; set; } = "[]";
    public virtual int SortOrder { get; set; }
    public virtual bool IsPublished { get; set; }
}

/// <summary>
/// Tiến độ một học viên với một truyện (B12), duy nhất theo (StoryId, UserId).
/// XP/linh thạch chỉ thưởng lần đầu đạt passed và cộng thẳng vào
/// LearnerProfile qua LearnerEngine (không ledger song song); làm lại chỉ cập
/// nhật Best*/AttemptCount. FirstCompletedAt = lần đầu đạt, LastCompletedAt =
/// lần làm gần nhất.
/// </summary>
public class StoryCompletion : EcEntity
{
    protected StoryCompletion() { }
    public StoryCompletion(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid StoryId { get; set; }
    public virtual Guid UserId { get; set; }
    /// <summary>Điểm cao nhất 0-100.</summary>
    public virtual int BestScore { get; set; }
    public virtual int BestCorrectCount { get; set; }
    public virtual int TotalQuestions { get; set; }
    public virtual int AttemptCount { get; set; }
    /// <summary>Tổng XP đã thưởng cho truyện này (chỉ lần đầu đạt).</summary>
    public virtual int XpAwarded { get; set; }
    public virtual int SpiritStoneAwarded { get; set; }
    public virtual DateTime? FirstCompletedAt { get; set; }
    public virtual DateTime LastCompletedAt { get; set; }
}

public class EcSetting : EcEntity
{
    protected EcSetting() { }
    public EcSetting(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Key { get; set; } = string.Empty;
    public virtual string? Value { get; set; }
    public virtual string? Description { get; set; }
    public virtual bool IsSecret { get; set; }
}

public class ZaloMessageLog : EcEntity
{
    protected ZaloMessageLog() { }
    public ZaloMessageLog(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual string Recipient { get; set; } = string.Empty;
    public virtual string? TemplateId { get; set; }
    public virtual string Content { get; set; } = string.Empty;
    public virtual string Status { get; set; } = string.Empty;
    public virtual string? Error { get; set; }
}

/// <summary>
/// Mã giới thiệu bạn bè của một user (B14): mỗi user tối đa 1 mã EC-XXXXXX
/// (unique UserId + unique Code), tạo lười lần đầu mở referral/me, idempotent.
/// ReferrerName là ảnh chụp tên hiển thị để admin/thống kê không phải join Identity.
/// </summary>
public class ReferralCode : EcEntity
{
    protected ReferralCode() { }
    public ReferralCode(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid UserId { get; set; }
    public virtual string Code { get; set; } = string.Empty;
    public virtual string? ReferrerName { get; set; }
}

/// <summary>
/// Một lượt giới thiệu (B14): bạn bè nộp mã + SĐT qua referral/apply, hệ thống
/// tạo Lead nguồn Referral (LeadId) cho CRM chăm sóc; nhân viên convert khi
/// người được giới thiệu nhập học -&gt; Status Rewarded + thưởng linh thạch cho
/// người giới thiệu đúng 1 lần (RewardSpiritStones/ConvertedTime ghi tại chỗ,
/// convert lại idempotent). Cap 10 thưởng/tháng/người (giờ VN) chống gian lận.
/// Chống trùng: NormalizedPhone duy nhất trong các referral Pending/Rewarded
/// (kiểm tra ở app service; Rejected được nộp lại).
/// </summary>
public class Referral : EcEntity
{
    protected Referral() { }
    public Referral(Guid id, Guid? tenantId = null) : base(id, tenantId) { }
    public virtual Guid ReferralCodeId { get; set; }
    /// <summary>Chủ mã (người giới thiệu) — denorm để lọc/thống kê/cap không join.</summary>
    public virtual Guid ReferrerUserId { get; set; }
    /// <summary>Mã đã dùng — denorm cho admin list.</summary>
    public virtual string Code { get; set; } = string.Empty;
    public virtual string ReferredName { get; set; } = string.Empty;
    public virtual string ReferredPhone { get; set; } = string.Empty;
    /// <summary>SĐT chuẩn hoá VN (LeadRules.NormalizePhone) để chống trùng/tự giới thiệu.</summary>
    public virtual string NormalizedPhone { get; set; } = string.Empty;
    /// <summary>Pending | Rewarded | Rejected.</summary>
    public virtual string Status { get; set; } = string.Empty;
    /// <summary>Linh thạch đã thưởng (0 khi chưa Rewarded).</summary>
    public virtual int RewardSpiritStones { get; set; }
    public virtual Guid? LeadId { get; set; }
    public virtual string? Note { get; set; }
    /// <summary>Mốc convert/thưởng (UTC); null khi chưa Rewarded.</summary>
    public virtual DateTime? ConvertedTime { get; set; }
    public virtual Guid? ConvertedByUserId { get; set; }
    public virtual string? RejectReason { get; set; }
}
