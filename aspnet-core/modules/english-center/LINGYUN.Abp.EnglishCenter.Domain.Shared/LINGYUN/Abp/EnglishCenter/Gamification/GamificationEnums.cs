namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>5 trò chơi hằng ngày / luyện nhanh.</summary>
public enum GameType
{
    DailyListening = 1,
    SentenceBuilder = 2,
    WordMatch = 3,
    VocabChallenge = 4,
    GrammarBattle = 5
}

/// <summary>4 loại thành tựu.</summary>
public enum AchievementType
{
    /// <summary>Học tập: số câu đúng / chương hoàn thành</summary>
    Learning = 1,
    /// <summary>Chăm chỉ: chuỗi điểm danh liên tiếp</summary>
    Streak = 2,
    /// <summary>Sưu tầm: thú cưng / vật phẩm sở hữu</summary>
    Collection = 3,
    /// <summary>Xã hội: trận đấu bạn bè / nhóm gia đình</summary>
    Social = 4
}

public enum ShopItemType
{
    AvatarFrame = 1,
    Title = 2,
    HeartRefill = 3,
    PetFood = 4,
    StreakFreeze = 5
}

public enum BattleStatus
{
    WaitingForOpponent = 1,
    Active = 2,
    Completed = 3,
    Expired = 4,
    Cancelled = 5
}

/// <summary>Hội viên cá nhân / gia đình (quyền lợi game hoá).</summary>
public enum MembershipType
{
    Personal = 1,
    Family = 2
}

public enum FamilyMemberRole
{
    Owner = 1,
    Parent = 2,
    Child = 3,
    Member = 4
}

public enum FriendshipStatus
{
    Pending = 1,
    Accepted = 2
}

public static class GamificationErrorCodes
{
    public const string OutOfHearts = "EnglishCenter:OutOfHearts";
    public const string RewardedVideoDisabled = "EnglishCenter:RewardedVideoDisabled";
    public const string NotEnoughSpiritStones = "EnglishCenter:NotEnoughSpiritStones";
    public const string AlreadyCheckedIn = "EnglishCenter:AlreadyCheckedIn";
    public const string BattleNotFoundOrExpired = "EnglishCenter:BattleNotFoundOrExpired";
    public const string BattleAlreadyJoined = "EnglishCenter:BattleAlreadyJoined";
    public const string WrongAnswerBookFull = "EnglishCenter:WrongAnswerBookFull";
    public const string AttemptAlreadyCompleted = "EnglishCenter:AttemptAlreadyCompleted";
    public const string AttemptNotOwned = "EnglishCenter:AttemptNotOwned";
    public const string QuestionNotInAttempt = "EnglishCenter:QuestionNotInAttempt";
}
