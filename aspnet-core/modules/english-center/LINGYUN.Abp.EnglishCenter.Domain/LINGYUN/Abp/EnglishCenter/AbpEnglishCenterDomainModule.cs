using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Volo.Abp.Domain;
using Volo.Abp.Identity;
using Volo.Abp.Modularity;
using Volo.Abp.OpenIddict;
using Volo.Abp.PermissionManagement;

namespace LINGYUN.Abp.EnglishCenter;

[DependsOn(
    typeof(AbpDddDomainModule),
    typeof(AbpIdentityDomainModule),
    typeof(AbpPermissionManagementDomainModule),
    typeof(AbpOpenIddictDomainModule),
    typeof(AbpEnglishCenterDomainSharedModule))]
public class AbpEnglishCenterDomainModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        Configure<EnglishCenterOptions>(configuration.GetSection("EnglishCenter"));
        context.Services.AddHttpClient("EnglishCenter");
        // B17: seed guard + go-live checklist cần IHostEnvironment; Autofac của ABP
        // không tự resolve được service này của host (DbMigrator crash khi seed),
        // nên đăng ký instance thật của host vào container (fallback: biến môi
        // trường ASPNETCORE_ENVIRONMENT/DOTNET_ENVIRONMENT, mặc định Production
        // giống Host mặc định).
        var hostEnvironment = context.Services
            .FirstOrDefault(d => d.ServiceType == typeof(IHostEnvironment))
            ?.ImplementationInstance as IHostEnvironment
            ?? new FallbackHostEnvironment();
        context.Services.AddSingleton<IHostEnvironment>(hostEnvironment);
    }
}

/// <summary>Fallback khi host không đăng ký IHostEnvironment dạng instance.</summary>
file sealed class FallbackHostEnvironment : IHostEnvironment
{
    public string EnvironmentName { get; set; } =
        Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
        ?? Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
        ?? Environments.Production;
    public string ApplicationName { get; set; } = "EnglishCenter";
    public string ContentRootPath { get; set; } = Directory.GetCurrentDirectory();
    public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } =
        new Microsoft.Extensions.FileProviders.NullFileProvider();
}
