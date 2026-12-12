using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>
/// Checklist go-live production (B17): GET api/english-center/go-live/status.
/// Chỉ admin có quyền EnglishCenter.Settings; không trả secret/giá trị key.
/// </summary>
[Controller]
[Authorize(EnglishCenterPermissions.Settings.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/go-live")]
[IgnoreAntiforgeryToken]
public class GoLiveController : AbpControllerBase
{
    private readonly IGoLiveAppService _service;

    public GoLiveController(IGoLiveAppService service) => _service = service;

    [HttpGet("status")]
    public Task<GoLiveStatusDto> GetStatusAsync() => _service.GetStatusAsync();
}
