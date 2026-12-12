using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Giới thiệu bạn bè (B14), route api/english-center/referral/*:
/// - me: học viên/phụ huynh đăng nhập (EnglishCenter.Gamification.Play),
///   tự tạo mã EC-XXXXXX lần đầu, idempotent.
/// - apply: công khai (bạn bè chưa có tài khoản nộp mã + SĐT, tạo Lead nguồn
///   Referral); đăng nhập vẫn gọi được và bị chặn tự giới thiệu chính mình.
/// - admin/stats: nhân viên CRM (EnglishCenter.Leads), học viên 403.
/// - convert/reject: nhân viên CRM (EnglishCenter.Leads.Edit); convert thưởng
///   linh thạch đúng 1 lần, cap 10 thưởng/tháng/người (giờ VN) — vượt cap báo
///   lỗi rõ, referral giữ Pending để convert tháng sau hoặc reject.
/// </summary>
public interface IReferralAppService : IApplicationService
{
    Task<ReferralMeDto> GetMeAsync();
    Task<ApplyReferralResultDto> ApplyAsync(ApplyReferralDto input);
    Task<PagedResultDto<ReferralAdminItemDto>> GetAdminListAsync(ReferralAdminListInput input);
    Task<ReferralStatsDto> GetStatsAsync();
    Task<ConvertReferralResultDto> ConvertAsync(Guid id, ConvertReferralDto input);
    Task<RejectReferralResultDto> RejectAsync(Guid id, RejectReferralDto input);
}
