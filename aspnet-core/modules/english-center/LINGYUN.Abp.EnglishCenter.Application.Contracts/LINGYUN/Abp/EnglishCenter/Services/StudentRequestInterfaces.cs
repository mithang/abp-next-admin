using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Yêu cầu học viên (B4): hoàn phí / bảo lưu / chuyển lớp, duyệt là thực thi
/// thật trên ClassStudent/Invoice/Payment/CashbookEntry hiện có.
/// Học viên/phụ huynh tự gửi/xem qua My* (xác định học viên từ UserId portal).
/// </summary>
public interface IStudentChangeRequestAppService : IApplicationService
{
    Task<PagedResultDto<StudentChangeRequestDto>> GetListAsync(StudentChangeRequestListInput input);
    Task<StudentChangeRequestDto> CreateAsync(CreateStudentChangeRequestDto input);
    Task<StudentChangeRequestDto> ApproveAsync(Guid id, ApproveStudentChangeRequestDto input);
    Task<StudentChangeRequestDto> RejectAsync(Guid id, RejectStudentChangeRequestDto input);
    Task<StudentChangeRequestDto> CancelAsync(Guid id);
    Task<PagedResultDto<StudentChangeRequestDto>> GetMyListAsync(StudentChangeRequestListInput input);
    Task<StudentChangeRequestDto> CreateMyAsync(CreateStudentChangeRequestDto input);
}
