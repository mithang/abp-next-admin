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
/// Chứng chỉ hoàn thành khóa + bảng điểm (B10): api/english-center/
/// certificates/* (nhân viên), parent/certificates + parent/transcript
/// (phụ huynh chỉ con mình, học viên chỉ mình, nhân viên xem được — cách ly
/// trong AppService), certificates/verify/{code} công khai không đăng nhập.
/// </summary>
[Controller]
[Authorize]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center")]
[IgnoreAntiforgeryToken]
public class CertificateController : AbpControllerBase
{
    private readonly ICertificateAppService _service;

    public CertificateController(ICertificateAppService service) => _service = service;

    [HttpGet("certificates")]
    [Authorize(EnglishCenterPermissions.Certificates.Default)]
    public Task<PagedResultDto<CertificateDto>> GetListAsync([FromQuery] CertificateListInput input)
        => _service.GetListAsync(input);

    [HttpGet("certificates/candidates")]
    [Authorize(EnglishCenterPermissions.Certificates.Default)]
    public Task<ListResultDto<CertificateCandidateDto>> GetCandidatesAsync([FromQuery] Guid? classId)
        => _service.GetCandidatesAsync(classId);

    [HttpPost("certificates/issue")]
    [Authorize(EnglishCenterPermissions.Certificates.Issue)]
    public Task<IssueCertificateResultDto> IssueAsync(IssueCertificateDto input)
        => _service.IssueAsync(input);

    [HttpPost("certificates/{id}/revoke")]
    [Authorize(EnglishCenterPermissions.Certificates.Revoke)]
    public Task<CertificateDto> RevokeAsync(Guid id, RevokeCertificateDto input)
        => _service.RevokeAsync(id, input);

    [HttpGet("parent/certificates")]
    public Task<ListResultDto<CertificateDto>> GetParentCertificatesAsync([FromQuery] Guid? studentId)
        => _service.GetParentCertificatesAsync(studentId);

    [HttpGet("parent/transcript")]
    public Task<TranscriptDto> GetTranscriptAsync([FromQuery] Guid? studentId)
        => _service.GetTranscriptAsync(studentId);

    [HttpGet("certificates/verify/{code}")]
    [AllowAnonymous]
    public Task<CertificateVerifyDto> VerifyAsync(string code)
        => _service.VerifyAsync(code);
}
