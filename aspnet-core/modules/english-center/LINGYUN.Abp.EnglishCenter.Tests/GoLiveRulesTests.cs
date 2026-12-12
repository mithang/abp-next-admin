using LINGYUN.Abp.EnglishCenter.GoLive;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class GoLiveRulesTests
{
    private static GoLiveFacts ReadyFacts() => new()
    {
        Environment = "Production",
        IsProduction = true,
        SeedDemoDataEnabled = false,
        DemoPasswordIsDefault = true, // không dùng khi demo tắt + không có user demo
        DemoUserCount = 0,
        VietQrConfigured = true,
        BranchCount = 2,
        BranchesWithVietQrCount = 2,
        ZaloConfigured = true,
        AiConfigured = true,
        AiSpeechConfigured = true,
        VnPayConfigured = true,
        MoMoConfigured = true,
        PushConfigured = true,
        RoleCount = 8,
        ExpectedRoleCount = 8,
        StudentCount = 10,
        StudentWebRootUrlIsLocalhost = false
    };

    [Fact]
    public void Production_clean_is_ready_despite_push_warn()
    {
        var (items, ready) = GoLiveRules.Evaluate(ReadyFacts());
        ready.ShouldBeTrue();
        items.ShouldNotContain(i => i.Severity == GoLiveSeverity.Blocker);
        // Push luôn warn: module chưa có provider gửi push.
        items.Single(i => i.Key == "push").Severity.ShouldBe(GoLiveSeverity.Warn);
    }

    [Fact]
    public void Production_seed_demo_on_is_blocker()
    {
        var f = ReadyFacts();
        f.SeedDemoDataEnabled = true;
        var (items, ready) = GoLiveRules.Evaluate(f);
        ready.ShouldBeFalse();
        items.Single(i => i.Key == "seedDemoData").Severity.ShouldBe(GoLiveSeverity.Blocker);
        items.Single(i => i.Key == "demoPassword").Severity.ShouldBe(GoLiveSeverity.Blocker);
    }

    [Fact]
    public void Production_demo_users_left_over_is_blocker()
    {
        var f = ReadyFacts();
        f.DemoUserCount = 7;
        var (items, ready) = GoLiveRules.Evaluate(f);
        ready.ShouldBeFalse();
        items.Single(i => i.Key == "demoUsers").Severity.ShouldBe(GoLiveSeverity.Blocker);
    }

    [Fact]
    public void Development_seed_demo_on_is_only_warn()
    {
        var f = ReadyFacts();
        f.Environment = "Development";
        f.IsProduction = false;
        f.SeedDemoDataEnabled = true;
        f.DemoUserCount = 7;
        f.StudentWebRootUrlIsLocalhost = true;
        var (items, ready) = GoLiveRules.Evaluate(f);
        ready.ShouldBeTrue();
        items.Single(i => i.Key == "seedDemoData").Severity.ShouldBe(GoLiveSeverity.Warn);
    }

    [Fact]
    public void Missing_vietqr_branch_roles_are_blockers_optional_channels_warn()
    {
        var f = ReadyFacts();
        f.VietQrConfigured = false;
        f.BranchCount = 0;
        f.BranchesWithVietQrCount = 0;
        f.RoleCount = 0;
        f.ZaloConfigured = false;
        f.AiConfigured = false;
        f.VnPayConfigured = false;
        f.MoMoConfigured = false;
        f.StudentCount = 0;
        var (items, ready) = GoLiveRules.Evaluate(f);
        ready.ShouldBeFalse();
        foreach (var key in new[] { "vietQr", "branches", "roles" })
            items.Single(i => i.Key == key).Severity.ShouldBe(GoLiveSeverity.Blocker);
        foreach (var key in new[] { "zalo", "ai", "vnPay", "moMo", "students" })
            items.Single(i => i.Key == key).Severity.ShouldBe(GoLiveSeverity.Warn);
        items.ShouldAllBe(i => i.MessageVi.Length > 0 && i.MessageEn.Length > 0);
    }
}
