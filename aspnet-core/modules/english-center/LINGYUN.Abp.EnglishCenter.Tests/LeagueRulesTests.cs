using LINGYUN.Abp.EnglishCenter.Gamification;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class LeagueRulesTests
{
    [Theory]
    [InlineData("2026-12-07", "2026-12-07")] // thứ Hai
    [InlineData("2026-12-12", "2026-12-07")] // thứ Bảy
    [InlineData("2026-12-13", "2026-12-07")] // Chủ Nhật vẫn thuộc tuần trước
    [InlineData("2026-12-14", "2026-12-14")] // thứ Hai tuần sau
    public void WeekStartKey_Returns_Monday(string date, string expected)
    {
        LeagueRules.WeekStartKey(LeagueRules.ParseKey(date)).ShouldBe(expected);
    }

    [Fact]
    public void WeekEndKey_Is_Sunday()
    {
        LeagueRules.WeekEndKey("2026-12-07").ShouldBe("2026-12-13");
    }

    [Theory]
    [InlineData(0, "bronze", "Đồng")]
    [InlineData(99, "bronze", "Đồng")]
    [InlineData(100, "silver", "Bạc")]
    [InlineData(299, "silver", "Bạc")]
    [InlineData(300, "gold", "Vàng")]
    [InlineData(600, "platinum", "Bạch kim")]
    [InlineData(999, "platinum", "Bạch kim")]
    [InlineData(1000, "diamond", "Kim cương")]
    public void TierFor_Thresholds(int weeklyXp, string tier, string nameVi)
    {
        var result = LeagueRules.TierFor(weeklyXp);
        result.Tier.ShouldBe(tier);
        result.NameVi.ShouldBe(nameVi);
    }

    [Fact]
    public void WeeklyXp_Never_Negative()
    {
        LeagueRules.WeeklyXp(1250, 600).ShouldBe(650);
        LeagueRules.WeeklyXp(100, 600).ShouldBe(0);
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("07/12/2026", false)]
    [InlineData("2026-12-07", true)]
    public void TryParseKey_Validates_Format(string? key, bool expected)
    {
        LeagueRules.TryParseKey(key, out _).ShouldBe(expected);
    }
}
