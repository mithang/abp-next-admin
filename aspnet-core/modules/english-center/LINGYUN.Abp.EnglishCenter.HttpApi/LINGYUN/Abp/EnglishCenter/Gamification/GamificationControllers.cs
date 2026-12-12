using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>gamification/* theo CONTRACT (+ config/membership/friends bổ sung, ghi rõ trong báo cáo).</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/gamification")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class GamificationController : AbpControllerBase, IGamificationAppService
{
    private readonly IGamificationAppService _service;
    public GamificationController(IGamificationAppService service) => _service = service;

    [HttpGet("profile")]
    public virtual Task<GamificationProfileDto> GetProfileAsync() => _service.GetProfileAsync();

    [HttpPost("check-in")]
    public virtual Task<CheckInResultDto> CheckInAsync(CheckInInputDto input) =>
        _service.CheckInAsync(input);

    [HttpPost("hearts/rewarded-video")]
    public virtual Task<GamificationProfileDto> ClaimRewardedVideoHeartsAsync() =>
        _service.ClaimRewardedVideoHeartsAsync();

    [HttpGet("pet/definitions")]
    public virtual Task<List<PetDefinitionDto>> GetPetDefinitionsAsync() =>
        _service.GetPetDefinitionsAsync();

    [HttpGet("pet")]
    public virtual Task<List<PetDto>> GetMyPetsAsync() => _service.GetMyPetsAsync();

    [HttpPost("pet/adopt")]
    public virtual Task<PetDto> AdoptPetAsync(AdoptPetInputDto input) =>
        _service.AdoptPetAsync(input);

    [HttpPost("pet/feed")]
    public virtual Task<PetDto> FeedPetAsync(FeedPetInputDto input) =>
        _service.FeedPetAsync(input);

    [HttpPost("pet/{userPetId}/activate")]
    public virtual Task<PetDto> SetActivePetAsync(Guid userPetId) =>
        _service.SetActivePetAsync(userPetId);

    [HttpGet("shop")]
    public virtual Task<List<ShopItemDto>> GetShopAsync() => _service.GetShopAsync();

    [HttpPost("shop/redeem")]
    public virtual Task<GamificationProfileDto> RedeemShopItemAsync(RedeemShopItemInputDto input) =>
        _service.RedeemShopItemAsync(input);

    [HttpGet("/api/english-center/achievements")]
    public virtual Task<List<AchievementDto>> GetAchievementsAsync() =>
        _service.GetAchievementsAsync();

    [HttpGet("levels")]
    public virtual Task<List<LevelDefinitionDto>> GetLevelsAsync() => _service.GetLevelsAsync();

    [HttpGet("daily-challenge")]
    public virtual Task<DailyChallengeDto> GetDailyChallengeAsync() =>
        _service.GetDailyChallengeAsync();

    [HttpPost("daily-challenge/claim")]
    public virtual Task<DailyChallengeDto> ClaimDailyChallengeRewardAsync() =>
        _service.ClaimDailyChallengeRewardAsync();

    [HttpGet("membership")]
    public virtual Task<MembershipBenefitsDto> GetMyMembershipAsync() =>
        _service.GetMyMembershipAsync();

    [HttpPost("membership/activate")]
    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual Task<MembershipBenefitsDto> ActivateMembershipAsync(
        ActivateMembershipInputDto input) => _service.ActivateMembershipAsync(input);

    [HttpGet("config")]
    public virtual Task<GamificationConfigDto> GetConfigAsync() => _service.GetConfigAsync();

    [HttpPut("config")]
    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual Task<GamificationConfigDto> UpdateConfigAsync(GamificationConfigDto input) =>
        _service.UpdateConfigAsync(input);

    [HttpGet("friends")]
    public virtual Task<List<FriendDto>> GetFriendsAsync() => _service.GetFriendsAsync();

    [HttpPost("friends")]
    public virtual Task<FriendDto> AddFriendAsync(AddFriendInputDto input) =>
        _service.AddFriendAsync(input);

    [HttpPost("friends/{friendUserId}/accept")]
    public virtual Task AcceptFriendAsync(Guid friendUserId) =>
        _service.AcceptFriendAsync(friendUserId);
}

/// <summary>games/{daily-listening|sentence-builder|word-match|vocab-challenge|grammar-battle}/start</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/games")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class GameController : AbpControllerBase, IGameAppService
{
    private readonly IGameAppService _service;
    public GameController(IGameAppService service) => _service = service;

    [HttpPost("{game}/start")]
    public virtual Task<StartAttemptResultDto> StartGameAsync(string game, StartGameInputDto input) =>
        _service.StartGameAsync(game, input);
}

/// <summary>battles: tạo mã mời, tham gia, bảng xếp hạng trận đấu.</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/battles")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class BattleController : AbpControllerBase, IBattleAppService
{
    private readonly IBattleAppService _service;
    public BattleController(IBattleAppService service) => _service = service;

    [HttpPost]
    public virtual Task<BattleDto> CreateBattleAsync(CreateBattleInputDto input) =>
        _service.CreateBattleAsync(input);

    [HttpPost("join")]
    public virtual Task<BattleDto> JoinBattleAsync(JoinBattleInputDto input) =>
        _service.JoinBattleAsync(input);

    /// <summary>B13: thách đấu trực tiếp bạn bè đã Accepted (bất đồng bộ +48h).</summary>
    [HttpPost("challenge")]
    public virtual Task<BattleDto> ChallengeFriendAsync(ChallengeBattleInputDto input) =>
        _service.ChallengeFriendAsync(input);

    /// <summary>B13: lời thách đấu đang chờ mình.</summary>
    [HttpGet("incoming")]
    public virtual Task<List<BattleDto>> GetIncomingChallengesAsync() =>
        _service.GetIncomingChallengesAsync();

    /// <summary>B13: chấp nhận thách đấu (chỉ opponent).</summary>
    [HttpPost("{id}/accept")]
    public virtual Task<BattleDto> AcceptChallengeAsync(Guid id) =>
        _service.AcceptChallengeAsync(id);

    [HttpGet("leaderboard")]
    public virtual Task<PagedResultDto<LeaderboardEntryDto>> GetBattleLeaderboardAsync(
        PagedResultRequestDto input) => _service.GetBattleLeaderboardAsync(input);

    [HttpGet("{id}")]
    public virtual Task<BattleDto> GetBattleAsync(Guid id) => _service.GetBattleAsync(id);

    [HttpGet]
    public virtual Task<List<BattleDto>> GetMyBattlesAsync() => _service.GetMyBattlesAsync();
}

/// <summary>leaderboards?type=stars|days|friends</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/leaderboards")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class LeaderboardController : AbpControllerBase, ILeaderboardAppService
{
    private readonly ILeaderboardAppService _service;
    public LeaderboardController(ILeaderboardAppService service) => _service = service;

    [HttpGet]
    public virtual Task<PagedResultDto<LeaderboardEntryDto>> GetLeaderboardAsync(
        GetLeaderboardInput input) => _service.GetLeaderboardAsync(input);
}

/// <summary>family-groups CRUD + invite + report.</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/family-groups")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class FamilyGroupController : AbpControllerBase, IFamilyGroupAppService
{
    private readonly IFamilyGroupAppService _service;
    public FamilyGroupController(IFamilyGroupAppService service) => _service = service;

    [HttpGet]
    public virtual Task<List<FamilyGroupDto>> GetMyFamilyGroupsAsync() =>
        _service.GetMyFamilyGroupsAsync();

    [HttpPost]
    public virtual Task<FamilyGroupDto> CreateFamilyGroupAsync(CreateUpdateFamilyGroupDto input) =>
        _service.CreateFamilyGroupAsync(input);

    [HttpPut("{id}")]
    public virtual Task<FamilyGroupDto> UpdateFamilyGroupAsync(Guid id, CreateUpdateFamilyGroupDto input) =>
        _service.UpdateFamilyGroupAsync(id, input);

    [HttpDelete("{id}")]
    public virtual Task DeleteFamilyGroupAsync(Guid id) => _service.DeleteFamilyGroupAsync(id);

    [HttpPost("{id}/invite")]
    public virtual Task<FamilyGroupDto> InviteMemberAsync(Guid id, InviteFamilyMemberInputDto input) =>
        _service.InviteMemberAsync(id, input);

    [HttpPost("join")]
    public virtual Task<FamilyGroupDto> JoinFamilyGroupAsync(JoinFamilyGroupInputDto input) =>
        _service.JoinFamilyGroupAsync(input);

    [HttpDelete("{id}/members/{userId}")]
    public virtual Task RemoveMemberAsync(Guid id, Guid userId) =>
        _service.RemoveMemberAsync(id, userId);

    [HttpGet("{id}/report")]
    public virtual Task<FamilyGroupReportDto> GetFamilyReportAsync(Guid id) =>
        _service.GetFamilyReportAsync(id);
}

/// <summary>B13: league tuần opt-in (me/opt-in/opt-out) + admin standings.</summary>
[Controller]
[Authorize(GamificationPermissions.Gamification.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/league")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class LeagueController : AbpControllerBase, ILeagueAppService
{
    private readonly ILeagueAppService _service;
    public LeagueController(ILeagueAppService service) => _service = service;

    [HttpGet("me")]
    public virtual Task<LeagueMeDto> GetMyLeagueAsync() => _service.GetMyLeagueAsync();

    [HttpPost("opt-in")]
    public virtual Task<LeagueOptInResultDto> OptInAsync() => _service.OptInAsync();

    [HttpPost("opt-out")]
    public virtual Task<LeagueOptOutResultDto> OptOutAsync() => _service.OptOutAsync();

    [HttpGet("admin/standings")]
    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual Task<LeagueAdminStandingsDto> GetAdminStandingsAsync(string? weekStartDate) =>
        _service.GetAdminStandingsAsync(weekStartDate);
}
