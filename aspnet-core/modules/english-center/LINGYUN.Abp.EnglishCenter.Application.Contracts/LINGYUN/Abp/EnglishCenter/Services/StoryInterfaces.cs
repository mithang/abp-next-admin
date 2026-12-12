using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Thư viện truyện &amp; nghe hằng ngày (B12), route api/english-center/stories:
/// - Học viên đăng nhập: danh sách/chi tiết/truyện của ngày (chỉ published,
///   không lộ correctIndex) và nộp bài chấm phía server, thưởng XP/linh thạch
///   lần đầu đạt qua LearnerEngine.
/// - Quản trị (EnglishCenter.Stories.Manage): tạo/sửa/xóa, xem cả bản chưa
///   xuất bản và chi tiết kèm correctIndex.
/// </summary>
public interface IStoryAppService : IApplicationService
{
    Task<PagedResultDto<StoryListItemDto>> GetListAsync(StoryListInput input);
    Task<StoryDetailDto> GetDailyAsync();
    Task<StoryDetailDto> GetAsync(Guid id);
    Task<CompleteStoryResultDto> CompleteAsync(Guid id, CompleteStoryDto input);
    Task<StoryAdminDetailDto> GetAdminAsync(Guid id);
    Task<StoryAdminDetailDto> CreateAsync(CreateUpdateStoryDto input);
    Task<StoryAdminDetailDto> UpdateAsync(Guid id, CreateUpdateStoryDto input);
    Task DeleteAsync(Guid id);
}
