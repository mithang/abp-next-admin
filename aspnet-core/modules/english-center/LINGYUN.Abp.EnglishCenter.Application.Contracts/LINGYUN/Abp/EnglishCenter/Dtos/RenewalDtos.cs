namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>Ứng viên tái đăng ký/gia hạn (B1). SourceType: "class" | "membership".</summary>
public class RenewalCandidateDto
{
    /// <summary>ClassStudentId (sourceType=class) hoặc MembershipId (sourceType=membership).</summary>
    public Guid Id { get; set; }
    public string SourceType { get; set; } = string.Empty;
    public Guid? StudentId { get; set; }
    public string? StudentName { get; set; }
    public string? StudentCode { get; set; }
    public string? GuardianName { get; set; }
    public string? GuardianPhone { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? ClassId { get; set; }
    public string? ClassName { get; set; }
    public string? CourseName { get; set; }
    public Guid? TeacherId { get; set; }
    public string? TeacherName { get; set; }
    public Guid? MembershipId { get; set; }
    public string? PlanName { get; set; }
    public DateTime EndDate { get; set; }
    public int DaysRemaining { get; set; }
    public int? RemainingSessions { get; set; }
    /// <summary>overdue | d7 | d14 | d30</summary>
    public string Bucket { get; set; } = string.Empty;
    public decimal? SuggestedAmount { get; set; }
    public bool HasRenewalInvoice { get; set; }
    public Guid? RenewalInvoiceId { get; set; }
    public string? RenewalInvoiceCode { get; set; }
    public string? RenewalInvoiceStatus { get; set; }
    public DateTime? LastReminderAt { get; set; }
}

public class CreateRenewalInvoiceDto
{
    public Guid? TuitionPackageId { get; set; }
    public decimal? Amount { get; set; }
    public int? DueDays { get; set; }
    public string? Note { get; set; }
}

public class RenewalInvoiceResultDto
{
    public InvoiceDto Invoice { get; set; } = new();
    /// <summary>false nếu đã có hóa đơn gia hạn còn mở (idempotent, trả lại hóa đơn cũ).</summary>
    public bool Created { get; set; }
}

public class SendRenewalReminderDto
{
    /// <summary>in-app | zalo</summary>
    public string Channel { get; set; } = "in-app";
    public string? Message { get; set; }
}

public class RenewalReminderResultDto
{
    public Guid LogId { get; set; }
    public string Channel { get; set; } = string.Empty;
    /// <summary>sent | queued-not-configured | failed</summary>
    public string Status { get; set; } = string.Empty;
    public DateTime SentAt { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class RenewalReportGroupDto
{
    public string Key { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Total { get; set; }
    public int Renewed { get; set; }
    /// <summary>Tỉ lệ 0..1</summary>
    public double Rate { get; set; }
}

public class RenewalReportDto
{
    public int TotalCandidates { get; set; }
    public int Overdue { get; set; }
    public int Due7 { get; set; }
    public int Due14 { get; set; }
    public int Due30 { get; set; }
    public int WithInvoice { get; set; }
    /// <summary>Số ứng viên có hóa đơn gia hạn đã trả hết.</summary>
    public int Renewed { get; set; }
    /// <summary>Tỉ lệ 0..1</summary>
    public double RenewalRate { get; set; }
    public List<RenewalReportGroupDto> ByClass { get; set; } = [];
    public List<RenewalReportGroupDto> ByTeacher { get; set; } = [];
    public List<RenewalReportGroupDto> ByConsultant { get; set; } = [];
}
