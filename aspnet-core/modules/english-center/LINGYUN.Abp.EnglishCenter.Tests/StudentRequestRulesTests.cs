using LINGYUN.Abp.EnglishCenter.StudentRequests;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class StudentRequestRulesTests
{
    private static readonly Guid ClassA = Guid.NewGuid();
    private static readonly Guid ClassB = Guid.NewGuid();
    private static readonly Guid InvoiceId = Guid.NewGuid();

    [Theory]
    [InlineData("Refund", "Refund")]
    [InlineData("reserve", "Reserve")]
    [InlineData("TRANSFER", "Transfer")]
    [InlineData("Leave", null)]
    [InlineData("", null)]
    [InlineData(null, null)]
    public void NormalizeType_Should_Canonicalize_Or_Reject(string? input, string? expected)
        => StudentRequestRules.NormalizeType(input).ShouldBe(expected);

    [Fact]
    public void ValidateCreate_Transfer_Requires_Different_Classes_And_Active_Enrollment()
    {
        StudentRequestRules.ValidateCreate("Transfer", "Đổi lịch", ClassA, ClassB, true,
            null, false, null, 0, null, null).ShouldBeNull();
        StudentRequestRules.ValidateCreate("Transfer", "Đổi lịch", ClassA, ClassA, true,
            null, false, null, 0, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Transfer", "Đổi lịch", ClassA, null, true,
            null, false, null, 0, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Transfer", "Đổi lịch", ClassA, ClassB, false,
            null, false, null, 0, null, null).ShouldNotBeNull();
    }

    [Fact]
    public void ValidateCreate_Reserve_Requires_Class_And_Resume_After_Effective()
    {
        var effective = new DateTime(2026, 12, 20);
        StudentRequestRules.ValidateCreate("Reserve", "Về quê", ClassA, null, true,
            null, false, null, 0, effective, effective.AddDays(30)).ShouldBeNull();
        StudentRequestRules.ValidateCreate("Reserve", "Về quê", null, null, false,
            null, false, null, 0, effective, effective.AddDays(30)).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Reserve", "Về quê", ClassA, null, true,
            null, false, null, 0, effective, effective).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Reserve", "Về quê", ClassA, null, false,
            null, false, null, 0, effective, effective.AddDays(30)).ShouldNotBeNull();
    }

    [Fact]
    public void ValidateCreate_Refund_Requires_Own_Invoice_And_Amount_Within_Paid()
    {
        StudentRequestRules.ValidateCreate("Refund", "Chuyển nhà", null, null, false,
            InvoiceId, true, 1000000, 5600000, null, null).ShouldBeNull();
        StudentRequestRules.ValidateCreate("Refund", "Chuyển nhà", null, null, false,
            null, false, 1000000, 5600000, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Refund", "Chuyển nhà", null, null, false,
            InvoiceId, false, 1000000, 5600000, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Refund", "Chuyển nhà", null, null, false,
            InvoiceId, true, 0, 5600000, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Refund", "Chuyển nhà", null, null, false,
            InvoiceId, true, 6000000, 5600000, null, null).ShouldNotBeNull();
    }

    [Fact]
    public void ValidateCreate_Requires_Reason_And_Valid_Type()
    {
        StudentRequestRules.ValidateCreate("Refund", "  ", null, null, false,
            InvoiceId, true, 1000000, 5600000, null, null).ShouldNotBeNull();
        StudentRequestRules.ValidateCreate("Leave", "Nghỉ", null, null, false,
            null, false, null, 0, null, null).ShouldNotBeNull();
    }

    [Fact]
    public void IsDuplicatePending_Only_Same_Type_Pending_And_Same_From_Class()
    {
        StudentRequestRules.IsDuplicatePending("Reserve", "Pending", ClassA, "Reserve", ClassA).ShouldBeTrue();
        StudentRequestRules.IsDuplicatePending("Reserve", "Pending", ClassA, "Reserve", ClassB).ShouldBeFalse();
        StudentRequestRules.IsDuplicatePending("Reserve", "Approved", ClassA, "Reserve", ClassA).ShouldBeFalse();
        StudentRequestRules.IsDuplicatePending("Refund", "Pending", null, "Refund", null).ShouldBeTrue();
        StudentRequestRules.IsDuplicatePending("Refund", "Pending", null, "Reserve", ClassA).ShouldBeFalse();
    }

    [Theory]
    [InlineData(16, 15, true)]
    [InlineData(16, 16, false)]
    [InlineData(0, 100, true)]
    public void HasCapacity_Should_Respect_MaxStudents(int max, int active, bool expected)
        => StudentRequestRules.HasCapacity(max, active).ShouldBe(expected);

    [Theory]
    [InlineData(1000000, 5600000, true)]
    [InlineData(5600000, 5600000, true)]
    [InlineData(5600001, 5600000, false)]
    [InlineData(0, 5600000, false)]
    [InlineData(null, 5600000, false)]
    public void IsRefundAmountValid_Should_Bound_By_Paid_Amount(decimal? amount, decimal paid, bool expected)
        => StudentRequestRules.IsRefundAmountValid(amount, paid).ShouldBe(expected);

    [Theory]
    [InlineData("Pending", true)]
    [InlineData("Approved", false)]
    [InlineData("Rejected", false)]
    [InlineData("Cancelled", false)]
    public void CanReview_Only_Pending(string status, bool expected)
        => StudentRequestRules.CanReview(status).ShouldBe(expected);
}
