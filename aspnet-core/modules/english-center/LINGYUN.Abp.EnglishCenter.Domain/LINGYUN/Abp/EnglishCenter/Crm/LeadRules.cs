namespace LINGYUN.Abp.EnglishCenter.Crm;

/// <summary>
/// Logic thuần CRM lead (B5): chuẩn hoá SĐT VN, nguồn lead chuẩn, SLA liên hệ
/// đầu tiên (4 giờ từ CreationTime), phân loại follow-up và gộp báo cáo chuyển
/// đổi. Mọi mốc thời gian truyền vào đều là UTC (CreationTime của ABP theo
/// Clock UTC; app service dùng DateTime.UtcNow).
/// </summary>
public static class LeadRules
{
    public const int SlaHours = 4;
    public const int SlaDueSoonMinutes = 60;
    public const string LegacyReferralSource = "Giới thiệu";

    public const string SlaMet = "Met";
    public const string SlaBreached = "Breached";
    public const string SlaDueSoon = "DueSoon";
    public const string SlaPending = "Pending";
    public const string SlaNotApplicable = "NotApplicable";

    /// <summary>
    /// Chuẩn hoá SĐT VN: bỏ khoảng trắng/./-/(); +84xxxxxxxxx và
    /// 84xxxxxxxxx (11 chữ số) thành 0xxxxxxxxx; còn lại giữ nguyên.
    /// </summary>
    public static string NormalizePhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return string.Empty;
        var cleaned = new string(phone.Where(c => c is not (' ' or '.' or '-' or '(' or ')' or '\t')).ToArray());
        if (cleaned.StartsWith("+84", StringComparison.Ordinal) && cleaned.Length == 12
            && cleaned[1..].All(char.IsDigit))
            return "0" + cleaned[3..];
        if (cleaned.StartsWith("84", StringComparison.Ordinal) && cleaned.Length == 11
            && cleaned.All(char.IsDigit))
            return "0" + cleaned[2..];
        return cleaned;
    }

    /// <summary>
    /// Nguồn chuẩn: rỗng -&gt; "Other"; legacy "Giới thiệu" -&gt; "Referral";
    /// khớp không phân biệt hoa/thường với EnglishCenterConsts.LeadSources
    /// thì trả dạng chuẩn; ngoài danh sách trả null (app service ném lỗi).
    /// </summary>
    public static string? NormalizeSource(string? source)
    {
        if (string.IsNullOrWhiteSpace(source)) return "Other";
        var trimmed = source.Trim();
        if (string.Equals(trimmed, LegacyReferralSource, StringComparison.OrdinalIgnoreCase))
            return "Referral";
        return EnglishCenterConsts.LeadSources.FirstOrDefault(
            s => string.Equals(s, trimmed, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>Nhãn tiếng Việt của nguồn (legacy "Giới thiệu" gộp Referral).</summary>
    public static string SourceLabelVi(string? source) => NormalizeSource(source) switch
    {
        "Facebook" => "Facebook",
        "Zalo" => "Zalo",
        "Website" => "Website",
        "Referral" => "Giới thiệu",
        "WalkIn" => "Đến trực tiếp",
        "Hotline" => "Hotline",
        "Google" => "Google",
        "TikTok" => "TikTok",
        _ => "Khác"
    };

    public static DateTime SlaDueAt(DateTime creationTimeUtc) => creationTimeUtc.AddHours(SlaHours);

    /// <summary>
    /// SLA liên hệ đầu tiên: đã liên hệ &lt;= hạn = Met, liên hệ đầu sau hạn
    /// hoặc chưa liên hệ quá hạn = Breached, chưa liên hệ còn &lt;=60 phút =
    /// DueSoon, còn &gt;60 phút = Pending; chưa từng liên hệ mà Stage
    /// Lost/Enrolled = NotApplicable (đã liên hệ vẫn tính Met/Breached).
    /// </summary>
    public static string SlaStatus(DateTime creationTimeUtc, DateTime? firstContactedAtUtc, string? stage, DateTime nowUtc)
    {
        var due = SlaDueAt(creationTimeUtc);
        if (firstContactedAtUtc.HasValue)
            return firstContactedAtUtc.Value <= due ? SlaMet : SlaBreached;
        if (stage is "Lost" or "Enrolled") return SlaNotApplicable;
        if (nowUtc > due) return SlaBreached;
        return due - nowUtc <= TimeSpan.FromMinutes(SlaDueSoonMinutes) ? SlaDueSoon : SlaPending;
    }

    /// <summary>
    /// Phân loại danh sách follow-up (UTC): chỉ Stage không Lost/Enrolled.
    /// overdue: NextFollowUpAt trước hôm nay HOẶC chưa liên hệ và SLA quá hạn;
    /// today: NextFollowUpAt trong hôm nay hoặc SLA đến hạn hôm nay chưa liên
    /// hệ; upcoming: NextFollowUpAt sau hôm nay; all: có NextFollowUpAt hoặc
    /// chưa liên hệ. Filter lạ coi như "all".
    /// </summary>
    public static bool IsFollowUpMatch(string? filter, string? stage, DateTime creationTimeUtc,
        DateTime? firstContactedAtUtc, DateTime? nextFollowUpAtUtc, DateTime nowUtc)
    {
        if (stage is "Lost" or "Enrolled") return false;
        var today = nowUtc.Date;
        var tomorrow = today.AddDays(1);
        var slaDue = SlaDueAt(creationTimeUtc);
        var notContacted = !firstContactedAtUtc.HasValue;
        return (filter?.Trim().ToLowerInvariant()) switch
        {
            "overdue" => (nextFollowUpAtUtc.HasValue && nextFollowUpAtUtc.Value < today)
                         || (notContacted && slaDue < nowUtc),
            "today" => (nextFollowUpAtUtc.HasValue && nextFollowUpAtUtc.Value >= today
                            && nextFollowUpAtUtc.Value < tomorrow)
                       || (notContacted && slaDue >= today && slaDue < tomorrow),
            "upcoming" => nextFollowUpAtUtc.HasValue && nextFollowUpAtUtc.Value >= tomorrow,
            _ => nextFollowUpAtUtc.HasValue || notContacted
        };
    }

    /// <summary>Mốc sắp xếp follow-up: mốc hẹn gần nhất, quá hạn lên trước.</summary>
    public static DateTime FollowUpSortKey(DateTime creationTimeUtc, DateTime? firstContactedAtUtc,
        DateTime? nextFollowUpAtUtc)
    {
        var slaDue = SlaDueAt(creationTimeUtc);
        if (!firstContactedAtUtc.HasValue && (!nextFollowUpAtUtc.HasValue || slaDue < nextFollowUpAtUtc.Value))
            return slaDue;
        return nextFollowUpAtUtc ?? slaDue;
    }

    /// <summary>
    /// Nối ghi chú liên hệ vào Note gốc dạng "[dd/MM HH:mm channel] note"
    /// (displayTime là giờ hiển thị VN do app service truyền), không ghi đè;
    /// tổng độ dài tối đa 4000 ký tự (giữ phần mới nhất).
    /// </summary>
    public static string AppendContactNote(string? existingNote, string? channel, string note, DateTime displayTime)
    {
        var trimmedNote = note.Trim();
        if (trimmedNote.Length > 1000) trimmedNote = trimmedNote[..1000];
        var channelText = string.IsNullOrWhiteSpace(channel) ? "Liên hệ" : channel.Trim();
        if (channelText.Length > 50) channelText = channelText[..50];
        var line = $"[{displayTime:dd/MM HH:mm} {channelText}] {trimmedNote}";
        var combined = string.IsNullOrWhiteSpace(existingNote) ? line : existingNote.TrimEnd() + "\n" + line;
        return combined.Length <= 4000 ? combined : combined[^4000..];
    }

    /// <summary>Gộp báo cáo chuyển đổi theo key (nguồn hoặc tư vấn phụ trách).</summary>
    public static List<LeadConversionRow> AggregateConversion(
        IEnumerable<LeadConversionInput> leads, Func<LeadConversionInput, (string Key, string Label)> groupOf,
        DateTime nowUtc)
    {
        return leads
            .GroupBy(groupOf)
            .Select(g =>
            {
                var items = g.ToList();
                var responded = items.Where(x => x.FirstContactedAtUtc.HasValue).ToList();
                return new LeadConversionRow
                {
                    Key = g.Key.Key,
                    Label = g.Key.Label,
                    Total = items.Count,
                    Enrolled = items.Count(x => x.Stage == "Enrolled"),
                    Lost = items.Count(x => x.Stage == "Lost"),
                    ConversionRate = items.Count == 0 ? 0
                        : Math.Round(100.0 * items.Count(x => x.Stage == "Enrolled") / items.Count, 2),
                    AvgFirstResponseMinutes = responded.Count == 0 ? null
                        : Math.Round(responded.Average(
                            x => (x.FirstContactedAtUtc!.Value - x.CreationTimeUtc).TotalMinutes), 1),
                    SlaBreached = items.Count(x =>
                        SlaStatus(x.CreationTimeUtc, x.FirstContactedAtUtc, x.Stage, nowUtc) == SlaBreached)
                };
            })
            .OrderByDescending(x => x.Total)
            .ThenBy(x => x.Label, StringComparer.Ordinal)
            .ToList();
    }
}

public class LeadConversionInput
{
    public string? Source { get; set; }
    public Guid? AssignedToUserId { get; set; }
    public string Stage { get; set; } = string.Empty;
    public DateTime CreationTimeUtc { get; set; }
    public DateTime? FirstContactedAtUtc { get; set; }
}

public class LeadConversionRow
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public int Total { get; set; }
    public int Enrolled { get; set; }
    public int Lost { get; set; }
    public double ConversionRate { get; set; }
    public double? AvgFirstResponseMinutes { get; set; }
    public int SlaBreached { get; set; }
}
