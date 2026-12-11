using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Đối soát VietQR bằng import sao kê + khớp nội dung chuyển khoản (B3),
/// không cần key ngân hàng, tái dùng Payment/Receipt/CashbookEntry/Invoice.
/// </summary>
public interface IReconciliationAppService : IApplicationService
{
    Task<ReconciliationTransactionsResultDto> GetTransactionsAsync(string? status = null, string? keyword = null);
    Task<ImportBankStatementResultDto> ImportAsync(ImportBankStatementDto input);
    Task<OpenInvoicesResultDto> GetOpenInvoicesAsync(string? keyword = null);
    Task<ReconciliationTransactionDto> MatchAsync(Guid id, MatchReconciliationDto input);
    Task<ReconciliationTransactionDto> IgnoreAsync(Guid id, IgnoreReconciliationDto input);
}
