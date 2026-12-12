using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Controllers;

/// <summary>
/// Thư viện truyện &amp; nghe hằng ngày (B12): api/english-center/stories.
/// Học viên đăng nhập xem truyện published + nộp bài không cần permission
/// đặc biệt (như learning); tạo/sửa/xóa/chi tiết admin cần Stories.Manage.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center")]
[IgnoreAntiforgeryToken]
public class StoryController : AbpControllerBase
{
    private readonly IStoryAppService _service;

    public StoryController(IStoryAppService service) => _service = service;

    [HttpGet("stories")]
    public Task<PagedResultDto<StoryListItemDto>> GetListAsync([FromQuery] StoryListInput input)
        => _service.GetListAsync(input);

    [HttpGet("stories/daily")]
    public Task<StoryDetailDto> GetDailyAsync()
        => _service.GetDailyAsync();

    [HttpGet("stories/{id}")]
    public Task<StoryDetailDto> GetAsync(Guid id)
        => _service.GetAsync(id);

    [HttpPost("stories/{id}/complete")]
    public Task<CompleteStoryResultDto> CompleteAsync(Guid id, CompleteStoryDto input)
        => _service.CompleteAsync(id, input);

    [HttpGet("stories/{id}/admin")]
    [Authorize(EnglishCenterPermissions.Stories.Manage)]
    public Task<StoryAdminDetailDto> GetAdminAsync(Guid id)
        => _service.GetAdminAsync(id);

    [HttpPost("stories")]
    [Authorize(EnglishCenterPermissions.Stories.Manage)]
    public Task<StoryAdminDetailDto> CreateAsync(CreateUpdateStoryDto input)
        => _service.CreateAsync(input);

    [HttpPut("stories/{id}")]
    [Authorize(EnglishCenterPermissions.Stories.Manage)]
    public Task<StoryAdminDetailDto> UpdateAsync(Guid id, CreateUpdateStoryDto input)
        => _service.UpdateAsync(id, input);

    [HttpDelete("stories/{id}")]
    [Authorize(EnglishCenterPermissions.Stories.Manage)]
    public Task DeleteAsync(Guid id)
        => _service.DeleteAsync(id);
}
