using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>Checklist go-live production (B17), chỉ admin có quyền EnglishCenter.Settings.</summary>
public interface IGoLiveAppService : IApplicationService
{
    Task<GoLiveStatusDto> GetStatusAsync();
}
