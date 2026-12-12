using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using LINGYUN.Abp.EnglishCenter.Learning;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

public interface IGamificationAppService : IApplicationService
{
    Task<GamificationProfileDto> GetProfileAsync();
    Task<CheckInResultDto> CheckInAsync(CheckInInputDto input);
    /// <summary>Nhận tim từ video thưởng; cấu hình tắt (chưa có ad provider) thì báo lỗi thân thiện.</summary>
    Task<GamificationProfileDto> ClaimRewardedVideoHeartsAsync();

    Task<List<PetDefinitionDto>> GetPetDefinitionsAsync();
    Task<List<PetDto>> GetMyPetsAsync();
    Task<PetDto> AdoptPetAsync(AdoptPetInputDto input);
    Task<PetDto> FeedPetAsync(FeedPetInputDto input);
    Task<PetDto> SetActivePetAsync(Guid userPetId);

    Task<List<ShopItemDto>> GetShopAsync();
    Task<GamificationProfileDto> RedeemShopItemAsync(RedeemShopItemInputDto input);

    Task<List<AchievementDto>> GetAchievementsAsync();
    Task<List<LevelDefinitionDto>> GetLevelsAsync();
    Task<DailyChallengeDto> GetDailyChallengeAsync();
    Task<DailyChallengeDto> ClaimDailyChallengeRewardAsync();

    Task<MembershipBenefitsDto> GetMyMembershipAsync();
    /// <summary>Admin/core gọi sau khi thanh toán hội viên thành công.</summary>
    Task<MembershipBenefitsDto> ActivateMembershipAsync(ActivateMembershipInputDto input);

    Task<GamificationConfigDto> GetConfigAsync();
    Task<GamificationConfigDto> UpdateConfigAsync(GamificationConfigDto input);

    Task<List<FriendDto>> GetFriendsAsync();
    Task<FriendDto> AddFriendAsync(AddFriendInputDto input);
    Task AcceptFriendAsync(Guid friendUserId);
}

public interface IGameAppService : IApplicationService
{
    /// <param name="game">daily-listening | sentence-builder | word-match | vocab-challenge | grammar-battle</param>
    Task<StartAttemptResultDto> StartGameAsync(string game, StartGameInputDto input);
}

public interface IBattleAppService : IApplicationService
{
    Task<BattleDto> CreateBattleAsync(CreateBattleInputDto input);
    Task<BattleDto> JoinBattleAsync(JoinBattleInputDto input);
    Task<BattleDto> GetBattleAsync(Guid id);
    Task<List<BattleDto>> GetMyBattlesAsync();
    Task<PagedResultDto<LeaderboardEntryDto>> GetBattleLeaderboardAsync(PagedResultRequestDto input);

    /// <summary>B13: thách đấu trực tiếp bạn bè đã Accepted, bất đồng bộ (hết hạn +48h).</summary>
    Task<BattleDto> ChallengeFriendAsync(ChallengeBattleInputDto input);
    /// <summary>B13: lời thách đấu đến mình (mình là opponent, WaitingForOpponent, chưa hết hạn).</summary>
    Task<List<BattleDto>> GetIncomingChallengesAsync();
    /// <summary>B13: opponent chấp nhận thách đấu (chuyển Active + tạo attempt như join bằng mã mời).</summary>
    Task<BattleDto> AcceptChallengeAsync(Guid id);
}

/// <summary>B13: league tuần opt-in.</summary>
public interface ILeagueAppService : IApplicationService
{
    Task<LeagueMeDto> GetMyLeagueAsync();
    Task<LeagueOptInResultDto> OptInAsync();
    Task<LeagueOptOutResultDto> OptOutAsync();
    /// <summary>Admin (Gamification.Manage): bảng xếp hạng đầy đủ của tuần (mặc định tuần hiện tại).</summary>
    Task<LeagueAdminStandingsDto> GetAdminStandingsAsync(string? weekStartDate);
}

public interface ILeaderboardAppService : IApplicationService
{
    Task<PagedResultDto<LeaderboardEntryDto>> GetLeaderboardAsync(GetLeaderboardInput input);
}

public interface IFamilyGroupAppService : IApplicationService
{
    Task<List<FamilyGroupDto>> GetMyFamilyGroupsAsync();
    Task<FamilyGroupDto> CreateFamilyGroupAsync(CreateUpdateFamilyGroupDto input);
    Task<FamilyGroupDto> UpdateFamilyGroupAsync(Guid id, CreateUpdateFamilyGroupDto input);
    Task DeleteFamilyGroupAsync(Guid id);
    Task<FamilyGroupDto> InviteMemberAsync(Guid id, InviteFamilyMemberInputDto input);
    Task<FamilyGroupDto> JoinFamilyGroupAsync(JoinFamilyGroupInputDto input);
    Task RemoveMemberAsync(Guid id, Guid userId);
    Task<FamilyGroupReportDto> GetFamilyReportAsync(Guid id);
}
