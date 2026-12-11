using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Yêu cầu học viên (B4): hoàn phí / bảo lưu / chuyển lớp.
/// type: Refund | Reserve | Transfer; status: Pending | Approved | Rejected | Cancelled.
/// </summary>
public class StudentChangeRequestDto : AuditedEntityDto<Guid>
{
    public Guid StudentId { get; set; }
    public string? StudentName { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public Guid? FromClassId { get; set; }
    public string? FromClassName { get; set; }
    public Guid? ToClassId { get; set; }
    public string? ToClassName { get; set; }
    public Guid? InvoiceId { get; set; }
    public string? InvoiceCode { get; set; }
    public decimal? RequestedAmount { get; set; }
    public decimal? ApprovedAmount { get; set; }
    public DateTime? EffectiveDate { get; set; }
    public DateTime? ResumeDate { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public string? ReviewNote { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? ExecutedAt { get; set; }
    public string? ExecutionNote { get; set; }
}

public class StudentChangeRequestListInput : PagedResultRequestDto
{
    public string? Status { get; set; }
    public string? Type { get; set; }
    public Guid? StudentId { get; set; }
}

public class CreateStudentChangeRequestDto
{
    public Guid StudentId { get; set; }
    /// <summary>Refund | Reserve | Transfer</summary>
    public string Type { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public Guid? FromClassId { get; set; }
    public Guid? ToClassId { get; set; }
    public Guid? InvoiceId { get; set; }
    public decimal? RequestedAmount { get; set; }
    public DateTime? EffectiveDate { get; set; }
    public DateTime? ResumeDate { get; set; }
}

public class ApproveStudentChangeRequestDto
{
    /// <summary>Chỉ dùng cho Refund; bỏ trống thì duyệt đúng số tiền xin hoàn.</summary>
    public decimal? ApprovedAmount { get; set; }
    public string? ReviewNote { get; set; }
}

public class RejectStudentChangeRequestDto
{
    public string? ReviewNote { get; set; }
}

/// <summary>Biên lai in được (B4): đủ thông tin để frontend render bản in A5.</summary>
public class ReceiptDocumentDto
{
    public Guid ReceiptId { get; set; }
    public string ReceiptCode { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public decimal Amount { get; set; }
    /// <summary>Số tiền bằng chữ tiếng Việt, ví dụ "Năm triệu sáu trăm nghìn đồng".</summary>
    public string AmountInWords { get; set; } = string.Empty;
    public string? StudentName { get; set; }
    public string? ParentName { get; set; }
    public string? InvoiceCode { get; set; }
    public string? PaymentCode { get; set; }
    public string? Method { get; set; }
    public string? TransactionRef { get; set; }
    public string CenterName { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public string? Note { get; set; }
}
