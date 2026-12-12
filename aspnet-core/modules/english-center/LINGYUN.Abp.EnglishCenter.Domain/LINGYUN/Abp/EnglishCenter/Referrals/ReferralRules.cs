using System.Security.Cryptography;
using LINGYUN.Abp.EnglishCenter.Crm;

namespace LINGYUN.Abp.EnglishCenter.Referrals;

/// <summary>
/// Logic thuần giới thiệu bạn bè (B14): sinh/chuẩn hoá mã EC-XXXXXX, che tên/SĐT
/// khi hiển thị, cửa sổ tháng giờ VN cho cap thưởng, nội dung chia sẻ vi/en.
/// Trạng thái: Pending | Rewarded | Rejected (Converted gộp vào Rewarded —
/// nhân viên xác nhận đã nhập học là thưởng luôn; convertedCount đếm Rewarded).
/// </summary>
public static class ReferralRules
{
    public const string StatusPending = "Pending";
    public const string StatusRewarded = "Rewarded";
    public const string StatusRejected = "Rejected";
    public static readonly string[] Statuses = [StatusPending, StatusRewarded, StatusRejected];

    /// <summary>Linh thạch thưởng người giới thiệu mỗi lượt chuyển đổi thành công.</summary>
    public const int RewardPerConversion = 100;

    /// <summary>Cap chống gian lận: tối đa số lượt được thưởng / người / tháng (giờ VN).</summary>
    public const int MaxRewardsPerMonth = 10;

    public const string CodePrefix = "EC-";
    public const int CodeSuffixLength = 6;

    /// <summary>Bảng chữ mã giới thiệu: bỏ ký tự dễ nhầm 0/O, 1/I/L và U (nhầm V).</summary>
    public const string CodeAlphabet = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

    /// <summary>Sinh mã EC-XXXXXX ngẫu nhiên mật mã từ CodeAlphabet.</summary>
    public static string GenerateCode()
    {
        var chars = new char[CodeSuffixLength];
        for (var i = 0; i < chars.Length; i++)
            chars[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];
        return CodePrefix + new string(chars);
    }

    /// <summary>
    /// Chuẩn hoá mã người dùng nhập: trim, viết hoa, bỏ khoảng trắng/gạch ngang
    /// thừa; thiếu tiền tố EC thì tự thêm ("anh26x" / "ECANH26X" -&gt; "EC-ANH26X").
    /// Rỗng trả chuỗi rỗng.
    /// </summary>
    public static string NormalizeCode(string? code)
    {
        if (string.IsNullOrWhiteSpace(code)) return string.Empty;
        var cleaned = new string(code.Trim().ToUpperInvariant()
            .Where(c => char.IsLetterOrDigit(c)).ToArray());
        if (cleaned.Length == 0) return string.Empty;
        if (cleaned.StartsWith("EC", StringComparison.Ordinal) && cleaned.Length > 2)
            cleaned = cleaned[2..];
        return CodePrefix + cleaned;
    }

    public static bool IsValidStatus(string? status)
        => status != null && Statuses.Contains(status);

    /// <summary>Chuẩn hoá trạng thái lọc admin: rỗng -&gt; null (tất cả), lạ -&gt; null + false.</summary>
    public static bool TryNormalizeStatus(string? status, out string? normalized)
    {
        normalized = null;
        if (string.IsNullOrWhiteSpace(status)) return true;
        var match = Statuses.FirstOrDefault(
            s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));
        if (match == null) return false;
        normalized = match;
        return true;
    }

    /// <summary>
    /// Che tên người được giới thiệu cho người giới thiệu xem: giữ từ đầu +
    /// chữ cái đầu các từ còn lại ("Phạm Thu Hằng" -&gt; "Phạm T. H.").
    /// Tên 1 từ giữ nguyên; rỗng trả "***".
    /// </summary>
    public static string MaskName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "***";
        var parts = name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 1) return parts[0];
        return parts[0] + " " + string.Join(" ", parts.Skip(1).Select(p => char.ToUpperInvariant(p[0]) + "."));
    }

    /// <summary>Che SĐT cho admin list: giữ 3 số đầu + 3 số cuối ("0977***777").</summary>
    public static string MaskPhone(string? phone)
    {
        var normalized = LeadRules.NormalizePhone(phone);
        if (normalized.Length < 7) return "***";
        return normalized[..3] + "***" + normalized[^3..];
    }

    /// <summary>
    /// Cửa sổ tháng chứa mốc VN (vietnamNow là giờ VN, Kind bỏ qua) quy về UTC
    /// [startUtc, endUtc) để đếm ConvertedTime (lưu UTC) cho cap thưởng tháng.
    /// VN = UTC+7 cố định, không DST.
    /// </summary>
    public static (DateTime StartUtc, DateTime EndUtc) MonthWindowUtc(DateTime vietnamNow)
    {
        var monthStartVn = new DateTime(vietnamNow.Year, vietnamNow.Month, 1);
        return (monthStartVn.AddHours(-7), monthStartVn.AddMonths(1).AddHours(-7));
    }

    /// <summary>Còn suất thưởng trong tháng khi số lượt đã thưởng &lt; cap.</summary>
    public static bool IsWithinMonthlyCap(int rewardedThisMonth)
        => rewardedThisMonth < MaxRewardsPerMonth;

    public static string ShareTextVi(string code) =>
        $"Học tiếng Anh cùng mình tại English Center nhé! Nhập mã giới thiệu {code} " +
        $"khi đăng ký để trung tâm liên hệ tư vấn và xếp lịch học thử miễn phí cho bạn.";

    public static string ShareTextEn(string code) =>
        $"Learn English with me at English Center! Enter my referral code {code} " +
        $"when you sign up and the centre will contact you for a free trial lesson.";
}
