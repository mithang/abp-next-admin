using LINGYUN.Abp.EnglishCenter.Renewals;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class RenewalRulesTests
{
    private static readonly DateTime Today = new(2026, 12, 11);

    [Theory]
    [InlineData(-30, "overdue")]
    [InlineData(-1, "overdue")]
    [InlineData(0, "d7")]
    [InlineData(7, "d7")]
    [InlineData(8, "d14")]
    [InlineData(14, "d14")]
    [InlineData(15, "d30")]
    [InlineData(30, "d30")]
    [InlineData(90, "d30")]
    public void BucketOf_Should_Classify_By_Days_Remaining(int days, string expected)
        => RenewalRules.BucketOf(days).ShouldBe(expected);

    [Fact]
    public void DaysRemaining_Should_Be_Date_Based_And_Negative_When_Expired()
    {
        RenewalRules.DaysRemaining(Today.AddDays(7).AddHours(23), Today).ShouldBe(7);
        RenewalRules.DaysRemaining(Today.AddDays(-3), Today).ShouldBe(-3);
        RenewalRules.DaysRemaining(Today, Today.AddHours(12)).ShouldBe(0);
    }

    [Fact]
    public void InvoiceMarker_Should_RoundTrip_And_Not_Match_Other_Source()
    {
        var id = Guid.NewGuid();
        var note = $"Hóa đơn gia hạn lớp A2 {RenewalRules.InvoiceMarker("class", id)}";
        RenewalRules.HasInvoiceMarker(note, "class", id).ShouldBeTrue();
        RenewalRules.HasInvoiceMarker(note, "membership", id).ShouldBeFalse();
        RenewalRules.HasInvoiceMarker(note, "class", Guid.NewGuid()).ShouldBeFalse();
        RenewalRules.HasInvoiceMarker(null, "class", id).ShouldBeFalse();
    }

    [Fact]
    public void ReminderMarker_Should_Have_Stable_Prefix_For_Last_Reminder_Lookup()
    {
        var id = Guid.NewGuid();
        RenewalRules.ReminderMarker("membership", id, "zalo")
            .ShouldStartWith(RenewalRules.ReminderMarkerPrefix("membership", id));
        RenewalRules.ReminderMarker("class", id, "in-app")
            .ShouldNotStartWith(RenewalRules.ReminderMarkerPrefix("membership", id));
    }

    [Theory]
    [InlineData("Unpaid", 100, 0, 0, true)]
    [InlineData("Partial", 100, 0, 40, true)]
    [InlineData("Overdue", 100, 10, 50, true)]
    [InlineData("Paid", 100, 0, 100, false)]
    [InlineData("Unpaid", 100, 0, 100, false)]
    [InlineData("Cancelled", 100, 0, 0, false)]
    public void IsOpenInvoice_Should_Only_Be_True_For_Unpaid_Not_Cancelled(
        string status, decimal amount, decimal discount, decimal paid, bool expected)
        => RenewalRules.IsOpenInvoice(status, amount, discount, paid).ShouldBe(expected);

    [Fact]
    public void IsPaidInvoice_And_Rate_Should_Handle_Edge_Cases()
    {
        RenewalRules.IsPaidInvoice("Paid", 100, 0, 100).ShouldBeTrue();
        RenewalRules.IsPaidInvoice("Partial", 100, 10, 90).ShouldBeTrue();
        RenewalRules.IsPaidInvoice("Cancelled", 100, 0, 100).ShouldBeFalse();
        RenewalRules.Rate(1, 4).ShouldBe(0.25);
        RenewalRules.Rate(0, 0).ShouldBe(0);
    }
}
