using System;
using System.Collections.Generic;
using LINGYUN.Abp.EnglishCenter.Learning;
using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

public class MembershipBenefitsDto
{
    public bool IsPremium { get; set; }
    public MembershipType? Type { get; set; }
    public bool UnlimitedHearts { get; set; }
    public bool NoAds { get; set; }
    public int WrongAnswerCapacity { get; set; }
    public DateTime? EndsAt { get; set; }
    /// <summary>true nếu quyền lợi đến từ hội viên gia đình của thành viên khác trong nhóm.</summary>
    public bool IsSharedFromFamily { get; set; }
}

public class PetDto
{
    public Guid Id { get; set; }
    public Guid PetDefinitionId { get; set; }
    public string Code { get; set; } = default!;
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? Icon { get; set; }
    public string? Nickname { get; set; }
    public int Intimacy { get; set; }
    public int PetLevel { get; set; }
    public int FeedCount { get; set; }
    public DateTime? LastFedAt { get; set; }
    public bool IsActive { get; set; }
}

public class PetDefinitionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = default!;
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? Icon { get; set; }
    public int PriceSpiritStones { get; set; }
    public bool IsOwned { get; set; }
}

public class GamificationProfileDto
{
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public int Hearts { get; set; }
    public int MaxHearts { get; set; }
    public bool UnlimitedHearts { get; set; }
    /// <summary>Giây còn lại tới tim hồi tiếp theo (null nếu đầy/vô hạn).</summary>
    public int? SecondsToNextHeart { get; set; }
    public bool RewardedVideoEnabled { get; set; }
    public int TotalStars { get; set; }
    public int SpiritStones { get; set; }
    public int ExperiencePoints { get; set; }
    public int Level { get; set; }
    public string? LevelNameVi { get; set; }
    public string? LevelNameEn { get; set; }
    public int? NextLevelRequiredStars { get; set; }
    public int CurrentStreak { get; set; }
    public int LongestStreak { get; set; }
    public bool CheckedInToday { get; set; }
    public PetDto? ActivePet { get; set; }
    public string? EquippedAvatarFrameStyle { get; set; }
    public string? EquippedTitleVi { get; set; }
    public string? EquippedTitleEn { get; set; }
    public MembershipBenefitsDto Membership { get; set; } = new MembershipBenefitsDto();
    public int WrongAnswersDue { get; set; }
}

public class CheckInInputDto
{
    /// <summary>Ngày bù (yyyy-MM-dd, trong 7 ngày qua). Null = điểm danh hôm nay.</summary>
    public string? MakeupDate { get; set; }
}

public class CheckInResultDto
{
    public string Date { get; set; } = default!;
    public bool IsMakeup { get; set; }
    public int SpiritStonesReward { get; set; }
    public int CurrentStreak { get; set; }
    public int LongestStreak { get; set; }
    public List<string> UnlockedAchievementCodes { get; set; } = new List<string>();
}

public class FeedPetInputDto
{
    public Guid? UserPetId { get; set; }
}

public class AdoptPetInputDto
{
    public Guid PetDefinitionId { get; set; }
    public string? Nickname { get; set; }
}

public class ShopItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = default!;
    public ShopItemType Type { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? Icon { get; set; }
    public string? StyleValue { get; set; }
    public int PriceSpiritStones { get; set; }
    public int EffectValue { get; set; }
    public int OwnedQuantity { get; set; }
    public bool IsEquipped { get; set; }
}

public class RedeemShopItemInputDto
{
    public Guid ShopItemId { get; set; }
}

public class AchievementDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = default!;
    public AchievementType Type { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? Icon { get; set; }
    public int TargetValue { get; set; }
    public int Progress { get; set; }
    public bool IsUnlocked { get; set; }
    public DateTime? UnlockedAt { get; set; }
    public int RewardSpiritStones { get; set; }
}

public class DailyChallengeDto
{
    public Guid Id { get; set; }
    public string Date { get; set; } = default!;
    public GameType GameType { get; set; }
    public string TitleVi { get; set; } = default!;
    public string TitleEn { get; set; } = default!;
    public int TargetCorrectCount { get; set; }
    public int CorrectCount { get; set; }
    public bool IsCompleted { get; set; }
    public bool IsRewardClaimed { get; set; }
    public int RewardSpiritStones { get; set; }
}

public class LevelDefinitionDto
{
    public int Level { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public int RequiredStars { get; set; }
    public string? Icon { get; set; }
    public bool IsReached { get; set; }
}

public class GamificationConfigDto
{
    public int MaxHearts { get; set; }
    public int HeartRefillMinutes { get; set; }
    public int DailyFreeHearts { get; set; }
    public bool RewardedVideoEnabled { get; set; }
    public int RewardedVideoHearts { get; set; }
    public int SpiritStonesPerCorrectAnswer { get; set; }
    public int SpiritStonesPerStar { get; set; }
    public int CheckInRewardSpiritStones { get; set; }
    public int MakeupCheckInCostSpiritStones { get; set; }
    public int PetFeedCostSpiritStones { get; set; }
    public int WrongAnswerCapacityFree { get; set; }
    public int WrongAnswerCapacityPremium { get; set; }
    public int BattleInviteExpireMinutes { get; set; }
    public int BattleQuestionCount { get; set; }
    public int GameQuestionCount { get; set; }
}

public class ActivateMembershipInputDto
{
    public Guid UserId { get; set; }
    public MembershipType Type { get; set; }
    public Guid? FamilyGroupId { get; set; }
    public int DurationDays { get; set; } = 30;
    public string? SourceOrderId { get; set; }
}

// ---------- Games / Battles / Leaderboards ----------

public class StartGameInputDto
{
    public int? QuestionCount { get; set; }
}

public class CreateBattleInputDto
{
    public GameType GameType { get; set; } = GameType.VocabChallenge;
}

public class JoinBattleInputDto
{
    public string InviteCode { get; set; } = default!;
}

public class BattleDto
{
    public Guid Id { get; set; }
    public string InviteCode { get; set; } = default!;
    public Guid CreatorUserId { get; set; }
    public string? CreatorDisplayName { get; set; }
    public Guid? OpponentUserId { get; set; }
    public string? OpponentDisplayName { get; set; }
    public GameType GameType { get; set; }
    public BattleStatus Status { get; set; }
    public int? CreatorScore { get; set; }
    public int? OpponentScore { get; set; }
    public Guid? WinnerUserId { get; set; }
    public DateTime ExpiresAt { get; set; }
    /// <summary>true khi POST battles/challenge trả trận Waiting/Active đã tồn tại giữa 2 người (không tạo mới).</summary>
    public bool AlreadyExisted { get; set; }
    /// <summary>Attempt của người gọi để nộp qua learning/attempts (null nếu không phải người chơi).</summary>
    public Guid? MyAttemptId { get; set; }
    public List<PlayQuestionDto> Questions { get; set; } = new List<PlayQuestionDto>();
}

public class LeaderboardEntryDto
{
    public int Rank { get; set; }
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public int TotalStars { get; set; }
    public int Level { get; set; }
    public int CurrentStreak { get; set; }
    public int TotalCheckInDays { get; set; }
    public int BattleWins { get; set; }
    public bool IsCurrentUser { get; set; }
}

public class GetLeaderboardInput : PagedResultRequestDto
{
    /// <summary>stars | days | friends</summary>
    public string Type { get; set; } = "stars";
}

public class FriendDto
{
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public FriendshipStatus Status { get; set; }
    public bool IsIncomingRequest { get; set; }
    public int TotalStars { get; set; }
    public int Level { get; set; }
}

public class AddFriendInputDto
{
    public Guid FriendUserId { get; set; }
}

// ---------- Family groups ----------

public class FamilyGroupDto : AuditedEntityDto<Guid>
{
    public string Name { get; set; } = default!;
    public Guid OwnerUserId { get; set; }
    public string InviteCode { get; set; } = default!;
    public List<FamilyMemberDto> Members { get; set; } = new List<FamilyMemberDto>();
}

public class FamilyMemberDto
{
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public FamilyMemberRole Role { get; set; }
    public DateTime JoinedAt { get; set; }
}

public class CreateUpdateFamilyGroupDto
{
    public string Name { get; set; } = default!;
}

public class InviteFamilyMemberInputDto
{
    public Guid UserId { get; set; }
    public FamilyMemberRole Role { get; set; } = FamilyMemberRole.Child;
}

public class JoinFamilyGroupInputDto
{
    public string InviteCode { get; set; } = default!;
    public FamilyMemberRole Role { get; set; } = FamilyMemberRole.Child;
}

public class FamilyChildReportDto
{
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public FamilyMemberRole Role { get; set; }
    public int TotalStars { get; set; }
    public int Level { get; set; }
    public int CurrentStreak { get; set; }
    public int QuestionsToday { get; set; }
    public int CorrectToday { get; set; }
    public int QuestionsThisWeek { get; set; }
    public bool CheckedInToday { get; set; }
    public string? WeakestSkillTag { get; set; }
    public DateTime? LastActiveAt { get; set; }
}

public class FamilyGroupReportDto
{
    public Guid FamilyGroupId { get; set; }
    public string Name { get; set; } = default!;
    public bool HasFamilyMembership { get; set; }
    public List<FamilyChildReportDto> Members { get; set; } = new List<FamilyChildReportDto>();
}

// ---------- League tuần + thách đấu bạn bè (B13) ----------

public class ChallengeBattleInputDto
{
    /// <summary>Bạn bè đã kết bạn (LearnerFriendship Accepted, 2 chiều) bị thách đấu.</summary>
    public Guid FriendUserId { get; set; }
    public GameType GameType { get; set; } = GameType.VocabChallenge;
}

public class LeagueEntryDto
{
    public int Rank { get; set; }
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    /// <summary>XP kiếm trong tuần = max(0, ExperiencePoints - BaselineXp).</summary>
    public int WeeklyXp { get; set; }
    public string Tier { get; set; } = "bronze";
    public string TierNameVi { get; set; } = "Đồng";
    public string TierNameEn { get; set; } = "Bronze";
    public bool IsMe { get; set; }
}

/// <summary>GET league/me. Chưa opt-in vẫn trả entries để xem trước, myRank=null, myWeeklyXp=0.</summary>
public class LeagueMeDto
{
    public bool OptedIn { get; set; }
    /// <summary>Thứ Hai của tuần hiện tại (giờ VN, yyyy-MM-dd).</summary>
    public string WeekStartDate { get; set; } = default!;
    /// <summary>Chủ Nhật của tuần hiện tại (yyyy-MM-dd).</summary>
    public string WeekEndDate { get; set; } = default!;
    /// <summary>bronze | silver | gold | platinum | diamond (theo myWeeklyXp).</summary>
    public string Tier { get; set; } = default!;
    public string TierNameVi { get; set; } = default!;
    public string TierNameEn { get; set; } = default!;
    public int? MyRank { get; set; }
    public int MyWeeklyXp { get; set; }
    public int TotalParticipants { get; set; }
    /// <summary>Số người đứng đầu được thăng hạng (5).</summary>
    public int PromotionCount { get; set; }
    /// <summary>Chỉ người opt-in tuần này, weeklyXp giảm dần, tối đa 30 dòng.</summary>
    public List<LeagueEntryDto> Entries { get; set; } = new List<LeagueEntryDto>();
}

public class LeagueOptInResultDto
{
    public bool OptedIn { get; set; } = true;
    /// <summary>true nếu đã opt-in từ trước (idempotent, không reset baseline).</summary>
    public bool AlreadyOptedIn { get; set; }
    public string WeekStartDate { get; set; } = default!;
    public string WeekEndDate { get; set; } = default!;
    public int BaselineXp { get; set; }
}

public class LeagueOptOutResultDto
{
    public bool OptedIn { get; set; }
    public string WeekStartDate { get; set; } = default!;
    public string WeekEndDate { get; set; } = default!;
}

/// <summary>GET league/admin/standings — entries đầy đủ (không cắt 30).</summary>
public class LeagueAdminStandingsDto
{
    public string WeekStartDate { get; set; } = default!;
    public string WeekEndDate { get; set; } = default!;
    public int TotalParticipants { get; set; }
    public int PromotionCount { get; set; }
    public List<LeagueEntryDto> Entries { get; set; } = new List<LeagueEntryDto>();
}
