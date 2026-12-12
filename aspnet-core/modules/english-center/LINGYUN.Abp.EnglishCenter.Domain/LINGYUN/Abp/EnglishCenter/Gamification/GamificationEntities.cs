using Volo.Abp.Data;
using Volo.Abp.Domain.Entities.Auditing;
using Volo.Abp.MultiTenancy;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>Cấu hình game hoá (1 dòng/tenant, seed mặc định; admin sửa qua gamification/config).</summary>
public class GamificationConfig : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public int MaxHearts { get; set; } = 5;
    /// <summary>Số phút hồi 1 tim.</summary>
    public int HeartRefillMinutes { get; set; } = 30;
    /// <summary>Tim bổ sung mỗi ngày (cộng 1 lần/ngày khi mở profile).</summary>
    public int DailyFreeHearts { get; set; } = 5;
    /// <summary>Video thưởng: tắt khi chưa cấu hình ad provider.</summary>
    public bool RewardedVideoEnabled { get; set; }
    public int RewardedVideoHearts { get; set; } = 1;
    public int SpiritStonesPerCorrectAnswer { get; set; } = 2;
    public int SpiritStonesPerStar { get; set; } = 5;
    public int CheckInRewardSpiritStones { get; set; } = 10;
    public int MakeupCheckInCostSpiritStones { get; set; } = 50;
    public int PetFeedCostSpiritStones { get; set; } = 10;
    /// <summary>Sức chứa sổ câu sai: miễn phí / hội viên.</summary>
    public int WrongAnswerCapacityFree { get; set; } = 100;
    public int WrongAnswerCapacityPremium { get; set; } = 1000;
    public int BattleInviteExpireMinutes { get; set; } = 30;
    public int BattleQuestionCount { get; set; } = 5;
    public int GameQuestionCount { get; set; } = 5;

    protected GamificationConfig() { ExtraProperties = new ExtraPropertyDictionary(); }
    public GamificationConfig(Guid id) : base(id) { ExtraProperties = new ExtraPropertyDictionary(); }
}

/// <summary>Hồ sơ game hoá của học viên: tim, sao, cấp bậc, linh thạch, streak, trang bị.</summary>
public class LearnerProfile : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public int Hearts { get; set; } = 5;
    /// <summary>Mốc bắt đầu tính hồi tim theo thời gian.</summary>
    public DateTime LastHeartRegenAt { get; set; }
    /// <summary>Ngày (giờ VN, yyyy-MM-dd) đã nhận tim bổ sung hằng ngày.</summary>
    public string? LastDailyHeartGrantDate { get; set; }
    public int TotalStars { get; set; }
    public int SpiritStones { get; set; }
    public int ExperiencePoints { get; set; }
    /// <summary>Cấp bậc 1-12 (cache từ LevelDefinition theo TotalStars).</summary>
    public int Level { get; set; } = 1;
    public int CurrentStreak { get; set; }
    public int LongestStreak { get; set; }
    public string? LastCheckInDate { get; set; }
    public Guid? EquippedAvatarFrameItemId { get; set; }
    public Guid? EquippedTitleItemId { get; set; }
    public Guid? ActivePetId { get; set; }

    protected LearnerProfile() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LearnerProfile(Guid id, Guid userId, DateTime now) : base(id)
    {
        UserId = userId; LastHeartRegenAt = now;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>12 cấp bậc theo tổng sao.</summary>
public class LevelDefinition : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public int Level { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public int RequiredStars { get; set; }
    public string? Icon { get; set; }

    protected LevelDefinition() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LevelDefinition(Guid id, int level, string nameVi, string nameEn, int requiredStars)
        : base(id)
    {
        Level = level; NameVi = nameVi; NameEn = nameEn; RequiredStars = requiredStars;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class PetDefinition : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string Code { get; set; } = default!;
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? DescriptionEn { get; set; }
    public string? Icon { get; set; }
    public int PriceSpiritStones { get; set; }

    protected PetDefinition() { ExtraProperties = new ExtraPropertyDictionary(); }

    public PetDefinition(Guid id, string code, string nameVi, string nameEn, int price)
        : base(id)
    {
        Code = code; NameVi = nameVi; NameEn = nameEn; PriceSpiritStones = price;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Thú cưng của học viên: cho ăn tăng thân mật, thân mật quyết định cấp thú.</summary>
public class UserPet : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid PetDefinitionId { get; set; }
    public string? Nickname { get; set; }
    public int Intimacy { get; set; }
    public int FeedCount { get; set; }
    public DateTime? LastFedAt { get; set; }

    /// <summary>Cấp thú cưng suy từ thân mật (100 điểm/cấp).</summary>
    public int PetLevel => Intimacy / 100 + 1;

    protected UserPet() { ExtraProperties = new ExtraPropertyDictionary(); }

    public UserPet(Guid id, Guid userId, Guid petDefinitionId) : base(id)
    {
        UserId = userId; PetDefinitionId = petDefinitionId;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Vật phẩm shop: khung avatar, danh hiệu, hồi tim, thức ăn thú, đóng băng streak.</summary>
public class ShopItem : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string Code { get; set; } = default!;
    public ShopItemType Type { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? Icon { get; set; }
    /// <summary>CSS gradient/màu cho khung avatar, text danh hiệu... tuỳ loại.</summary>
    public string? StyleValue { get; set; }
    public int PriceSpiritStones { get; set; }
    /// <summary>Giá trị hiệu ứng: số tim hồi / số thức ăn / số ngày đóng băng.</summary>
    public int EffectValue { get; set; } = 1;
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }

    protected ShopItem() { ExtraProperties = new ExtraPropertyDictionary(); }

    public ShopItem(Guid id, string code, ShopItemType type, string nameVi, string nameEn, int price)
        : base(id)
    {
        Code = code; Type = type; NameVi = nameVi; NameEn = nameEn; PriceSpiritStones = price;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class UserInventoryItem : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid ShopItemId { get; set; }
    public int Quantity { get; set; } = 1;
    public DateTime AcquiredAt { get; set; }

    protected UserInventoryItem() { ExtraProperties = new ExtraPropertyDictionary(); }

    public UserInventoryItem(Guid id, Guid userId, Guid shopItemId, DateTime now) : base(id)
    {
        UserId = userId; ShopItemId = shopItemId; AcquiredAt = now;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class AchievementDefinition : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string Code { get; set; } = default!;
    public AchievementType Type { get; set; }
    public string NameVi { get; set; } = default!;
    public string NameEn { get; set; } = default!;
    public string? DescriptionVi { get; set; }
    public string? DescriptionEn { get; set; }
    public string? Icon { get; set; }
    /// <summary>Ngưỡng đạt: câu đúng / ngày streak / vật phẩm / trận thắng tuỳ loại (xem evaluator).</summary>
    public int TargetValue { get; set; }
    public int RewardSpiritStones { get; set; }
    public int SortOrder { get; set; }

    protected AchievementDefinition() { ExtraProperties = new ExtraPropertyDictionary(); }

    public AchievementDefinition(Guid id, string code, AchievementType type, string nameVi, string nameEn, int target)
        : base(id)
    {
        Code = code; Type = type; NameVi = nameVi; NameEn = nameEn; TargetValue = target;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class UserAchievement : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid AchievementDefinitionId { get; set; }
    public int Progress { get; set; }
    public bool IsUnlocked { get; set; }
    public DateTime? UnlockedAt { get; set; }

    protected UserAchievement() { ExtraProperties = new ExtraPropertyDictionary(); }

    public UserAchievement(Guid id, Guid userId, Guid achievementDefinitionId) : base(id)
    {
        UserId = userId; AchievementDefinitionId = achievementDefinitionId;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Điểm danh hằng ngày (Date = yyyy-MM-dd giờ VN). IsMakeup = điểm danh bù.</summary>
public class DailyCheckIn : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public string Date { get; set; } = default!;
    public bool IsMakeup { get; set; }
    public int SpiritStonesReward { get; set; }
    public int StreakDayNumber { get; set; }

    protected DailyCheckIn() { ExtraProperties = new ExtraPropertyDictionary(); }

    public DailyCheckIn(Guid id, Guid userId, string date) : base(id)
    {
        UserId = userId; Date = date;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Thử thách hằng ngày (sinh tự động theo ngày nếu chưa có).</summary>
public class DailyChallenge : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string Date { get; set; } = default!;
    public GameType GameType { get; set; }
    public string TitleVi { get; set; } = default!;
    public string TitleEn { get; set; } = default!;
    /// <summary>Số câu đúng cần đạt trong ngày.</summary>
    public int TargetCorrectCount { get; set; } = 10;
    public int RewardSpiritStones { get; set; } = 30;

    protected DailyChallenge() { ExtraProperties = new ExtraPropertyDictionary(); }

    public DailyChallenge(Guid id, string date, GameType gameType) : base(id)
    {
        Date = date; GameType = gameType;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class UserDailyChallengeProgress : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid DailyChallengeId { get; set; }
    public int CorrectCount { get; set; }
    public bool IsCompleted { get; set; }
    public bool IsRewardClaimed { get; set; }

    protected UserDailyChallengeProgress() { ExtraProperties = new ExtraPropertyDictionary(); }

    public UserDailyChallengeProgress(Guid id, Guid userId, Guid dailyChallengeId) : base(id)
    {
        UserId = userId; DailyChallengeId = dailyChallengeId;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Trận đấu bạn bè bằng mã mời giới hạn thời gian.</summary>
public class Battle : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string InviteCode { get; set; } = default!;
    public Guid CreatorUserId { get; set; }
    public Guid? OpponentUserId { get; set; }
    public GameType GameType { get; set; }
    public BattleStatus Status { get; set; } = BattleStatus.WaitingForOpponent;
    public string QuestionIdsJson { get; set; } = "[]";
    public Guid? CreatorAttemptId { get; set; }
    public Guid? OpponentAttemptId { get; set; }
    public int? CreatorScore { get; set; }
    public int? OpponentScore { get; set; }
    public Guid? WinnerUserId { get; set; }
    public DateTime ExpiresAt { get; set; }

    protected Battle() { ExtraProperties = new ExtraPropertyDictionary(); }

    public Battle(Guid id, string inviteCode, Guid creatorUserId, GameType gameType, DateTime expiresAt)
        : base(id)
    {
        InviteCode = inviteCode; CreatorUserId = creatorUserId; GameType = gameType; ExpiresAt = expiresAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class LearnerFriendship : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public Guid FriendUserId { get; set; }
    public FriendshipStatus Status { get; set; } = FriendshipStatus.Pending;

    protected LearnerFriendship() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LearnerFriendship(Guid id, Guid userId, Guid friendUserId) : base(id)
    {
        UserId = userId; FriendUserId = friendUserId;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>Nhóm gia đình: chia sẻ hội viên gia đình + báo cáo tiến độ con.</summary>
public class FamilyGroup : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public string Name { get; set; } = default!;
    public Guid OwnerUserId { get; set; }
    public string InviteCode { get; set; } = default!;

    protected FamilyGroup() { ExtraProperties = new ExtraPropertyDictionary(); }

    public FamilyGroup(Guid id, string name, Guid ownerUserId, string inviteCode) : base(id)
    {
        Name = name; OwnerUserId = ownerUserId; InviteCode = inviteCode;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

public class FamilyMember : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid FamilyGroupId { get; set; }
    public Guid UserId { get; set; }
    public FamilyMemberRole Role { get; set; } = FamilyMemberRole.Member;
    public DateTime JoinedAt { get; set; }

    protected FamilyMember() { ExtraProperties = new ExtraPropertyDictionary(); }

    public FamilyMember(Guid id, Guid familyGroupId, Guid userId, FamilyMemberRole role, DateTime joinedAt)
        : base(id)
    {
        FamilyGroupId = familyGroupId; UserId = userId; Role = role; JoinedAt = joinedAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}

/// <summary>
/// Quyền lợi hội viên game hoá (cá nhân/gia đình): tim vô hạn, không quảng cáo,
/// sức chứa sổ sai lớn. Việc mua/thanh toán thuộc module memberships/payment của backend core;
/// core kích hoạt bằng cách tạo bản ghi này (hoặc gọi endpoint gamification/membership/activate
/// dành cho admin sau khi thanh toán thành công).
/// </summary>
public class LearnerMembership : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    public MembershipType Type { get; set; }
    /// <summary>Khi Type=Family: nhóm gia đình được chia sẻ quyền lợi.</summary>
    public Guid? FamilyGroupId { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    /// <summary>Mã đơn hàng/thanh toán phía core (nếu có).</summary>
    public string? SourceOrderId { get; set; }

    protected LearnerMembership() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LearnerMembership(Guid id, Guid userId, MembershipType type, DateTime startsAt, DateTime endsAt)
        : base(id)
    {
        UserId = userId; Type = type; StartsAt = startsAt; EndsAt = endsAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }

    public bool IsCurrentlyActive(DateTime now) => IsActive && StartsAt <= now && EndsAt >= now;
}

/// <summary>
/// Tham gia league tuần (B13, opt-in): mốc XP lúc tham gia của tuần bắt đầu
/// thứ Hai (giờ VN, yyyy-MM-dd). XP tuần = LearnerProfile.ExperiencePoints
/// - BaselineXp. Mỗi user tối đa 1 dòng/tuần (unique UserId+WeekStartDate);
/// opt-out xoá dòng của tuần hiện tại.
/// </summary>
public class LeagueEntry : AuditedAggregateRoot<Guid>, IMultiTenant
{
    public Guid? TenantId { get; set; }
    public Guid UserId { get; set; }
    /// <summary>Thứ Hai của tuần (giờ VN, yyyy-MM-dd).</summary>
    public string WeekStartDate { get; set; } = default!;
    /// <summary>ExperiencePoints tại thời điểm opt-in.</summary>
    public int BaselineXp { get; set; }
    public DateTime OptedInAt { get; set; }

    protected LeagueEntry() { ExtraProperties = new ExtraPropertyDictionary(); }

    public LeagueEntry(Guid id, Guid userId, string weekStartDate, int baselineXp, DateTime optedInAt)
        : base(id)
    {
        UserId = userId; WeekStartDate = weekStartDate;
        BaselineXp = baselineXp; OptedInAt = optedInAt;
        ExtraProperties = new ExtraPropertyDictionary();
    }
}
