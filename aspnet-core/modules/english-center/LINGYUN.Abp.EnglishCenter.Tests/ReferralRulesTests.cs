using LINGYUN.Abp.EnglishCenter.Crm;
using LINGYUN.Abp.EnglishCenter.Referrals;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class ReferralRulesTests
{
    [Fact]
    public void GenerateCode_Has_Prefix_And_Unambiguous_Alphabet()
    {
        for (var i = 0; i < 200; i++)
        {
            var code = ReferralRules.GenerateCode();
            code.ShouldStartWith("EC-");
            code.Length.ShouldBe(3 + ReferralRules.CodeSuffixLength);
            code[3..].ShouldAllBe(c => ReferralRules.CodeAlphabet.Contains(c));
            code.ShouldNotContain("0");
            code.ShouldNotContain("O");
            code.ShouldNotContain("1");
            code.ShouldNotContain("I");
            code.ShouldNotContain("L");
        }
    }

    [Theory]
    [InlineData("EC-ANH26X", "EC-ANH26X")]
    [InlineData("ec-anh26x", "EC-ANH26X")]
    [InlineData("anh26x", "EC-ANH26X")]
    [InlineData("ECANH26X", "EC-ANH26X")]
    [InlineData(" EC - ANH 26X ", "EC-ANH26X")]
    [InlineData("", "")]
    [InlineData(null, "")]
    [InlineData("   ", "")]
    public void NormalizeCode_Trims_Uppercases_And_Adds_Prefix(string? input, string expected)
    {
        ReferralRules.NormalizeCode(input).ShouldBe(expected);
    }

    [Theory]
    [InlineData("Phạm Thu Hằng", "Phạm T. H.")]
    [InlineData("Đỗ Văn Khánh", "Đỗ V. K.")]
    [InlineData("Hằng", "Hằng")]
    [InlineData("", "***")]
    [InlineData(null, "***")]
    public void MaskName_Keeps_First_Word_And_Initials(string? input, string expected)
    {
        ReferralRules.MaskName(input).ShouldBe(expected);
    }

    [Theory]
    [InlineData("0977777777", "097***777")]
    [InlineData("+84977777777", "097***777")]
    [InlineData("84 977 777 777", "097***777")]
    [InlineData("123", "***")]
    [InlineData(null, "***")]
    public void MaskPhone_Keeps_First_And_Last_Three(string? input, string expected)
    {
        ReferralRules.MaskPhone(input).ShouldBe(expected);
    }

    [Fact]
    public void Phone_Normalization_Reuses_LeadRules_Plus84()
    {
        LeadRules.NormalizePhone("+84 977 777 777").ShouldBe("0977777777");
        LeadRules.NormalizePhone("84977777777").ShouldBe("0977777777");
    }

    [Fact]
    public void MonthWindowUtc_Is_Vietnam_Month_In_Utc()
    {
        // 12/12/2026 giờ VN -> [30/11 17:00 UTC, 31/12 17:00 UTC)
        var (start, end) = ReferralRules.MonthWindowUtc(new DateTime(2026, 12, 12, 16, 38, 0));
        start.ShouldBe(new DateTime(2026, 11, 30, 17, 0, 0));
        end.ShouldBe(new DateTime(2026, 12, 31, 17, 0, 0));

        // Rạng sáng 01/01 giờ VN vẫn thuộc tháng 1 dù UTC còn 31/12.
        var (janStart, janEnd) = ReferralRules.MonthWindowUtc(new DateTime(2027, 1, 1, 0, 30, 0));
        janStart.ShouldBe(new DateTime(2026, 12, 31, 17, 0, 0));
        janEnd.ShouldBe(new DateTime(2027, 1, 31, 17, 0, 0));
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(9, true)]
    [InlineData(10, false)]
    [InlineData(11, false)]
    public void IsWithinMonthlyCap_Caps_At_Ten(int rewardedThisMonth, bool expected)
    {
        ReferralRules.IsWithinMonthlyCap(rewardedThisMonth).ShouldBe(expected);
        ReferralRules.MaxRewardsPerMonth.ShouldBe(10);
        ReferralRules.RewardPerConversion.ShouldBe(100);
    }

    [Theory]
    [InlineData(null, true, null)]
    [InlineData("", true, null)]
    [InlineData("Pending", true, "Pending")]
    [InlineData("rewarded", true, "Rewarded")]
    [InlineData("Converted", false, null)]
    [InlineData("abc", false, null)]
    public void TryNormalizeStatus_Validates(string? input, bool ok, string? expected)
    {
        ReferralRules.TryNormalizeStatus(input, out var normalized).ShouldBe(ok);
        normalized.ShouldBe(expected);
    }

    [Fact]
    public void ShareText_Contains_Code()
    {
        ReferralRules.ShareTextVi("EC-ANH26X").ShouldContain("EC-ANH26X");
        ReferralRules.ShareTextEn("EC-ANH26X").ShouldContain("EC-ANH26X");
    }
}
