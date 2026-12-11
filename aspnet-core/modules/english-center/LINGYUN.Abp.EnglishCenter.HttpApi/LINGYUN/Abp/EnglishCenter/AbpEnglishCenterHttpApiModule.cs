using LINGYUN.Abp.EnglishCenter.Localization;
using Microsoft.Extensions.DependencyInjection;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.Localization;
using Volo.Abp.Modularity;

namespace LINGYUN.Abp.EnglishCenter;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(AbpEnglishCenterApplicationContractsModule))]
public class AbpEnglishCenterHttpApiModule : AbpModule
{
    public override void PreConfigureServices(ServiceConfigurationContext context)
    {
        PreConfigure<IMvcBuilder>(mvcBuilder =>
        {
            mvcBuilder.AddApplicationPartIfNotExists(typeof(AbpEnglishCenterHttpApiModule).Assembly);
        });
        PreConfigure<AbpMvcDataAnnotationsLocalizationOptions>(options =>
        {
            options.AddAssemblyResource(
                typeof(EnglishCenterResource),
                typeof(AbpEnglishCenterApplicationContractsModule).Assembly);
        });
    }
}
