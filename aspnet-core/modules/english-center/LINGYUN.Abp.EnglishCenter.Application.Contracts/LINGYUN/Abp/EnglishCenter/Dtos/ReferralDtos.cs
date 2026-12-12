using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Giới thiệu bạn bè (B14). Status: Pending | Rewarded | Rejected
/// (Converted gộp vào Rewarded; convertedCount = rewardedCount).
/// Mọi mốc thời gian là UTC như phần còn lại của module.
/// </summary>
public class ReferralMeDto
{
    public string Code { get; set; } = string.Empty;
    public string ShareTextVi { get; set; } = string.Empty;
    public string ShareTextEn { get; set; } = string.Empty;
    /// <summary>Linh thạch thưởng mỗi lượt bạn bè nhập học thành công.</summary>
    public int RewardPerConversion { get; set; }
    public int TotalReferred { get; set; }
    public int PendingCount { get; set; }
    public int ConvertedCount { get; set; }
    public int RewardedCount { get; set; }
    public int TotalRewardSpiritStones { get; set; }
    /// <summary>Mới nhất trước; tên bạn bè đã che một phần.</summary>
    public List<ReferralMineItemDto> Referrals { get; set; } = [];
}

public class ReferralMineItemDto
{
    public Guid Id { get; set; }
    public string ReferredNameMasked { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int RewardSpiritStones { get; set; }
    public DateTime CreationTime { get; set; }
    public DateTime? ConvertedTime { get; set; }
}

public class ApplyReferralDto
{
    public string Code { get; set; } = string.Empty;
    public string ReferredName { get; set; } = string.Empty;
    public string ReferredPhone { get; set; } = string.Empty;
    public string? Note { get; set; }
}

public class ApplyReferralResultDto
{
    public Guid Id { get; set; }
    public string Status { get; set; } = string.Empty;
    /// <summary>true khi SĐT đã có referral Pending/Rewarded — không tạo trùng.</summary>
    public bool AlreadyExisted { get; set; }
    public Guid? LeadId { get; set; }
}

public class ReferralAdminListInput : PagedResultRequestDto
{
    /// <summary>Pending | Rewarded | Rejected; rỗng = tất cả.</summary>
    public string? Status { get; set; }
}

public class ReferralAdminItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string? ReferrerName { get; set; }
    public string ReferredName { get; set; } = string.Empty;
    public string ReferredPhoneMasked { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int RewardSpiritStones { get; set; }
    public DateTime CreationTime { get; set; }
    public DateTime? ConvertedTime { get; set; }
    public Guid? LeadId { get; set; }
}

public class ReferralStatsDto
{
    public int Total { get; set; }
    public int Pending { get; set; }
    public int Converted { get; set; }
    public int Rewarded { get; set; }
    public int Rejected { get; set; }
    public int TotalRewardSpiritStones { get; set; }
    /// <summary>Top 10 người giới thiệu theo số lượt Rewarded.</summary>
    public List<ReferralTopReferrerDto> TopReferrers { get; set; } = [];
}

public class ReferralTopReferrerDto
{
    public string? ReferrerName { get; set; }
    public int ConvertedCount { get; set; }
    public int TotalRewardSpiritStones { get; set; }
}

public class ConvertReferralDto
{
    public string? Note { get; set; }
}

public class ConvertReferralResultDto
{
    public Guid Id { get; set; }
    public string Status { get; set; } = string.Empty;
    public int RewardSpiritStones { get; set; }
    /// <summary>true khi đã Rewarded trước đó — không thưởng lần hai.</summary>
    public bool AlreadyRewarded { get; set; }
}

public class RejectReferralDto
{
    public string Reason { get; set; } = string.Empty;
}

public class RejectReferralResultDto
{
    public Guid Id { get; set; }
    public string Status { get; set; } = string.Empty;
}
