using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>Tái đăng ký/gia hạn (B1): api/english-center/renewals/*.</summary>
[Controller]
[Authorize(EnglishCenterPermissions.Renewals.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/renewals")]
[IgnoreAntiforgeryToken]
public class RenewalController : AbpControllerBase
{
    private readonly IRenewalAppService _service;

    public RenewalController(IRenewalAppService service) => _service = service;

    [HttpGet("candidates")]
    public Task<ListResultDto<RenewalCandidateDto>> GetCandidatesAsync(
        [FromQuery] int withinDays = 30, [FromQuery] string? bucket = null, [FromQuery] Guid? branchId = null)
        => _service.GetCandidatesAsync(withinDays, bucket, branchId);

    [HttpPost("{sourceType}/{sourceId}/invoice")]
    public Task<RenewalInvoiceResultDto> CreateInvoiceAsync(
        string sourceType, Guid sourceId, CreateRenewalInvoiceDto input)
        => _service.CreateInvoiceAsync(sourceType, sourceId, input);

    [HttpPost("{sourceType}/{sourceId}/remind")]
    public Task<RenewalReminderResultDto> RemindAsync(
        string sourceType, Guid sourceId, SendRenewalReminderDto input)
        => _service.RemindAsync(sourceType, sourceId, input);

    [HttpGet("report")]
    public Task<RenewalReportDto> GetReportAsync() => _service.GetReportAsync();
}

/// <summary>
/// Gia hạn của chính học viên/phụ huynh: chỉ [Authorize], không đòi quyền
/// Renewals; ownership kiểm tra trong app service.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/renewals")]
[IgnoreAntiforgeryToken]
public class MyRenewalController : AbpControllerBase
{
    private readonly IRenewalAppService _service;

    public MyRenewalController(IRenewalAppService service) => _service = service;

    [HttpGet("my")]
    public Task<ListResultDto<RenewalCandidateDto>> GetMyAsync() => _service.GetMyAsync();
}
