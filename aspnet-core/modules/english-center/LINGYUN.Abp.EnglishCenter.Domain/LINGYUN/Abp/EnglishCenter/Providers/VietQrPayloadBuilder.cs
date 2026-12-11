using System.Text;

namespace LINGYUN.Abp.EnglishCenter.Providers;

/// <summary>
/// Sinh payload VietQR động theo chuẩn EMVCo/NAPAS (tag 38 GUID A000000727,
/// ngân hàng hưởng theo BIN + số tài khoản, số tiền tag 54, nội dung tag 62/08,
/// CRC16-CCITT tag 63). Payload quét được bằng app ngân hàng; việc gạch nợ tự
/// động cần đối tác đối soát, hiện tại confirm thủ công/demo qua API.
/// </summary>
public static class VietQrPayloadBuilder
{
    public static string Build(string bankBin, string accountNo, string accountName, decimal amount, string transferContent)
    {
        var beneficiary = Tlv("00", bankBin) + Tlv("01", accountNo);
        var merchantAccount = Tlv("00", "A000000727") + Tlv("01", beneficiary) + Tlv("02", "QRIBFTTA");
        var payload = new StringBuilder();
        payload.Append(Tlv("00", "01"));
        payload.Append(Tlv("01", "12")); // dynamic QR
        payload.Append(Tlv("38", merchantAccount));
        payload.Append(Tlv("53", "704")); // VND
        if (amount > 0)
        {
            payload.Append(Tlv("54", amount.ToString("0", System.Globalization.CultureInfo.InvariantCulture)));
        }
        payload.Append(Tlv("58", "VN"));
        payload.Append(Tlv("59", Truncate(RemoveDiacritics(accountName).ToUpperInvariant(), 25)));
        payload.Append(Tlv("60", "VIETNAM"));
        if (!string.IsNullOrWhiteSpace(transferContent))
        {
            payload.Append(Tlv("62", Tlv("08", Truncate(RemoveDiacritics(transferContent), 50))));
        }
        payload.Append("6304");
        payload.Append(Crc16(payload.ToString()).ToString("X4"));
        return payload.ToString();
    }

    public static ushort Crc16(string input)
    {
        ushort crc = 0xFFFF;
        foreach (var b in Encoding.UTF8.GetBytes(input))
        {
            crc ^= (ushort)(b << 8);
            for (var i = 0; i < 8; i++)
            {
                crc = (crc & 0x8000) != 0 ? (ushort)((crc << 1) ^ 0x1021) : (ushort)(crc << 1);
            }
        }
        return crc;
    }

    private static string Tlv(string tag, string value) => $"{tag}{value.Length:00}{value}";
    private static string Truncate(string value, int max) => value.Length <= max ? value : value[..max];

    public static string RemoveDiacritics(string value)
    {
        var normalized = value.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in normalized)
        {
            if (System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c) != System.Globalization.UnicodeCategory.NonSpacingMark)
            {
                sb.Append(c == 'đ' ? 'd' : c == 'Đ' ? 'D' : c);
            }
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }
}
