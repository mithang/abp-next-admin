using LINGYUN.Abp.EnglishCenter.Certificates;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class CertificateRulesTests
{
    [Theory]
    [InlineData(100, "Excellent")]
    [InlineData(90, "Excellent")]
    [InlineData(89.9, "Good")]
    [InlineData(80, "Good")]
    [InlineData(79.9, "Fair")]
    [InlineData(65, "Fair")]
    [InlineData(64.9, "Pass")]
    [InlineData(50, "Pass")]
    [InlineData(49.9, null)]
    [InlineData(0, null)]
    [InlineData(null, null)]
    public void GradeFromScore_Should_Follow_Bands(double? score, string? expected)
        => CertificateRules.GradeFromScore(score).ShouldBe(expected);

    [Fact]
    public void ComputeFinalScore_Full_Components_Uses_50_25_25()
        // 80*0.5 + 60*0.25 + 100*0.25 = 40 + 15 + 25 = 80
        => CertificateRules.ComputeFinalScore(80, 60, 100).ShouldBe(80);

    [Fact]
    public void ComputeFinalScore_Missing_Component_Renormalizes_Weights()
    {
        // Chỉ thi + mastery: (90*0.5 + 60*0.25) / 0.75 = 80
        CertificateRules.ComputeFinalScore(90, null, 60).ShouldBe(80);
        // Chỉ bài tập + mastery: trung bình cộng
        CertificateRules.ComputeFinalScore(null, 70, 90).ShouldBe(80);
        // Một thành phần duy nhất giữ nguyên
        CertificateRules.ComputeFinalScore(null, null, 65).ShouldBe(65);
        CertificateRules.ComputeFinalScore(72.26, null, null).ShouldBe(72.3);
    }

    [Fact]
    public void ComputeFinalScore_No_Components_Is_Null()
        => CertificateRules.ComputeFinalScore(null, null, null).ShouldBeNull();

    [Fact]
    public void ComputeFinalScore_Clamps_Out_Of_Range()
        => CertificateRules.ComputeFinalScore(120, -10, 100).ShouldBe(87.5);

    [Fact]
    public void Eligibility_Requires_Attendance_70_And_Final_50()
    {
        var ok = CertificateRules.Eligibility(70, 50);
        ok.Eligible.ShouldBeTrue();
        ok.ReasonsVi.ShouldBeEmpty();
        ok.ReasonsEn.ShouldBeEmpty();

        var lowAttendance = CertificateRules.Eligibility(69.9, 90);
        lowAttendance.Eligible.ShouldBeFalse();
        lowAttendance.ReasonsVi.Count.ShouldBe(1);
        lowAttendance.ReasonsEn.Count.ShouldBe(1);

        var lowScore = CertificateRules.Eligibility(100, 49.9);
        lowScore.Eligible.ShouldBeFalse();
        lowScore.ReasonsVi.Count.ShouldBe(1);

        var both = CertificateRules.Eligibility(10, 10);
        both.Eligible.ShouldBeFalse();
        both.ReasonsVi.Count.ShouldBe(2);
        both.ReasonsEn.Count.ShouldBe(2);
    }

    [Fact]
    public void Eligibility_Missing_Final_Score_Is_Not_Eligible()
    {
        var result = CertificateRules.Eligibility(100, null);
        result.Eligible.ShouldBeFalse();
        result.ReasonsVi.Count.ShouldBe(1);
        result.ReasonsEn.Count.ShouldBe(1);
    }

    [Fact]
    public void MasteryPercent_Seed_Scale_0_100()
    {
        CertificateRules.MasteryPercent([65, 65, 65]).ShouldBe(65);
        CertificateRules.MasteryPercent([80, 90]).ShouldBe(85);
        CertificateRules.MasteryPercent([]).ShouldBeNull();
    }

    [Fact]
    public void MasteryPercent_Ratio_Scale_Is_Multiplied_By_100()
    {
        CertificateRules.MasteryPercent([0.8, 0.6]).ShouldBe(70);
        CertificateRules.MasteryPercent([1]).ShouldBe(100);
        CertificateRules.MasteryPercent([0, 0]).ShouldBe(0);
        CertificateRules.IsRatioScale([0.5, 0.9]).ShouldBeTrue();
        CertificateRules.IsRatioScale([65]).ShouldBeFalse();
        CertificateRules.NormalizeMasteryScore(0.65, ratioScale: true).ShouldBe(65);
        CertificateRules.NormalizeMasteryScore(65, ratioScale: false).ShouldBe(65);
    }

    [Theory]
    [InlineData("Present", true)]
    [InlineData("Late", true)]
    [InlineData("Online", true)]
    [InlineData("Makeup", true)]
    [InlineData("Excused", true)]
    [InlineData("AbsentExcused", true)]
    [InlineData("AbsentUnexcused", false)]
    [InlineData("Cancelled", false)]
    [InlineData(null, false)]
    [InlineData("", false)]
    public void IsAttended_Should_Match_Attendance_Statuses(string? status, bool expected)
        => CertificateRules.IsAttended(status).ShouldBe(expected);

    [Theory]
    [InlineData(null, true, null)]
    [InlineData("", true, null)]
    [InlineData("Issued", true, "Issued")]
    [InlineData(" revoked ", true, "Revoked")]
    [InlineData("Draft", false, null)]
    public void TryNormalizeStatus_Should_Accept_Known_Only(string? status, bool valid, string? expected)
    {
        CertificateRules.TryNormalizeStatus(status, out var normalized).ShouldBe(valid);
        normalized.ShouldBe(expected);
    }

    [Fact]
    public void CertificateNo_Formats_Year_And_Sequence()
    {
        CertificateRules.CertificateNo(2026, 1).ShouldBe("EC-2026-0001");
        CertificateRules.CertificateNo(2026, 12345).ShouldBe("EC-2026-12345");
    }
}
