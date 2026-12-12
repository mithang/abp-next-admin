using LINGYUN.Abp.EnglishCenter.Crm;
using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Referrals;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Identity;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Giới thiệu bạn bè (B14): mã EC-XXXXXX cho học viên/phụ huynh, bạn bè nộp
/// mã tạo Lead nguồn Referral (tái dùng CRM B5: chuẩn hoá SĐT +84, chống trùng
/// lead), nhân viên convert khi nhập học để thưởng linh thạch vào
/// LearnerProfile hiện có (qua LearnerEngine, không ledger song song).
///
/// Chống gian lận:
/// - Mã không tồn tại: lỗi ReferralCodeNotFound (vi/en).
/// - Tự giới thiệu: người nộp đăng nhập là chủ mã, hoặc SĐT người được giới
///   thiệu trùng SĐT hồ sơ học viên/phụ huynh/giáo viên của chủ mã (kể cả
///   SĐT người giám hộ) -&gt; ReferralSelfReferral.
/// - SĐT đã có referral Pending/Rewarded (bất kỳ mã nào): alreadyExisted=true,
///   không tạo trùng; referral Rejected thì được nộp lại.
/// - Convert idempotent tuyệt đối: đã Rewarded thì alreadyRewarded=true,
///   không cộng linh thạch lần hai. Cap 10 thưởng/tháng/người (giờ VN):
///   vượt cap báo lỗi ReferralMonthlyCapExceeded và referral giữ Pending
///   (convert lại tháng sau hoặc reject), không thưởng âm thầm một phần.
/// </summary>
public class ReferralAppService : EcAppServiceBase, IReferralAppService
{
    private const int MaxMineItems = 500;
    private const int MaxTopReferrers = 10;

    public ReferralAppService()
        => LocalizationResource = typeof(Localization.EnglishCenterResource);

    private DateTime NowUtc => Clock.Now.Kind == DateTimeKind.Utc
        ? Clock.Now
        : DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc);

    private async Task EnsurePermissionAsync(string permission)
    {
        if (!IsAdminUser) await CheckAsync(permission);
    }

    private static BusinessException Invalid(string reason)
        => new BusinessException(EnglishCenterErrorCodes.ReferralInvalid).WithData("Reason", reason);

    // ------------------------------------------------------------------ me

    public async Task<ReferralMeDto> GetMeAsync()
    {
        await EnsurePermissionAsync(GamificationPermissions.Gamification.Play);
        var userId = CurrentUser.Id
            ?? throw new BusinessException(EnglishCenterErrorCodes.ProfileNotFound);
        var myName = CurrentUser.Name ?? CurrentUser.UserName;
        var code = await GetOrCreateCodeAsync(userId, myName);

        var referrals = await Repo<Referral>().GetListAsync(x => x.ReferrerUserId == userId);
        var ordered = referrals.OrderByDescending(x => x.CreationTime).ToList();
        var rewarded = ordered.Where(x => x.Status == ReferralRules.StatusRewarded).ToList();

        return new ReferralMeDto
        {
            Code = code.Code,
            ShareTextVi = ReferralRules.ShareTextVi(code.Code),
            ShareTextEn = ReferralRules.ShareTextEn(code.Code),
            RewardPerConversion = ReferralRules.RewardPerConversion,
            TotalReferred = ordered.Count,
            PendingCount = ordered.Count(x => x.Status == ReferralRules.StatusPending),
            ConvertedCount = rewarded.Count,
            RewardedCount = rewarded.Count,
            TotalRewardSpiritStones = rewarded.Sum(x => x.RewardSpiritStones),
            Referrals = ordered.Take(MaxMineItems).Select(x => new ReferralMineItemDto
            {
                Id = x.Id,
                ReferredNameMasked = ReferralRules.MaskName(x.ReferredName),
                Status = x.Status,
                RewardSpiritStones = x.RewardSpiritStones,
                CreationTime = x.CreationTime,
                ConvertedTime = x.ConvertedTime
            }).ToList()
        };
    }

    /// <summary>Lấy mã của user, chưa có thì sinh duy nhất (retry khi trùng mã).</summary>
    private async Task<ReferralCode> GetOrCreateCodeAsync(Guid userId, string? referrerName)
    {
        var repo = Repo<ReferralCode>();
        var existing = await repo.FirstOrDefaultAsync(x => x.UserId == userId);
        if (existing != null)
        {
            if (!string.IsNullOrWhiteSpace(referrerName) && existing.ReferrerName != referrerName)
            {
                existing.ReferrerName = referrerName;
                await repo.UpdateAsync(existing, autoSave: true);
            }
            return existing;
        }

        for (var attempt = 0; attempt < 10; attempt++)
        {
            var candidate = ReferralRules.GenerateCode();
            if (await repo.AnyAsync(x => x.Code == candidate)) continue;
            var created = new ReferralCode(GuidGenerator.Create(), CurrentTenant.Id)
            {
                UserId = userId,
                Code = candidate,
                ReferrerName = referrerName
            };
            await repo.InsertAsync(created, autoSave: true);
            return created;
        }
        throw Invalid("Không sinh được mã giới thiệu duy nhất, vui lòng thử lại.");
    }

    // ------------------------------------------------------------------ apply

    public async Task<ApplyReferralResultDto> ApplyAsync(ApplyReferralDto input)
    {
        var normalizedCode = ReferralRules.NormalizeCode(input.Code);
        var code = normalizedCode.Length == 0
            ? null
            : await Repo<ReferralCode>().FirstOrDefaultAsync(x => x.Code == normalizedCode);
        if (code == null)
            throw new BusinessException(EnglishCenterErrorCodes.ReferralCodeNotFound)
                .WithData("Code", input.Code?.Trim() ?? string.Empty);

        var referredName = input.ReferredName?.Trim() ?? string.Empty;
        if (referredName.Length == 0)
            throw Invalid("Vui lòng nhập họ tên người được giới thiệu.");
        if (referredName.Length > 200) referredName = referredName[..200];

        var normalizedPhone = LeadRules.NormalizePhone(input.ReferredPhone);
        if (normalizedPhone.Length is < 9 or > 11
            || !normalizedPhone.All(char.IsDigit)
            || !normalizedPhone.StartsWith('0'))
            throw Invalid("Số điện thoại không hợp lệ, vui lòng nhập số di động Việt Nam (ví dụ 0901234567).");

        // Tự giới thiệu: người nộp là chủ mã, hoặc SĐT trùng hồ sơ của chủ mã.
        if (CurrentUser.Id.HasValue && CurrentUser.Id.Value == code.UserId)
            throw new BusinessException(EnglishCenterErrorCodes.ReferralSelfReferral);
        if (await IsReferrerPhoneAsync(code.UserId, normalizedPhone))
            throw new BusinessException(EnglishCenterErrorCodes.ReferralSelfReferral);

        // Chống trùng: SĐT đã có referral Pending/Rewarded ở bất kỳ mã nào.
        var duplicate = await Repo<Referral>().FirstOrDefaultAsync(x =>
            x.NormalizedPhone == normalizedPhone
            && (x.Status == ReferralRules.StatusPending || x.Status == ReferralRules.StatusRewarded));
        if (duplicate != null)
        {
            return new ApplyReferralResultDto
            {
                Id = duplicate.Id,
                Status = duplicate.Status,
                AlreadyExisted = true,
                LeadId = duplicate.LeadId
            };
        }

        var note = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim();
        if (note is { Length: > 1000 }) note = note[..1000];

        var lead = await GetOrCreateLeadAsync(code, referredName, normalizedPhone, note);
        var referral = new Referral(GuidGenerator.Create(), CurrentTenant.Id)
        {
            ReferralCodeId = code.Id,
            ReferrerUserId = code.UserId,
            Code = code.Code,
            ReferredName = referredName,
            ReferredPhone = normalizedPhone,
            NormalizedPhone = normalizedPhone,
            Status = ReferralRules.StatusPending,
            RewardSpiritStones = 0,
            LeadId = lead.Id,
            Note = note
        };
        await Repo<Referral>().InsertAsync(referral, autoSave: true);

        return new ApplyReferralResultDto
        {
            Id = referral.Id,
            Status = referral.Status,
            AlreadyExisted = false,
            LeadId = lead.Id
        };
    }

    /// <summary>SĐT có thuộc hồ sơ học viên (kể cả giám hộ)/phụ huynh/giáo viên của chủ mã không.</summary>
    private async Task<bool> IsReferrerPhoneAsync(Guid referrerUserId, string normalizedPhone)
    {
        var student = await Repo<StudentProfile>().FirstOrDefaultAsync(x => x.UserId == referrerUserId);
        if (student != null
            && (LeadRules.NormalizePhone(student.Phone) == normalizedPhone
                || LeadRules.NormalizePhone(student.GuardianPhone) == normalizedPhone))
            return true;

        var parent = await Repo<ParentProfile>().FirstOrDefaultAsync(x => x.UserId == referrerUserId);
        if (parent != null && LeadRules.NormalizePhone(parent.Phone) == normalizedPhone)
            return true;

        var teacher = await Repo<TeacherProfile>().FirstOrDefaultAsync(x => x.UserId == referrerUserId);
        return teacher != null && LeadRules.NormalizePhone(teacher.Phone) == normalizedPhone;
    }

    /// <summary>
    /// Lead CRM cho lượt giới thiệu: SĐT đã có lead chưa Lost (nguồn khác) thì
    /// gắn referral vào lead đó thay vì tạo trùng (giữ invariant chống trùng
    /// SĐT của B5, nhân viên quyết convert/reject); chưa có thì tạo lead mới
    /// nguồn Referral, Stage New để vào SLA liên hệ 4 giờ như lead thường.
    /// </summary>
    private async Task<Lead> GetOrCreateLeadAsync(
        ReferralCode code, string referredName, string normalizedPhone, string? note)
    {
        var leadRepo = Repo<Lead>();
        var candidates = await leadRepo.GetListAsync(x =>
            x.Stage != "Lost"
            && (x.NormalizedPhone == normalizedPhone || x.NormalizedPhone == null || x.NormalizedPhone == ""));
        var existing = candidates.FirstOrDefault(x =>
            x.NormalizedPhone == normalizedPhone
            || LeadRules.NormalizePhone(x.Phone) == normalizedPhone);

        var referralNote = $"Giới thiệu bạn bè qua mã {code.Code}"
            + (string.IsNullOrWhiteSpace(code.ReferrerName) ? "." : $" (người giới thiệu: {code.ReferrerName}).")
            + (note == null ? string.Empty : $" Ghi chú: {note}");

        if (existing != null)
        {
            existing.Note = LeadRules.AppendContactNote(
                existing.Note, "Giới thiệu", referralNote, VietnamTime.ToVietnam(NowUtc));
            if (string.IsNullOrEmpty(existing.NormalizedPhone))
                existing.NormalizedPhone = normalizedPhone;
            await leadRepo.UpdateAsync(existing, autoSave: true);
            return existing;
        }

        var lead = new Lead(GuidGenerator.Create(), CurrentTenant.Id)
        {
            FullName = referredName,
            Phone = normalizedPhone,
            NormalizedPhone = normalizedPhone,
            Source = "Referral",
            Stage = "New",
            Note = referralNote
        };
        await leadRepo.InsertAsync(lead, autoSave: true);
        return lead;
    }

    // ------------------------------------------------------------------ admin

    public async Task<PagedResultDto<ReferralAdminItemDto>> GetAdminListAsync(ReferralAdminListInput input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Leads.Default);
        if (!ReferralRules.TryNormalizeStatus(input.Status, out var status))
            return new PagedResultDto<ReferralAdminItemDto>(0, []);

        var referrals = status == null
            ? await Repo<Referral>().GetListAsync()
            : await Repo<Referral>().GetListAsync(x => x.Status == status);
        var ordered = referrals.OrderByDescending(x => x.CreationTime).ToList();
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var page = ordered.Skip(Math.Max(0, input.SkipCount)).Take(max).ToList();
        var names = await ReferrerNamesAsync(page.Select(x => x.ReferrerUserId));

        return new PagedResultDto<ReferralAdminItemDto>(ordered.Count, page.Select(x =>
            new ReferralAdminItemDto
            {
                Id = x.Id,
                Code = x.Code,
                ReferrerName = names.GetValueOrDefault(x.ReferrerUserId),
                ReferredName = x.ReferredName,
                ReferredPhoneMasked = ReferralRules.MaskPhone(x.ReferredPhone),
                Status = x.Status,
                RewardSpiritStones = x.RewardSpiritStones,
                CreationTime = x.CreationTime,
                ConvertedTime = x.ConvertedTime,
                LeadId = x.LeadId
            }).ToList());
    }

    public async Task<ReferralStatsDto> GetStatsAsync()
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Leads.Default);
        var referrals = await Repo<Referral>().GetListAsync();
        var rewarded = referrals.Where(x => x.Status == ReferralRules.StatusRewarded).ToList();

        var top = rewarded
            .GroupBy(x => x.ReferrerUserId)
            .Select(g => new
            {
                UserId = g.Key,
                ConvertedCount = g.Count(),
                TotalReward = g.Sum(x => x.RewardSpiritStones)
            })
            .OrderByDescending(x => x.ConvertedCount)
            .ThenByDescending(x => x.TotalReward)
            .Take(MaxTopReferrers)
            .ToList();
        var names = await ReferrerNamesAsync(top.Select(x => x.UserId));

        return new ReferralStatsDto
        {
            Total = referrals.Count,
            Pending = referrals.Count(x => x.Status == ReferralRules.StatusPending),
            Converted = rewarded.Count,
            Rewarded = rewarded.Count,
            Rejected = referrals.Count(x => x.Status == ReferralRules.StatusRejected),
            TotalRewardSpiritStones = rewarded.Sum(x => x.RewardSpiritStones),
            TopReferrers = top.Select(x => new ReferralTopReferrerDto
            {
                ReferrerName = names.GetValueOrDefault(x.UserId),
                ConvertedCount = x.ConvertedCount,
                TotalRewardSpiritStones = x.TotalReward
            }).ToList()
        };
    }

    /// <summary>Tên người giới thiệu: snapshot trên mã, thiếu thì hồ sơ học viên/phụ huynh/Identity.</summary>
    private async Task<Dictionary<Guid, string?>> ReferrerNamesAsync(IEnumerable<Guid> userIds)
    {
        var ids = userIds.Distinct().ToList();
        var result = new Dictionary<Guid, string?>();
        if (ids.Count == 0) return result;

        var codes = await Repo<ReferralCode>().GetListAsync(x => ids.Contains(x.UserId));
        foreach (var code in codes)
            if (!string.IsNullOrWhiteSpace(code.ReferrerName))
                result[code.UserId] = code.ReferrerName;

        var missing = ids.Where(id => !result.ContainsKey(id)).ToList();
        if (missing.Count > 0)
        {
            var students = await Repo<StudentProfile>().GetListAsync(
                x => x.UserId != null && missing.Contains(x.UserId.Value));
            foreach (var student in students)
                if (student.UserId.HasValue) result[student.UserId.Value] = student.FullName;
        }

        missing = ids.Where(id => !result.ContainsKey(id)).ToList();
        if (missing.Count > 0)
        {
            var parents = await Repo<ParentProfile>().GetListAsync(
                x => x.UserId != null && missing.Contains(x.UserId.Value));
            foreach (var parent in parents)
                if (parent.UserId.HasValue) result[parent.UserId.Value] = parent.FullName;
        }

        missing = ids.Where(id => !result.ContainsKey(id)).ToList();
        if (missing.Count > 0)
        {
            var users = await Repo<IdentityUser>().GetListAsync(x => missing.Contains(x.Id));
            foreach (var user in users)
            {
                var fullName = $"{user.Surname} {user.Name}".Trim();
                result[user.Id] = string.IsNullOrWhiteSpace(fullName) ? user.UserName : fullName;
            }
        }

        foreach (var id in ids) result.TryAdd(id, null);
        return result;
    }

    // ------------------------------------------------------------------ convert / reject

    public async Task<ConvertReferralResultDto> ConvertAsync(Guid id, ConvertReferralDto input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Leads.Edit);
        var referral = await Repo<Referral>().GetAsync(id);

        if (referral.Status == ReferralRules.StatusRewarded)
        {
            // Idempotent tuyệt đối: không thưởng lần hai.
            return new ConvertReferralResultDto
            {
                Id = referral.Id,
                Status = referral.Status,
                RewardSpiritStones = referral.RewardSpiritStones,
                AlreadyRewarded = true
            };
        }
        if (referral.Status != ReferralRules.StatusPending)
            throw new BusinessException(EnglishCenterErrorCodes.ReferralNotPending);

        // Cap chống gian lận theo tháng giờ VN, kiểm tra trước mọi thay đổi.
        var (monthStartUtc, monthEndUtc) = ReferralRules.MonthWindowUtc(VietnamTime.ToVietnam(NowUtc));
        var rewardedThisMonth = await Repo<Referral>().CountAsync(x =>
            x.ReferrerUserId == referral.ReferrerUserId
            && x.Status == ReferralRules.StatusRewarded
            && x.ConvertedTime >= monthStartUtc
            && x.ConvertedTime < monthEndUtc);
        if (!ReferralRules.IsWithinMonthlyCap(rewardedThisMonth))
            throw new BusinessException(EnglishCenterErrorCodes.ReferralMonthlyCapExceeded)
                .WithData("Max", ReferralRules.MaxRewardsPerMonth);

        var names = await ReferrerNamesAsync([referral.ReferrerUserId]);
        var engine = LazyServiceProvider.LazyGetRequiredService<LearnerEngine>();
        var profile = await engine.GetOrCreateProfileAsync(
            referral.ReferrerUserId, names.GetValueOrDefault(referral.ReferrerUserId));
        profile.SpiritStones += ReferralRules.RewardPerConversion;
        await Repo<LearnerProfile>().UpdateAsync(profile, autoSave: true);

        referral.Status = ReferralRules.StatusRewarded;
        referral.RewardSpiritStones = ReferralRules.RewardPerConversion;
        referral.ConvertedTime = NowUtc;
        referral.ConvertedByUserId = CurrentUser.Id;
        if (!string.IsNullOrWhiteSpace(input.Note))
        {
            var convertNote = input.Note.Trim();
            if (convertNote.Length > 1000) convertNote = convertNote[..1000];
            referral.Note = string.IsNullOrWhiteSpace(referral.Note)
                ? convertNote
                : referral.Note + "\n" + convertNote;
        }
        await Repo<Referral>().UpdateAsync(referral, autoSave: true);

        // Lead đã nhập học: chuyển Stage Enrolled (kể cả khi từng Lost — nhân
        // viên convert là xác nhận thủ công) và ghi nhật ký vào Note.
        if (referral.LeadId.HasValue)
        {
            var lead = await Repo<Lead>().FindAsync(referral.LeadId.Value);
            if (lead != null)
            {
                lead.Stage = "Enrolled";
                lead.Note = LeadRules.AppendContactNote(lead.Note, "Giới thiệu",
                    $"Đã nhập học qua mã {referral.Code}, thưởng {ReferralRules.RewardPerConversion} linh thạch cho người giới thiệu.",
                    VietnamTime.ToVietnam(NowUtc));
                await Repo<Lead>().UpdateAsync(lead, autoSave: true);
            }
        }

        return new ConvertReferralResultDto
        {
            Id = referral.Id,
            Status = referral.Status,
            RewardSpiritStones = referral.RewardSpiritStones,
            AlreadyRewarded = false
        };
    }

    public async Task<RejectReferralResultDto> RejectAsync(Guid id, RejectReferralDto input)
    {
        await EnsurePermissionAsync(EnglishCenterPermissions.Leads.Edit);
        var referral = await Repo<Referral>().GetAsync(id);

        if (referral.Status == ReferralRules.StatusRewarded)
            throw new BusinessException(EnglishCenterErrorCodes.ReferralAlreadyRewarded);
        if (referral.Status == ReferralRules.StatusRejected)
            return new RejectReferralResultDto { Id = referral.Id, Status = referral.Status };

        var reason = input.Reason?.Trim() ?? string.Empty;
        if (reason.Length == 0)
            throw Invalid("Vui lòng nhập lý do từ chối lượt giới thiệu này.");
        if (reason.Length > 1000) reason = reason[..1000];

        referral.Status = ReferralRules.StatusRejected;
        referral.RejectReason = reason;
        await Repo<Referral>().UpdateAsync(referral, autoSave: true);

        return new RejectReferralResultDto { Id = referral.Id, Status = referral.Status };
    }
}
