using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Học bù (B9): credit từ nghỉ có phép, tìm buổi cùng khóa còn ghế không
/// trùng lịch, đặt/hủy đặt. Phạm vi: học viên chỉ mình, phụ huynh chỉ con
/// mình, nhân viên (Attendance/MakeupCredits) tất cả.
/// </summary>
public interface IMakeupAppService : IApplicationService
{
    Task<ListResultDto<MakeupCreditDto>> GetCreditsAsync(Guid? studentId);
    Task<ListResultDto<MakeupSlotDto>> GetSlotsAsync(Guid creditId, int? days);
    Task<MakeupCreditDto> BookAsync(BookMakeupDto input);
    Task<MakeupCreditDto> CancelBookingAsync(Guid creditId);
}
