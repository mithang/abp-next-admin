using LINGYUN.Abp.EnglishCenter.Dtos;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Chứng chỉ hoàn thành khóa + bảng điểm (B10):
/// - Nhân viên (EnglishCenter.Certificates): danh sách, ứng viên theo lớp,
///   cấp (Certificates.Issue, idempotent), thu hồi (Certificates.Revoke).
/// - Phụ huynh chỉ con mình, học viên chỉ mình, nhân viên xem được:
///   parent/certificates + parent/transcript (ngoài phạm vi 403).
/// - Xác thực công khai theo mã, không lộ thông tin liên hệ/id nội bộ.
/// </summary>
public interface ICertificateAppService : IApplicationService
{
    Task<PagedResultDto<CertificateDto>> GetListAsync(CertificateListInput input);
    Task<ListResultDto<CertificateCandidateDto>> GetCandidatesAsync(Guid? classId);
    Task<IssueCertificateResultDto> IssueAsync(IssueCertificateDto input);
    Task<CertificateDto> RevokeAsync(Guid id, RevokeCertificateDto input);
    Task<ListResultDto<CertificateDto>> GetParentCertificatesAsync(Guid? studentId);
    Task<TranscriptDto> GetTranscriptAsync(Guid? studentId);
    Task<CertificateVerifyDto> VerifyAsync(string code);
}
