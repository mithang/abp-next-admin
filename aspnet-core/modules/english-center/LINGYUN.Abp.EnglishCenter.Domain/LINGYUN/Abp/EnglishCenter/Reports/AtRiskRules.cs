using System.Globalization;

namespace LINGYUN.Abp.EnglishCenter.Reports;

/// <summary>
/// Logic thuần chấm điểm nguy cơ bỏ học (B8): cộng điểm các tín hiệu vắng/
/// chuyên cần/bài tập/mastery/không luyện tập/học phí quá hạn/hết buổi,
/// cap 100. Không chạm DB — AppService gom số liệu rồi gọi Evaluate.
/// </summary>
public static class AtRiskRules
{
    public const string LevelLow = "low";
    public const string LevelMedium = "medium";
    public const string LevelHigh = "high";
    public const string LevelCritical = "critical";

    public const string CodeAbsent30 = "absent-30d";
    public const string CodeAttendanceRateLow = "attendance-rate-low";
    public const string CodeHomeworkMissing = "homework-missing";
    public const string CodeMasteryLow = "mastery-low";
    public const string CodeInactiveLearning = "inactive-learning";
    public const string CodeNeverPracticed = "never-practiced";
    public const string CodeOverdueTuition = "overdue-tuition";
    public const string CodeLowRemainingSessions = "low-remaining-sessions";

    public static readonly string[] Priorities = ["Low", "Normal", "High", "Urgent"];
    public static readonly string[] TaskStatuses = ["Open", "InProgress", "Done", "Cancelled"];
    public static readonly string[] OpenTaskStatuses = ["Open", "InProgress"];

    /// <summary>Số liệu một học viên — đầu vào thuần cho Evaluate.</summary>
    public sealed record Input(
        int Absent30,
        double? AttendanceRate30,
        int HomeworkMissing,
        double? MasteryAvg,
        /// <summary>Số ngày từ lần luyện tập gần nhất; null = chưa từng luyện tập.</summary>
        int? DaysSinceLearning,
        /// <summary>Số ngày từ ngày nhập học (EnrollmentDate ?? CreationTime); null nếu không rõ.</summary>
        int? EnrolledDays,
        decimal OverdueAmount,
        int OverdueInvoiceCount,
        int RemainingSessions);

    public sealed record Reason(string Code, string LabelVi, string LabelEn, int Points);

    public sealed record Result(int Score, string Level, List<Reason> Reasons);

    private static readonly CultureInfo Vi = CultureInfo.GetCultureInfo("vi-VN");
    private static string Money(decimal amount) => amount.ToString("N0", Vi) + "đ";
    private static string Rate(double rate) => rate.ToString("0.#", Vi);

    public static string LevelOf(int score)
        => score >= 70 ? LevelCritical
            : score >= 45 ? LevelHigh
            : score >= 25 ? LevelMedium
            : LevelLow;

    /// <summary>Chuẩn hoá level lọc; null/rỗng = không lọc, giá trị lạ trả null kèm cờ hợp lệ false.</summary>
    public static bool TryNormalizeLevel(string? level, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(level)) return true;
        var value = level.Trim().ToLowerInvariant();
        if (value is LevelLow or LevelMedium or LevelHigh or LevelCritical)
        {
            normalized = value;
            return true;
        }
        return false;
    }

    public static int LevelRank(string? level) => level?.Trim().ToLowerInvariant() switch
    {
        LevelCritical => 4,
        LevelHigh => 3,
        LevelMedium => 2,
        LevelLow => 1,
        _ => 0
    };

    public static bool MeetsMinLevel(string level, string minLevel)
        => LevelRank(level) >= LevelRank(minLevel) && LevelRank(minLevel) > 0;

    /// <summary>Priority mặc định theo mức nguy cơ khi tạo việc chăm sóc.</summary>
    public static string PriorityForLevel(string? level) => level?.Trim().ToLowerInvariant() switch
    {
        LevelCritical => "Urgent",
        LevelHigh => "High",
        _ => "Normal"
    };

    /// <summary>Chuẩn hoá priority (không phân biệt hoa thường); null/rỗng = null, lạ = false.</summary>
    public static bool TryNormalizePriority(string? priority, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(priority)) return true;
        normalized = Priorities.FirstOrDefault(
            p => string.Equals(p, priority.Trim(), StringComparison.OrdinalIgnoreCase));
        return normalized != null;
    }

    /// <summary>Chuẩn hoá trạng thái việc; null/rỗng = null, lạ = false.</summary>
    public static bool TryNormalizeTaskStatus(string? status, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(status)) return true;
        normalized = TaskStatuses.FirstOrDefault(
            s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));
        return normalized != null;
    }

    public static bool IsOpenStatus(string? status)
        => status is "Open" or "InProgress";

    /// <summary>
    /// Chuyển trạng thái hợp lệ: Open→InProgress/Done/Cancelled,
    /// InProgress→Done/Cancelled/Open; Done/Cancelled là cuối (không mở lại).
    /// Giữ nguyên trạng thái hiện tại luôn hợp lệ (sửa trường khác).
    /// </summary>
    public static bool CanTransition(string from, string to)
    {
        if (string.Equals(from, to, StringComparison.OrdinalIgnoreCase)) return true;
        return from switch
        {
            "Open" => to is "InProgress" or "Done" or "Cancelled",
            "InProgress" => to is "Done" or "Cancelled" or "Open",
            _ => false
        };
    }

    public static string JoinReasonCodes(IEnumerable<string> codes)
        => string.Join(";", codes.Where(c => !string.IsNullOrWhiteSpace(c)).Select(c => c.Trim()).Distinct());

    public static List<string> ParseReasonCodes(string? stored)
        => string.IsNullOrWhiteSpace(stored)
            ? []
            : stored.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Distinct().ToList();

    /// <summary>Hai tập mã lý do bằng nhau (không xét thứ tự) — chống tạo việc trùng.</summary>
    public static bool SameReasonSet(IEnumerable<string> a, IEnumerable<string> b)
        => new HashSet<string>(a, StringComparer.OrdinalIgnoreCase)
            .SetEquals(b);

    public static Result Evaluate(Input input)
    {
        var reasons = new List<Reason>();

        // Vắng 30 ngày: >=5 buổi 25đ, >=3 buổi 18đ, >=2 buổi 10đ.
        if (input.Absent30 >= 2)
        {
            var points = input.Absent30 >= 5 ? 25 : input.Absent30 >= 3 ? 18 : 10;
            reasons.Add(new Reason(CodeAbsent30,
                $"Vắng {input.Absent30} buổi trong 30 ngày gần nhất",
                $"Absent {input.Absent30} sessions in the last 30 days",
                points));
        }

        // Tỉ lệ chuyên cần 30 ngày < 70%: <50% 15đ, còn lại 10đ.
        if (input.AttendanceRate30.HasValue && input.AttendanceRate30.Value < 70)
        {
            var rate = input.AttendanceRate30.Value;
            reasons.Add(new Reason(CodeAttendanceRateLow,
                $"Chuyên cần 30 ngày chỉ {Rate(rate)}% (dưới 70%)",
                $"30-day attendance rate is only {rate.ToString("0.#", CultureInfo.InvariantCulture)}% (below 70%)",
                rate < 50 ? 15 : 10));
        }

        // Bài tập quá hạn chưa nộp: >=4 bài 18đ, >=2 bài 10đ.
        if (input.HomeworkMissing >= 2)
        {
            reasons.Add(new Reason(CodeHomeworkMissing,
                $"Còn {input.HomeworkMissing} bài tập quá hạn chưa nộp",
                $"{input.HomeworkMissing} overdue homework assignments not submitted",
                input.HomeworkMissing >= 4 ? 18 : 10));
        }

        // Mastery trung bình: <35 là 18đ, <50 là 10đ.
        if (input.MasteryAvg.HasValue && input.MasteryAvg.Value < 50)
        {
            var avg = input.MasteryAvg.Value;
            reasons.Add(new Reason(CodeMasteryLow,
                $"Điểm mastery trung bình thấp {Rate(avg)}/100",
                $"Low average mastery score {avg.ToString("0.#", CultureInfo.InvariantCulture)}/100",
                avg < 35 ? 18 : 10));
        }

        // Không luyện tập trên app: >14 ngày 18đ, >7 ngày 10đ;
        // chưa từng luyện tập chỉ tính khi đã nhập học >14 ngày.
        if (input.DaysSinceLearning.HasValue)
        {
            var days = input.DaysSinceLearning.Value;
            if (days > 7)
            {
                reasons.Add(new Reason(CodeInactiveLearning,
                    $"Đã {days} ngày không luyện tập trên app",
                    $"No app practice for {days} days",
                    days > 14 ? 18 : 10));
            }
        }
        else if (input.EnrolledDays.HasValue && input.EnrolledDays.Value > 14)
        {
            reasons.Add(new Reason(CodeNeverPracticed,
                $"Chưa từng luyện tập trên app dù đã nhập học {input.EnrolledDays.Value} ngày",
                $"Never practiced on the app despite enrolling {input.EnrolledDays.Value} days ago",
                18));
        }

        // Học phí quá hạn còn nợ: 20đ.
        if (input.OverdueAmount > 0)
        {
            var count = Math.Max(1, input.OverdueInvoiceCount);
            reasons.Add(new Reason(CodeOverdueTuition,
                $"Học phí quá hạn còn nợ {Money(input.OverdueAmount)} ({count} hóa đơn)",
                $"Overdue tuition of {Money(input.OverdueAmount)} ({count} invoice{(count > 1 ? "s" : "")})",
                20));
        }

        // Còn <=2 buổi: hết buổi 15đ, còn 1-2 buổi 10đ.
        if (input.RemainingSessions <= 2)
        {
            var remaining = Math.Max(0, input.RemainingSessions);
            reasons.Add(new Reason(CodeLowRemainingSessions,
                remaining == 0
                    ? "Đã hết buổi học trong gói hiện tại"
                    : $"Chỉ còn {remaining} buổi học trong gói hiện tại",
                remaining == 0
                    ? "No sessions left in the current package"
                    : $"Only {remaining} session{(remaining > 1 ? "s" : "")} left in the current package",
                remaining == 0 ? 15 : 10));
        }

        var score = Math.Min(100, reasons.Sum(r => r.Points));
        return new Result(score, LevelOf(score), reasons.OrderByDescending(r => r.Points).ToList());
    }
}
