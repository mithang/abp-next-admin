namespace LINGYUN.Abp.EnglishCenter.Finance;

/// <summary>
/// Đọc số tiền VND bằng tiếng Việt cho biên lai in (B4), logic thuần:
/// không/mười/mươi/lăm/mốt/tư/lẻ/không trăm, nghìn/triệu/tỷ.
/// Ví dụ: 5600000 -> "Năm triệu sáu trăm nghìn đồng".
/// </summary>
public static class VietnameseMoneyWords
{
    private static readonly string[] Digits =
        ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

    private static readonly string[] Scales =
        ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ", "tỷ tỷ"];

    /// <summary>Đọc số tiền (làm tròn đến đồng), kèm hậu tố "đồng", viết hoa chữ đầu.</summary>
    public static string ToWords(decimal amount)
    {
        var rounded = (long)Math.Round(amount, 0, MidpointRounding.AwayFromZero);
        if (rounded == 0) return "Không đồng";
        var words = ReadNumber(Math.Abs(rounded));
        var result = (rounded < 0 ? "âm " : "") + words + " đồng";
        return char.ToUpperInvariant(result[0]) + result[1..];
    }

    private static string ReadNumber(long number)
    {
        var groups = new List<int>();
        while (number > 0)
        {
            groups.Add((int)(number % 1000));
            number /= 1000;
        }

        var parts = new List<string>();
        for (var i = groups.Count - 1; i >= 0; i--)
        {
            if (groups[i] == 0) continue;
            var isHighestGroup = i == groups.Count - 1;
            var text = ReadGroup(groups[i], full: !isHighestGroup);
            var scale = i < Scales.Length ? Scales[i] : Scales[^1];
            parts.Add(scale.Length == 0 ? text : $"{text} {scale}");
        }
        return string.Join(" ", parts);
    }

    /// <summary>Đọc nhóm 3 chữ số; full=true khi không phải nhóm cao nhất (cần "không trăm").</summary>
    private static string ReadGroup(int group, bool full)
    {
        var hundreds = group / 100;
        var tens = group % 100 / 10;
        var units = group % 10;
        var parts = new List<string>();

        if (hundreds > 0)
        {
            parts.Add($"{Digits[hundreds]} trăm");
        }
        else if (full && (tens > 0 || units > 0))
        {
            parts.Add("không trăm");
        }

        if (tens == 0)
        {
            if (units > 0)
            {
                // Có hàng trăm (hoặc "không trăm") thì đọc "lẻ", ví dụ 105 -> "một trăm lẻ năm".
                if (parts.Count > 0) parts.Add("lẻ");
                parts.Add(Digits[units]);
            }
        }
        else if (tens == 1)
        {
            parts.Add("mười");
            if (units == 5) parts.Add("lăm");
            else if (units > 0) parts.Add(Digits[units]); // mười một, mười bốn...
        }
        else
        {
            parts.Add($"{Digits[tens]} mươi");
            if (units == 1) parts.Add("mốt");
            else if (units == 4) parts.Add("tư");
            else if (units == 5) parts.Add("lăm");
            else if (units > 0) parts.Add(Digits[units]);
        }

        return string.Join(" ", parts);
    }
}
