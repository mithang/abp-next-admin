using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ được (B10).
/// Phần trăm thang 0-100; grade Excellent|Good|Fair|Pass (null khi chưa đạt
/// ở danh sách ứng viên); status Issued|Revoked.
/// </summary>
public class CertificateListInput : PagedResultRequestDto
{
    /// <summary>Issued | Revoked; rỗng = tất cả.</summary>
    public string? Status { get; set; }
    /// <summary>Tìm theo tên/mã học viên, số hiệu, mã xác thực, tên lớp/khóa.</summary>
    public string? Search { get; set; }
}

public class CertificateDto
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public string? StudentName { get; set; }
    public string? StudentCode { get; set; }
    public Guid? ClassId { get; set; }
    public string? ClassName { get; set; }
    public Guid CourseId { get; set; }
    public string? CourseName { get; set; }
    public string CertificateNo { get; set; } = string.Empty;
    public string VerificationCode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public double FinalScore { get; set; }
    public string? Grade { get; set; }
    public string? CefrLevel { get; set; }
    public double AttendancePercent { get; set; }
    public double? HomeworkPercent { get; set; }
    public double? ExamPercent { get; set; }
    public double? MasteryPercent { get; set; }
    public string? RevokeReason { get; set; }
    public string? Note { get; set; }
}

/// <summary>Kết quả cấp chứng chỉ; alreadyExisted=true khi đã có chứng chỉ Issued (idempotent).</summary>
public class IssueCertificateResultDto : CertificateDto
{
    public bool AlreadyExisted { get; set; }
}

public class IssueCertificateDto
{
    public Guid StudentId { get; set; }
    /// <summary>Bỏ trống = lấy lớp ghi danh gần nhất của học viên để suy khóa học/điểm.</summary>
    public Guid? ClassId { get; set; }
    /// <summary>true = cấp dù chưa đủ điều kiện (quyền Certificates.Issue, ghi nhận ở note/audit).</summary>
    public bool Force { get; set; }
    public string? Note { get; set; }
}

public class RevokeCertificateDto
{
    public string Reason { get; set; } = string.Empty;
}

/// <summary>Ứng viên cấp chứng chỉ theo lớp kèm điểm thành phần và lý do chưa đủ điều kiện.</summary>
public class CertificateCandidateDto
{
    public Guid StudentId { get; set; }
    public string? StudentName { get; set; }
    public string? StudentCode { get; set; }
    public Guid ClassId { get; set; }
    public string? ClassName { get; set; }
    public Guid CourseId { get; set; }
    public string? CourseName { get; set; }
    public double AttendancePercent { get; set; }
    public double? HomeworkPercent { get; set; }
    public double? ExamPercent { get; set; }
    public double? MasteryPercent { get; set; }
    public double? FinalScore { get; set; }
    public string? Grade { get; set; }
    public bool Eligible { get; set; }
    public List<string> ReasonsVi { get; set; } = [];
    public List<string> ReasonsEn { get; set; } = [];
    public Guid? ExistingCertificateId { get; set; }
    public string? ExistingCertificateNo { get; set; }
}

/// <summary>Kết quả xác thực công khai; mã sai trả valid=false và các trường còn lại null.</summary>
public class CertificateVerifyDto
{
    public bool Valid { get; set; }
    public string? Status { get; set; }
    public string? StudentName { get; set; }
    public string? CourseName { get; set; }
    public string? ClassName { get; set; }
    public string? CefrLevel { get; set; }
    public string? Grade { get; set; }
    public double? FinalScore { get; set; }
    public DateTime? IssuedAt { get; set; }
    public string? CertificateNo { get; set; }
}

/// <summary>Bảng điểm chia sẻ được của một học viên (phụ huynh/học viên/nhân viên).</summary>
public class TranscriptDto
{
    public Guid StudentId { get; set; }
    public string? StudentName { get; set; }
    public string? StudentCode { get; set; }
    public string? CefrLevel { get; set; }
    public List<TranscriptClassDto> Classes { get; set; } = [];
    public List<TranscriptExamDto> Exams { get; set; } = [];
    public List<TranscriptMasteryDto> MasteryBySkill { get; set; } = [];
    public List<CertificateDto> Certificates { get; set; } = [];
}

public class TranscriptClassDto
{
    public Guid ClassId { get; set; }
    public string? ClassName { get; set; }
    public Guid CourseId { get; set; }
    public string? CourseName { get; set; }
    public string? CourseCefrLevel { get; set; }
    public string? Status { get; set; }
    public DateTime EnrolledAt { get; set; }
    public double AttendancePercent { get; set; }
    public double? HomeworkPercent { get; set; }
    public double? ExamPercent { get; set; }
    public double? MasteryPercent { get; set; }
    public double? FinalScore { get; set; }
    public string? Grade { get; set; }
}

public class TranscriptExamDto
{
    public Guid? ExamId { get; set; }
    public string? Title { get; set; }
    public string? Type { get; set; }
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public double? Percent { get; set; }
    public string? CefrResult { get; set; }
    public DateTime? SubmittedAt { get; set; }
}

public class TranscriptMasteryDto
{
    public string? Skill { get; set; }
    public string? Topic { get; set; }
    public string? CefrLevel { get; set; }
    /// <summary>Điểm mastery đã chuẩn hoá thang 0-100.</summary>
    public double Score { get; set; }
}
