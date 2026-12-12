using LINGYUN.Abp.EnglishCenter.Reports;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class AtRiskRulesTests
{
    private static AtRiskRules.Input Input(
        int absent30 = 0, double? attendanceRate30 = 100, int homeworkMissing = 0,
        double? masteryAvg = 80, int? daysSinceLearning = 1, int? enrolledDays = 90,
        decimal overdueAmount = 0, int overdueInvoiceCount = 0, int remainingSessions = 20)
        => new(absent30, attendanceRate30, homeworkMissing, masteryAvg,
            daysSinceLearning, enrolledDays, overdueAmount, overdueInvoiceCount, remainingSessions);

    [Fact]
    public void Evaluate_Healthy_Student_Should_Score_Zero()
    {
        var result = AtRiskRules.Evaluate(Input());
        result.Score.ShouldBe(0);
        result.Level.ShouldBe("low");
        result.Reasons.ShouldBeEmpty();
    }

    [Theory]
    [InlineData(1, 0)]
    [InlineData(2, 10)]
    [InlineData(3, 18)]
    [InlineData(4, 18)]
    [InlineData(5, 25)]
    [InlineData(9, 25)]
    public void Evaluate_Absent30_Should_Score_By_Threshold(int absent, int points)
    {
        var result = AtRiskRules.Evaluate(Input(absent30: absent));
        result.Score.ShouldBe(points);
        if (points > 0)
        {
            var reason = result.Reasons.ShouldHaveSingleItem();
            reason.Code.ShouldBe(AtRiskRules.CodeAbsent30);
            reason.LabelVi.ShouldContain($"Vắng {absent} buổi");
            reason.LabelEn.ShouldContain($"Absent {absent} sessions");
        }
    }

    [Theory]
    [InlineData(70, 0)]
    [InlineData(69.9, 10)]
    [InlineData(50, 10)]
    [InlineData(49.9, 15)]
    [InlineData(0, 15)]
    public void Evaluate_AttendanceRate_Should_Score_Below_70(double rate, int points)
        => AtRiskRules.Evaluate(Input(attendanceRate30: rate)).Score.ShouldBe(points);

    [Fact]
    public void Evaluate_No_Attendance_Data_Should_Not_Score_Rate()
        => AtRiskRules.Evaluate(Input(attendanceRate30: null)).Score.ShouldBe(0);

    [Theory]
    [InlineData(1, 0)]
    [InlineData(2, 10)]
    [InlineData(3, 10)]
    [InlineData(4, 18)]
    [InlineData(7, 18)]
    public void Evaluate_HomeworkMissing_Should_Score_By_Threshold(int missing, int points)
        => AtRiskRules.Evaluate(Input(homeworkMissing: missing)).Score.ShouldBe(points);

    [Theory]
    [InlineData(50, 0)]
    [InlineData(49.9, 10)]
    [InlineData(35, 10)]
    [InlineData(34.9, 18)]
    public void Evaluate_Mastery_Should_Score_By_Threshold(double avg, int points)
        => AtRiskRules.Evaluate(Input(masteryAvg: avg)).Score.ShouldBe(points);

    [Fact]
    public void Evaluate_No_Mastery_Data_Should_Not_Score()
        => AtRiskRules.Evaluate(Input(masteryAvg: null)).Score.ShouldBe(0);

    [Theory]
    [InlineData(7, 0)]
    [InlineData(8, 10)]
    [InlineData(14, 10)]
    [InlineData(15, 18)]
    [InlineData(60, 18)]
    public void Evaluate_InactiveLearning_Should_Score_By_Days(int days, int points)
    {
        var result = AtRiskRules.Evaluate(Input(daysSinceLearning: days));
        result.Score.ShouldBe(points);
        if (points > 0)
            result.Reasons.ShouldHaveSingleItem().Code.ShouldBe(AtRiskRules.CodeInactiveLearning);
    }

    [Theory]
    [InlineData(14, 0)]
    [InlineData(15, 18)]
    [InlineData(90, 18)]
    public void Evaluate_NeverPracticed_Only_After_14_Days_Enrolled(int enrolledDays, int points)
    {
        var result = AtRiskRules.Evaluate(Input(daysSinceLearning: null, enrolledDays: enrolledDays));
        result.Score.ShouldBe(points);
        if (points > 0)
            result.Reasons.ShouldHaveSingleItem().Code.ShouldBe(AtRiskRules.CodeNeverPracticed);
    }

    [Fact]
    public void Evaluate_OverdueTuition_Should_Score_20_With_Amount_In_Labels()
    {
        var result = AtRiskRules.Evaluate(Input(overdueAmount: 1_500_000, overdueInvoiceCount: 2));
        result.Score.ShouldBe(20);
        var reason = result.Reasons.ShouldHaveSingleItem();
        reason.Code.ShouldBe(AtRiskRules.CodeOverdueTuition);
        reason.LabelVi.ShouldContain("1.500.000đ");
        reason.LabelVi.ShouldContain("2 hóa đơn");
        reason.LabelEn.ShouldContain("2 invoices");
    }

    [Theory]
    [InlineData(3, 0)]
    [InlineData(2, 10)]
    [InlineData(1, 10)]
    [InlineData(0, 15)]
    public void Evaluate_RemainingSessions_Should_Score_At_2_Or_Less(int remaining, int points)
        => AtRiskRules.Evaluate(Input(remainingSessions: remaining)).Score.ShouldBe(points);

    [Fact]
    public void Evaluate_All_Signals_Should_Cap_At_100_And_Be_Critical()
    {
        var result = AtRiskRules.Evaluate(Input(
            absent30: 6, attendanceRate30: 40, homeworkMissing: 5, masteryAvg: 30,
            daysSinceLearning: 30, overdueAmount: 2_000_000, overdueInvoiceCount: 1,
            remainingSessions: 0));
        // 25 + 15 + 18 + 18 + 18 + 20 + 15 = 129 → cap 100.
        result.Score.ShouldBe(100);
        result.Level.ShouldBe("critical");
        result.Reasons.Count.ShouldBe(7);
        // Lý do sắp xếp điểm giảm dần.
        result.Reasons.Select(r => r.Points).ShouldBe(result.Reasons.Select(r => r.Points).OrderByDescending(p => p));
    }

    [Theory]
    [InlineData(0, "low")]
    [InlineData(24, "low")]
    [InlineData(25, "medium")]
    [InlineData(44, "medium")]
    [InlineData(45, "high")]
    [InlineData(69, "high")]
    [InlineData(70, "critical")]
    [InlineData(100, "critical")]
    public void LevelOf_Should_Use_Thresholds(int score, string level)
        => AtRiskRules.LevelOf(score).ShouldBe(level);

    [Fact]
    public void TryNormalizeLevel_Should_Accept_Known_And_Reject_Unknown()
    {
        AtRiskRules.TryNormalizeLevel(null, out var none).ShouldBeTrue();
        none.ShouldBeNull();
        AtRiskRules.TryNormalizeLevel(" HIGH ", out var high).ShouldBeTrue();
        high.ShouldBe("high");
        AtRiskRules.TryNormalizeLevel("urgent", out _).ShouldBeFalse();
    }

    [Theory]
    [InlineData("critical", "high", true)]
    [InlineData("high", "high", true)]
    [InlineData("medium", "high", false)]
    [InlineData("medium", "medium", true)]
    [InlineData("low", "medium", false)]
    public void MeetsMinLevel_Should_Compare_Rank(string level, string minLevel, bool expected)
        => AtRiskRules.MeetsMinLevel(level, minLevel).ShouldBe(expected);

    [Theory]
    [InlineData("critical", "Urgent")]
    [InlineData("high", "High")]
    [InlineData("medium", "Normal")]
    [InlineData("low", "Normal")]
    public void PriorityForLevel_Should_Map(string level, string priority)
        => AtRiskRules.PriorityForLevel(level).ShouldBe(priority);

    [Fact]
    public void TryNormalizePriority_And_Status_Should_Be_Case_Insensitive()
    {
        AtRiskRules.TryNormalizePriority("urgent", out var priority).ShouldBeTrue();
        priority.ShouldBe("Urgent");
        AtRiskRules.TryNormalizePriority(null, out var none).ShouldBeTrue();
        none.ShouldBeNull();
        AtRiskRules.TryNormalizePriority("P1", out _).ShouldBeFalse();

        AtRiskRules.TryNormalizeTaskStatus("inprogress", out var status).ShouldBeTrue();
        status.ShouldBe("InProgress");
        AtRiskRules.TryNormalizeTaskStatus("Pending", out _).ShouldBeFalse();
    }

    [Theory]
    [InlineData("Open", "InProgress", true)]
    [InlineData("Open", "Done", true)]
    [InlineData("Open", "Cancelled", true)]
    [InlineData("Open", "Open", true)]
    [InlineData("InProgress", "Done", true)]
    [InlineData("InProgress", "Cancelled", true)]
    [InlineData("InProgress", "Open", true)]
    [InlineData("Done", "Open", false)]
    [InlineData("Done", "InProgress", false)]
    [InlineData("Done", "Cancelled", false)]
    [InlineData("Done", "Done", true)]
    [InlineData("Cancelled", "Open", false)]
    [InlineData("Cancelled", "Done", false)]
    public void CanTransition_Should_Enforce_State_Machine(string from, string to, bool expected)
        => AtRiskRules.CanTransition(from, to).ShouldBe(expected);

    [Fact]
    public void ReasonCodes_Join_Parse_And_SameSet_Should_Roundtrip()
    {
        var joined = AtRiskRules.JoinReasonCodes(["absent-30d", "overdue-tuition", "absent-30d"]);
        joined.ShouldBe("absent-30d;overdue-tuition");
        AtRiskRules.ParseReasonCodes(joined).ShouldBe(["absent-30d", "overdue-tuition"]);
        AtRiskRules.ParseReasonCodes(null).ShouldBeEmpty();
        AtRiskRules.ParseReasonCodes("").ShouldBeEmpty();
        AtRiskRules.SameReasonSet(["a", "b"], ["b", "a"]).ShouldBeTrue();
        AtRiskRules.SameReasonSet(["a"], ["a", "b"]).ShouldBeFalse();
        AtRiskRules.SameReasonSet([], []).ShouldBeTrue();
    }
}
