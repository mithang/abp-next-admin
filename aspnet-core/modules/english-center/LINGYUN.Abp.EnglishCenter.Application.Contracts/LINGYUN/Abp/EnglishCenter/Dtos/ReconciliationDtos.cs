namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>Giao dịch sao kê ngân hàng đã import để đối soát VietQR (B3).</summary>
public class ReconciliationTransactionDto
{
    public Guid Id { get; set; }
    /// <summary>Mã giao dịch ngân hàng (idempotent khi import lại).</summary>
    public string? TransactionRef { get; set; }
    public decimal Amount { get; set; }
    public string? TransferContent { get; set; }
    public DateTime? TransactionDate { get; set; }
    public string? SenderName { get; set; }
    /// <summary>matched | partial | unmatched | ignored</summary>
    public string Status { get; set; } = string.Empty;
    public string? MatchReason { get; set; }
    public Guid? InvoiceId { get; set; }
    public string? InvoiceCode { get; set; }
    public string? StudentName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ReconciliationSummaryDto
{
    public int UnmatchedCount { get; set; }
    public decimal UnmatchedAmount { get; set; }
    public int MatchedCount { get; set; }
    public decimal MatchedAmount { get; set; }
    public int PartialCount { get; set; }
    public int IgnoredCount { get; set; }
}

public class ReconciliationTransactionsResultDto
{
    public List<ReconciliationTransactionDto> Items { get; set; } = [];
    public ReconciliationSummaryDto Summary { get; set; } = new();
}

public class ImportBankStatementRowDto
{
    public string TransactionRef { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? TransferContent { get; set; }
    public DateTime? TransactionDate { get; set; }
    public string? SenderName { get; set; }
    public string? SenderAccount { get; set; }
}

public class ImportBankStatementDto
{
    /// <summary>Tên nguồn sao kê (ví dụ tên file/tên ngân hàng), chỉ để truy vết.</summary>
    public string? SourceName { get; set; }
    public List<ImportBankStatementRowDto> Rows { get; set; } = [];
}

public class ImportBankStatementResultDto
{
    public int Total { get; set; }
    public int Imported { get; set; }
    /// <summary>Dòng đã tồn tại theo TransactionRef, không gạch nợ lại.</summary>
    public int Duplicates { get; set; }
    public int Matched { get; set; }
    public int Partial { get; set; }
    public int Unmatched { get; set; }
    public List<ReconciliationTransactionDto> Items { get; set; } = [];
}

/// <summary>Hóa đơn còn nợ để kế toán chọn khớp thủ công.</summary>
public class OpenInvoiceDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string? StudentName { get; set; }
    public decimal Amount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal Remaining { get; set; }
    public DateTime DueDate { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class OpenInvoicesResultDto
{
    public List<OpenInvoiceDto> Items { get; set; } = [];
}

public class MatchReconciliationDto
{
    public Guid InvoiceId { get; set; }
}

public class IgnoreReconciliationDto
{
    public string? Reason { get; set; }
}
