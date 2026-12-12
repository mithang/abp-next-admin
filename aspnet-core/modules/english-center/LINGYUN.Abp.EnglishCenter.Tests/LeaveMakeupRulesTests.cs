using LINGYUN.Abp.EnglishCenter.LeaveMakeup;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class LeaveMakeupRulesTests
{
    [Theory]
    [InlineData(null, true, null)]
    [InlineData("", true, null)]
    [InlineData("Pending", true, "Pending")]
    [InlineData(" approved ", true, "Approved")]
    [InlineData("REJECTED", true, "Rejected")]
    [InlineData("Cancelled", true, "Cancelled")]
    [InlineData("Draft", false, null)]
    public void TryNormalizeLeaveStatus_Should_Accept_Known_Only(
        string? status, bool valid, string? expected)
    {
        LeaveMakeupRules.TryNormalizeLeaveStatus(status, out var normalized).ShouldBe(valid);
        normalized.ShouldBe(expected);
    }

    [Theory]
    [InlineData("Approved", "Approved")]
    [InlineData("rejected", "Rejected")]
    [InlineData("Pending", null)]
    [InlineData("Cancelled", null)]
    [InlineData(null, null)]
    [InlineData("", null)]
    public void NormalizeReviewStatus_Should_Only_Allow_Approved_Rejected(string? status, string? expected)
        => LeaveMakeupRules.NormalizeReviewStatus(status).ShouldBe(expected);

    [Theory]
    [InlineData("Pending", true)]
    [InlineData("Approved", false)]
    [InlineData("Rejected", false)]
    [InlineData("Cancelled", false)]
    [InlineData(null, false)]
    public void CanReviewOrCancel_Only_Pending(string? status, bool expected)
        => LeaveMakeupRules.CanReviewOrCancel(status).ShouldBe(expected);

    [Theory]
    [InlineData("Pending", true)]
    [InlineData("Approved", true)]
    [InlineData("Rejected", false)]
    [InlineData("Cancelled", false)]
    public void BlocksDuplicateLeave_Pending_And_Approved(string status, bool expected)
        => LeaveMakeupRules.BlocksDuplicateLeave(status).ShouldBe(expected);

    [Theory]
    [InlineData("Available", true)]
    [InlineData("Booked", true)]
    [InlineData("Used", true)]
    [InlineData("Expired", false)]
    [InlineData("Cancelled", false)]
    public void BlocksDuplicateCredit_Available_Booked_Used(string status, bool expected)
        => LeaveMakeupRules.BlocksDuplicateCredit(status).ShouldBe(expected);

    [Fact]
    public void CreditExpiresAt_Should_Be_Session_Date_Plus_30_Days()
        => LeaveMakeupRules.CreditExpiresAt(new DateTime(2026, 12, 12, 18, 0, 0))
            .ShouldBe(new DateTime(2027, 1, 11));

    [Theory]
    // Còn dùng được hết ngày hết hạn, sang hôm sau mới Expired.
    [InlineData("Available", "2026-12-20", "2026-12-19", "Available")]
    [InlineData("Available", "2026-12-20", "2026-12-20", "Available")]
    [InlineData("Available", "2026-12-20", "2026-12-21", "Expired")]
    [InlineData("Booked", "2026-12-20", "2026-12-21", "Booked")]
    [InlineData("Used", "2026-12-20", "2026-12-21", "Used")]
    public void EffectiveCreditStatus_Should_Show_Expired_Only_For_Available_Past_Expiry(
        string status, string expiresAt, string vietnamToday, string expected)
        => LeaveMakeupRules.EffectiveCreditStatus(
                status, DateTime.Parse(expiresAt), DateTime.Parse(vietnamToday))
            .ShouldBe(expected);

    [Fact]
    public void IsCreditUsable_Requires_Available_Not_Expired()
    {
        var today = new DateTime(2026, 12, 12);
        LeaveMakeupRules.IsCreditUsable("Available", today.AddDays(1), today).ShouldBeTrue();
        LeaveMakeupRules.IsCreditUsable("Available", null, today).ShouldBeTrue();
        LeaveMakeupRules.IsCreditUsable("Available", today.AddDays(-1), today).ShouldBeFalse();
        LeaveMakeupRules.IsCreditUsable("Booked", today.AddDays(1), today).ShouldBeFalse();
        LeaveMakeupRules.IsCreditUsable("Used", today.AddDays(1), today).ShouldBeFalse();
    }

    [Theory]
    [InlineData(null, 14)]
    [InlineData(0, 14)]
    [InlineData(-3, 14)]
    [InlineData(7, 7)]
    [InlineData(14, 14)]
    [InlineData(30, 30)]
    [InlineData(90, 30)]
    public void NormalizeSlotDays_Default_14_Cap_30(int? days, int expected)
        => LeaveMakeupRules.NormalizeSlotDays(days).ShouldBe(expected);

    [Theory]
    // Hôm nay VN 2026-12-12 10:00: buổi 09:00 đã bắt đầu, 10:00 đang bắt đầu, 18:00 còn đặt được.
    [InlineData("2026-12-12", 540, false)]
    [InlineData("2026-12-12", 600, false)]
    [InlineData("2026-12-12", 601, true)]
    [InlineData("2026-12-12", 1080, true)]
    [InlineData("2026-12-13", 540, true)]
    [InlineData("2026-12-11", 1080, false)]
    public void IsFutureSession_Uses_Vietnam_Now(string date, int startMinutes, bool expected)
        => LeaveMakeupRules.IsFutureSession(
                DateTime.Parse(date), startMinutes, new DateTime(2026, 12, 12, 10, 0, 0))
            .ShouldBe(expected);

    [Theory]
    [InlineData("2026-12-12", 1080, 14, true)]
    [InlineData("2026-12-25", 1080, 14, true)]
    [InlineData("2026-12-26", 1080, 14, false)]
    [InlineData("2026-12-11", 1080, 14, false)]
    [InlineData("2027-01-10", 1080, 90, true)] // days kẹp 30: đến 2027-01-10 còn trong cửa sổ
    [InlineData("2027-01-11", 1080, 90, false)]
    public void IsInSlotWindow_From_Vietnam_Today(string date, int startMinutes, int days, bool expected)
        => LeaveMakeupRules.IsInSlotWindow(
                DateTime.Parse(date), startMinutes, new DateTime(2026, 12, 12, 10, 0, 0), days)
            .ShouldBe(expected);

    [Theory]
    [InlineData("Scheduled", true)]
    [InlineData("Cancelled", false)]
    [InlineData("cancelled", false)]
    [InlineData("Completed", false)]
    [InlineData("", true)]
    [InlineData(null, true)]
    public void IsOpenSessionStatus_Excludes_Cancelled_Completed(string? status, bool expected)
        => LeaveMakeupRules.IsOpenSessionStatus(status).ShouldBe(expected);

    [Theory]
    [InlineData(1080, 1170, 1080, 1170, true)] // trùng hoàn toàn
    [InlineData(1080, 1170, 1140, 1230, true)] // chồng một phần
    [InlineData(1080, 1170, 990, 1080, false)] // chạm biên đầu
    [InlineData(1080, 1170, 1170, 1260, false)] // chạm biên cuối
    [InlineData(540, 660, 1080, 1170, false)]
    public void Overlaps_Should_Treat_Touching_Edges_As_Free(
        int startA, int endA, int startB, int endB, bool expected)
        => LeaveMakeupRules.Overlaps(startA, endA, startB, endB).ShouldBe(expected);

    [Fact]
    public void ConflictsWith_Requires_Same_Day()
    {
        var day = new DateTime(2026, 12, 14);
        LeaveMakeupRules.ConflictsWith(day, 1080, 1170, day, 1100, 1200).ShouldBeTrue();
        LeaveMakeupRules.ConflictsWith(day, 1080, 1170, day.AddDays(1), 1080, 1170).ShouldBeFalse();
        LeaveMakeupRules.ConflictsWith(day, 1080, 1170, day, 540, 660).ShouldBeFalse();
    }

    [Theory]
    [InlineData(16, 2, 0, 14)]
    [InlineData(16, 15, 1, 0)]
    [InlineData(16, 16, 2, -2)]
    [InlineData(0, 100, 100, 999)] // không giới hạn sĩ số
    [InlineData(-1, 0, 0, 999)]
    [InlineData(20, 0, 0, 20)]
    public void RemainingSeats_Capacity_Minus_Active_Minus_Booked(
        int maxStudents, int active, int booked, int expected)
        => LeaveMakeupRules.RemainingSeats(maxStudents, active, booked).ShouldBe(expected);

    [Theory]
    [InlineData(16, 15, 0, true)]
    [InlineData(16, 15, 1, false)]
    [InlineData(0, 999, 999, true)]
    public void HasSeat_Should_Follow_RemainingSeats(int maxStudents, int active, int booked, bool expected)
        => LeaveMakeupRules.HasSeat(maxStudents, active, booked).ShouldBe(expected);

    [Fact]
    public void VietnamNow_Should_Add_7_Hours_To_Utc()
    {
        var utc = new DateTime(2026, 12, 11, 18, 30, 0, DateTimeKind.Utc);
        LeaveMakeupRules.VietnamNow(utc).ShouldBe(new DateTime(2026, 12, 12, 1, 30, 0));
        LeaveMakeupRules.VietnamToday(utc).ShouldBe(new DateTime(2026, 12, 12));
    }
}
