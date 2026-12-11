using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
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
    }
}
