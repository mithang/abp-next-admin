using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>Ánh xạ 5 trò chơi → loại câu hỏi lấy mẫu từ ngân hàng.</summary>
public static class GameQuestionTypes
{
    public static GameType Parse(string game) => game?.ToLowerInvariant() switch
    {
        "daily-listening" => GameType.DailyListening,
        "sentence-builder" => GameType.SentenceBuilder,
        "word-match" => GameType.WordMatch,
        "vocab-challenge" => GameType.VocabChallenge,
        "grammar-battle" => GameType.GrammarBattle,
        _ => throw new BusinessException("EnglishCenter:UnknownGame", $"Trò chơi không hợp lệ: {game}")
    };

    public static QuestionType[] For(GameType game) => game switch
    {
        GameType.DailyListening => new[] { QuestionType.ListeningComprehension },
        GameType.SentenceBuilder => new[] { QuestionType.SentenceBuilder },
        GameType.WordMatch => new[] { QuestionType.WordMeaningMatch, QuestionType.VocabularyChoice },
        GameType.VocabChallenge => new[] { QuestionType.VocabularyChoice, QuestionType.MeaningChoice },
        GameType.GrammarBattle => new[] { QuestionType.GrammarTense, QuestionType.DialogueCompletion },
        _ => new[] { QuestionType.VocabularyChoice }
    };
}

[Authorize(GamificationPermissions.Gamification.Play)]
public class GameAppService : ApplicationService, IGameAppService
{
    protected LearnerEngine Engine { get; }

    public GameAppService(LearnerEngine engine) => Engine = engine;

    /// <summary>Bắt đầu 1 trong 5 trò chơi; nộp bài qua POST learning/attempts.</summary>
    public virtual async Task<StartAttemptResultDto> StartGameAsync(string game, StartGameInputDto input)
    {
        var userId = CurrentUser.GetId();
        var gameType = GameQuestionTypes.Parse(game);
        var config = await Engine.GetOrCreateConfigAsync();
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);
        var benefits = await Engine.GetBenefitsAsync(userId);
        if (!benefits.UnlimitedHearts && profile.Hearts <= 0)
        {
            throw new BusinessException(GamificationErrorCodes.OutOfHearts,
                "Bạn đã hết tim. Hãy chờ tim hồi hoặc nâng cấp hội viên.");
        }

        var count = Math.Clamp(input.QuestionCount ?? config.GameQuestionCount, 1, 20);
        var questions = await Engine.SampleQuestionsAsync(GameQuestionTypes.For(gameType), count);
        if (questions.Count == 0)
        {
            throw new BusinessException("EnglishCenter:GameHasNoQuestions",
                "Ngân hàng câu hỏi chưa có câu cho trò chơi này.");
        }
        var attempt = await Engine.CreateAttemptAsync(
            userId, AttemptSource.Game, questions, gameType: gameType);
        return new StartAttemptResultDto
        {
            AttemptId = attempt.Id,
            Source = AttemptSource.Game,
            Questions = questions.Select(q => QuestionContentMapping.ToPlayQuestion(q)).ToList(),
            Hearts = benefits.UnlimitedHearts ? config.MaxHearts : profile.Hearts,
            UnlimitedHearts = benefits.UnlimitedHearts
        };
    }
}

[Authorize(GamificationPermissions.Gamification.Play)]
public class BattleAppService : ApplicationService, IBattleAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<Battle, Guid> BattleRepo { get; }
    protected IRepository<Question, Guid> QuestionRepo { get; }
    protected IRepository<LearnerFriendship, Guid> FriendshipRepo { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }

    public BattleAppService(
        LearnerEngine engine,
        IRepository<Battle, Guid> battleRepo,
        IRepository<Question, Guid> questionRepo,
        IRepository<LearnerFriendship, Guid> friendshipRepo,
        IRepository<LearnerProfile, Guid> profileRepo)
    {
        Engine = engine; BattleRepo = battleRepo; QuestionRepo = questionRepo;
        FriendshipRepo = friendshipRepo; ProfileRepo = profileRepo;
    }

    private Guid CurrentUserId => CurrentUser.GetId();

    /// <summary>Tạo trận đấu bạn bè, trả mã mời giới hạn thời gian.</summary>
    public virtual async Task<BattleDto> CreateBattleAsync(CreateBattleInputDto input)
    {
        var config = await Engine.GetOrCreateConfigAsync();
        var (battle, questions) = await CreateBattleInternalAsync(
            input.GameType, opponentUserId: null,
            Engine.Now.AddMinutes(config.BattleInviteExpireMinutes));
        return await ToBattleDtoAsync(battle, questions);
    }

    /// <summary>
    /// B13: thách đấu trực tiếp bạn bè đã Accepted (bất đồng bộ, hết hạn +48h).
    /// Đã có trận Waiting/Active giữa 2 người thì trả trận cũ + alreadyExisted.
    /// </summary>
    public virtual async Task<BattleDto> ChallengeFriendAsync(ChallengeBattleInputDto input)
    {
        var userId = CurrentUserId;
        if (input.FriendUserId == userId)
        {
            throw new BusinessException("EnglishCenter:CannotChallengeSelf",
                "Bạn không thể tự thách đấu chính mình.");
        }
        var isFriend = await FriendshipRepo.CountAsync(x =>
            x.Status == FriendshipStatus.Accepted
            && ((x.UserId == userId && x.FriendUserId == input.FriendUserId)
                || (x.UserId == input.FriendUserId && x.FriendUserId == userId))) > 0;
        if (!isFriend)
        {
            throw new BusinessException("EnglishCenter:ChallengeFriendOnly",
                "Chỉ thách đấu được bạn bè đã kết bạn. Hãy gửi lời mời kết bạn trước.");
        }

        var existing = (await BattleRepo.GetListAsync(x =>
                (x.Status == BattleStatus.WaitingForOpponent || x.Status == BattleStatus.Active)
                && ((x.CreatorUserId == userId && x.OpponentUserId == input.FriendUserId)
                    || (x.CreatorUserId == input.FriendUserId && x.OpponentUserId == userId))))
            .OrderByDescending(x => x.CreationTime).FirstOrDefault();
        if (existing != null)
        {
            if (existing.Status == BattleStatus.WaitingForOpponent && existing.ExpiresAt < Engine.Now)
            {
                existing.Status = BattleStatus.Expired;
                await BattleRepo.UpdateAsync(existing, autoSave: true);
            }
            else
            {
                var existingDto = await ToBattleDtoAsync(
                    existing, await LoadBattleQuestionsAsync(existing));
                existingDto.AlreadyExisted = true;
                return existingDto;
            }
        }

        var (battle, questions) = await CreateBattleInternalAsync(
            input.GameType, input.FriendUserId, Engine.Now.AddHours(48));
        return await ToBattleDtoAsync(battle, questions);
    }

    /// <summary>B13: lời thách đấu đang chờ mình chấp nhận (chưa hết hạn).</summary>
    public virtual async Task<List<BattleDto>> GetIncomingChallengesAsync()
    {
        var userId = CurrentUserId;
        var battles = (await BattleRepo.GetListAsync(x =>
                x.OpponentUserId == userId
                && x.Status == BattleStatus.WaitingForOpponent
                && x.ExpiresAt > Engine.Now))
            .OrderByDescending(x => x.CreationTime).ToList();
        var result = new List<BattleDto>();
        foreach (var battle in battles)
        {
            result.Add(await ToBattleDtoAsync(battle, await LoadBattleQuestionsAsync(battle)));
        }
        return result;
    }

    /// <summary>
    /// B13: opponent chấp nhận thách đấu — chuyển Active + tạo attempt như
    /// join bằng mã mời. Đã Active (bấm 2 lần) thì trả lại trận hiện tại.
    /// </summary>
    public virtual async Task<BattleDto> AcceptChallengeAsync(Guid id)
    {
        var userId = CurrentUserId;
        await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);
        var battle = await BattleRepo.FindAsync(id);
        if (battle == null)
        {
            throw new BusinessException(GamificationErrorCodes.BattleNotFoundOrExpired,
                "Lời thách đấu không tồn tại hoặc đã hết hạn.");
        }
        if (battle.OpponentUserId != userId)
        {
            throw new BusinessException("EnglishCenter:BattleNotYourChallenge",
                "Lời thách đấu này không dành cho bạn.");
        }
        if (battle.Status == BattleStatus.Active && battle.OpponentAttemptId != null)
        {
            return await ToBattleDtoAsync(battle, await LoadBattleQuestionsAsync(battle));
        }
        if (battle.Status != BattleStatus.WaitingForOpponent)
        {
            throw new BusinessException(GamificationErrorCodes.BattleNotFoundOrExpired,
                "Lời thách đấu đã kết thúc hoặc đã bị huỷ.");
        }
        if (battle.ExpiresAt < Engine.Now)
        {
            battle.Status = BattleStatus.Expired;
            await BattleRepo.UpdateAsync(battle, autoSave: true);
            throw new BusinessException(GamificationErrorCodes.BattleNotFoundOrExpired,
                "Lời thách đấu đã hết hạn (48 giờ). Hãy nhờ bạn thách đấu lại.");
        }

        var questions = await LoadBattleQuestionsAsync(battle);
        battle.Status = BattleStatus.Active;
        await BattleRepo.UpdateAsync(battle, autoSave: true);

        var attempt = await Engine.CreateAttemptAsync(
            userId, AttemptSource.Battle, questions, gameType: battle.GameType, battleId: battle.Id);
        battle.OpponentAttemptId = attempt.Id;
        await BattleRepo.UpdateAsync(battle, autoSave: true);

        return await ToBattleDtoAsync(battle, questions);
    }

    private async Task<(Battle Battle, List<Question> Questions)> CreateBattleInternalAsync(
        GameType gameType, Guid? opponentUserId, DateTime expiresAt)
    {
        var userId = CurrentUserId;
        var config = await Engine.GetOrCreateConfigAsync();
        await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);

        var questions = await Engine.SampleQuestionsAsync(
            GameQuestionTypes.For(gameType), config.BattleQuestionCount);
        if (questions.Count == 0)
        {
            throw new BusinessException("EnglishCenter:BattleHasNoQuestions",
                "Ngân hàng câu hỏi chưa đủ câu để tạo trận đấu.");
        }

        string code;
        do
        {
            code = GenerateInviteCode();
        } while (await BattleRepo.CountAsync(x => x.InviteCode == code
            && x.Status == BattleStatus.WaitingForOpponent) > 0);

        var battle = new Battle(GuidGenerator.Create(), code, userId, gameType, expiresAt)
        {
            TenantId = CurrentTenant.Id,
            OpponentUserId = opponentUserId,
            QuestionIdsJson = System.Text.Json.JsonSerializer.Serialize(
                questions.Select(x => x.Id).ToList())
        };
        await BattleRepo.InsertAsync(battle, autoSave: true);

        var attempt = await Engine.CreateAttemptAsync(
            userId, AttemptSource.Battle, questions, gameType: gameType, battleId: battle.Id);
        battle.CreatorAttemptId = attempt.Id;
        await BattleRepo.UpdateAsync(battle, autoSave: true);

        return (battle, questions);
    }

    public virtual async Task<BattleDto> JoinBattleAsync(JoinBattleInputDto input)
    {
        var userId = CurrentUserId;
        await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);
        var code = (input.InviteCode ?? string.Empty).Trim().ToUpperInvariant();
        var battle = await BattleRepo.FirstOrDefaultAsync(x => x.InviteCode == code
            && x.Status == BattleStatus.WaitingForOpponent);
        if (battle == null || battle.ExpiresAt < Engine.Now)
        {
            if (battle != null && battle.ExpiresAt < Engine.Now)
            {
                battle.Status = BattleStatus.Expired;
                await BattleRepo.UpdateAsync(battle, autoSave: true);
            }
            throw new BusinessException(GamificationErrorCodes.BattleNotFoundOrExpired,
                "Mã mời không tồn tại hoặc đã hết hạn.");
        }
        if (battle.CreatorUserId == userId)
        {
            throw new BusinessException(GamificationErrorCodes.BattleAlreadyJoined,
                "Bạn không thể tự đấu với chính mình.");
        }

        var questions = await LoadBattleQuestionsAsync(battle);
        battle.OpponentUserId = userId;
        battle.Status = BattleStatus.Active;
        await BattleRepo.UpdateAsync(battle, autoSave: true);

        var attempt = await Engine.CreateAttemptAsync(
            userId, AttemptSource.Battle, questions, gameType: battle.GameType, battleId: battle.Id);
        battle.OpponentAttemptId = attempt.Id;
        await BattleRepo.UpdateAsync(battle, autoSave: true);

        return await ToBattleDtoAsync(battle, questions);
    }

    public virtual async Task<BattleDto> GetBattleAsync(Guid id)
    {
        var battle = await BattleRepo.GetAsync(id);
        if (battle.Status == BattleStatus.WaitingForOpponent && battle.ExpiresAt < Engine.Now)
        {
            battle.Status = BattleStatus.Expired;
            await BattleRepo.UpdateAsync(battle, autoSave: true);
        }
        var questions = await LoadBattleQuestionsAsync(battle);
        return await ToBattleDtoAsync(battle, questions);
    }

    public virtual async Task<List<BattleDto>> GetMyBattlesAsync()
    {
        var userId = CurrentUserId;
        var battles = (await BattleRepo.GetListAsync(
                x => x.CreatorUserId == userId || x.OpponentUserId == userId))
            .OrderByDescending(x => x.CreationTime).Take(20).ToList();
        var result = new List<BattleDto>();
        foreach (var battle in battles)
        {
            result.Add(await ToBattleDtoAsync(battle, await LoadBattleQuestionsAsync(battle)));
        }
        return result;
    }

    public virtual async Task<PagedResultDto<LeaderboardEntryDto>> GetBattleLeaderboardAsync(
        PagedResultRequestDto input)
    {
        var battles = await BattleRepo.GetListAsync(x => x.WinnerUserId != null);
        var wins = battles.GroupBy(x => x.WinnerUserId!.Value)
            .Select(g => new { UserId = g.Key, Wins = g.Count() })
            .OrderByDescending(x => x.Wins).ToList();
        var page = wins.Skip(input.SkipCount).Take(input.MaxResultCount).ToList();
        var entries = new List<LeaderboardEntryDto>();
        for (var i = 0; i < page.Count; i++)
        {
            entries.Add(new LeaderboardEntryDto
            {
                Rank = input.SkipCount + i + 1,
                UserId = page[i].UserId,
                BattleWins = page[i].Wins,
                IsCurrentUser = page[i].UserId == CurrentUserId
            });
        }
        return new PagedResultDto<LeaderboardEntryDto>(wins.Count, entries);
    }

    private async Task<List<Question>> LoadBattleQuestionsAsync(Battle battle)
    {
        var ids = System.Text.Json.JsonSerializer.Deserialize<List<Guid>>(battle.QuestionIdsJson)
                  ?? new List<Guid>();
        var questions = await QuestionRepo.GetListAsync(x => ids.Contains(x.Id) && x.IsActive && x.ReviewStatus == QuestionReviewStatuses.Approved);
        return ids.Select(id => questions.FirstOrDefault(q => q.Id == id))
            .Where(q => q != null).Cast<Question>().ToList();
    }

    private async Task<BattleDto> ToBattleDtoAsync(Battle battle, List<Question> questions)
    {
        var userId = CurrentUserId;
        var isPlayer = battle.CreatorUserId == userId || battle.OpponentUserId == userId;
        var creatorProfile = await ProfileRepo.FirstOrDefaultAsync(
            x => x.UserId == battle.CreatorUserId);
        var opponentProfile = battle.OpponentUserId == null
            ? null
            : await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == battle.OpponentUserId);
        return new BattleDto
        {
            Id = battle.Id,
            InviteCode = battle.InviteCode,
            CreatorUserId = battle.CreatorUserId,
            CreatorDisplayName = creatorProfile?.DisplayName,
            OpponentUserId = battle.OpponentUserId,
            OpponentDisplayName = opponentProfile?.DisplayName,
            GameType = battle.GameType,
            Status = battle.Status,
            CreatorScore = battle.CreatorScore,
            OpponentScore = battle.OpponentScore,
            WinnerUserId = battle.WinnerUserId,
            ExpiresAt = battle.ExpiresAt,
            MyAttemptId = battle.CreatorUserId == userId ? battle.CreatorAttemptId
                : battle.OpponentUserId == userId ? battle.OpponentAttemptId
                : null,
            Questions = isPlayer
                ? questions.Select(q => QuestionContentMapping.ToPlayQuestion(q)).ToList()
                : new List<PlayQuestionDto>()
        };
    }

    private static string GenerateInviteCode()
    {
        const string chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        return new string(Enumerable.Range(0, 6)
            .Select(_ => chars[Random.Shared.Next(chars.Length)]).ToArray());
    }
}

[Authorize(GamificationPermissions.Gamification.Play)]
public class LeaderboardAppService : ApplicationService, ILeaderboardAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }
    protected IRepository<DailyCheckIn, Guid> CheckInRepo { get; }
    protected IRepository<LearnerFriendship, Guid> FriendshipRepo { get; }
    protected IRepository<Battle, Guid> BattleRepo { get; }

    public LeaderboardAppService(
        LearnerEngine engine,
        IRepository<LearnerProfile, Guid> profileRepo,
        IRepository<DailyCheckIn, Guid> checkInRepo,
        IRepository<LearnerFriendship, Guid> friendshipRepo,
        IRepository<Battle, Guid> battleRepo)
    {
        Engine = engine; ProfileRepo = profileRepo; CheckInRepo = checkInRepo;
        FriendshipRepo = friendshipRepo; BattleRepo = battleRepo;
    }

    /// <summary>Bảng xếp hạng sao / ngày điểm danh / bạn bè.</summary>
    public virtual async Task<PagedResultDto<LeaderboardEntryDto>> GetLeaderboardAsync(
        GetLeaderboardInput input)
    {
        var userId = CurrentUser.GetId();
        await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);
        var type = (input.Type ?? "stars").ToLowerInvariant();

        var profiles = await ProfileRepo.GetListAsync();
        if (type == "friends")
        {
            var friendships = await FriendshipRepo.GetListAsync(x =>
                x.Status == FriendshipStatus.Accepted
                && (x.UserId == userId || x.FriendUserId == userId));
            var friendIds = friendships
                .Select(x => x.UserId == userId ? x.FriendUserId : x.UserId)
                .Append(userId).ToHashSet();
            profiles = profiles.Where(x => friendIds.Contains(x.UserId)).ToList();
        }

        var checkIns = await CheckInRepo.GetListAsync();
        var checkInDays = checkIns.GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Count());
        var battleWins = (await BattleRepo.GetListAsync(x => x.WinnerUserId != null))
            .GroupBy(x => x.WinnerUserId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var ordered = type == "days"
            ? profiles.OrderByDescending(x => checkInDays.GetValueOrDefault(x.UserId))
                .ThenByDescending(x => x.CurrentStreak).ToList()
            : profiles.OrderByDescending(x => x.TotalStars)
                .ThenByDescending(x => x.ExperiencePoints).ToList();

        var page = ordered.Skip(input.SkipCount).Take(input.MaxResultCount).ToList();
        var entries = page.Select((x, i) => new LeaderboardEntryDto
        {
            Rank = input.SkipCount + i + 1,
            UserId = x.UserId,
            DisplayName = x.DisplayName,
            TotalStars = x.TotalStars,
            Level = x.Level,
            CurrentStreak = x.CurrentStreak,
            TotalCheckInDays = checkInDays.GetValueOrDefault(x.UserId),
            BattleWins = battleWins.GetValueOrDefault(x.UserId),
            IsCurrentUser = x.UserId == userId
        }).ToList();
        return new PagedResultDto<LeaderboardEntryDto>(ordered.Count, entries);
    }
}

[Authorize(GamificationPermissions.Gamification.Play)]
public class FamilyGroupAppService : ApplicationService, IFamilyGroupAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<FamilyGroup, Guid> GroupRepo { get; }
    protected IRepository<FamilyMember, Guid> MemberRepo { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }
    protected IRepository<AttemptAnswer, Guid> AnswerRepo { get; }
    protected IRepository<WrongAnswer, Guid> WrongRepo { get; }
    protected IRepository<LearnerMembership, Guid> MembershipRepo { get; }

    public FamilyGroupAppService(
        LearnerEngine engine,
        IRepository<FamilyGroup, Guid> groupRepo,
        IRepository<FamilyMember, Guid> memberRepo,
        IRepository<LearnerProfile, Guid> profileRepo,
        IRepository<AttemptAnswer, Guid> answerRepo,
        IRepository<WrongAnswer, Guid> wrongRepo,
        IRepository<LearnerMembership, Guid> membershipRepo)
    {
        Engine = engine; GroupRepo = groupRepo; MemberRepo = memberRepo;
        ProfileRepo = profileRepo; AnswerRepo = answerRepo; WrongRepo = wrongRepo;
        MembershipRepo = membershipRepo;
    }

    private Guid CurrentUserId => CurrentUser.GetId();

    public virtual async Task<List<FamilyGroupDto>> GetMyFamilyGroupsAsync()
    {
        var memberships = await MemberRepo.GetListAsync(x => x.UserId == CurrentUserId);
        var groupIds = memberships.Select(x => x.FamilyGroupId).ToList();
        var groups = await GroupRepo.GetListAsync(x => groupIds.Contains(x.Id));
        var result = new List<FamilyGroupDto>();
        foreach (var group in groups) result.Add(await ToDtoAsync(group));
        return result;
    }

    public virtual async Task<FamilyGroupDto> CreateFamilyGroupAsync(CreateUpdateFamilyGroupDto input)
    {
        await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentUser.Name ?? CurrentUser.UserName);
        string code;
        do
        {
            code = "FAM-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        } while (await GroupRepo.CountAsync(x => x.InviteCode == code) > 0);

        var group = new FamilyGroup(GuidGenerator.Create(), input.Name, CurrentUserId, code)
        {
            TenantId = CurrentTenant.Id
        };
        await GroupRepo.InsertAsync(group, autoSave: true);
        await MemberRepo.InsertAsync(new FamilyMember(
            GuidGenerator.Create(), group.Id, CurrentUserId, FamilyMemberRole.Owner, Engine.Now)
        {
            TenantId = CurrentTenant.Id
        }, autoSave: true);
        return await ToDtoAsync(group);
    }

    public virtual async Task<FamilyGroupDto> UpdateFamilyGroupAsync(Guid id, CreateUpdateFamilyGroupDto input)
    {
        var group = await GetGroupForMemberAsync(id, requireOwner: true);
        group.Name = input.Name;
        await GroupRepo.UpdateAsync(group, autoSave: true);
        return await ToDtoAsync(group);
    }

    public virtual async Task DeleteFamilyGroupAsync(Guid id)
    {
        var group = await GetGroupForMemberAsync(id, requireOwner: true);
        var members = await MemberRepo.GetListAsync(x => x.FamilyGroupId == id);
        foreach (var member in members) await MemberRepo.DeleteAsync(member, autoSave: true);
        await GroupRepo.DeleteAsync(group, autoSave: true);
    }

    public virtual async Task<FamilyGroupDto> InviteMemberAsync(Guid id, InviteFamilyMemberInputDto input)
    {
        var group = await GetGroupForMemberAsync(id, requireOwner: false);
        var existing = await MemberRepo.FirstOrDefaultAsync(
            x => x.FamilyGroupId == id && x.UserId == input.UserId);
        if (existing == null)
        {
            await MemberRepo.InsertAsync(new FamilyMember(
                GuidGenerator.Create(), id, input.UserId, input.Role, Engine.Now)
            {
                TenantId = CurrentTenant.Id
            }, autoSave: true);
        }
        return await ToDtoAsync(group);
    }

    public virtual async Task<FamilyGroupDto> JoinFamilyGroupAsync(JoinFamilyGroupInputDto input)
    {
        var code = (input.InviteCode ?? string.Empty).Trim().ToUpperInvariant();
        var group = await GroupRepo.FirstOrDefaultAsync(x => x.InviteCode == code);
        if (group == null)
        {
            throw new BusinessException("EnglishCenter:FamilyGroupNotFound",
                "Mã mời nhóm gia đình không tồn tại.");
        }
        var existing = await MemberRepo.FirstOrDefaultAsync(
            x => x.FamilyGroupId == group.Id && x.UserId == CurrentUserId);
        if (existing == null)
        {
            await MemberRepo.InsertAsync(new FamilyMember(
                GuidGenerator.Create(), group.Id, CurrentUserId, input.Role, Engine.Now)
            {
                TenantId = CurrentTenant.Id
            }, autoSave: true);
        }
        return await ToDtoAsync(group);
    }

    public virtual async Task RemoveMemberAsync(Guid id, Guid userId)
    {
        var group = await GetGroupForMemberAsync(id, requireOwner: false);
        if (group.OwnerUserId != CurrentUserId && userId != CurrentUserId)
        {
            throw new BusinessException("EnglishCenter:FamilyGroupForbidden",
                "Chỉ chủ nhóm mới được xoá thành viên khác.");
        }
        var member = await MemberRepo.FirstOrDefaultAsync(
            x => x.FamilyGroupId == id && x.UserId == userId);
        if (member != null) await MemberRepo.DeleteAsync(member, autoSave: true);
    }

    /// <summary>Báo cáo tiến độ con/thành viên cho phụ huynh + trạng thái hội viên gia đình.</summary>
    public virtual async Task<FamilyGroupReportDto> GetFamilyReportAsync(Guid id)
    {
        var group = await GetGroupForMemberAsync(id, requireOwner: false);
        var members = await MemberRepo.GetListAsync(x => x.FamilyGroupId == id);
        var now = Engine.Now;
        var todayKey = VietnamTime.TodayKey(now);
        var weekAgo = now.AddDays(-7);

        var hasFamilyMembership = await MembershipRepo.CountAsync(x =>
            x.Type == MembershipType.Family && x.FamilyGroupId == id && x.IsActive
            && x.StartsAt <= now && x.EndsAt >= now) > 0;

        var report = new FamilyGroupReportDto
        {
            FamilyGroupId = group.Id,
            Name = group.Name,
            HasFamilyMembership = hasFamilyMembership
        };

        foreach (var member in members)
        {
            var profile = await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == member.UserId);
            var answers = await AnswerRepo.GetListAsync(
                x => x.UserId == member.UserId && x.AnsweredAt >= weekAgo);
            var todayAnswers = answers.Where(x => VietnamTime.DateKey(x.AnsweredAt) == todayKey).ToList();
            var weakest = answers.GroupBy(x => x.SkillTag)
                .Select(g => new
                {
                    Skill = g.Key,
                    Accuracy = g.Count(a => a.IsCorrect) * 100.0 / g.Count()
                })
                .OrderBy(x => x.Accuracy).FirstOrDefault();

            report.Members.Add(new FamilyChildReportDto
            {
                UserId = member.UserId,
                DisplayName = profile?.DisplayName,
                Role = member.Role,
                TotalStars = profile?.TotalStars ?? 0,
                Level = profile?.Level ?? 1,
                CurrentStreak = profile?.CurrentStreak ?? 0,
                QuestionsToday = todayAnswers.Count,
                CorrectToday = todayAnswers.Count(x => x.IsCorrect),
                QuestionsThisWeek = answers.Count,
                CheckedInToday = profile?.LastCheckInDate == todayKey,
                WeakestSkillTag = weakest?.Skill,
                LastActiveAt = answers.OrderByDescending(x => x.AnsweredAt)
                    .FirstOrDefault()?.AnsweredAt
            });
        }
        return report;
    }

    private async Task<FamilyGroup> GetGroupForMemberAsync(Guid id, bool requireOwner)
    {
        var group = await GroupRepo.GetAsync(id);
        var isMember = await MemberRepo.CountAsync(
            x => x.FamilyGroupId == id && x.UserId == CurrentUserId) > 0;
        if (!isMember || (requireOwner && group.OwnerUserId != CurrentUserId))
        {
            throw new BusinessException("EnglishCenter:FamilyGroupForbidden",
                "Bạn không có quyền với nhóm gia đình này.");
        }
        return group;
    }

    private async Task<FamilyGroupDto> ToDtoAsync(FamilyGroup group)
    {
        var members = await MemberRepo.GetListAsync(x => x.FamilyGroupId == group.Id);
        var memberDtos = new List<FamilyMemberDto>();
        foreach (var member in members)
        {
            var profile = await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == member.UserId);
            memberDtos.Add(new FamilyMemberDto
            {
                UserId = member.UserId,
                DisplayName = profile?.DisplayName,
                Role = member.Role,
                JoinedAt = member.JoinedAt
            });
        }
        return new FamilyGroupDto
        {
            Id = group.Id,
            Name = group.Name,
            OwnerUserId = group.OwnerUserId,
            InviteCode = group.InviteCode,
            Members = memberDtos,
            CreationTime = group.CreationTime,
            CreatorId = group.CreatorId,
            LastModificationTime = group.LastModificationTime,
            LastModifierId = group.LastModifierId
        };
    }
}
