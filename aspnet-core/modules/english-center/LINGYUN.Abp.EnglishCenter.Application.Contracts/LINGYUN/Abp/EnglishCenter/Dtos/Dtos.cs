using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

public class EcListInput : PagedAndSortedResultRequestDto
{
    public string? Filter { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? StudentId { get; set; }
    public Guid? TeacherId { get; set; }
    public Guid? ClassId { get; set; }
    public Guid? CourseId { get; set; }
    public Guid? SessionId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? LeadId { get; set; }
    public Guid? InvoiceId { get; set; }
    public Guid? HomeworkId { get; set; }
    public Guid? UnitId { get; set; }
    public Guid? ChapterId { get; set; }
    public Guid? StageId { get; set; }
    public string? Status { get; set; }
    public string? Stage { get; set; }
    public string? CefrLevel { get; set; }
    public string? Type { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

public class BranchProfileDto : AuditedEntityDto<Guid>
{
    public Guid OrganizationUnitId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public Guid? ManagerUserId { get; set; }
    public string? OpeningHours { get; set; }
    public string? VietQrBankBin { get; set; }
    public string? VietQrAccountNo { get; set; }
    public string? VietQrAccountName { get; set; }
    public bool IsActive { get; set; }
}
public class BranchProfileCreateUpdateDto
{
    public Guid OrganizationUnitId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public Guid? ManagerUserId { get; set; }
    public string? OpeningHours { get; set; }
    public string? VietQrBankBin { get; set; }
    public string? VietQrAccountNo { get; set; }
    public string? VietQrAccountName { get; set; }
    public bool IsActive { get; set; }
}

public class RoomDto : AuditedEntityDto<Guid>
{
    public Guid BranchId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string? Floor { get; set; }
    public bool IsActive { get; set; }
}
public class RoomCreateUpdateDto
{
    public Guid BranchId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string? Floor { get; set; }
    public bool IsActive { get; set; }
}

public class ShiftDto : AuditedEntityDto<Guid>
{
    public Guid? BranchId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public bool IsActive { get; set; }
}
public class ShiftCreateUpdateDto
{
    public Guid? BranchId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public bool IsActive { get; set; }
}

public class AcademicTermDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsCurrent { get; set; }
}
public class AcademicTermCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsCurrent { get; set; }
}

public class LeadDto : AuditedEntityDto<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string Source { get; set; } = string.Empty;
    public string Stage { get; set; } = string.Empty;
    public Guid? BranchId { get; set; }
    public Guid? CourseId { get; set; }
    public Guid? AssignedToUserId { get; set; }
    public string? Note { get; set; }
    public DateTime? ExpectedStartDate { get; set; }
    public Guid? ConvertedStudentId { get; set; }
    public string? LostReason { get; set; }
    public string? BranchName { get; set; }
    public string? AssignedToUserName { get; set; }
    public string? NormalizedPhone { get; set; }
    public DateTime? FirstContactedAt { get; set; }
    public DateTime? LastContactedAt { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public string? FollowUpNote { get; set; }
    public int ContactAttempts { get; set; }
    /// <summary>Hạn SLA liên hệ đầu tiên = CreationTime + 4 giờ (UTC).</summary>
    public DateTime SlaDueAt { get; set; }
    /// <summary>Met | Breached | DueSoon | Pending | NotApplicable.</summary>
    public string SlaStatus { get; set; } = string.Empty;
}
public class LeadCreateUpdateDto
{
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string Source { get; set; } = string.Empty;
    public string Stage { get; set; } = string.Empty;
    public Guid? BranchId { get; set; }
    public Guid? CourseId { get; set; }
    public Guid? AssignedToUserId { get; set; }
    public string? Note { get; set; }
    public DateTime? ExpectedStartDate { get; set; }
    public Guid? ConvertedStudentId { get; set; }
    public string? LostReason { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public string? FollowUpNote { get; set; }
}

public class AppointmentDto : AuditedEntityDto<Guid>
{
    public Guid? LeadId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public Guid? BranchId { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTime ScheduledAt { get; set; }
    public int DurationMinutes { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? TeacherId { get; set; }
    public string? ResultNote { get; set; }
    public Guid? ConvertedStudentId { get; set; }
}
public class AppointmentCreateUpdateDto
{
    public Guid? LeadId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public Guid? BranchId { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTime ScheduledAt { get; set; }
    public int DurationMinutes { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? TeacherId { get; set; }
    public string? ResultNote { get; set; }
    public Guid? ConvertedStudentId { get; set; }
}

public class StudentProfileDto : AuditedEntityDto<Guid>
{
    public Guid? UserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Guid? BranchId { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Goal { get; set; }
    public int RemainingSessions { get; set; }
    public int TotalSessions { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public bool ConsentMedia { get; set; }
    public bool ConsentData { get; set; }
    public DateTime? EnrollmentDate { get; set; }
    public string? BranchName { get; set; }
}
public class StudentProfileCreateUpdateDto
{
    public Guid? UserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public Guid? BranchId { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Goal { get; set; }
    public int RemainingSessions { get; set; }
    public int TotalSessions { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public bool ConsentMedia { get; set; }
    public bool ConsentData { get; set; }
    public DateTime? EnrollmentDate { get; set; }
}

public class ParentProfileDto : AuditedEntityDto<Guid>
{
    public Guid? UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? Occupation { get; set; }
}
public class ParentProfileCreateUpdateDto
{
    public Guid? UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? Occupation { get; set; }
}

public class StudentParentDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public Guid ParentId { get; set; }
    public string Relationship { get; set; } = string.Empty;
    public bool IsPrimary { get; set; }
    public bool CanViewFinance { get; set; }
    public bool CanViewReports { get; set; }
}
public class StudentParentCreateUpdateDto
{
    public Guid StudentId { get; set; }
    public Guid ParentId { get; set; }
    public string Relationship { get; set; } = string.Empty;
    public bool IsPrimary { get; set; }
    public bool CanViewFinance { get; set; }
    public bool CanViewReports { get; set; }
}

public class TeacherProfileDto : AuditedEntityDto<Guid>
{
    public Guid? UserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public Guid? BranchId { get; set; }
    public string? Specialties { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public decimal HourlyRate { get; set; }
    public decimal RatePerSession { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Bio { get; set; }
}
public class TeacherProfileCreateUpdateDto
{
    public Guid? UserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public Guid? BranchId { get; set; }
    public string? Specialties { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public decimal HourlyRate { get; set; }
    public decimal RatePerSession { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Bio { get; set; }
}

public class CourseDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public string? StageName { get; set; }
    public string? Description { get; set; }
    public int TotalSessions { get; set; }
    public int DurationWeeks { get; set; }
    public decimal TuitionFee { get; set; }
    public bool IsActive { get; set; }
}
public class CourseCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public string? StageName { get; set; }
    public string? Description { get; set; }
    public int TotalSessions { get; set; }
    public int DurationWeeks { get; set; }
    public decimal TuitionFee { get; set; }
    public bool IsActive { get; set; }
}

public class CourseStageDto : AuditedEntityDto<Guid>
{
    public Guid? CourseId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
public class CourseStageCreateUpdateDto
{
    public Guid? CourseId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class CourseUnitDto : AuditedEntityDto<Guid>
{
    public Guid? CourseId { get; set; }
    public Guid? StageId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
public class CourseUnitCreateUpdateDto
{
    public Guid? CourseId { get; set; }
    public Guid? StageId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class CourseChapterDto : AuditedEntityDto<Guid>
{
    public Guid UnitId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
public class CourseChapterCreateUpdateDto
{
    public Guid UnitId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class QuestionDto : AuditedEntityDto<Guid>
{
    public Guid? CourseId { get; set; }
    public Guid? ChapterId { get; set; }
    public string Type { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = string.Empty;
    public string CorrectAnswer { get; set; } = string.Empty;
    public string? Explanation { get; set; }
    public string? AudioUrl { get; set; }
    public string? ImageUrl { get; set; }
    public decimal Score { get; set; }
    public bool IsActive { get; set; }
    /// <summary>B16: Draft/PendingReview/Approved/Rejected.</summary>
    public string ReviewStatus { get; set; } = string.Empty;
    public string? ReviewNote { get; set; }
    public DateTime? ReviewedAt { get; set; }
}
public class QuestionCreateUpdateDto
{
    public Guid? CourseId { get; set; }
    public Guid? ChapterId { get; set; }
    public string Type { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = string.Empty;
    public string CorrectAnswer { get; set; } = string.Empty;
    public string? Explanation { get; set; }
    public string? AudioUrl { get; set; }
    public string? ImageUrl { get; set; }
    public decimal Score { get; set; }
    public bool IsActive { get; set; }
}

public class ClassDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid CourseId { get; set; }
    public Guid BranchId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid TeacherId { get; set; }
    public Guid? AcademicTermId { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int MaxStudents { get; set; }
    public string Status { get; set; } = string.Empty;
    public string DaysOfWeek { get; set; } = string.Empty;
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public string? CourseName { get; set; }
    public string? TeacherName { get; set; }
    public string? RoomName { get; set; }
    public int StudentCount { get; set; }
}
public class ClassCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid CourseId { get; set; }
    public Guid BranchId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid TeacherId { get; set; }
    public Guid? AcademicTermId { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int MaxStudents { get; set; }
    public string Status { get; set; } = string.Empty;
    public string DaysOfWeek { get; set; } = string.Empty;
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
}

public class ClassStudentDto : AuditedEntityDto<Guid>
{
    public Guid ClassId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime EnrolledAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public int RemainingSessions { get; set; }
}
public class ClassStudentCreateUpdateDto
{
    public Guid ClassId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime EnrolledAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public int RemainingSessions { get; set; }
}

public class SessionDto : AuditedEntityDto<Guid>
{
    public Guid ClassId { get; set; }
    public Guid BranchId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid TeacherId { get; set; }
    public DateTime Date { get; set; }
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public string? Topic { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? LessonId { get; set; }
    public string? Note { get; set; }
    public string? ClassName { get; set; }
    public string? TeacherName { get; set; }
    public string? RoomName { get; set; }
}
public class SessionCreateUpdateDto
{
    public Guid ClassId { get; set; }
    public Guid BranchId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid TeacherId { get; set; }
    public DateTime Date { get; set; }
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public string? Topic { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? LessonId { get; set; }
    public string? Note { get; set; }
}

public class AttendanceDto : AuditedEntityDto<Guid>
{
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid? MarkedByUserId { get; set; }
    public bool Deducted { get; set; }
    public string? StudentName { get; set; }
}
public class AttendanceCreateUpdateDto
{
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid? MarkedByUserId { get; set; }
    public bool Deducted { get; set; }
}

public class MakeupCreditDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public Guid? SourceSessionId { get; set; }
    public string? Reason { get; set; }
    /// <summary>Available | Booked | Used | Expired (quá hạn hiển thị, không ghi DB) | Cancelled.</summary>
    public string Status { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public Guid? UsedSessionId { get; set; }
    // Enrich B9 (makeup/credits, book, cancel booking).
    public string? StudentName { get; set; }
    public DateTime? SourceSessionDate { get; set; }
    public string? SourceClassName { get; set; }
    public DateTime? UsedSessionDate { get; set; }
    public int? UsedSessionStartMinutes { get; set; }
    public int? UsedSessionEndMinutes { get; set; }
    public string? UsedClassName { get; set; }
}
public class MakeupCreditCreateUpdateDto
{
    public Guid StudentId { get; set; }
    public Guid? SourceSessionId { get; set; }
    public string? Reason { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public Guid? UsedSessionId { get; set; }
}

public class TuitionPackageDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? CourseId { get; set; }
    public string Type { get; set; } = string.Empty;
    public int SessionCount { get; set; }
    public decimal Price { get; set; }
    public int DurationDays { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
public class TuitionPackageCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? CourseId { get; set; }
    public string Type { get; set; } = string.Empty;
    public int SessionCount { get; set; }
    public decimal Price { get; set; }
    public int DurationDays { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class InvoiceDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? TuitionPackageId { get; set; }
    public Guid? MembershipId { get; set; }
    public decimal Amount { get; set; }
    public decimal Discount { get; set; }
    public decimal PaidAmount { get; set; }
    public DateTime DueDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public DateTime IssuedAt { get; set; }
    public decimal RemainingAmount { get; set; }
    public string? StudentName { get; set; }
}
public class InvoiceCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? TuitionPackageId { get; set; }
    public Guid? MembershipId { get; set; }
    public decimal Amount { get; set; }
    public decimal Discount { get; set; }
    public decimal PaidAmount { get; set; }
    public DateTime DueDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public DateTime IssuedAt { get; set; }
}

public class PaymentDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public Guid? InvoiceId { get; set; }
    public Guid? StudentId { get; set; }
    public Guid? MembershipId { get; set; }
    public decimal Amount { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Provider { get; set; }
    public string? TransactionRef { get; set; }
    public string? QrPayload { get; set; }
    public DateTime? PaidAt { get; set; }
    public Guid? ConfirmedByUserId { get; set; }
    public string? Note { get; set; }
}
public class PaymentCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public Guid? InvoiceId { get; set; }
    public Guid? StudentId { get; set; }
    public Guid? MembershipId { get; set; }
    public decimal Amount { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Provider { get; set; }
    public string? TransactionRef { get; set; }
    public string? QrPayload { get; set; }
    public DateTime? PaidAt { get; set; }
    public Guid? ConfirmedByUserId { get; set; }
    public string? Note { get; set; }
}

public class ReceiptDto : AuditedEntityDto<Guid>
{
    public string Code { get; set; } = string.Empty;
    public Guid PaymentId { get; set; }
    public Guid? StudentId { get; set; }
    public decimal Amount { get; set; }
    public DateTime IssuedAt { get; set; }
    public Guid? IssuedByUserId { get; set; }
    public string? Note { get; set; }
}
public class ReceiptCreateUpdateDto
{
    public string Code { get; set; } = string.Empty;
    public Guid PaymentId { get; set; }
    public Guid? StudentId { get; set; }
    public decimal Amount { get; set; }
    public DateTime IssuedAt { get; set; }
    public Guid? IssuedByUserId { get; set; }
    public string? Note { get; set; }
}

public class CashbookEntryDto : AuditedEntityDto<Guid>
{
    public DateTime Date { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Description { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? RelatedPaymentId { get; set; }
}
public class CashbookEntryCreateUpdateDto
{
    public DateTime Date { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Description { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? RelatedPaymentId { get; set; }
}

public class PayrollDto : AuditedEntityDto<Guid>
{
    public Guid TeacherId { get; set; }
    public string Period { get; set; } = string.Empty;
    public int SessionCount { get; set; }
    public double Hours { get; set; }
    public decimal RatePerSession { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal Bonus { get; set; }
    public decimal Deduction { get; set; }
    public decimal NetAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CalculatedAt { get; set; }
}
public class PayrollCreateUpdateDto
{
    public Guid TeacherId { get; set; }
    public string Period { get; set; } = string.Empty;
    public int SessionCount { get; set; }
    public double Hours { get; set; }
    public decimal RatePerSession { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal Bonus { get; set; }
    public decimal Deduction { get; set; }
    public decimal NetAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CalculatedAt { get; set; }
}

public class MembershipDto : AuditedEntityDto<Guid>
{
    public Guid? StudentId { get; set; }
    public Guid? ParentId { get; set; }
    public string PlanName { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? MemberStudentIdsJson { get; set; }
}
public class MembershipCreateUpdateDto
{
    public Guid? StudentId { get; set; }
    public Guid? ParentId { get; set; }
    public string PlanName { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? MemberStudentIdsJson { get; set; }
}

public class LessonDto : AuditedEntityDto<Guid>
{
    public Guid? CourseId { get; set; }
    public Guid? UnitId { get; set; }
    public Guid? ChapterId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? VideoUrl { get; set; }
    public string? MaterialUrl { get; set; }
    public int Order { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
}
public class LessonCreateUpdateDto
{
    public Guid? CourseId { get; set; }
    public Guid? UnitId { get; set; }
    public Guid? ChapterId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? VideoUrl { get; set; }
    public string? MaterialUrl { get; set; }
    public int Order { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
}

public class HomeworkDto : AuditedEntityDto<Guid>
{
    public Guid? ClassId { get; set; }
    public Guid? LessonId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime DueAt { get; set; }
    public decimal MaxScore { get; set; }
    public string? AttachmentUrl { get; set; }
}
public class HomeworkCreateUpdateDto
{
    public Guid? ClassId { get; set; }
    public Guid? LessonId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime DueAt { get; set; }
    public decimal MaxScore { get; set; }
    public string? AttachmentUrl { get; set; }
}

public class HomeworkSubmissionDto : AuditedEntityDto<Guid>
{
    public Guid HomeworkId { get; set; }
    public Guid StudentId { get; set; }
    public string? Content { get; set; }
    public string? AttachmentUrl { get; set; }
    public DateTime SubmittedAt { get; set; }
    public decimal? Score { get; set; }
    public string? Feedback { get; set; }
    public string Status { get; set; } = string.Empty;
}
public class HomeworkSubmissionCreateUpdateDto
{
    public Guid HomeworkId { get; set; }
    public Guid StudentId { get; set; }
    public string? Content { get; set; }
    public string? AttachmentUrl { get; set; }
    public DateTime SubmittedAt { get; set; }
    public decimal? Score { get; set; }
    public string? Feedback { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class ExamDto : AuditedEntityDto<Guid>
{
    public string Title { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public Guid? CourseId { get; set; }
    public int DurationMinutes { get; set; }
    public decimal TotalScore { get; set; }
    public string QuestionIdsJson { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}
public class ExamCreateUpdateDto
{
    public string Title { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public Guid? CourseId { get; set; }
    public int DurationMinutes { get; set; }
    public decimal TotalScore { get; set; }
    public string QuestionIdsJson { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}

public class ExamAttemptDto : AuditedEntityDto<Guid>
{
    public Guid? ExamId { get; set; }
    public Guid StudentId { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public string? CefrResult { get; set; }
    public string AnswersJson { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? CurrentLevel { get; set; }
}
public class ExamAttemptCreateUpdateDto
{
    public Guid? ExamId { get; set; }
    public Guid StudentId { get; set; }
    public string Type { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public string? CefrResult { get; set; }
    public string AnswersJson { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? CurrentLevel { get; set; }
}

public class VocabularyDto : AuditedEntityDto<Guid>
{
    public string Word { get; set; } = string.Empty;
    public string MeaningVi { get; set; } = string.Empty;
    public string? Pronunciation { get; set; }
    public string? Example { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public string? AudioUrl { get; set; }
    public string? Topic { get; set; }
}
public class VocabularyCreateUpdateDto
{
    public string Word { get; set; } = string.Empty;
    public string MeaningVi { get; set; } = string.Empty;
    public string? Pronunciation { get; set; }
    public string? Example { get; set; }
    public string CefrLevel { get; set; } = string.Empty;
    public string? AudioUrl { get; set; }
    public string? Topic { get; set; }
}

public class SrsCardDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public Guid? VocabularyId { get; set; }
    public string Front { get; set; } = string.Empty;
    public string Back { get; set; } = string.Empty;
    public double Stability { get; set; }
    public double Difficulty { get; set; }
    public DateTime DueAt { get; set; }
    public DateTime? LastReviewAt { get; set; }
    public int Reps { get; set; }
    public int Lapses { get; set; }
    public string State { get; set; } = string.Empty;
}
public class SrsCardCreateUpdateDto
{
    public Guid StudentId { get; set; }
    public Guid? VocabularyId { get; set; }
    public string Front { get; set; } = string.Empty;
    public string Back { get; set; } = string.Empty;
    public double Stability { get; set; }
    public double Difficulty { get; set; }
    public DateTime DueAt { get; set; }
    public DateTime? LastReviewAt { get; set; }
    public int Reps { get; set; }
    public int Lapses { get; set; }
    public string State { get; set; } = string.Empty;
}

public class MasteryDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public string Skill { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public double Score { get; set; }
}
public class MasteryCreateUpdateDto
{
    public Guid StudentId { get; set; }
    public string Skill { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public string CefrLevel { get; set; } = string.Empty;
    public double Score { get; set; }
}

public class AiUsageDto : AuditedEntityDto<Guid>
{
    public Guid? UserId { get; set; }
    public Guid? StudentId { get; set; }
    public string Feature { get; set; } = string.Empty;
    public int TokensUsed { get; set; }
    public decimal Cost { get; set; }
    public bool Success { get; set; }
    public string? Note { get; set; }
}
public class AiUsageCreateUpdateDto
{
    public Guid? UserId { get; set; }
    public Guid? StudentId { get; set; }
    public string Feature { get; set; } = string.Empty;
    public int TokensUsed { get; set; }
    public decimal Cost { get; set; }
    public bool Success { get; set; }
    public string? Note { get; set; }
}

public class LeaveRequestDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? SessionId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public string Reason { get; set; } = string.Empty;
    /// <summary>Pending | Approved | Rejected | Cancelled.</summary>
    public string Status { get; set; } = string.Empty;
    public Guid? ReviewedByUserId { get; set; }
    public string? ReviewNote { get; set; }
    // Enrich B9 (parent/leave-requests).
    public string? StudentName { get; set; }
    public DateTime? SessionDate { get; set; }
    public string? SessionTopic { get; set; }
    public string? ClassName { get; set; }
}
public class LeaveRequestCreateUpdateDto
{
    public Guid StudentId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? SessionId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public Guid? ReviewedByUserId { get; set; }
    public string? ReviewNote { get; set; }
}

public class SettingDto : AuditedEntityDto<Guid>
{
    public string Key { get; set; } = string.Empty;
    public string? Value { get; set; }
    public string? Description { get; set; }
    public bool IsSecret { get; set; }
}
public class SettingCreateUpdateDto
{
    public string Key { get; set; } = string.Empty;
    public string? Value { get; set; }
    public string? Description { get; set; }
    public bool IsSecret { get; set; }
}

public class ZaloMessageLogDto : AuditedEntityDto<Guid>
{
    public string Recipient { get; set; } = string.Empty;
    public string? TemplateId { get; set; }
    public string Content { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Error { get; set; }
}
public class ZaloMessageLogCreateUpdateDto
{
    public string Recipient { get; set; } = string.Empty;
    public string? TemplateId { get; set; }
    public string Content { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Error { get; set; }
}
