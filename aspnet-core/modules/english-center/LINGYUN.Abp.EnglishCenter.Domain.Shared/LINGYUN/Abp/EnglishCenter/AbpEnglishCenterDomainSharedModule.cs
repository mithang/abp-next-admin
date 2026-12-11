using LINGYUN.Abp.EnglishCenter.Localization;
using Volo.Abp.Domain;
using Volo.Abp.Localization;
using Volo.Abp.Localization.ExceptionHandling;
using Volo.Abp.Modularity;
using Volo.Abp.VirtualFileSystem;

namespace LINGYUN.Abp.EnglishCenter;

[DependsOn(typeof(AbpDddDomainSharedModule))]
public class AbpEnglishCenterDomainSharedModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        Configure<AbpVirtualFileSystemOptions>(options =>
        {
            options.FileSets.AddEmbedded<AbpEnglishCenterDomainSharedModule>();
        });
        Configure<AbpLocalizationOptions>(options =>
        {
            options.Resources
                .Add<EnglishCenterResource>("vi")
                .AddVirtualJson("/LINGYUN/Abp/EnglishCenter/Localization/Resources");
        });
        Configure<AbpExceptionLocalizationOptions>(options =>
        {
            options.MapCodeNamespace(EnglishCenterErrorCodes.Namespace, typeof(EnglishCenterResource));
        });
    }
}
