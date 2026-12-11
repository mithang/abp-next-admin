using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace LINGYUN.Abp.EnglishCenter;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(AbpEnglishCenterDomainModule),
    typeof(AbpEnglishCenterApplicationContractsModule))]
public class AbpEnglishCenterApplicationModule : AbpModule
{
}
