using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>
/// Yêu cầu học viên (B4): api/english-center/student-requests.
/// Chỉ yêu cầu đăng nhập ở controller vì học viên/phụ huynh dùng /my theo
/// mapping portal; quyền quản trị (StudentRequests.*) kiểm tra trong AppService.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/student-requests")]
[IgnoreAntiforgeryToken]
public class StudentRequestController : AbpControllerBase
{
    private readonly IStudentChangeRequestAppService _service;

    public StudentRequestController(IStudentChangeRequestAppService service) => _service = service;

    [HttpGet]
    public Task<PagedResultDto<StudentChangeRequestDto>> GetListAsync([FromQuery] StudentChangeRequestListInput input)
        => _service.GetListAsync(input);

    [HttpPost]
    public Task<StudentChangeRequestDto> CreateAsync(CreateStudentChangeRequestDto input)
        => _service.CreateAsync(input);

    [HttpPost("{id}/approve")]
    public Task<StudentChangeRequestDto> ApproveAsync(Guid id, ApproveStudentChangeRequestDto input)
        => _service.ApproveAsync(id, input);

    [HttpPost("{id}/reject")]
    public Task<StudentChangeRequestDto> RejectAsync(Guid id, RejectStudentChangeRequestDto input)
        => _service.RejectAsync(id, input);

    [HttpPost("{id}/cancel")]
    public Task<StudentChangeRequestDto> CancelAsync(Guid id)
        => _service.CancelAsync(id);

    [HttpGet("my")]
    public Task<PagedResultDto<StudentChangeRequestDto>> GetMyListAsync([FromQuery] StudentChangeRequestListInput input)
        => _service.GetMyListAsync(input);

    [HttpPost("my")]
    public Task<StudentChangeRequestDto> CreateMyAsync(CreateStudentChangeRequestDto input)
        => _service.CreateMyAsync(input);
}
