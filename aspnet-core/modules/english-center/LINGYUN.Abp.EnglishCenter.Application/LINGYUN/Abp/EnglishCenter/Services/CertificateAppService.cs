using System.Security.Cryptography;
using LINGYUN.Abp.EnglishCenter.Certificates;
using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Authorization;
using Volo.Abp.Data;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.MultiTenancy;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ được (B10). Tái sử dụng
/// StudentProfile/Course/ClassGroup/ClassStudent/ClassSession/Attendance/
/// Homework(+Submission)/Exam(+Attempt)/Mastery hiện có; bảng mới duy nhất
/// CourseCertificate lưu ảnh chụp điểm tại thời điểm cấp.
///
/// Cách tính phần trăm (nhất quán cho candidates/issue/transcript):
/// - Chuyên cần: buổi của lớp đã qua (ngày VN &lt;= hôm nay, không Cancelled,
///   từ ngày ghi danh) mà lớp đã điểm danh (có bất kỳ bản ghi Attendance nào
///   của buổi đó) là mẫu số — buổi giáo viên chưa điểm danh không phạt học
///   viên; tử số là buổi học viên Present/Late/Online/Makeup/Excused/
///   AbsentExcused. Không có buổi nào đã điểm danh = 0%.
/// - Bài tập: trung bình Score/MaxScore*100 các bài của lớp đã chấm.
/// - Thi: attempt Submitted tốt nhất của Exam thuộc khóa, ưu tiên đề/loại
///   chứa "Final" (có Final thì chỉ xét Final), Score/MaxScore*100.
/// - Mastery: trung bình Mastery.Score của học viên (thang 0-100 hiện tại;
///   toàn bộ trong (0,1] thì coi thang tỉ lệ nhân 100).
/// - Tổng kết: thi 50% + bài tập 25% + mastery 25%, thiếu thành phần thì
///   chuẩn hoá lại trọng số; đủ điều kiện khi chuyên cần &gt;=70% và
///   tổng kết &gt;=50 (CertificateRules).
/// </summary>
public class CertificateAppService : EcAppServiceBase, ICertificateAppService
{
    private const int MaxCandidates = 500;
    private const int MaxParentCertificates = 200;
    private const int MaxTranscriptExams = 100;

    public CertificateAppService()
        => LocalizationResource = typeof(Localization.EnglishCenterResource);

    private DateTime VnToday => DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc).AddHours(7).Date;

    private async Task EnsurePermissionAsync(string permission)
    {
        if (!IsAdminUser) await CheckAsync(permission);
    }

    private static BusinessException Invalid(string reason)
        => new BusinessException(EnglishCenterErrorCodes.CertificateInvalid).WithData("Reason", reason);

    // ------------------------------------------------------------------ staff

    public async Task<PagedResultDto<CertificateDto>> GetListAsync(CertificateListInput input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Certificates.Default);
        if (!CertificateRules.TryNormalizeStatus(input.Status, out var status))
            return new PagedResultDto<CertificateDto>(0, []);

        var certs = status == null
            ? await Repo<CourseCertificate>().GetListAsync()
            : await Repo<CourseCertificate>().GetListAsync(x => x.Status == status);
        var dtos = await EnrichAsync(certs);
        if (!string.IsNullOrWhiteSpace(input.Search))
        {
            var search = input.Search.Trim();
            dtos = dtos.Where(x =>
                Contains(x.StudentName, search) || Contains(x.StudentCode, search)
                || Contains(x.CertificateNo, search) || Contains(x.VerificationCode, search)
                || Contains(x.ClassName, search) || Contains(x.CourseName, search)).ToList();
        }
        var total = dtos.Count;
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var page = dtos.OrderByDescending(x => x.IssuedAt).ThenByDescending(x => x.CertificateNo)
            .Skip(Math.Max(0, input.SkipCount)).Take(max).ToList();
        return new PagedResultDto<CertificateDto>(total, page);
    }

    private static bool Contains(string? value, string search)
        => value != null && value.Contains(search, StringComparison.OrdinalIgnoreCase);

    public async Task<ListResultDto<CertificateCandidateDto>> GetCandidatesAsync(Guid? classId)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Certificates.Default);

        var enrollments = classId.HasValue
            ? await Repo<ClassStudent>().GetListAsync(x => x.ClassId == classId.Value)
            : (await Repo<ClassStudent>().GetListAsync())
                .Where(x => !IsInactiveEnrollment(x.Status)).ToList();
        if (enrollments.Count == 0)
            return new ListResultDto<CertificateCandidateDto>([]);

        var studentIds = enrollments.Select(x => x.StudentId).Distinct().ToList();
        var classIds = enrollments.Select(x => x.ClassId).Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => studentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var classes = (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        enrollments = enrollments
            .Where(x => students.ContainsKey(x.StudentId) && classes.ContainsKey(x.ClassId))
            .OrderBy(x => classes[x.ClassId].Name).ThenBy(x => students[x.StudentId].FullName)
            .Take(MaxCandidates).ToList();
        if (enrollments.Count == 0)
            return new ListResultDto<CertificateCandidateDto>([]);

        var courseIds = enrollments.Select(x => classes[x.ClassId].CourseId).Distinct().ToList();
        var courses = (await Repo<Course>().GetListAsync(x => courseIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var context = await LoadContextAsync(
            enrollments.Select(x => x.StudentId).Distinct().ToList(),
            enrollments.Select(x => x.ClassId).Distinct().ToList(), courseIds);
        var issued = (await Repo<CourseCertificate>().GetListAsync(x =>
                studentIds.Contains(x.StudentId) && x.Status == CertificateRules.StatusIssued))
            .OrderByDescending(x => x.IssuedAt).ToList();

        var items = enrollments.Select(enrollment =>
        {
            var cls = classes[enrollment.ClassId];
            var student = students[enrollment.StudentId];
            var metrics = context.Compute(enrollment.StudentId, cls.Id, cls.CourseId, enrollment.EnrolledAt);
            var eligibility = CertificateRules.Eligibility(metrics.AttendancePercent, metrics.FinalScore);
            var existing = issued.FirstOrDefault(x => x.StudentId == enrollment.StudentId
                && (x.ClassId == cls.Id || (x.ClassId == null && x.CourseId == cls.CourseId)));
            return new CertificateCandidateDto
            {
                StudentId = student.Id,
                StudentName = student.FullName,
                StudentCode = student.Code,
                ClassId = cls.Id,
                ClassName = cls.Name,
                CourseId = cls.CourseId,
                CourseName = courses.GetValueOrDefault(cls.CourseId)?.Name,
                AttendancePercent = metrics.AttendancePercent,
                HomeworkPercent = metrics.HomeworkPercent,
                ExamPercent = metrics.ExamPercent,
                MasteryPercent = metrics.MasteryPercent,
                FinalScore = metrics.FinalScore,
                Grade = metrics.Grade,
                Eligible = eligibility.Eligible,
                ReasonsVi = eligibility.ReasonsVi,
                ReasonsEn = eligibility.ReasonsEn,
                ExistingCertificateId = existing?.Id,
                ExistingCertificateNo = existing?.CertificateNo
            };
        }).ToList();
        return new ListResultDto<CertificateCandidateDto>(items);
    }

    private static bool IsInactiveEnrollment(string? status)
        => status != null && new[] { "Cancelled", "Withdrawn", "Dropped" }
            .Any(s => string.Equals(s, status.Trim(), StringComparison.OrdinalIgnoreCase));

    public async Task<IssueCertificateResultDto> IssueAsync(IssueCertificateDto input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Certificates.Issue);
        if (input.StudentId == Guid.Empty)
            throw Invalid("Vui lòng chọn học viên cấp chứng chỉ.");
        var student = await Repo<StudentProfile>().FindAsync(input.StudentId)
                      ?? throw Invalid("Không tìm thấy học viên.");

        // Xác định lớp/khóa: có classId thì bắt buộc học viên thuộc lớp đó;
        // không có thì suy từ ghi danh gần nhất (ưu tiên đang học).
        ClassStudent enrollment;
        ClassGroup cls;
        if (input.ClassId.HasValue)
        {
            cls = await Repo<ClassGroup>().FindAsync(input.ClassId.Value)
                  ?? throw Invalid("Không tìm thấy lớp học.");
            enrollment = await Repo<ClassStudent>().FirstOrDefaultAsync(
                             x => x.ClassId == cls.Id && x.StudentId == student.Id)
                         ?? throw Invalid("Học viên không thuộc lớp học này.");
        }
        else
        {
            var enrollments = await Repo<ClassStudent>().GetListAsync(x => x.StudentId == student.Id);
            enrollment = enrollments
                             .OrderByDescending(x => string.Equals(x.Status, "Active", StringComparison.OrdinalIgnoreCase))
                             .ThenByDescending(x => x.EnrolledAt).FirstOrDefault()
                         ?? throw Invalid("Học viên chưa thuộc lớp/khóa học nào nên chưa cấp chứng chỉ được.");
            cls = await Repo<ClassGroup>().FindAsync(enrollment.ClassId)
                  ?? throw Invalid("Không tìm thấy lớp học của học viên.");
        }
        var course = await Repo<Course>().FindAsync(cls.CourseId)
                     ?? throw Invalid("Không tìm thấy khóa học của lớp.");

        // Idempotent: đã có chứng chỉ Issued cho học viên+lớp (hoặc học
        // viên+khóa khi không truyền classId) thì trả bản ghi cũ.
        var existing = (await Repo<CourseCertificate>().GetListAsync(x =>
                x.StudentId == student.Id && x.Status == CertificateRules.StatusIssued))
            .Where(x => input.ClassId.HasValue
                ? x.ClassId == cls.Id
                : x.CourseId == course.Id)
            .OrderByDescending(x => x.IssuedAt).FirstOrDefault();
        if (existing != null)
        {
            var existedDto = (await EnrichAsync([existing]))[0];
            return CopyToIssueResult(existedDto, alreadyExisted: true);
        }

        var context = await LoadContextAsync([student.Id], [cls.Id], [course.Id]);
        var metrics = context.Compute(student.Id, cls.Id, course.Id, enrollment.EnrolledAt);
        var eligibility = CertificateRules.Eligibility(metrics.AttendancePercent, metrics.FinalScore);
        if (!eligibility.Eligible && !input.Force)
        {
            throw new BusinessException(EnglishCenterErrorCodes.CertificateNotEligible)
                .WithData("Reason", string.Join(" ", eligibility.ReasonsVi));
        }

        var certificate = new CourseCertificate(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = student.Id,
            ClassId = input.ClassId,
            CourseId = course.Id,
            CertificateNo = await NextCertificateNoAsync(),
            VerificationCode = await NewVerificationCodeAsync(),
            Status = CertificateRules.StatusIssued,
            IssuedAt = Clock.Now,
            IssuedByUserId = CurrentUser.Id,
            // Cấp cưỡng bức (force) khi chưa có điểm/chưa đạt: lưu 0/Pass kèm
            // note của người cấp; audit CreatorId ghi người thực hiện.
            FinalScore = metrics.FinalScore ?? 0,
            Grade = metrics.Grade ?? CertificateRules.GradePass,
            CefrLevel = !string.IsNullOrWhiteSpace(course.CefrLevel) ? course.CefrLevel : student.CefrLevel,
            AttendancePercent = metrics.AttendancePercent,
            HomeworkPercent = metrics.HomeworkPercent,
            ExamPercent = metrics.ExamPercent,
            MasteryPercent = metrics.MasteryPercent,
            Note = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim()
        };
        await Repo<CourseCertificate>().InsertAsync(certificate, autoSave: true);
        var dto = (await EnrichAsync([certificate]))[0];
        return CopyToIssueResult(dto, alreadyExisted: false);
    }

    private static IssueCertificateResultDto CopyToIssueResult(CertificateDto dto, bool alreadyExisted)
    {
        var result = EcMap.Map<IssueCertificateResultDto>(dto);
        result.AlreadyExisted = alreadyExisted;
        return result;
    }

    /// <summary>Số hiệu EC-{năm}-{seq} tăng dần theo số hiệu lớn nhất đã có trong năm.</summary>
    private async Task<string> NextCertificateNoAsync()
    {
        var year = VnToday.Year;
        var prefix = $"EC-{year}-";
        var existingNos = (await Repo<CourseCertificate>().GetListAsync(
                x => x.CertificateNo.StartsWith(prefix)))
            .Select(x => x.CertificateNo).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var sequence = 0;
        foreach (var no in existingNos)
        {
            if (int.TryParse(no.AsSpan(prefix.Length), out var parsed))
                sequence = Math.Max(sequence, parsed);
        }
        string candidate;
        do
        {
            sequence++;
            candidate = CertificateRules.CertificateNo(year, sequence);
        } while (existingNos.Contains(candidate));
        return candidate;
    }

    /// <summary>Mã xác thực EC-XXXX-XXXX-XXXX sinh bằng CSPRNG, bảng chữ bỏ ký tự dễ nhầm.</summary>
    private async Task<string> NewVerificationCodeAsync()
    {
        const string alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var chars = new char[12];
            for (var i = 0; i < chars.Length; i++)
                chars[i] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
            var code = $"EC-{new string(chars, 0, 4)}-{new string(chars, 4, 4)}-{new string(chars, 8, 4)}";
            if (!await Repo<CourseCertificate>().AnyAsync(x => x.VerificationCode == code))
                return code;
        }
        throw Invalid("Không sinh được mã xác thực chứng chỉ, vui lòng thử lại.");
    }

    public async Task<CertificateDto> RevokeAsync(Guid id, RevokeCertificateDto input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Certificates.Revoke);
        if (string.IsNullOrWhiteSpace(input.Reason))
            throw Invalid("Vui lòng nhập lý do thu hồi chứng chỉ.");
        var certificate = await Repo<CourseCertificate>().GetAsync(id);
        if (string.Equals(certificate.Status, CertificateRules.StatusRevoked, StringComparison.OrdinalIgnoreCase))
            throw new BusinessException(EnglishCenterErrorCodes.CertificateAlreadyRevoked);
        certificate.Status = CertificateRules.StatusRevoked;
        certificate.RevokeReason = input.Reason.Trim();
        await Repo<CourseCertificate>().UpdateAsync(certificate, autoSave: true);
        return (await EnrichAsync([certificate]))[0];
    }

    // ----------------------------------------------------------------- portal

    /// <summary>
    /// Phạm vi học viên cho parent/certificates + parent/transcript:
    /// nhân viên/admin xem được (studentId tùy chọn); phụ huynh chỉ con mình,
    /// học viên chỉ mình — studentId ngoài phạm vi trả 403. Trả null nghĩa là
    /// nhân viên không chỉ định học viên (xem tất cả, chỉ dùng cho danh sách).
    /// </summary>
    private async Task<List<Guid>?> ResolvePortalScopeAsync(Guid? studentId)
    {
        if (IsStaff || IsAdminUser)
            return studentId.HasValue ? [studentId.Value] : null;
        await CheckAsync(EnglishCenterPermissions.ParentPortal.Default);
        var scopeIds = await MyPortalStudentIdsAsync();
        if (studentId.HasValue)
        {
            if (!scopeIds.Contains(studentId.Value))
                throw new AbpAuthorizationException();
            return [studentId.Value];
        }
        return scopeIds;
    }

    public async Task<ListResultDto<CertificateDto>> GetParentCertificatesAsync(Guid? studentId)
    {
        var scopeIds = await ResolvePortalScopeAsync(studentId);
        List<CourseCertificate> certs;
        if (scopeIds == null)
        {
            certs = (await Repo<CourseCertificate>().GetListAsync())
                .OrderByDescending(x => x.IssuedAt).Take(MaxParentCertificates).ToList();
        }
        else
        {
            if (scopeIds.Count == 0)
                return new ListResultDto<CertificateDto>([]);
            certs = (await Repo<CourseCertificate>().GetListAsync(x => scopeIds.Contains(x.StudentId)))
                .OrderByDescending(x => x.IssuedAt).Take(MaxParentCertificates).ToList();
        }
        return new ListResultDto<CertificateDto>(await EnrichAsync(certs));
    }

    public async Task<TranscriptDto> GetTranscriptAsync(Guid? studentId)
    {
        var scopeIds = await ResolvePortalScopeAsync(studentId);
        Guid resolvedId;
        if (scopeIds == null)
            throw Invalid("Vui lòng chọn học viên để xem bảng điểm.");
        if (scopeIds.Count == 0)
            throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        if (scopeIds.Count > 1)
            throw Invalid("Vui lòng chọn học viên để xem bảng điểm.");
        resolvedId = scopeIds[0];

        var student = await Repo<StudentProfile>().FindAsync(resolvedId)
                      ?? throw Invalid("Không tìm thấy học viên.");
        var enrollments = (await Repo<ClassStudent>().GetListAsync(x => x.StudentId == student.Id))
            .OrderByDescending(x => x.EnrolledAt).ToList();
        var classIds = enrollments.Select(x => x.ClassId).Distinct().ToList();
        var classes = classIds.Count == 0
            ? new Dictionary<Guid, ClassGroup>()
            : (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var courseIds = classes.Values.Select(x => x.CourseId).Distinct().ToList();
        var courses = courseIds.Count == 0
            ? new Dictionary<Guid, Course>()
            : (await Repo<Course>().GetListAsync(x => courseIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var context = await LoadContextAsync([student.Id], classIds, courseIds);

        var transcriptClasses = enrollments
            .Where(x => classes.ContainsKey(x.ClassId))
            .Select(enrollment =>
            {
                var cls = classes[enrollment.ClassId];
                var course = courses.GetValueOrDefault(cls.CourseId);
                var metrics = context.Compute(student.Id, cls.Id, cls.CourseId, enrollment.EnrolledAt);
                return new TranscriptClassDto
                {
                    ClassId = cls.Id,
                    ClassName = cls.Name,
                    CourseId = cls.CourseId,
                    CourseName = course?.Name,
                    CourseCefrLevel = course?.CefrLevel,
                    Status = enrollment.Status,
                    EnrolledAt = enrollment.EnrolledAt,
                    AttendancePercent = metrics.AttendancePercent,
                    HomeworkPercent = metrics.HomeworkPercent,
                    ExamPercent = metrics.ExamPercent,
                    MasteryPercent = metrics.MasteryPercent,
                    FinalScore = metrics.FinalScore,
                    Grade = metrics.Grade
                };
            }).ToList();

        var attempts = (await Repo<ExamAttempt>().GetListAsync(x => x.StudentId == student.Id))
            .Where(IsSubmittedAttempt)
            .OrderByDescending(x => x.SubmittedAt ?? x.StartedAt)
            .Take(MaxTranscriptExams).ToList();
        var examIds = attempts.Where(x => x.ExamId.HasValue).Select(x => x.ExamId!.Value).Distinct().ToList();
        var exams = examIds.Count == 0
            ? new Dictionary<Guid, Exam>()
            : (await Repo<Exam>().GetListAsync(x => examIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var transcriptExams = attempts.Select(attempt =>
        {
            var exam = attempt.ExamId.HasValue ? exams.GetValueOrDefault(attempt.ExamId.Value) : null;
            return new TranscriptExamDto
            {
                ExamId = attempt.ExamId,
                Title = exam?.Title,
                Type = exam?.Type ?? attempt.Type,
                Score = attempt.Score,
                MaxScore = attempt.MaxScore,
                Percent = attempt.MaxScore > 0
                    ? CertificateRules.RoundPercent((double)(attempt.Score / attempt.MaxScore * 100))
                    : null,
                CefrResult = attempt.CefrResult,
                SubmittedAt = attempt.SubmittedAt
            };
        }).ToList();

        var masteryRows = (await Repo<Mastery>().GetListAsync(x => x.StudentId == student.Id))
            .OrderBy(x => x.Skill).ThenBy(x => x.Topic).ToList();
        var ratioScale = CertificateRules.IsRatioScale(masteryRows.Select(x => x.Score).ToList());
        var masteryBySkill = masteryRows.Select(x => new TranscriptMasteryDto
        {
            Skill = x.Skill,
            Topic = x.Topic,
            CefrLevel = x.CefrLevel,
            Score = CertificateRules.NormalizeMasteryScore(x.Score, ratioScale)
        }).ToList();

        var certs = (await Repo<CourseCertificate>().GetListAsync(x => x.StudentId == student.Id))
            .OrderByDescending(x => x.IssuedAt).ToList();

        return new TranscriptDto
        {
            StudentId = student.Id,
            StudentName = student.FullName,
            StudentCode = student.Code,
            CefrLevel = student.CefrLevel,
            Classes = transcriptClasses,
            Exams = transcriptExams,
            MasteryBySkill = masteryBySkill,
            Certificates = await EnrichAsync(certs)
        };
    }

    // ----------------------------------------------------------------- verify

    /// <summary>
    /// Xác thực công khai theo mã (AllowAnonymous ở controller): không lộ
    /// phone/email/id nội bộ; mã sai trả valid=false, các trường khác null
    /// (không lộ chứng chỉ có tồn tại hay không). Tắt bộ lọc tenant vì người
    /// xác thực không đăng nhập/không thuộc tenant nào, mã khó đoán là khóa.
    /// </summary>
    public async Task<CertificateVerifyDto> VerifyAsync(string code)
    {
        var normalized = (code ?? string.Empty).Trim().ToUpperInvariant();
        if (normalized.Length == 0)
            return new CertificateVerifyDto { Valid = false };

        var dataFilter = LazyServiceProvider.LazyGetRequiredService<IDataFilter>();
        using (dataFilter.Disable<IMultiTenant>())
        {
            var certificate = await Repo<CourseCertificate>()
                .FirstOrDefaultAsync(x => x.VerificationCode == normalized);
            if (certificate == null)
                return new CertificateVerifyDto { Valid = false };

            var student = await Repo<StudentProfile>().FindAsync(certificate.StudentId);
            var course = await Repo<Course>().FindAsync(certificate.CourseId);
            var cls = certificate.ClassId.HasValue
                ? await Repo<ClassGroup>().FindAsync(certificate.ClassId.Value)
                : null;
            var issued = string.Equals(certificate.Status, CertificateRules.StatusIssued,
                StringComparison.OrdinalIgnoreCase);
            return new CertificateVerifyDto
            {
                Valid = issued,
                Status = certificate.Status,
                StudentName = student?.FullName,
                CourseName = course?.Name,
                ClassName = cls?.Name,
                CefrLevel = certificate.CefrLevel,
                Grade = certificate.Grade,
                FinalScore = certificate.FinalScore,
                IssuedAt = certificate.IssuedAt,
                CertificateNo = certificate.CertificateNo
            };
        }
    }

    // ----------------------------------------------------------------- enrich

    private async Task<List<CertificateDto>> EnrichAsync(List<CourseCertificate> certs)
    {
        if (certs.Count == 0) return [];
        var studentIds = certs.Select(x => x.StudentId).Distinct().ToList();
        var classIds = certs.Where(x => x.ClassId.HasValue).Select(x => x.ClassId!.Value).Distinct().ToList();
        var courseIds = certs.Select(x => x.CourseId).Distinct().ToList();
        var students = (await Repo<StudentProfile>().GetListAsync(x => studentIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        var classes = classIds.Count == 0
            ? new Dictionary<Guid, ClassGroup>()
            : (await Repo<ClassGroup>().GetListAsync(x => classIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var courses = (await Repo<Course>().GetListAsync(x => courseIds.Contains(x.Id)))
            .ToDictionary(x => x.Id);
        return certs.Select(cert =>
        {
            var dto = EcMap.Map<CertificateDto>(cert);
            var student = students.GetValueOrDefault(cert.StudentId);
            dto.StudentName = student?.FullName;
            dto.StudentCode = student?.Code;
            dto.ClassName = cert.ClassId.HasValue ? classes.GetValueOrDefault(cert.ClassId.Value)?.Name : null;
            dto.CourseName = courses.GetValueOrDefault(cert.CourseId)?.Name;
            return dto;
        }).ToList();
    }

    private static bool IsSubmittedAttempt(ExamAttempt attempt)
        => attempt.SubmittedAt.HasValue
           || string.Equals(attempt.Status, "Submitted", StringComparison.OrdinalIgnoreCase);

    // ---------------------------------------------------------------- metrics

    private record Metrics(
        double AttendancePercent, double? HomeworkPercent, double? ExamPercent,
        double? MasteryPercent, double? FinalScore, string? Grade);

    private async Task<MetricsContext> LoadContextAsync(
        List<Guid> studentIds, List<Guid> classIds, List<Guid> courseIds)
    {
        var sessions = classIds.Count == 0
            ? new List<ClassSession>()
            : await Repo<ClassSession>().GetListAsync(x => classIds.Contains(x.ClassId));
        var sessionIds = sessions.Select(x => x.Id).ToList();
        var attendanceById = new Dictionary<Guid, Attendance>();
        if (studentIds.Count > 0)
            foreach (var row in await Repo<Attendance>().GetListAsync(x => studentIds.Contains(x.StudentId)))
                attendanceById[row.Id] = row;
        if (sessionIds.Count > 0)
            foreach (var row in await Repo<Attendance>().GetListAsync(x => sessionIds.Contains(x.SessionId)))
                attendanceById[row.Id] = row;

        var homeworks = classIds.Count == 0
            ? new List<Homework>()
            : await Repo<Homework>().GetListAsync(
                x => x.ClassId.HasValue && classIds.Contains(x.ClassId.Value));
        var submissions = studentIds.Count == 0
            ? new List<HomeworkSubmission>()
            : await Repo<HomeworkSubmission>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var exams = courseIds.Count == 0
            ? new List<Exam>()
            : await Repo<Exam>().GetListAsync(
                x => x.CourseId.HasValue && courseIds.Contains(x.CourseId.Value));
        var attempts = studentIds.Count == 0
            ? new List<ExamAttempt>()
            : await Repo<ExamAttempt>().GetListAsync(x => studentIds.Contains(x.StudentId));
        var mastery = studentIds.Count == 0
            ? new List<Mastery>()
            : await Repo<Mastery>().GetListAsync(x => studentIds.Contains(x.StudentId));

        return new MetricsContext(VnToday, sessions, attendanceById.Values.ToList(),
            homeworks, submissions, exams, attempts, mastery);
    }

    private sealed class MetricsContext(
        DateTime vnToday,
        List<ClassSession> sessions,
        List<Attendance> attendance,
        List<Homework> homeworks,
        List<HomeworkSubmission> submissions,
        List<Exam> exams,
        List<ExamAttempt> attempts,
        List<Mastery> mastery)
    {
        public Metrics Compute(Guid studentId, Guid classId, Guid courseId, DateTime enrolledAt)
        {
            var attendancePercent = AttendancePercent(studentId, classId, enrolledAt);
            var homeworkPercent = HomeworkPercent(studentId, classId);
            var examPercent = ExamPercent(studentId, courseId);
            var masteryPercent = CertificateRules.MasteryPercent(
                mastery.Where(x => x.StudentId == studentId).Select(x => x.Score).ToList());
            var finalScore = CertificateRules.ComputeFinalScore(examPercent, homeworkPercent, masteryPercent);
            return new Metrics(attendancePercent, homeworkPercent, examPercent, masteryPercent,
                finalScore, CertificateRules.GradeFromScore(finalScore));
        }

        private double AttendancePercent(Guid studentId, Guid classId, DateTime enrolledAt)
        {
            var markedSessionIds = attendance.Select(x => x.SessionId).ToHashSet();
            var myAttendance = attendance.Where(x => x.StudentId == studentId)
                .GroupBy(x => x.SessionId).ToDictionary(g => g.Key, g => g.First());
            var pastSessions = sessions.Where(x => x.ClassId == classId
                    && x.Date.Date <= vnToday
                    && x.Date.Date >= enrolledAt.Date
                    && !string.Equals(x.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && (markedSessionIds.Contains(x.Id) || myAttendance.ContainsKey(x.Id)))
                .ToList();
            if (pastSessions.Count == 0) return 0;
            var attended = pastSessions.Count(x =>
                myAttendance.TryGetValue(x.Id, out var row) && CertificateRules.IsAttended(row.Status));
            return CertificateRules.RoundPercent(attended * 100d / pastSessions.Count);
        }

        private double? HomeworkPercent(Guid studentId, Guid classId)
        {
            var classHomeworks = homeworks.Where(x => x.ClassId == classId && x.MaxScore > 0)
                .ToDictionary(x => x.Id);
            if (classHomeworks.Count == 0) return null;
            var percents = submissions
                .Where(x => x.StudentId == studentId && x.Score.HasValue
                            && classHomeworks.ContainsKey(x.HomeworkId))
                .Select(x => Math.Clamp(
                    (double)(x.Score!.Value / classHomeworks[x.HomeworkId].MaxScore * 100), 0, 100))
                .ToList();
            return percents.Count == 0 ? null : CertificateRules.RoundPercent(percents.Average());
        }

        private double? ExamPercent(Guid studentId, Guid courseId)
        {
            var courseExams = exams.Where(x => x.CourseId == courseId).ToDictionary(x => x.Id);
            if (courseExams.Count == 0) return null;
            var scored = attempts
                .Where(x => x.StudentId == studentId && x.MaxScore > 0
                            && x.ExamId.HasValue && courseExams.ContainsKey(x.ExamId.Value)
                            && (x.SubmittedAt.HasValue
                                || string.Equals(x.Status, "Submitted", StringComparison.OrdinalIgnoreCase)))
                .Select(x => new
                {
                    Percent = Math.Clamp((double)(x.Score / x.MaxScore * 100), 0, 100),
                    IsFinal = IsFinalType(courseExams[x.ExamId!.Value].Type) || IsFinalType(x.Type)
                })
                .ToList();
            if (scored.Count == 0) return null;
            var pool = scored.Any(x => x.IsFinal) ? scored.Where(x => x.IsFinal) : scored;
            return CertificateRules.RoundPercent(pool.Max(x => x.Percent));
        }

        private static bool IsFinalType(string? type)
            => type != null && type.Contains("Final", StringComparison.OrdinalIgnoreCase);
    }
}
