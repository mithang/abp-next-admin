using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>Nhắc tái đăng ký/gia hạn khép kín (B1), tái dùng entity sẵn có, không bảng mới.</summary>
public interface IRenewalAppService : IApplicationService
{
    Task<ListResultDto<RenewalCandidateDto>> GetCandidatesAsync(int withinDays = 30, string? bucket = null, Guid? branchId = null);
    Task<RenewalInvoiceResultDto> CreateInvoiceAsync(string sourceType, Guid sourceId, CreateRenewalInvoiceDto input);
    Task<RenewalReminderResultDto> RemindAsync(string sourceType, Guid sourceId, SendRenewalReminderDto input);
    Task<RenewalReportDto> GetReportAsync();
    /// <summary>Ứng viên của chính user hiện tại (học viên tự xem, phụ huynh xem của con).</summary>
    Task<ListResultDto<RenewalCandidateDto>> GetMyAsync();
}
