using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>Đối soát VietQR bằng import sao kê (B3): api/english-center/reconciliation/*.</summary>
[Controller]
[Authorize(EnglishCenterPermissions.Reconciliation.Default)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/reconciliation")]
[IgnoreAntiforgeryToken]
public class ReconciliationController : AbpControllerBase
{
    private readonly IReconciliationAppService _service;

    public ReconciliationController(IReconciliationAppService service) => _service = service;

    [HttpGet("transactions")]
    public Task<ReconciliationTransactionsResultDto> GetTransactionsAsync(
        [FromQuery] string? status = null, [FromQuery] string? keyword = null)
        => _service.GetTransactionsAsync(status, keyword);

    [HttpPost("import")]
    public Task<ImportBankStatementResultDto> ImportAsync(ImportBankStatementDto input)
        => _service.ImportAsync(input);

    [HttpGet("open-invoices")]
    public Task<OpenInvoicesResultDto> GetOpenInvoicesAsync([FromQuery] string? keyword = null)
        => _service.GetOpenInvoicesAsync(keyword);

    [HttpPost("transactions/{id}/match")]
    public Task<ReconciliationTransactionDto> MatchAsync(Guid id, MatchReconciliationDto input)
        => _service.MatchAsync(id, input);

    [HttpPost("transactions/{id}/ignore")]
    public Task<ReconciliationTransactionDto> IgnoreAsync(Guid id, IgnoreReconciliationDto input)
        => _service.IgnoreAsync(id, input);
}
