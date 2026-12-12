using System.Globalization;

namespace LINGYUN.Abp.EnglishCenter.Reports;

/// <summary>
/// Logic thuần cho báo cáo định kỳ gửi phụ huynh (B7): tính kỳ week/month theo
/// giờ Việt Nam (UTC+7, không DST) và sinh nhận xét tiếng Việt bằng rule
/// (không AI, không key). Tính on-the-fly từ dữ liệu sẵn có, không bảng mới.
/// </summary>
public static class PeriodicReportRules
{
    public const string PeriodWeek = "week";
    public const string PeriodMonth = "month";

    /// <summary>XP mỗi câu đúng — khớp LearnerEngine (ExperiencePoints += correctCount * 10).</summary>
    public const int XpPerCorrectAnswer = 10;

    public static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    /// <summary>Chuẩn hoá period; giá trị lạ/rỗng mặc định "week".</summary>
    public static string NormalizePeriod(string? period)
        => string.Equals(period?.Trim(), PeriodMonth, StringComparison.OrdinalIgnoreCase)
            ? PeriodMonth
            : PeriodWeek;

    /// <summary>
    /// Khoảng kỳ theo ngày Việt Nam: week = 7 ngày gần nhất tính đến hôm nay (VN),
    /// month = từ ngày 1 tháng hiện tại (VN) đến hôm nay (VN).
    /// StartUtc/EndUtcExclusive dùng lọc timestamp UTC (CompletedAt, SubmittedAt...);
    /// VnStartDate/VnEndDate dùng lọc trường ngày (ClassSession.Date, Homework.DueAt).
    /// </summary>
    public sealed record PeriodRange(
        string Period,
        DateTime VnStartDate,
        DateTime VnEndDate,
        DateTime StartUtc,
        DateTime EndUtcExclusive)
    {
        /// <summary>Đầu kỳ hiển thị: 00:00 ngày đầu theo giờ VN (wall-clock, không hậu tố múi giờ).</summary>
        public DateTime PeriodStart => VnStartDate;

        /// <summary>Cuối kỳ hiển thị: 23:59:59 ngày cuối theo giờ VN (wall-clock).</summary>
        public DateTime PeriodEnd => VnEndDate.AddHours(23).AddMinutes(59).AddSeconds(59);
    }

    public static PeriodRange ResolvePeriod(string? period, DateTime utcNow)
    {
        var normalized = NormalizePeriod(period);
        var vnToday = DateTime.SpecifyKind(utcNow, DateTimeKind.Utc).Add(VietnamOffset).Date;
        var vnStart = normalized == PeriodMonth
            ? new DateTime(vnToday.Year, vnToday.Month, 1)
            : vnToday.AddDays(-6);
        return new PeriodRange(
            normalized,
            vnStart,
            vnToday,
            DateTime.SpecifyKind(vnStart - VietnamOffset, DateTimeKind.Utc),
            DateTime.SpecifyKind(vnToday.AddDays(1) - VietnamOffset, DateTimeKind.Utc));
    }

    /// <summary>Ngày Việt Nam của một timestamp UTC (trường lưu UTC như DueAt/SubmittedAt).</summary>
    public static DateTime VietnamDateOf(DateTime utcTimestamp)
        => DateTime.SpecifyKind(utcTimestamp, DateTimeKind.Utc).Add(VietnamOffset).Date;

    public static bool IsInPeriod(DateTime utcTimestamp, PeriodRange range)
        => utcTimestamp >= range.StartUtc && utcTimestamp < range.EndUtcExclusive;

    /// <summary>Tỉ lệ phần trăm 0-100, làm tròn 2 chữ số; mẫu số 0 trả 0.</summary>
    public static double Rate(int part, int total)
        => total <= 0 ? 0 : Math.Round(100.0 * part / total, 2);

    public static int XpEarned(int correctCount) => Math.Max(0, correctCount) * XpPerCorrectAnswer;

    private static readonly Dictionary<string, string> SkillLabelsVi = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Listening"] = "Nghe",
        ["Speaking"] = "Nói",
        ["Reading"] = "Đọc",
        ["Writing"] = "Viết",
        ["Grammar"] = "Ngữ pháp",
        ["Vocabulary"] = "Từ vựng",
        ["Pronunciation"] = "Phát âm",
        ["General"] = "Tổng hợp"
    };

    public static string SkillLabelVi(string? skill, string? topic)
    {
        var raw = !string.IsNullOrWhiteSpace(skill) ? skill.Trim() : (topic ?? string.Empty).Trim();
        if (raw.Length == 0) return "Tổng hợp";
        return SkillLabelsVi.TryGetValue(raw, out var label) ? label : raw;
    }

    /// <summary>Điểm mạnh: mastery ≥ 75, cao nhất trước, tối đa 3.</summary>
    public static List<string> StrengthsOf(IEnumerable<(string Skill, string Topic, double Score)> mastery)
        => mastery.Where(x => x.Score >= 75)
            .OrderByDescending(x => x.Score)
            .Take(3)
            .Select(x => $"{SkillLabelVi(x.Skill, x.Topic)}: {FormatScore(x.Score)}/100")
            .ToList();

    /// <summary>Điểm cần cải thiện: mastery &lt; 50, thấp nhất trước, tối đa 3.</summary>
    public static List<string> WeaknessesOf(IEnumerable<(string Skill, string Topic, double Score)> mastery)
        => mastery.Where(x => x.Score < 50)
            .OrderBy(x => x.Score)
            .Take(3)
            .Select(x => $"{SkillLabelVi(x.Skill, x.Topic)}: {FormatScore(x.Score)}/100")
            .ToList();

    /// <summary>Số liệu một học viên trong kỳ — đầu vào thuần cho rule sinh text.</summary>
    public sealed record Stats(
        string StudentName,
        string Period,
        DateTime VnStartDate,
        DateTime VnEndDate,
        int Present,
        int Late,
        int Online,
        int AbsentExcused,
        int AbsentUnexcused,
        int AttendanceTotal,
        double AttendanceRate,
        int HomeworkSubmitted,
        int HomeworkTotal,
        double HomeworkRate,
        double? HomeworkAverageScore,
        int AttemptsCompleted,
        int QuestionsAnswered,
        int CorrectCount,
        double CorrectRate,
        int XpEarned,
        int StarsEarned,
        IReadOnlyList<string> Strengths,
        IReadOnlyList<string> Weaknesses,
        decimal OutstandingAmount,
        int RemainingSessions);

    public sealed record Texts(
        List<string> HighlightsVi,
        List<string> ConcernsVi,
        List<string> RecommendationsVi,
        string SummaryVi,
        string SummaryEn,
        string ShareTextVi);

    private static readonly CultureInfo Vi = CultureInfo.GetCultureInfo("vi-VN");

    private static string FormatScore(double score) => score.ToString("0", Vi);
    private static string FormatRate(double rate) => rate.ToString("0.#", Vi);
    private static string FormatMoney(decimal amount) => amount.ToString("N0", Vi) + "đ";

    private static string PeriodLabelVi(Stats s)
        => s.Period == PeriodMonth
            ? $"tháng {s.VnStartDate:MM/yyyy} ({s.VnStartDate:dd/MM}–{s.VnEndDate:dd/MM/yyyy})"
            : $"7 ngày gần nhất ({s.VnStartDate:dd/MM}–{s.VnEndDate:dd/MM/yyyy})";

    private static string PeriodLabelEn(Stats s)
        => s.Period == PeriodMonth
            ? $"month {s.VnStartDate:MM/yyyy} ({s.VnStartDate:dd/MM}–{s.VnEndDate:dd/MM/yyyy})"
            : $"last 7 days ({s.VnStartDate:dd/MM}–{s.VnEndDate:dd/MM/yyyy})";

    public static Texts BuildTexts(Stats s)
    {
        var attended = s.Present + s.Late + s.Online;
        var hasData = s.AttendanceTotal > 0 || s.HomeworkTotal > 0 || s.AttemptsCompleted > 0;
        var highlights = new List<string>();
        var concerns = new List<string>();
        var recommendations = new List<string>();

        // --- Chuyên cần ---
        if (s.AttendanceTotal > 0 && s.AttendanceRate >= 90)
            highlights.Add($"Chuyên cần tốt: có mặt {attended}/{s.AttendanceTotal} buổi ({FormatRate(s.AttendanceRate)}%).");
        if (s.AbsentUnexcused > 0)
            concerns.Add($"Vắng không phép {s.AbsentUnexcused} buổi trong kỳ.");
        if (s.AttendanceTotal > 0 && s.AttendanceRate < 75)
            concerns.Add($"Tỉ lệ chuyên cần {FormatRate(s.AttendanceRate)}% còn thấp ({attended}/{s.AttendanceTotal} buổi).");
        if (s.Late >= 2)
            concerns.Add($"Đi muộn {s.Late} buổi trong kỳ.");
        if (s.AbsentUnexcused > 0 || (s.AttendanceTotal > 0 && s.AttendanceRate < 75) || s.Late >= 2)
            recommendations.Add("Phụ huynh nhắc con đi học đầy đủ, đúng giờ và báo trước cho trung tâm khi cần nghỉ phép.");

        // --- Bài tập về nhà ---
        if (s.HomeworkTotal > 0 && s.HomeworkRate >= 80)
            highlights.Add($"Hoàn thành tốt bài tập về nhà: {s.HomeworkSubmitted}/{s.HomeworkTotal} bài ({FormatRate(s.HomeworkRate)}%).");
        if (s.HomeworkAverageScore.HasValue && s.HomeworkAverageScore.Value >= 8)
            highlights.Add($"Điểm bài tập trung bình đạt {FormatRate(s.HomeworkAverageScore.Value)}.");
        if (s.HomeworkTotal > 0 && s.HomeworkRate < 60)
        {
            concerns.Add($"Mới nộp {s.HomeworkSubmitted}/{s.HomeworkTotal} bài tập về nhà ({FormatRate(s.HomeworkRate)}%).");
            recommendations.Add("Dành 15–20 phút mỗi ngày cùng con kiểm tra và hoàn thành bài tập về nhà.");
        }

        // --- Luyện tập trên app ---
        if (s.AttemptsCompleted > 0 && s.CorrectRate >= 70)
            highlights.Add($"Luyện tập hiệu quả trên app: {s.AttemptsCompleted} lượt, đúng {FormatRate(s.CorrectRate)}% ({s.CorrectCount}/{s.QuestionsAnswered} câu), nhận {s.StarsEarned} sao.");
        else if (s.AttemptsCompleted >= 3)
            highlights.Add($"Chăm luyện tập trên app: {s.AttemptsCompleted} lượt trong kỳ, nhận {s.StarsEarned} sao.");
        if (s.AttemptsCompleted == 0)
        {
            concerns.Add("Chưa có lượt luyện tập trên app trong kỳ.");
            recommendations.Add("Khuyến khích con luyện tập trên app ít nhất 3 lượt/tuần để giữ nhịp học.");
        }
        else if (s.QuestionsAnswered >= 10 && s.CorrectRate < 50)
            concerns.Add($"Tỉ lệ trả lời đúng trên app còn thấp: {FormatRate(s.CorrectRate)}% ({s.CorrectCount}/{s.QuestionsAnswered} câu).");

        // --- Mastery ---
        if (s.Strengths.Count > 0)
            highlights.Add($"Điểm mạnh hiện tại: {string.Join(", ", s.Strengths)}.");
        if (s.Weaknesses.Count > 0)
        {
            concerns.Add($"Cần cải thiện thêm: {string.Join(", ", s.Weaknesses)}.");
            recommendations.Add($"Ưu tiên ôn lại phần còn yếu ({s.Weaknesses[0]}) bằng bài luyện ngắn khoảng 10 phút mỗi ngày.");
        }

        // --- Học phí / buổi còn lại ---
        if (s.OutstandingAmount > 0)
        {
            concerns.Add($"Học phí còn nợ {FormatMoney(s.OutstandingAmount)}.");
            recommendations.Add("Phụ huynh thanh toán học phí còn nợ qua VietQR trên cổng phụ huynh hoặc liên hệ trung tâm để được hỗ trợ.");
        }
        if (s.RemainingSessions <= 2)
        {
            concerns.Add(s.RemainingSessions <= 0
                ? "Học viên đã hết buổi học trong gói hiện tại."
                : $"Chỉ còn {s.RemainingSessions} buổi học trong gói hiện tại.");
            recommendations.Add("Liên hệ tư vấn để tái đăng ký và giữ chỗ lớp trước khi hết buổi.");
        }

        if (!hasData)
            concerns.Insert(0, "Chưa ghi nhận buổi học, bài tập hay lượt luyện tập nào trong kỳ này.");
        if (recommendations.Count == 0)
            recommendations.Add("Tiếp tục duy trì nhịp học hiện tại và luyện tập đều đặn trên app.");

        // --- Tóm tắt ---
        string summaryVi;
        string summaryEn;
        if (!hasData)
        {
            summaryVi = $"{s.StudentName} chưa có dữ liệu học tập trong {PeriodLabelVi(s)}; trung tâm sẽ cập nhật ngay khi con bắt đầu học và luyện tập.";
            summaryEn = $"{s.StudentName} has no learning data in the {PeriodLabelEn(s)} yet; the centre will update this report once learning activity is recorded.";
        }
        else
        {
            var partsVi = new List<string>();
            var partsEn = new List<string>();
            if (s.AttendanceTotal > 0)
            {
                partsVi.Add($"chuyên cần {FormatRate(s.AttendanceRate)}% ({attended}/{s.AttendanceTotal} buổi)");
                partsEn.Add($"attendance {s.AttendanceRate.ToString("0.#", CultureInfo.InvariantCulture)}% ({attended}/{s.AttendanceTotal} sessions)");
            }
            if (s.HomeworkTotal > 0)
            {
                partsVi.Add($"bài tập {s.HomeworkSubmitted}/{s.HomeworkTotal} bài");
                partsEn.Add($"homework {s.HomeworkSubmitted}/{s.HomeworkTotal}");
            }
            if (s.AttemptsCompleted > 0)
            {
                partsVi.Add($"luyện tập {s.AttemptsCompleted} lượt (đúng {FormatRate(s.CorrectRate)}%, +{s.XpEarned} XP, {s.StarsEarned} sao)");
                partsEn.Add($"app practice {s.AttemptsCompleted} attempts ({s.CorrectRate.ToString("0.#", CultureInfo.InvariantCulture)}% correct, +{s.XpEarned} XP, {s.StarsEarned} stars)");
            }
            summaryVi = $"{s.StudentName} trong {PeriodLabelVi(s)}: {string.Join(", ", partsVi)}. Còn {Math.Max(0, s.RemainingSessions)} buổi học"
                + (s.OutstandingAmount > 0 ? $", học phí còn nợ {FormatMoney(s.OutstandingAmount)}." : ".");
            summaryEn = $"{s.StudentName} in the {PeriodLabelEn(s)}: {string.Join(", ", partsEn)}. {Math.Max(0, s.RemainingSessions)} sessions remaining"
                + (s.OutstandingAmount > 0 ? $", outstanding tuition {FormatMoney(s.OutstandingAmount)}." : ".");
        }

        // --- Text copy gửi Zalo: ngắn, chỉ số liệu học tập, không kèm nợ học phí ---
        var shareLines = new List<string>
        {
            $"Báo cáo học tập của {s.StudentName} ({PeriodLabelVi(s)}):",
            $"• Chuyên cần: {attended}/{s.AttendanceTotal} buổi ({FormatRate(s.AttendanceRate)}%)",
            $"• Bài tập về nhà: {s.HomeworkSubmitted}/{s.HomeworkTotal} bài",
            $"• Luyện tập app: {s.AttemptsCompleted} lượt, đúng {FormatRate(s.CorrectRate)}%, {s.StarsEarned} sao",
            $"• Còn {Math.Max(0, s.RemainingSessions)} buổi học"
        };
        if (s.Strengths.Count > 0)
            shareLines.Add($"• Điểm mạnh: {string.Join(", ", s.Strengths)}");

        return new Texts(
            highlights,
            concerns,
            recommendations,
            summaryVi,
            summaryEn,
            string.Join("\n", shareLines));
    }
}
