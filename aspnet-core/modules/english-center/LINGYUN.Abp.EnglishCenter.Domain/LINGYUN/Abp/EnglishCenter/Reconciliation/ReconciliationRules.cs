using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LINGYUN.Abp.EnglishCenter.Reconciliation;

/// <summary>
/// Logic thuần đối soát VietQR bằng import sao kê (B3), không cần key ngân
/// hàng, không tạo bảng mới: giao dịch sao kê là Payment
/// (Method="VietQR", Provider="BankStatementImport",
/// TransactionRef=mã giao dịch ngân hàng), metadata đối soát (nội dung CK,
/// người gửi, trạng thái khớp, lý do) đóng gói JSON trong Payment.Note với
/// tiền tố "[recon:v1]". Gạch nợ tái dùng flow xác nhận thanh toán hiện có.
/// </summary>
public static class ReconciliationRules
{
    public const string Provider = "BankStatementImport";
    public const string Method = "VietQR";

    public const string StatusMatched = "matched";
    public const string StatusPartial = "partial";
    public const string StatusUnmatched = "unmatched";
    public const string StatusIgnored = "ignored";
    /// <summary>Kết quả phân loại số tiền thừa; trạng thái lưu/trả ra vẫn là matched.</summary>
    public const string ClassifyOverpaid = "overpaid";

    private const string NotePrefix = "[recon:v1]";

    /// <summary>
    /// Chuẩn hoá để so khớp: bỏ dấu tiếng Việt (kể cả đ/Đ), uppercase, chỉ
    /// giữ chữ/số (bỏ khoảng trắng và ký tự đặc biệt như "-", ".", "/").
    /// Ví dụ: "Thanh toán INV-DEMO-003" → "THANHTOANINVDEMO003".
    /// </summary>
    public static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var decomposed = value.Trim().Replace('đ', 'd').Replace('Đ', 'D')
            .Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark) continue;
            if (char.IsLetterOrDigit(ch)) builder.Append(char.ToUpperInvariant(ch));
        }
        return builder.ToString();
    }

    /// <summary>
    /// Tìm mã hóa đơn (Invoice.Code) xuất hiện trong nội dung chuyển khoản
    /// sau chuẩn hoá. Nhiều mã cùng xuất hiện thì lấy mã dài nhất (cụ thể
    /// nhất), hòa thì lấy mã xuất hiện sớm nhất. Mã chuẩn hoá ngắn hơn 5 ký
    /// tự bị bỏ qua để tránh khớp nhầm. Trả về mã gốc hoặc null.
    /// </summary>
    public static string? FindInvoiceCode(string? transferContent, IEnumerable<string> invoiceCodes)
    {
        var content = Normalize(transferContent);
        if (content.Length == 0) return null;
        string? best = null;
        var bestLength = 0;
        var bestIndex = int.MaxValue;
        foreach (var code in invoiceCodes)
        {
            var normalizedCode = Normalize(code);
            if (normalizedCode.Length < 5) continue;
            var index = content.IndexOf(normalizedCode, StringComparison.Ordinal);
            if (index < 0) continue;
            if (normalizedCode.Length > bestLength
                || (normalizedCode.Length == bestLength && index < bestIndex))
            {
                best = code;
                bestLength = normalizedCode.Length;
                bestIndex = index;
            }
        }
        return best;
    }

    /// <summary>
    /// Đoán mã hóa đơn phụ huynh gõ trong nội dung (dạng INV...) khi không
    /// khớp mã nào trong hệ thống, để báo lý do "mã không tồn tại" rõ ràng.
    /// </summary>
    public static string? ExtractCandidateCode(string? transferContent)
    {
        var content = Normalize(transferContent);
        var match = Regex.Match(content, "INV[A-Z0-9]{3,}");
        return match.Success ? match.Value : null;
    }

    /// <summary>Số còn nợ của hóa đơn (âm nếu đã trả thừa).</summary>
    public static decimal Remaining(decimal amount, decimal discount, decimal paidAmount)
        => amount - discount - paidAmount;

    public static bool IsCancelled(string? status)
        => string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase);

    /// <summary>Hóa đơn còn mở để gạch nợ: chưa hủy, còn nợ &gt; 0.</summary>
    public static bool IsOpenInvoice(string? status, decimal amount, decimal discount, decimal paidAmount)
        => !IsCancelled(status) && Remaining(amount, discount, paidAmount) > 0;

    /// <summary>
    /// Phân loại số tiền nhận so với số còn nợ:
    /// bằng → matched, ít hơn → partial, nhiều hơn → overpaid (lưu matched).
    /// </summary>
    public static string ClassifyAmount(decimal amount, decimal remaining)
    {
        if (amount < remaining) return StatusPartial;
        if (amount > remaining) return ClassifyOverpaid;
        return StatusMatched;
    }

    /// <summary>Chuẩn hoá mã giao dịch ngân hàng để chống import trùng (idempotent).</summary>
    public static string NormalizeTransactionRef(string? transactionRef)
        => (transactionRef ?? string.Empty).Trim().ToUpperInvariant();

    public static bool IsDuplicateRef(string? transactionRef, IEnumerable<string?> existingRefs)
    {
        var normalized = NormalizeTransactionRef(transactionRef);
        if (normalized.Length == 0) return false;
        return existingRefs.Any(x => NormalizeTransactionRef(x) == normalized);
    }

    public static string FormatMoney(decimal amount)
        => amount.ToString("N0", CultureInfo.GetCultureInfo("vi-VN")) + " đ";

    // ---- Lý do khớp/chưa khớp (tiếng Việt, hiển thị thẳng cho kế toán) ----

    public static string MatchedReason(string invoiceCode)
        => $"Khớp tự động: nội dung chuyển khoản chứa mã hóa đơn {invoiceCode}, số tiền bằng đúng số còn nợ.";

    public static string PartialReason(string invoiceCode, decimal remainingAfter)
        => $"Khớp một phần: nội dung chuyển khoản chứa mã hóa đơn {invoiceCode}, số tiền ít hơn số còn nợ, hóa đơn còn nợ {FormatMoney(remainingAfter)}.";

    public static string OverpaidReason(string invoiceCode, decimal excess)
        => $"Khớp tự động: nội dung chuyển khoản chứa mã hóa đơn {invoiceCode}, số tiền thừa {FormatMoney(excess)} so với số còn nợ (đã ghi nhận đủ số tiền thực nhận).";

    public static string ManualMatchedReason(string invoiceCode)
        => $"Khớp thủ công với hóa đơn {invoiceCode} bởi kế toán, số tiền bằng đúng số còn nợ.";

    public static string ManualPartialReason(string invoiceCode, decimal remainingAfter)
        => $"Khớp thủ công một phần với hóa đơn {invoiceCode} bởi kế toán, hóa đơn còn nợ {FormatMoney(remainingAfter)}.";

    public static string ManualOverpaidReason(string invoiceCode, decimal excess)
        => $"Khớp thủ công với hóa đơn {invoiceCode} bởi kế toán, số tiền thừa {FormatMoney(excess)} so với số còn nợ (đã ghi nhận đủ số tiền thực nhận).";

    public static string NoCodeReason()
        => "Chưa khớp: nội dung chuyển khoản không chứa mã hóa đơn, cần kế toán khớp thủ công.";

    public static string UnknownCodeReason(string candidateCode)
        => $"Chưa khớp: nội dung chuyển khoản có mã {candidateCode} nhưng không tìm thấy hóa đơn tương ứng trong hệ thống.";

    public static string AlreadyPaidReason(string invoiceCode)
        => $"Chưa khớp: hóa đơn {invoiceCode} trong nội dung chuyển khoản đã thanh toán đủ, không gạch nợ thêm.";

    public static string CancelledReason(string invoiceCode)
        => $"Chưa khớp: hóa đơn {invoiceCode} trong nội dung chuyển khoản đã bị hủy, không gạch nợ.";

    public static string IgnoredReason(string? reason)
        => string.IsNullOrWhiteSpace(reason)
            ? "Đã bỏ qua bởi kế toán (không phải tiền học phí)."
            : $"Đã bỏ qua bởi kế toán: {reason.Trim()}";

    // ---- Metadata đóng gói trong Payment.Note ----

    public static string SerializeNote(ReconciliationNote note)
        => NotePrefix + JsonSerializer.Serialize(note);

    public static ReconciliationNote? ParseNote(string? note)
    {
        if (string.IsNullOrWhiteSpace(note) || !note.StartsWith(NotePrefix, StringComparison.Ordinal))
            return null;
        try
        {
            return JsonSerializer.Deserialize<ReconciliationNote>(note[NotePrefix.Length..]);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>Cắt ngắn chuỗi nhập từ sao kê để Note không vượt giới hạn cột (4000).</summary>
    public static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}

/// <summary>Metadata đối soát lưu trong Payment.Note (JSON sau tiền tố [recon:v1]).</summary>
public class ReconciliationNote
{
    public string? TransferContent { get; set; }
    public string? SenderName { get; set; }
    public string? SenderAccount { get; set; }
    public string? SourceName { get; set; }
    public DateTime? TransactionDate { get; set; }
    /// <summary>matched | partial | unmatched | ignored</summary>
    public string Status { get; set; } = ReconciliationRules.StatusUnmatched;
    public string? MatchReason { get; set; }
}
