using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>
/// Học bù (B9): api/english-center/makeup/*.
/// Chỉ yêu cầu đăng nhập ở controller vì học viên/phụ huynh dùng theo phạm
/// vi portal còn nhân viên xem/đặt hộ tất cả; quyền chi tiết (ParentPortal
/// hoặc Attendance/MakeupCredits) kiểm tra trong AppService.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/makeup")]
[IgnoreAntiforgeryToken]
public class MakeupController : AbpControllerBase
{
    private readonly IMakeupAppService _service;

    public MakeupController(IMakeupAppService service) => _service = service;

    [HttpGet("credits")]
    public Task<ListResultDto<MakeupCreditDto>> GetCreditsAsync([FromQuery] Guid? studentId)
        => _service.GetCreditsAsync(studentId);

    [HttpGet("slots")]
    public Task<ListResultDto<MakeupSlotDto>> GetSlotsAsync([FromQuery] Guid creditId, [FromQuery] int? days)
        => _service.GetSlotsAsync(creditId, days);

    [HttpPost("book")]
    public Task<MakeupCreditDto> BookAsync(BookMakeupDto input)
        => _service.BookAsync(input);

    [HttpPut("bookings/{creditId}/cancel")]
    public Task<MakeupCreditDto> CancelBookingAsync(Guid creditId)
        => _service.CancelBookingAsync(creditId);
}
