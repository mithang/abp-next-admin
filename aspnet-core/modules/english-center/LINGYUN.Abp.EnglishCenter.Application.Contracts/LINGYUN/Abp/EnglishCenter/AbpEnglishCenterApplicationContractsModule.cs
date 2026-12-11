using Volo.Abp.Application;
using Volo.Abp.Authorization;
using Volo.Abp.Modularity;

namespace LINGYUN.Abp.EnglishCenter;

[DependsOn(
    typeof(AbpAuthorizationAbstractionsModule),
    typeof(AbpDddApplicationContractsModule),
    typeof(AbpEnglishCenterDomainSharedModule))]
public class AbpEnglishCenterApplicationContractsModule : AbpModule
{
}
