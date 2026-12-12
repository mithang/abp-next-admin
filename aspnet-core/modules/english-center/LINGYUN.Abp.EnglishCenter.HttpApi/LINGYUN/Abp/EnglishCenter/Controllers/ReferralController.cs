using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>
/// Giới thiệu bạn bè (B14): api/english-center/referral/*
/// - me: học viên/phụ huynh (Gamification.Play), tự tạo mã lần đầu.
/// - apply: công khai cho bạn bè chưa có tài khoản (đăng nhập vẫn gọi được,
///   tự giới thiệu bị chặn trong AppService).
/// - admin/stats: nhân viên CRM (Leads), convert/reject: Leads.Edit;
///   học viên gọi admin nhận 403.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center")]
[IgnoreAntiforgeryToken]
public class ReferralController : AbpControllerBase
{
    private readonly IReferralAppService _service;

    public ReferralController(IReferralAppService service) => _service = service;

    [HttpGet("referral/me")]
    [Authorize(GamificationPermissions.Gamification.Play)]
    public Task<ReferralMeDto> GetMeAsync()
        => _service.GetMeAsync();

    [HttpPost("referral/apply")]
    [AllowAnonymous]
    public Task<ApplyReferralResultDto> ApplyAsync(ApplyReferralDto input)
        => _service.ApplyAsync(input);

    [HttpGet("referral/admin")]
    [Authorize(EnglishCenterPermissions.Leads.Default)]
    public Task<PagedResultDto<ReferralAdminItemDto>> GetAdminListAsync([FromQuery] ReferralAdminListInput input)
        => _service.GetAdminListAsync(input);

    [HttpGet("referral/stats")]
    [Authorize(EnglishCenterPermissions.Leads.Default)]
    public Task<ReferralStatsDto> GetStatsAsync()
        => _service.GetStatsAsync();

    [HttpPost("referral/{id}/convert")]
    [Authorize(EnglishCenterPermissions.Leads.Edit)]
    public Task<ConvertReferralResultDto> ConvertAsync(Guid id, ConvertReferralDto input)
        => _service.ConvertAsync(id, input);

    [HttpPost("referral/{id}/reject")]
    [Authorize(EnglishCenterPermissions.Leads.Edit)]
    public Task<RejectReferralResultDto> RejectAsync(Guid id, RejectReferralDto input)
        => _service.RejectAsync(id, input);
}
