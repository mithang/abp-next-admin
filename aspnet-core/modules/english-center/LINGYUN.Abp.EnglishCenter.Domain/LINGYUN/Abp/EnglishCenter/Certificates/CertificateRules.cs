namespace LINGYUN.Abp.EnglishCenter.Certificates;

/// <summary>
/// Logic thuần chứng chỉ hoàn thành khóa + bảng điểm (B10): xếp loại, điểm
/// tổng kết có trọng số, điều kiện cấp chứng chỉ, chuẩn hoá mastery.
/// Không chạm DB — AppService gom dữ liệu rồi gọi các hàm này.
/// Quy ước phần trăm: thang 0-100, làm tròn 1 chữ số thập phân.
/// </summary>
public static class CertificateRules
{
    public const string StatusIssued = "Issued";
    public const string StatusRevoked = "Revoked";
    public static readonly string[] Statuses = [StatusIssued, StatusRevoked];

    public const string GradeExcellent = "Excellent";
    public const string GradeGood = "Good";
    public const string GradeFair = "Fair";
    public const string GradePass = "Pass";

    /// <summary>Trọng số điểm tổng kết: thi cuối khóa 50%, bài tập 25%, mastery 25%.</summary>
    public const double ExamWeight = 0.50;
    public const double HomeworkWeight = 0.25;
    public const double MasteryWeight = 0.25;

    /// <summary>Điều kiện cấp: chuyên cần &gt;= 70% và điểm tổng kết &gt;= 50.</summary>
    public const double MinAttendancePercent = 70;
    public const double MinFinalScore = 50;

    /// <summary>
    /// Trạng thái điểm danh tính là có học: Present/Late/Online (điểm danh
    /// thường), Makeup (học bù B9), Excused/AbsentExcused (nghỉ có phép —
    /// vẫn tính chuyên cần vì đã được duyệt; AbsentUnexcused/Cancelled không tính).
    /// </summary>
    public static readonly string[] AttendedStatuses =
        ["Present", "Late", "Online", "Makeup", "Excused", "AbsentExcused"];

    public static bool IsAttended(string? status)
        => status != null && AttendedStatuses.Any(
            s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));

    /// <summary>Chuẩn hoá trạng thái chứng chỉ; null/rỗng = không lọc (true, null), lạ = false.</summary>
    public static bool TryNormalizeStatus(string? status, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(status)) return true;
        normalized = Statuses.FirstOrDefault(
            s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));
        return normalized != null;
    }

    public static double RoundPercent(double value)
        => Math.Round(Math.Clamp(value, 0, 100), 1, MidpointRounding.AwayFromZero);

    /// <summary>
    /// Xếp loại theo điểm tổng kết 0-100: &gt;=90 Excellent, &gt;=80 Good,
    /// &gt;=65 Fair, &gt;=50 Pass, dưới 50 hoặc không có điểm = null (chưa đạt).
    /// </summary>
    public static string? GradeFromScore(double? finalScore)
    {
        if (!finalScore.HasValue) return null;
        var score = finalScore.Value;
        if (score >= 90) return GradeExcellent;
        if (score >= 80) return GradeGood;
        if (score >= 65) return GradeFair;
        if (score >= 50) return GradePass;
        return null;
    }

    /// <summary>
    /// Điểm tổng kết = thi 50% + bài tập 25% + mastery 25%. Thiếu thành phần
    /// nào thì chuẩn hoá lại trọng số trên các thành phần còn lại
    /// (vd chỉ có thi + mastery: thi 2/3, mastery 1/3). Không có thành phần
    /// nào = null (chưa đủ dữ liệu để kết luận).
    /// </summary>
    public static double? ComputeFinalScore(double? examPercent, double? homeworkPercent, double? masteryPercent)
    {
        var weighted = 0d;
        var totalWeight = 0d;
        void Add(double? percent, double weight)
        {
            if (!percent.HasValue) return;
            weighted += Math.Clamp(percent.Value, 0, 100) * weight;
            totalWeight += weight;
        }
        Add(examPercent, ExamWeight);
        Add(homeworkPercent, HomeworkWeight);
        Add(masteryPercent, MasteryWeight);
        if (totalWeight <= 0) return null;
        return RoundPercent(weighted / totalWeight);
    }

    /// <summary>
    /// Mastery phần trăm từ các điểm Mastery.Score của học viên. Seed/thực tế
    /// hiện tại dùng thang 0-100 (seed 65); nếu toàn bộ điểm nằm trong (0,1]
    /// thì coi là thang tỉ lệ 0-1 và nhân 100. Rỗng = null.
    /// </summary>
    public static double? MasteryPercent(IReadOnlyCollection<double> scores)
    {
        if (scores.Count == 0) return null;
        var isRatioScale = scores.All(s => s is >= 0 and <= 1) && scores.Any(s => s > 0);
        var average = scores.Average();
        return RoundPercent(isRatioScale ? average * 100 : average);
    }

    /// <summary>Chuẩn hoá một điểm mastery đơn lẻ về 0-100 theo cùng quy ước thang.</summary>
    public static double NormalizeMasteryScore(double score, bool ratioScale)
        => RoundPercent(ratioScale ? score * 100 : score);

    public static bool IsRatioScale(IReadOnlyCollection<double> scores)
        => scores.Count > 0 && scores.All(s => s is >= 0 and <= 1) && scores.Any(s => s > 0);

    public record EligibilityResult(bool Eligible, List<string> ReasonsVi, List<string> ReasonsEn);

    /// <summary>
    /// Đủ điều kiện cấp chứng chỉ: chuyên cần &gt;= 70% VÀ điểm tổng kết
    /// &gt;= 50. Thiếu điểm tổng kết (chưa có thi/bài tập/mastery) = chưa đủ
    /// điều kiện. ReasonsVi/ReasonsEn liệt kê từng lý do chưa đạt (rỗng khi đạt).
    /// </summary>
    public static EligibilityResult Eligibility(double attendancePercent, double? finalScore)
    {
        var reasonsVi = new List<string>();
        var reasonsEn = new List<string>();
        if (attendancePercent < MinAttendancePercent)
        {
            reasonsVi.Add($"Chuyên cần {attendancePercent:0.#}% chưa đạt mức tối thiểu {MinAttendancePercent:0}%.");
            reasonsEn.Add($"Attendance {attendancePercent:0.#}% is below the minimum {MinAttendancePercent:0}%.");
        }
        if (!finalScore.HasValue)
        {
            reasonsVi.Add("Chưa có điểm tổng kết (chưa có điểm thi, bài tập hoặc mastery).");
            reasonsEn.Add("No final score yet (no exam, homework or mastery score).");
        }
        else if (finalScore.Value < MinFinalScore)
        {
            reasonsVi.Add($"Điểm tổng kết {finalScore.Value:0.#} chưa đạt mức tối thiểu {MinFinalScore:0}.");
            reasonsEn.Add($"Final score {finalScore.Value:0.#} is below the minimum {MinFinalScore:0}.");
        }
        return new EligibilityResult(reasonsVi.Count == 0, reasonsVi, reasonsEn);
    }

    /// <summary>Số hiệu chứng chỉ theo năm: EC-{năm}-{số thứ tự 4 chữ số}.</summary>
    public static string CertificateNo(int year, int sequence) => $"EC-{year}-{sequence:D4}";
}
