using System;
using System.Globalization;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>
/// Luật league tuần (B13): tuần bắt đầu thứ Hai theo giờ Việt Nam, hạng (tier)
/// theo XP kiếm trong tuần, top <see cref="PromotionCount"/> được thăng hạng.
/// Thuần túy, không phụ thuộc DB để unit test + seed dùng chung.
/// </summary>
public static class LeagueRules
{
    /// <summary>Số người đứng đầu được thăng hạng mỗi tuần.</summary>
    public const int PromotionCount = 5;

    /// <summary>Số dòng tối đa trả cho học viên ở GET league/me.</summary>
    public const int MaxEntriesForLearner = 30;

    /// <summary>Thứ Hai của tuần chứa <paramref name="vietnamDate"/> (đã là ngày giờ VN).</summary>
    public static DateTime WeekStart(DateTime vietnamDate)
    {
        var date = vietnamDate.Date;
        // DayOfWeek: Sunday=0..Saturday=6 -> số ngày lùi về thứ Hai.
        var daysSinceMonday = ((int)date.DayOfWeek + 6) % 7;
        return date.AddDays(-daysSinceMonday);
    }

    public static string WeekStartKey(DateTime vietnamDate) =>
        WeekStart(vietnamDate).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static string WeekEndKey(string weekStartKey) =>
        ParseKey(weekStartKey).AddDays(6).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static DateTime ParseKey(string key) =>
        DateTime.ParseExact(key, "yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static bool TryParseKey(string? key, out DateTime date)
    {
        date = default;
        return !string.IsNullOrWhiteSpace(key)
               && DateTime.TryParseExact(key.Trim(), "yyyy-MM-dd",
                   CultureInfo.InvariantCulture, DateTimeStyles.None, out date);
    }

    /// <summary>XP trong tuần = XP hiện tại trừ mốc lúc opt-in, không âm.</summary>
    public static int WeeklyXp(int experiencePoints, int baselineXp) =>
        Math.Max(0, experiencePoints - baselineXp);

    /// <summary>Hạng theo XP tuần: bronze&lt;100, silver≥100, gold≥300, platinum≥600, diamond≥1000.</summary>
    public static (string Tier, string NameVi, string NameEn) TierFor(int weeklyXp) => weeklyXp switch
    {
        >= 1000 => ("diamond", "Kim cương", "Diamond"),
        >= 600 => ("platinum", "Bạch kim", "Platinum"),
        >= 300 => ("gold", "Vàng", "Gold"),
        >= 100 => ("silver", "Bạc", "Silver"),
        _ => ("bronze", "Đồng", "Bronze")
    };
}
