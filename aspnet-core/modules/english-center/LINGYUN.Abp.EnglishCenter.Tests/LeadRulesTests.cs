using LINGYUN.Abp.EnglishCenter.Crm;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class LeadRulesTests
{
    private static readonly DateTime Created = new(2026, 12, 11, 8, 0, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData("0901234567", "0901234567")]
    [InlineData("+84901234567", "0901234567")]
    [InlineData("84901234567", "0901234567")]
    [InlineData("+84 901 234 567", "0901234567")]
    [InlineData("0901.234.567", "0901234567")]
    [InlineData("(0901) 234-567", "0901234567")]
    [InlineData(" 0901234567 ", "0901234567")]
    [InlineData("+1 202 555 0100", "+12025550100")]
    [InlineData("12345", "12345")]
    [InlineData("", "")]
    [InlineData(null, "")]
    public void NormalizePhone_Should_Handle_Vietnamese_Formats(string? input, string expected)
        => LeadRules.NormalizePhone(input).ShouldBe(expected);

    [Theory]
    [InlineData("Facebook", "Facebook")]
    [InlineData("facebook", "Facebook")]
    [InlineData("Giới thiệu", "Referral")]
    [InlineData("", "Other")]
    [InlineData(null, "Other")]
    [InlineData("WalkIn", "WalkIn")]
    [InlineData("Báo giấy", null)]
    public void NormalizeSource_Should_Map_Legacy_And_Reject_Unknown(string? input, string? expected)
        => LeadRules.NormalizeSource(input).ShouldBe(expected);

    [Fact]
    public void SourceLabelVi_Should_Label_All_Sources()
    {
        LeadRules.SourceLabelVi("Referral").ShouldBe("Giới thiệu");
        LeadRules.SourceLabelVi("Giới thiệu").ShouldBe("Giới thiệu");
        LeadRules.SourceLabelVi("WalkIn").ShouldBe("Đến trực tiếp");
        LeadRules.SourceLabelVi("Other").ShouldBe("Khác");
        LeadRules.SourceLabelVi("TikTok").ShouldBe("TikTok");
    }

    [Fact]
    public void SlaStatus_Should_Classify_All_Cases()
    {
        var due = Created.AddHours(4);
        LeadRules.SlaDueAt(Created).ShouldBe(due);
        // Đã liên hệ đúng/trước hạn, sau hạn.
        LeadRules.SlaStatus(Created, Created.AddMinutes(30), "Contacted", Created.AddDays(2)).ShouldBe("Met");
        LeadRules.SlaStatus(Created, due, "Contacted", Created.AddDays(2)).ShouldBe("Met");
        LeadRules.SlaStatus(Created, due.AddMinutes(1), "Contacted", Created.AddDays(2)).ShouldBe("Breached");
        // Chưa liên hệ: còn >60', còn <=60', quá hạn.
        LeadRules.SlaStatus(Created, null, "New", Created.AddHours(1)).ShouldBe("Pending");
        LeadRules.SlaStatus(Created, null, "New", due.AddMinutes(-60)).ShouldBe("DueSoon");
        LeadRules.SlaStatus(Created, null, "New", due.AddMinutes(-30)).ShouldBe("DueSoon");
        LeadRules.SlaStatus(Created, null, "New", due.AddMinutes(1)).ShouldBe("Breached");
        // Chưa liên hệ + Lost/Enrolled = NotApplicable; đã liên hệ vẫn tính.
        LeadRules.SlaStatus(Created, null, "Lost", Created.AddDays(2)).ShouldBe("NotApplicable");
        LeadRules.SlaStatus(Created, null, "Enrolled", Created.AddDays(2)).ShouldBe("NotApplicable");
        LeadRules.SlaStatus(Created, Created.AddMinutes(10), "Enrolled", Created.AddDays(2)).ShouldBe("Met");
        LeadRules.SlaStatus(Created, due.AddHours(2), "Lost", Created.AddDays(2)).ShouldBe("Breached");
    }

    [Fact]
    public void IsFollowUpMatch_Should_Classify_Buckets()
    {
        var now = new DateTime(2026, 12, 11, 10, 0, 0, DateTimeKind.Utc);
        var created = now.AddDays(-2);
        // overdue: hẹn hôm qua, hoặc chưa liên hệ quá SLA.
        LeadRules.IsFollowUpMatch("overdue", "Contacted", created, created.AddHours(1),
            now.AddDays(-1), now).ShouldBeTrue();
        LeadRules.IsFollowUpMatch("overdue", "New", created, null, null, now).ShouldBeTrue();
        LeadRules.IsFollowUpMatch("overdue", "Contacted", created, created.AddHours(1),
            now.AddDays(1), now).ShouldBeFalse();
        // today: hẹn hôm nay, hoặc SLA đến hạn hôm nay chưa liên hệ.
        LeadRules.IsFollowUpMatch("today", "Contacted", created, created.AddHours(1),
            now.Date.AddHours(15), now).ShouldBeTrue();
        LeadRules.IsFollowUpMatch("today", "New", now.AddHours(-2), null, null, now).ShouldBeTrue();
        // upcoming / all / loại Lost-Enrolled.
        LeadRules.IsFollowUpMatch("upcoming", "Contacted", created, created.AddHours(1),
            now.AddDays(2), now).ShouldBeTrue();
        LeadRules.IsFollowUpMatch("upcoming", "New", created, null, null, now).ShouldBeFalse();
        LeadRules.IsFollowUpMatch("all", "New", created, null, null, now).ShouldBeTrue();
        LeadRules.IsFollowUpMatch("all", "Contacted", created, created.AddHours(1), null, now).ShouldBeFalse();
        LeadRules.IsFollowUpMatch("all", "Lost", created, null, now.AddDays(-1), now).ShouldBeFalse();
        LeadRules.IsFollowUpMatch("all", "Enrolled", created, null, now.AddDays(-1), now).ShouldBeFalse();
    }

    [Fact]
    public void AppendContactNote_Should_Append_Without_Overwriting()
    {
        var at = new DateTime(2026, 12, 11, 14, 30, 0);
        LeadRules.AppendContactNote("Ghi chú gốc", "Zalo", "Khách hẹn mai", at)
            .ShouldBe("Ghi chú gốc\n[11/12 14:30 Zalo] Khách hẹn mai");
        LeadRules.AppendContactNote(null, null, "Đã gọi", at)
            .ShouldBe("[11/12 14:30 Liên hệ] Đã gọi");
        LeadRules.AppendContactNote(new string('a', 3990), "Call", "mới", at).Length.ShouldBe(4000);
    }

    [Fact]
    public void AggregateConversion_Should_Group_By_Source_With_Legacy_Merged()
    {
        var now = Created.AddDays(10);
        var leads = new[]
        {
            new LeadConversionInput { Source = "Facebook", Stage = "Enrolled", CreationTimeUtc = Created, FirstContactedAtUtc = Created.AddMinutes(30) },
            new LeadConversionInput { Source = "Facebook", Stage = "Lost", CreationTimeUtc = Created, FirstContactedAtUtc = Created.AddMinutes(90) },
            new LeadConversionInput { Source = "Facebook", Stage = "New", CreationTimeUtc = Created, FirstContactedAtUtc = null },
            new LeadConversionInput { Source = "Giới thiệu", Stage = "Enrolled", CreationTimeUtc = Created, FirstContactedAtUtc = Created.AddMinutes(10) },
            new LeadConversionInput { Source = "Referral", Stage = "Contacted", CreationTimeUtc = Created, FirstContactedAtUtc = null },
            new LeadConversionInput { Source = "TikTok", Stage = "New", CreationTimeUtc = Created.AddHours(-1), FirstContactedAtUtc = null }
        };
        var rows = LeadRules.AggregateConversion(leads, x =>
        {
            var key = LeadRules.NormalizeSource(x.Source) ?? "Other";
            return (key, LeadRules.SourceLabelVi(key));
        }, now);

        var facebook = rows.Single(r => r.Key == "Facebook");
        facebook.Total.ShouldBe(3);
        facebook.Enrolled.ShouldBe(1);
        facebook.Lost.ShouldBe(1);
        facebook.ConversionRate.ShouldBe(33.33);
        facebook.AvgFirstResponseMinutes.ShouldBe(60);
        facebook.SlaBreached.ShouldBe(1); // lead New chưa liên hệ quá hạn

        var referral = rows.Single(r => r.Key == "Referral");
        referral.Label.ShouldBe("Giới thiệu");
        referral.Total.ShouldBe(2); // legacy "Giới thiệu" gộp vào Referral
        referral.ConversionRate.ShouldBe(50);

        var tiktok = rows.Single(r => r.Key == "TikTok");
        tiktok.AvgFirstResponseMinutes.ShouldBeNull();
        tiktok.SlaBreached.ShouldBe(1);
        rows[0].Key.ShouldBe("Facebook"); // sắp xếp total giảm dần
    }
}
