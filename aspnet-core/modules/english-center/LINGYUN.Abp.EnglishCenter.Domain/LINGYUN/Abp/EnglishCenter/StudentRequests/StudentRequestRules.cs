namespace LINGYUN.Abp.EnglishCenter.StudentRequests;

/// <summary>
/// Logic thuần yêu cầu học viên (B4): hoàn phí (Refund) / bảo lưu (Reserve)
/// / chuyển lớp (Transfer). AppService lo truy vấn dữ liệu, rules ở đây chỉ
/// quyết định hợp lệ/không để unit test không cần DB.
/// </summary>
public static class StudentRequestRules
{
    public const string TypeRefund = "Refund";
    public const string TypeReserve = "Reserve";
    public const string TypeTransfer = "Transfer";

    public const string StatusPending = "Pending";
    public const string StatusApproved = "Approved";
    public const string StatusRejected = "Rejected";
    public const string StatusCancelled = "Cancelled";

    /// <summary>Chuẩn hoá type client gửi (không phân biệt hoa/thường); null nếu không hợp lệ.</summary>
    public static string? NormalizeType(string? type)
    {
        if (string.Equals(type, TypeRefund, StringComparison.OrdinalIgnoreCase)) return TypeRefund;
        if (string.Equals(type, TypeReserve, StringComparison.OrdinalIgnoreCase)) return TypeReserve;
        if (string.Equals(type, TypeTransfer, StringComparison.OrdinalIgnoreCase)) return TypeTransfer;
        return null;
    }

    /// <summary>Chỉ yêu cầu Pending mới duyệt/từ chối/hủy được.</summary>
    public static bool CanReview(string? status)
        => string.Equals(status, StatusPending, StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Trùng yêu cầu đang chờ: cùng học viên + cùng type, và cùng lớp nguồn
    /// khi cả hai đều có lớp nguồn (khác lớp nguồn thì không coi là trùng).
    /// </summary>
    public static bool IsDuplicatePending(
        string existingType, string existingStatus, Guid? existingFromClassId,
        string newType, Guid? newFromClassId)
        => CanReview(existingStatus)
           && string.Equals(existingType, newType, StringComparison.OrdinalIgnoreCase)
           && (!existingFromClassId.HasValue || !newFromClassId.HasValue
               || existingFromClassId == newFromClassId);

    /// <summary>Lớp còn chỗ: MaxStudents &lt;= 0 nghĩa là không giới hạn sĩ số.</summary>
    public static bool HasCapacity(int maxStudents, int activeCount)
        => maxStudents <= 0 || activeCount < maxStudents;

    /// <summary>Số tiền hoàn hợp lệ: &gt; 0 và không vượt số đã thu của hóa đơn.</summary>
    public static bool IsRefundAmountValid(decimal? amount, decimal invoicePaidAmount)
        => amount.HasValue && amount.Value > 0 && amount.Value <= invoicePaidAmount;

    /// <summary>
    /// Validate tạo yêu cầu theo dữ kiện AppService đã tra cứu.
    /// Trả về lý do tiếng Việt nếu không hợp lệ, null nếu hợp lệ.
    /// </summary>
    public static string? ValidateCreate(
        string? type,
        string? reason,
        Guid? fromClassId,
        Guid? toClassId,
        bool activeInFromClass,
        Guid? invoiceId,
        bool invoiceBelongsToStudent,
        decimal? requestedAmount,
        decimal invoicePaidAmount,
        DateTime? effectiveDate,
        DateTime? resumeDate)
    {
        var normalized = NormalizeType(type);
        if (normalized == null)
            return "Loại yêu cầu không hợp lệ, chỉ chấp nhận Refund (hoàn phí), Reserve (bảo lưu) hoặc Transfer (chuyển lớp).";
        if (string.IsNullOrWhiteSpace(reason))
            return "Vui lòng nhập lý do yêu cầu.";

        switch (normalized)
        {
            case TypeTransfer:
                if (!fromClassId.HasValue || !toClassId.HasValue)
                    return "Chuyển lớp cần chọn lớp hiện tại và lớp muốn chuyển đến.";
                if (fromClassId == toClassId)
                    return "Lớp muốn chuyển đến phải khác lớp hiện tại.";
                if (!activeInFromClass)
                    return "Học viên không đang học (Active) ở lớp hiện tại nên không chuyển lớp được.";
                break;
            case TypeReserve:
                if (!fromClassId.HasValue)
                    return "Bảo lưu cần chọn lớp đang học.";
                if (!activeInFromClass)
                    return "Học viên không đang học (Active) ở lớp đã chọn nên không bảo lưu được.";
                if (effectiveDate.HasValue && resumeDate.HasValue && resumeDate.Value <= effectiveDate.Value)
                    return "Ngày học lại phải sau ngày bắt đầu bảo lưu.";
                break;
            case TypeRefund:
                if (!invoiceId.HasValue)
                    return "Hoàn phí cần chọn hóa đơn đã thanh toán.";
                if (!invoiceBelongsToStudent)
                    return "Hóa đơn không thuộc về học viên này.";
                if (!requestedAmount.HasValue || requestedAmount.Value <= 0)
                    return "Số tiền xin hoàn phải lớn hơn 0.";
                if (requestedAmount.Value > invoicePaidAmount)
                    return "Số tiền xin hoàn không được vượt số tiền đã thu của hóa đơn.";
                break;
        }
        return null;
    }
}
