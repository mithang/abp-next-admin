using LINGYUN.Abp.EnglishCenter.Reports;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class PeriodicReportRulesTests
{
    // 2026-12-12 07:18 giờ VN = 2026-12-12T00:18Z.
    private static readonly DateTime UtcNow = new(2026, 12, 12, 0, 18, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData("week", "week")]
    [InlineData("WEEK", "week")]
    [InlineData("month", "month")]
    [InlineData(" Month ", "month")]
    [InlineData(null, "week")]
    [InlineData("", "week")]
    [InlineData("year", "week")]
    public void NormalizePeriod_Should_Default_To_Week(string? input, string expected)
        => PeriodicReportRules.NormalizePeriod(input).ShouldBe(expected);

    [Fact]
    public void ResolvePeriod_Week_Should_Be_Last_7_Vietnam_Days()
    {
        var range = PeriodicReportRules.ResolvePeriod("week", UtcNow);
        range.Period.ShouldBe("week");
        range.VnStartDate.ShouldBe(new DateTime(2026, 12, 6));
        range.VnEndDate.ShouldBe(new DateTime(2026, 12, 12));
        range.PeriodStart.ShouldBe(new DateTime(2026, 12, 6, 0, 0, 0));
        range.PeriodEnd.ShouldBe(new DateTime(2026, 12, 12, 23, 59, 59));
        // 00:00 VN ngày 06/12 = 17:00Z ngày 05/12; hết 12/12 VN = 17:00Z ngày 12/12.
        range.StartUtc.ShouldBe(new DateTime(2026, 12, 5, 17, 0, 0, DateTimeKind.Utc));
        range.EndUtcExclusive.ShouldBe(new DateTime(2026, 12, 12, 17, 0, 0, DateTimeKind.Utc));
    }

    [Fact]
    public void ResolvePeriod_Month_Should_Start_On_First_Of_Vietnam_Month()
    {
        var range = PeriodicReportRules.ResolvePeriod("month", UtcNow);
        range.VnStartDate.ShouldBe(new DateTime(2026, 12, 1));
        range.VnEndDate.ShouldBe(new DateTime(2026, 12, 12));
        range.StartUtc.ShouldBe(new DateTime(2026, 11, 30, 17, 0, 0, DateTimeKind.Utc));
    }

    [Fact]
    public void ResolvePeriod_Should_Use_Vietnam_Date_Near_Midnight()
    {
        // 18:00Z ngày 11/12 = 01:00 VN ngày 12/12 → hôm nay VN là 12/12, không phải 11/12.
        var range = PeriodicReportRules.ResolvePeriod("week",
            new DateTime(2026, 12, 11, 18, 0, 0, DateTimeKind.Utc));
        range.VnEndDate.ShouldBe(new DateTime(2026, 12, 12));
        range.VnStartDate.ShouldBe(new DateTime(2026, 12, 6));

        // 17:30Z ngày 30/11 = 00:30 VN ngày 01/12 → kỳ tháng bắt đầu 01/12.
        var month = PeriodicReportRules.ResolvePeriod("month",
            new DateTime(2026, 11, 30, 17, 30, 0, DateTimeKind.Utc));
        month.VnStartDate.ShouldBe(new DateTime(2026, 12, 1));
        month.VnEndDate.ShouldBe(new DateTime(2026, 12, 1));
    }

    [Fact]
    public void IsInPeriod_Should_Be_Start_Inclusive_End_Exclusive()
    {
        var range = PeriodicReportRules.ResolvePeriod("week", UtcNow);
        PeriodicReportRules.IsInPeriod(range.StartUtc, range).ShouldBeTrue();
        PeriodicReportRules.IsInPeriod(range.EndUtcExclusive.AddSeconds(-1), range).ShouldBeTrue();
        PeriodicReportRules.IsInPeriod(range.EndUtcExclusive, range).ShouldBeFalse();
        PeriodicReportRules.IsInPeriod(range.StartUtc.AddSeconds(-1), range).ShouldBeFalse();
    }

    [Theory]
    [InlineData(0, 0, 0)]
    [InlineData(3, 4, 75)]
    [InlineData(1, 3, 33.33)]
    [InlineData(10, 10, 100)]
    public void Rate_Should_Be_Percent_Rounded_2(int part, int total, double expected)
        => PeriodicReportRules.Rate(part, total).ShouldBe(expected);

    [Fact]
    public void XpEarned_Should_Match_LearnerEngine_Formula()
    {
        PeriodicReportRules.XpEarned(0).ShouldBe(0);
        PeriodicReportRules.XpEarned(17).ShouldBe(170);
    }

    [Fact]
    public void Strengths_And_Weaknesses_Should_Use_Thresholds_And_Vietnamese_Labels()
    {
        var mastery = new[]
        {
            ("Listening", "General", 82.0),
            ("Reading", "General", 75.0),
            ("Grammar", "General", 60.0),
            ("Vocabulary", "General", 49.0),
            ("Speaking", "General", 30.0)
        };
        PeriodicReportRules.StrengthsOf(mastery).ShouldBe(["Nghe: 82/100", "Đọc: 75/100"]);
        PeriodicReportRules.WeaknessesOf(mastery).ShouldBe(["Nói: 30/100", "Từ vựng: 49/100"]);
    }

    private static PeriodicReportRules.Stats Stats(
        int present = 0, int late = 0, int online = 0, int absentExcused = 0, int absentUnexcused = 0,
        int homeworkSubmitted = 0, int homeworkTotal = 0, double? homeworkAverage = null,
        int attempts = 0, int questions = 0, int correct = 0, int stars = 0,
        decimal outstanding = 0, int remaining = 10)
    {
        var attendanceTotal = present + late + online + absentExcused + absentUnexcused;
        return new PeriodicReportRules.Stats(
            "Nguyễn Văn A", "week", new DateTime(2026, 12, 6), new DateTime(2026, 12, 12),
            present, late, online, absentExcused, absentUnexcused, attendanceTotal,
            PeriodicReportRules.Rate(present + late + online, attendanceTotal),
            homeworkSubmitted, homeworkTotal,
            PeriodicReportRules.Rate(homeworkSubmitted, homeworkTotal), homeworkAverage,
            attempts, questions, correct, PeriodicReportRules.Rate(correct, questions),
            PeriodicReportRules.XpEarned(correct), stars,
            [], [], outstanding, remaining);
    }

    [Fact]
    public void BuildTexts_Good_Period_Should_Highlight_And_Share_Without_Debt()
    {
        var texts = PeriodicReportRules.BuildTexts(Stats(
            present: 3, homeworkSubmitted: 4, homeworkTotal: 4, homeworkAverage: 9,
            attempts: 5, questions: 50, correct: 40, stars: 12));
        texts.HighlightsVi.ShouldContain(x => x.Contains("Chuyên cần tốt"));
        texts.HighlightsVi.ShouldContain(x => x.Contains("bài tập về nhà"));
        texts.ConcernsVi.ShouldBeEmpty();
        texts.RecommendationsVi.Count.ShouldBe(1);
        texts.SummaryVi.ShouldContain("Nguyễn Văn A");
        texts.SummaryVi.ShouldContain("chuyên cần 100%");
        texts.SummaryEn.ShouldContain("attendance 100%");
        texts.ShareTextVi.ShouldContain("Báo cáo học tập của Nguyễn Văn A");
        texts.ShareTextVi.ShouldContain("Chuyên cần: 3/3 buổi (100%)");
        texts.ShareTextVi.ShouldNotContain("nợ");
    }

    [Fact]
    public void BuildTexts_Weak_Period_Should_Raise_Concerns_And_Recommendations()
    {
        var texts = PeriodicReportRules.BuildTexts(Stats(
            present: 1, late: 2, absentUnexcused: 1,
            homeworkSubmitted: 1, homeworkTotal: 4,
            attempts: 0, outstanding: 1_500_000, remaining: 1));
        texts.ConcernsVi.ShouldContain(x => x.Contains("Vắng không phép 1 buổi"));
        texts.ConcernsVi.ShouldContain(x => x.Contains("Đi muộn 2 buổi"));
        texts.ConcernsVi.ShouldContain(x => x.Contains("1/4 bài tập"));
        texts.ConcernsVi.ShouldContain(x => x.Contains("Chưa có lượt luyện tập"));
        texts.ConcernsVi.ShouldContain(x => x.Contains("1.500.000đ"));
        texts.ConcernsVi.ShouldContain(x => x.Contains("Chỉ còn 1 buổi"));
        texts.RecommendationsVi.Count.ShouldBeGreaterThanOrEqualTo(4);
        // Share text không chứa nợ học phí.
        texts.ShareTextVi.ShouldNotContain("1.500.000");
        texts.SummaryVi.ShouldContain("học phí còn nợ 1.500.000đ");
    }

    [Fact]
    public void BuildTexts_No_Data_Should_Say_So_In_Both_Languages()
    {
        var texts = PeriodicReportRules.BuildTexts(Stats());
        texts.ConcernsVi.ShouldContain(x => x.Contains("Chưa ghi nhận"));
        texts.SummaryVi.ShouldContain("chưa có dữ liệu học tập");
        texts.SummaryEn.ShouldContain("no learning data");
        texts.ShareTextVi.ShouldContain("Chuyên cần: 0/0 buổi (0%)");
    }
}
