namespace LINGYUN.Abp.EnglishCenter.Renewals;

/// <summary>
/// Logic thuần cho luồng tái đăng ký/gia hạn (B1): bucket theo số ngày còn lại,
/// marker idempotent trên Invoice.Note và marker log nhắc trên
/// ZaloMessageLog.TemplateId. Không tạo bảng mới, tái dùng entity sẵn có.
/// </summary>
public static class RenewalRules
{
    public const string SourceClass = "class";
    public const string SourceMembership = "membership";

    public const string BucketOverdue = "overdue";
    public const string BucketD7 = "d7";
    public const string BucketD14 = "d14";
    public const string BucketD30 = "d30";

    /// <summary>Số ngày còn lại tính theo ngày (âm nếu đã hết hạn).</summary>
    public static int DaysRemaining(DateTime endDate, DateTime today)
        => (endDate.Date - today.Date).Days;

    /// <summary>
    /// Bucket hiển thị: quá hạn &lt; 0, d7: 0-7, d14: 8-14, d30: từ 15 trở lên
    /// (ứng viên còn ≤3 buổi nhưng ngày kết thúc xa hơn 30 ngày vẫn xếp d30).
    /// </summary>
    public static string BucketOf(int daysRemaining) => daysRemaining switch
    {
        < 0 => BucketOverdue,
        <= 7 => BucketD7,
        <= 14 => BucketD14,
        _ => BucketD30
    };

    public static bool IsValidSourceType(string? sourceType)
        => sourceType is SourceClass or SourceMembership;

    /// <summary>Marker ghi vào Invoice.Note để chống tạo trùng hóa đơn gia hạn.</summary>
    public static string InvoiceMarker(string sourceType, Guid sourceId)
        => $"[renewal:{sourceType}:{sourceId}]";

    public static bool HasInvoiceMarker(string? note, string sourceType, Guid sourceId)
        => note != null && note.Contains(InvoiceMarker(sourceType, sourceId), StringComparison.Ordinal);

    /// <summary>Marker ghi vào ZaloMessageLog.TemplateId: renewal:{sourceType}:{sourceId}:{channel}.</summary>
    public static string ReminderMarker(string sourceType, Guid sourceId, string channel)
        => $"renewal:{sourceType}:{sourceId}:{channel}";

    public static string ReminderMarkerPrefix(string sourceType, Guid sourceId)
        => $"renewal:{sourceType}:{sourceId}:";

    /// <summary>Hóa đơn còn mở: chưa hủy và chưa trả hết.</summary>
    public static bool IsOpenInvoice(string? status, decimal amount, decimal discount, decimal paidAmount)
        => !string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase)
           && !string.Equals(status, "Paid", StringComparison.OrdinalIgnoreCase)
           && paidAmount < amount - discount;

    /// <summary>Hóa đơn đã trả hết (đã tái đăng ký).</summary>
    public static bool IsPaidInvoice(string? status, decimal amount, decimal discount, decimal paidAmount)
        => !string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase)
           && (string.Equals(status, "Paid", StringComparison.OrdinalIgnoreCase)
               || (amount - discount > 0 && paidAmount >= amount - discount));

    /// <summary>Tỉ lệ tái đăng ký 0..1, làm tròn 4 chữ số.</summary>
    public static double Rate(int renewed, int total)
        => total <= 0 ? 0 : Math.Round((double)renewed / total, 4);
}
