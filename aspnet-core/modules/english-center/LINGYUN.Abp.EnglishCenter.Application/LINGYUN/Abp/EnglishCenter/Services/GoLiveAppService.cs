using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.GoLive;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Providers;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Volo.Abp.Identity;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Trạng thái go-live (B17) cho admin: tái dùng EnglishCenterOptions, EcSetting
/// (GetSettingsAsync) và IsConfigured của các provider hiện có (Zalo/AI/VNPay/MoMo),
/// VietQR theo BranchProfile/settings. Chỉ trả bool/số đếm, không lộ secret.
/// Quyền: EnglishCenter.Settings (CenterAdmin/admin; BranchManager không có quyền này).
/// </summary>
public class GoLiveAppService : EcAppServiceBase, IGoLiveAppService
{
    private readonly EnglishCenterOptions _options;
    private readonly IHostEnvironment _environment;
    private readonly IEcZaloChannel _zalo;
    private readonly IEcAiProvider _ai;
    private readonly IEnumerable<IEcPaymentProvider> _paymentProviders;

    public GoLiveAppService(
        IOptions<EnglishCenterOptions> options,
        IHostEnvironment environment,
        IEcZaloChannel zalo,
        IEcAiProvider ai,
        IEnumerable<IEcPaymentProvider> paymentProviders)
    {
        _options = options.Value;
        _environment = environment;
        _zalo = zalo;
        _ai = ai;
        _paymentProviders = paymentProviders;
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    public async Task<GoLiveStatusDto> GetStatusAsync()
    {
        await CheckAsync(EnglishCenterPermissions.Settings.Default);

        var settings = await GetSettingsAsync();
        var branches = await Repo<BranchProfile>().GetListAsync();
        var branchesWithVietQr = branches.Count(b =>
            !string.IsNullOrWhiteSpace(b.VietQrBankBin) && !string.IsNullOrWhiteSpace(b.VietQrAccountNo));
        var vietQrDefaultConfigured =
            Setting(settings, "Payment:VietQrBankBin") != null &&
            Setting(settings, "Payment:VietQrAccountNo") != null;

        var roles = await Repo<IdentityRole>().GetListAsync();
        var roleCount = roles.Count(r => EnglishCenterRoles.All.Contains(r.Name));

        var users = await Repo<IdentityUser>().GetListAsync(
            u => EnglishCenterOptions.DemoUserNames.Contains(u.UserName));

        bool ProviderConfigured(string name)
            => _paymentProviders.FirstOrDefault(p => p.Name == name)?.IsConfigured(settings) ?? false;

        var facts = new GoLiveFacts
        {
            Environment = _environment.EnvironmentName,
            IsProduction = _environment.IsProduction(),
            SeedDemoDataEnabled = _options.SeedDemoData,
            AllowDemoDataInProduction = _options.AllowDemoDataInProduction,
            DemoPasswordIsDefault = _options.IsDemoPasswordDefault,
            DemoUserCount = users.Count,
            VietQrConfigured = branchesWithVietQr > 0 || vietQrDefaultConfigured,
            BranchCount = branches.Count,
            BranchesWithVietQrCount = branchesWithVietQr,
            ZaloConfigured = _zalo.IsConfigured(settings),
            AiConfigured = _ai.IsConfigured(settings),
            AiSpeechConfigured = _ai.IsSpeechConfigured(settings),
            VnPayConfigured = ProviderConfigured("VNPay"),
            MoMoConfigured = ProviderConfigured("MoMo"),
            PushConfigured = Setting(settings, "Push:Enabled") != "false" &&
                (Setting(settings, "Push:ExpoAccessToken") != null ||
                 Setting(settings, "Push:FcmServerKey") != null ||
                 Setting(settings, "Push:Endpoint") != null),
            RoleCount = roleCount,
            ExpectedRoleCount = EnglishCenterRoles.All.Length,
            StudentCount = (int)await Repo<StudentProfile>().GetCountAsync(),
            StudentWebRootUrlIsLocalhost =
                _options.StudentWebRootUrl.Contains("localhost", StringComparison.OrdinalIgnoreCase) ||
                _options.StudentWebRootUrl.Contains("127.0.0.1", StringComparison.Ordinal)
        };

        var (items, overallReady) = GoLiveRules.Evaluate(facts);

        return new GoLiveStatusDto
        {
            Environment = facts.Environment,
            IsProduction = facts.IsProduction,
            SeedDemoDataEnabled = facts.SeedDemoDataEnabled,
            AllowDemoDataInProduction = facts.AllowDemoDataInProduction,
            DemoPasswordIsDefault = facts.DemoPasswordIsDefault,
            DemoUserCount = facts.DemoUserCount,
            VietQrConfigured = facts.VietQrConfigured,
            ZaloConfigured = facts.ZaloConfigured,
            AiConfigured = facts.AiConfigured,
            AiSpeechConfigured = facts.AiSpeechConfigured,
            VnPayConfigured = facts.VnPayConfigured,
            MoMoConfigured = facts.MoMoConfigured,
            PushConfigured = facts.PushConfigured,
            BranchCount = facts.BranchCount,
            BranchesWithVietQrCount = facts.BranchesWithVietQrCount,
            RoleCount = facts.RoleCount,
            ExpectedRoleCount = facts.ExpectedRoleCount,
            StudentCount = facts.StudentCount,
            OverallReady = overallReady,
            CheckedAt = Clock.Now,
            Items = items.Select(i => new GoLiveCheckItemDto
            {
                Key = i.Key,
                Severity = i.Severity,
                Configured = i.Configured,
                TitleVi = i.TitleVi,
                TitleEn = i.TitleEn,
                MessageVi = i.MessageVi,
                MessageEn = i.MessageEn,
                HintVi = i.HintVi,
                HintEn = i.HintEn
            }).ToList()
        };
    }
}
