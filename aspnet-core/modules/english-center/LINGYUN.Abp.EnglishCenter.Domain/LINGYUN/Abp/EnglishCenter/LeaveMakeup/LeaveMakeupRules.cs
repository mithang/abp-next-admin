namespace LINGYUN.Abp.EnglishCenter.LeaveMakeup;

/// <summary>
/// Logic thuần nghỉ phép + học bù (B9): trạng thái đơn/credit, trùng giờ,
/// sức chứa lớp, hết hạn credit, cửa sổ tìm slot theo ngày Việt Nam.
/// Không chạm DB — AppService gom dữ liệu rồi gọi các hàm này.
/// Quy ước ngày: ClassSession.Date là ngày học (giờ VN, phần giờ = 0),
/// StartMinutes/EndMinutes là phút trong ngày VN.
/// </summary>
public static class LeaveMakeupRules
{
    public const string LeavePending = "Pending";
    public const string LeaveApproved = "Approved";
    public const string LeaveRejected = "Rejected";
    public const string LeaveCancelled = "Cancelled";
    public static readonly string[] LeaveStatuses = [LeavePending, LeaveApproved, LeaveRejected, LeaveCancelled];

    public const string CreditAvailable = "Available";
    public const string CreditBooked = "Booked";
    public const string CreditUsed = "Used";
    public const string CreditExpired = "Expired";
    public const string CreditCancelled = "Cancelled";

    public const string AttendanceExcused = "Excused";
    public const string AttendanceMakeup = "Makeup";
    public const string AttendanceCancelled = "Cancelled";

    /// <summary>Credit học bù hết hạn sau 30 ngày kể từ buổi nghỉ có phép.</summary>
    public const int CreditValidityDays = 30;
    public const int DefaultSlotDays = 14;
    public const int MaxSlotDays = 30;
    /// <summary>remainingSeats khi lớp không giới hạn sĩ số (MaxStudents &lt;= 0).</summary>
    public const int UnlimitedSeats = 999;

    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    /// <summary>Thời điểm hiện tại theo giờ Việt Nam từ mốc UTC (Clock.Now).</summary>
    public static DateTime VietnamNow(DateTime utcNow)
        => DateTime.SpecifyKind(utcNow, DateTimeKind.Utc).Add(VietnamOffset);

    public static DateTime VietnamToday(DateTime utcNow) => VietnamNow(utcNow).Date;

    /// <summary>Chuẩn hoá trạng thái đơn nghỉ; null/rỗng = không lọc (true, null), lạ = false.</summary>
    public static bool TryNormalizeLeaveStatus(string? status, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(status)) return true;
        normalized = LeaveStatuses.FirstOrDefault(
            s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));
        return normalized != null;
    }

    /// <summary>Kết quả duyệt hợp lệ: chỉ Approved/Rejected (chuẩn hoá hoa/thường).</summary>
    public static string? NormalizeReviewStatus(string? status)
    {
        if (string.Equals(status?.Trim(), LeaveApproved, StringComparison.OrdinalIgnoreCase)) return LeaveApproved;
        if (string.Equals(status?.Trim(), LeaveRejected, StringComparison.OrdinalIgnoreCase)) return LeaveRejected;
        return null;
    }

    /// <summary>Chỉ đơn Pending mới duyệt/hủy được.</summary>
    public static bool CanReviewOrCancel(string? status)
        => string.Equals(status, LeavePending, StringComparison.OrdinalIgnoreCase);

    /// <summary>Đơn còn hiệu lực chặn tạo trùng cùng học viên + buổi học.</summary>
    public static bool BlocksDuplicateLeave(string? status)
        => string.Equals(status, LeavePending, StringComparison.OrdinalIgnoreCase)
           || string.Equals(status, LeaveApproved, StringComparison.OrdinalIgnoreCase);

    /// <summary>Credit đã tồn tại chặn cấp trùng cho cùng buổi nguồn.</summary>
    public static bool BlocksDuplicateCredit(string? status)
        => string.Equals(status, CreditAvailable, StringComparison.OrdinalIgnoreCase)
           || string.Equals(status, CreditBooked, StringComparison.OrdinalIgnoreCase)
           || string.Equals(status, CreditUsed, StringComparison.OrdinalIgnoreCase);

    public static DateTime CreditExpiresAt(DateTime sessionDate)
        => sessionDate.Date.AddDays(CreditValidityDays);

    /// <summary>
    /// Trạng thái hiển thị của credit: Available quá ngày hết hạn (theo ngày VN,
    /// còn dùng được hết ngày ExpiresAt) hiển thị Expired, không ghi DB.
    /// </summary>
    public static string EffectiveCreditStatus(string? status, DateTime? expiresAt, DateTime vietnamToday)
    {
        if (string.Equals(status, CreditAvailable, StringComparison.OrdinalIgnoreCase)
            && expiresAt.HasValue && expiresAt.Value.Date < vietnamToday.Date)
            return CreditExpired;
        return status ?? string.Empty;
    }

    public static bool IsCreditUsable(string? status, DateTime? expiresAt, DateTime vietnamToday)
        => string.Equals(EffectiveCreditStatus(status, expiresAt, vietnamToday),
            CreditAvailable, StringComparison.OrdinalIgnoreCase);

    /// <summary>Số ngày tìm slot: mặc định 14, kẹp [1, 30].</summary>
    public static int NormalizeSlotDays(int? days)
        => days is null or <= 0 ? DefaultSlotDays : Math.Min(days.Value, MaxSlotDays);

    /// <summary>Buổi học còn đặt/hủy học bù được: chưa bắt đầu theo giờ VN.</summary>
    public static bool IsFutureSession(DateTime sessionDate, int startMinutes, DateTime vietnamNow)
    {
        var day = sessionDate.Date;
        if (day > vietnamNow.Date) return true;
        if (day < vietnamNow.Date) return false;
        return startMinutes > vietnamNow.Hour * 60 + vietnamNow.Minute;
    }

    /// <summary>Buổi học trong cửa sổ [hôm nay VN, hôm nay + days) và chưa bắt đầu.</summary>
    public static bool IsInSlotWindow(DateTime sessionDate, int startMinutes, DateTime vietnamNow, int days)
    {
        var day = sessionDate.Date;
        return day >= vietnamNow.Date
               && day < vietnamNow.Date.AddDays(NormalizeSlotDays(days))
               && IsFutureSession(sessionDate, startMinutes, vietnamNow);
    }

    /// <summary>Buổi học còn mở để học bù: không Cancelled/Completed.</summary>
    public static bool IsOpenSessionStatus(string? status)
        => !string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase)
           && !string.Equals(status, "Completed", StringComparison.OrdinalIgnoreCase);

    /// <summary>Hai khoảng phút trong cùng một ngày có chồng nhau không (chạm biên = không trùng).</summary>
    public static bool Overlaps(int startA, int endA, int startB, int endB)
        => startA < endB && startB < endA;

    /// <summary>Buổi ứng viên trùng giờ với một buổi đã có (cùng ngày + chồng phút).</summary>
    public static bool ConflictsWith(
        DateTime candidateDate, int candidateStart, int candidateEnd,
        DateTime existingDate, int existingStart, int existingEnd)
        => candidateDate.Date == existingDate.Date
           && Overlaps(candidateStart, candidateEnd, existingStart, existingEnd);

    /// <summary>
    /// Ghế còn lại của một buổi: MaxStudents - học viên Active của lớp -
    /// học bù đã Booked vào buổi. MaxStudents &lt;= 0 = không giới hạn (999).
    /// </summary>
    public static int RemainingSeats(int maxStudents, int activeStudents, int bookedMakeups)
        => maxStudents <= 0
            ? UnlimitedSeats
            : maxStudents - Math.Max(0, activeStudents) - Math.Max(0, bookedMakeups);

    public static bool HasSeat(int maxStudents, int activeStudents, int bookedMakeups)
        => RemainingSeats(maxStudents, activeStudents, bookedMakeups) > 0;
}
