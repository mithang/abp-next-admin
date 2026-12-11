using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

[Authorize(GamificationPermissions.Gamification.Play)]
public class GamificationAppService : ApplicationService, IGamificationAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }
    protected IRepository<LevelDefinition, Guid> LevelRepo { get; }
    protected IRepository<PetDefinition, Guid> PetDefRepo { get; }
    protected IRepository<UserPet, Guid> UserPetRepo { get; }
    protected IRepository<ShopItem, Guid> ShopItemRepo { get; }
    protected IRepository<UserInventoryItem, Guid> InventoryRepo { get; }
    protected IRepository<AchievementDefinition, Guid> AchievementDefRepo { get; }
    protected IRepository<UserAchievement, Guid> UserAchievementRepo { get; }
    protected IRepository<DailyCheckIn, Guid> CheckInRepo { get; }
    protected IRepository<UserDailyChallengeProgress, Guid> DailyProgressRepo { get; }
    protected IRepository<LearnerMembership, Guid> MembershipRepo { get; }
    protected IRepository<GamificationConfig, Guid> ConfigRepo { get; }
    protected IRepository<WrongAnswer, Guid> WrongRepo { get; }
    protected IRepository<LearnerFriendship, Guid> FriendshipRepo { get; }

    public GamificationAppService(
        LearnerEngine engine,
        IRepository<LearnerProfile, Guid> profileRepo,
        IRepository<LevelDefinition, Guid> levelRepo,
        IRepository<PetDefinition, Guid> petDefRepo,
        IRepository<UserPet, Guid> userPetRepo,
        IRepository<ShopItem, Guid> shopItemRepo,
        IRepository<UserInventoryItem, Guid> inventoryRepo,
        IRepository<AchievementDefinition, Guid> achievementDefRepo,
        IRepository<UserAchievement, Guid> userAchievementRepo,
        IRepository<DailyCheckIn, Guid> checkInRepo,
        IRepository<UserDailyChallengeProgress, Guid> dailyProgressRepo,
        IRepository<LearnerMembership, Guid> membershipRepo,
        IRepository<GamificationConfig, Guid> configRepo,
        IRepository<WrongAnswer, Guid> wrongRepo,
        IRepository<LearnerFriendship, Guid> friendshipRepo)
    {
        Engine = engine; ProfileRepo = profileRepo; LevelRepo = levelRepo;
        PetDefRepo = petDefRepo; UserPetRepo = userPetRepo; ShopItemRepo = shopItemRepo;
        InventoryRepo = inventoryRepo; AchievementDefRepo = achievementDefRepo;
        UserAchievementRepo = userAchievementRepo; CheckInRepo = checkInRepo;
        DailyProgressRepo = dailyProgressRepo; MembershipRepo = membershipRepo;
        ConfigRepo = configRepo; WrongRepo = wrongRepo; FriendshipRepo = friendshipRepo;
    }

    private Guid CurrentUserId => CurrentUser.GetId();
    private string? CurrentDisplayName => CurrentUser.Name ?? CurrentUser.UserName;

    public virtual async Task<GamificationProfileDto> GetProfileAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        return await BuildProfileDtoAsync(profile);
    }

    internal async Task<GamificationProfileDto> BuildProfileDtoAsync(LearnerProfile profile)
    {
        var config = await Engine.GetOrCreateConfigAsync();
        var benefits = await Engine.GetBenefitsAsync(profile.UserId);
        var levels = (await LevelRepo.GetListAsync()).OrderBy(x => x.Level).ToList();
        var currentLevel = levels.LastOrDefault(x => profile.TotalStars >= x.RequiredStars);
        var nextLevel = levels.FirstOrDefault(x => profile.TotalStars < x.RequiredStars);
        var now = Engine.Now;

        PetDto? activePet = null;
        if (profile.ActivePetId.HasValue)
        {
            var pet = await UserPetRepo.FindAsync(profile.ActivePetId.Value);
            if (pet != null) activePet = await ToPetDtoAsync(pet, profile);
        }

        string? frameStyle = null, titleVi = null, titleEn = null;
        if (profile.EquippedAvatarFrameItemId.HasValue)
        {
            var frame = await ShopItemRepo.FindAsync(profile.EquippedAvatarFrameItemId.Value);
            frameStyle = frame?.StyleValue;
        }
        if (profile.EquippedTitleItemId.HasValue)
        {
            var title = await ShopItemRepo.FindAsync(profile.EquippedTitleItemId.Value);
            titleVi = title?.NameVi;
            titleEn = title?.NameEn;
        }

        var wrongDue = await WrongRepo.CountAsync(x =>
            x.UserId == profile.UserId && !x.IsResolved && x.NextReviewAt != null && x.NextReviewAt <= now);

        return new GamificationProfileDto
        {
            UserId = profile.UserId,
            DisplayName = profile.DisplayName,
            Hearts = benefits.UnlimitedHearts ? config.MaxHearts : profile.Hearts,
            MaxHearts = config.MaxHearts,
            UnlimitedHearts = benefits.UnlimitedHearts,
            SecondsToNextHeart = benefits.UnlimitedHearts ? null : Engine.SecondsToNextHeart(profile, config),
            RewardedVideoEnabled = config.RewardedVideoEnabled && !benefits.NoAds,
            TotalStars = profile.TotalStars,
            SpiritStones = profile.SpiritStones,
            ExperiencePoints = profile.ExperiencePoints,
            Level = currentLevel?.Level ?? 1,
            LevelNameVi = currentLevel?.NameVi,
            LevelNameEn = currentLevel?.NameEn,
            NextLevelRequiredStars = nextLevel?.RequiredStars,
            CurrentStreak = profile.CurrentStreak,
            LongestStreak = profile.LongestStreak,
            CheckedInToday = profile.LastCheckInDate == VietnamTime.TodayKey(now),
            ActivePet = activePet,
            EquippedAvatarFrameStyle = frameStyle,
            EquippedTitleVi = titleVi,
            EquippedTitleEn = titleEn,
            Membership = benefits,
            WrongAnswersDue = wrongDue
        };
    }

    /// <summary>Điểm danh hằng ngày; MakeupDate = điểm danh bù (tốn linh thạch hoặc vật phẩm đóng băng).</summary>
    public virtual async Task<CheckInResultDto> CheckInAsync(CheckInInputDto input)
    {
        var userId = CurrentUserId;
        var config = await Engine.GetOrCreateConfigAsync();
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var todayVn = VietnamTime.ToVietnam(Engine.Now).Date;
        var isMakeup = !string.IsNullOrWhiteSpace(input.MakeupDate);
        var targetDate = isMakeup
            ? VietnamTime.ParseDateKey(input.MakeupDate!)
            : todayVn;

        if (targetDate > todayVn)
        {
            throw new BusinessException("EnglishCenter:CheckInFutureDate", "Không thể điểm danh cho ngày tương lai.");
        }
        if (isMakeup && (todayVn - targetDate).TotalDays > 7)
        {
            throw new BusinessException("EnglishCenter:MakeupTooOld", "Chỉ được điểm danh bù trong 7 ngày gần nhất.");
        }

        var dateKey = targetDate.ToString("yyyy-MM-dd");
        var existing = await CheckInRepo.FirstOrDefaultAsync(x => x.UserId == userId && x.Date == dateKey);
        if (existing != null)
        {
            throw new BusinessException(GamificationErrorCodes.AlreadyCheckedIn,
                isMakeup ? "Ngày này đã được điểm danh." : "Hôm nay bạn đã điểm danh rồi.");
        }

        if (isMakeup)
        {
            // Ưu tiên dùng vật phẩm đóng băng streak, không có thì trừ linh thạch.
            var freeze = await FindInventoryByTypeAsync(userId, ShopItemType.StreakFreeze);
            if (freeze != null && freeze.Quantity > 0)
            {
                freeze.Quantity--;
                await InventoryRepo.UpdateAsync(freeze, autoSave: true);
            }
            else if (profile.SpiritStones >= config.MakeupCheckInCostSpiritStones)
            {
                profile.SpiritStones -= config.MakeupCheckInCostSpiritStones;
                await ProfileRepo.UpdateAsync(profile, autoSave: true);
            }
            else
            {
                throw new BusinessException(GamificationErrorCodes.NotEnoughSpiritStones,
                    $"Cần {config.MakeupCheckInCostSpiritStones} linh thạch để điểm danh bù.");
            }
        }

        var reward = isMakeup ? 0 : config.CheckInRewardSpiritStones;
        await CheckInRepo.InsertAsync(new DailyCheckIn(GuidGenerator.Create(), userId, dateKey)
        {
            TenantId = CurrentTenant.Id,
            IsMakeup = isMakeup,
            SpiritStonesReward = reward
        }, autoSave: true);

        profile.SpiritStones += reward;
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        await Engine.RecalculateStreakAsync(profile);

        var checkIn = await CheckInRepo.FirstOrDefaultAsync(x => x.UserId == userId && x.Date == dateKey);
        if (checkIn != null)
        {
            checkIn.StreakDayNumber = profile.CurrentStreak;
            await CheckInRepo.UpdateAsync(checkIn, autoSave: true);
        }

        var unlocked = await Engine.EvaluateAchievementsAsync(userId, profile);
        return new CheckInResultDto
        {
            Date = dateKey,
            IsMakeup = isMakeup,
            SpiritStonesReward = reward,
            CurrentStreak = profile.CurrentStreak,
            LongestStreak = profile.LongestStreak,
            UnlockedAchievementCodes = unlocked
        };
    }

    public virtual async Task<GamificationProfileDto> ClaimRewardedVideoHeartsAsync()
    {
        var config = await Engine.GetOrCreateConfigAsync();
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var benefits = await Engine.GetBenefitsAsync(CurrentUserId);
        if (benefits.UnlimitedHearts)
        {
            return await BuildProfileDtoAsync(profile);
        }
        if (!config.RewardedVideoEnabled)
        {
            throw new BusinessException(GamificationErrorCodes.RewardedVideoDisabled,
                "Video thưởng chưa được bật (chưa cấu hình nhà cung cấp quảng cáo).");
        }
        profile.Hearts = Math.Min(config.MaxHearts, profile.Hearts + config.RewardedVideoHearts);
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        return await BuildProfileDtoAsync(profile);
    }

    // ---------- Thú cưng ----------

    public virtual async Task<List<PetDefinitionDto>> GetPetDefinitionsAsync()
    {
        var ownedIds = (await UserPetRepo.GetListAsync(x => x.UserId == CurrentUserId))
            .Select(x => x.PetDefinitionId).ToHashSet();
        var definitions = await PetDefRepo.GetListAsync();
        return definitions.OrderBy(x => x.PriceSpiritStones).Select(x => new PetDefinitionDto
        {
            Id = x.Id, Code = x.Code, NameVi = x.NameVi, NameEn = x.NameEn,
            DescriptionVi = x.DescriptionVi, Icon = x.Icon,
            PriceSpiritStones = x.PriceSpiritStones, IsOwned = ownedIds.Contains(x.Id)
        }).ToList();
    }

    public virtual async Task<List<PetDto>> GetMyPetsAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var pets = await UserPetRepo.GetListAsync(x => x.UserId == CurrentUserId);
        var result = new List<PetDto>();
        foreach (var pet in pets) result.Add(await ToPetDtoAsync(pet, profile));
        return result;
    }

    public virtual async Task<PetDto> AdoptPetAsync(AdoptPetInputDto input)
    {
        var userId = CurrentUserId;
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var definition = await PetDefRepo.GetAsync(input.PetDefinitionId);
        var existing = await UserPetRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.PetDefinitionId == definition.Id);
        if (existing != null)
        {
            throw new BusinessException("EnglishCenter:PetAlreadyOwned", "Bạn đã sở hữu thú cưng này.");
        }
        if (profile.SpiritStones < definition.PriceSpiritStones)
        {
            throw new BusinessException(GamificationErrorCodes.NotEnoughSpiritStones,
                $"Cần {definition.PriceSpiritStones} linh thạch để nhận nuôi {definition.NameVi}.");
        }
        profile.SpiritStones -= definition.PriceSpiritStones;
        var pet = new UserPet(GuidGenerator.Create(), userId, definition.Id)
        {
            TenantId = CurrentTenant.Id,
            Nickname = input.Nickname
        };
        await UserPetRepo.InsertAsync(pet, autoSave: true);
        profile.ActivePetId ??= pet.Id;
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        await Engine.EvaluateAchievementsAsync(userId, profile);
        return await ToPetDtoAsync(pet, profile);
    }

    /// <summary>Cho thú ăn: ưu tiên thức ăn trong kho, không có thì tốn linh thạch. +10 thân mật.</summary>
    public virtual async Task<PetDto> FeedPetAsync(FeedPetInputDto input)
    {
        var userId = CurrentUserId;
        var config = await Engine.GetOrCreateConfigAsync();
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var petId = input.UserPetId ?? profile.ActivePetId
            ?? throw new BusinessException("EnglishCenter:NoActivePet", "Bạn chưa có thú cưng đang nuôi.");
        var pet = await UserPetRepo.GetAsync(petId);
        if (pet.UserId != userId)
        {
            throw new BusinessException("EnglishCenter:PetNotOwned", "Thú cưng không thuộc về bạn.");
        }

        var food = await FindInventoryByTypeAsync(userId, ShopItemType.PetFood);
        if (food != null && food.Quantity > 0)
        {
            food.Quantity--;
            await InventoryRepo.UpdateAsync(food, autoSave: true);
        }
        else if (profile.SpiritStones >= config.PetFeedCostSpiritStones)
        {
            profile.SpiritStones -= config.PetFeedCostSpiritStones;
            await ProfileRepo.UpdateAsync(profile, autoSave: true);
        }
        else
        {
            throw new BusinessException(GamificationErrorCodes.NotEnoughSpiritStones,
                $"Cần thức ăn thú cưng hoặc {config.PetFeedCostSpiritStones} linh thạch để cho ăn.");
        }

        pet.Intimacy += 10;
        pet.FeedCount++;
        pet.LastFedAt = Engine.Now;
        await UserPetRepo.UpdateAsync(pet, autoSave: true);
        return await ToPetDtoAsync(pet, profile);
    }

    public virtual async Task<PetDto> SetActivePetAsync(Guid userPetId)
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var pet = await UserPetRepo.GetAsync(userPetId);
        if (pet.UserId != CurrentUserId)
        {
            throw new BusinessException("EnglishCenter:PetNotOwned", "Thú cưng không thuộc về bạn.");
        }
        profile.ActivePetId = pet.Id;
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        return await ToPetDtoAsync(pet, profile);
    }

    private async Task<PetDto> ToPetDtoAsync(UserPet pet, LearnerProfile profile)
    {
        var definition = await PetDefRepo.FindAsync(pet.PetDefinitionId);
        return new PetDto
        {
            Id = pet.Id,
            PetDefinitionId = pet.PetDefinitionId,
            Code = definition?.Code ?? string.Empty,
            NameVi = definition?.NameVi ?? string.Empty,
            NameEn = definition?.NameEn ?? string.Empty,
            Icon = definition?.Icon,
            Nickname = pet.Nickname,
            Intimacy = pet.Intimacy,
            PetLevel = pet.PetLevel,
            FeedCount = pet.FeedCount,
            LastFedAt = pet.LastFedAt,
            IsActive = profile.ActivePetId == pet.Id
        };
    }

    private async Task<UserInventoryItem?> FindInventoryByTypeAsync(Guid userId, ShopItemType type)
    {
        var items = await ShopItemRepo.GetListAsync(x => x.Type == type && x.IsActive);
        var itemIds = items.Select(x => x.Id).ToList();
        var inventory = await InventoryRepo.GetListAsync(
            x => x.UserId == userId && itemIds.Contains(x.ShopItemId) && x.Quantity > 0);
        return inventory.FirstOrDefault();
    }

    // ---------- Shop ----------

    public virtual async Task<List<ShopItemDto>> GetShopAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var items = (await ShopItemRepo.GetListAsync(x => x.IsActive)).OrderBy(x => x.SortOrder).ToList();
        var inventory = (await InventoryRepo.GetListAsync(x => x.UserId == CurrentUserId))
            .ToDictionary(x => x.ShopItemId);
        return items.Select(x => new ShopItemDto
        {
            Id = x.Id, Code = x.Code, Type = x.Type, NameVi = x.NameVi, NameEn = x.NameEn,
            DescriptionVi = x.DescriptionVi, Icon = x.Icon, StyleValue = x.StyleValue,
            PriceSpiritStones = x.PriceSpiritStones, EffectValue = x.EffectValue,
            OwnedQuantity = inventory.GetValueOrDefault(x.Id)?.Quantity ?? 0,
            IsEquipped = profile.EquippedAvatarFrameItemId == x.Id || profile.EquippedTitleItemId == x.Id
        }).ToList();
    }

    /// <summary>Đổi linh thạch lấy vật phẩm: khung/danh hiệu trang bị ngay, hồi tim áp dụng ngay.</summary>
    public virtual async Task<GamificationProfileDto> RedeemShopItemAsync(RedeemShopItemInputDto input)
    {
        var userId = CurrentUserId;
        var config = await Engine.GetOrCreateConfigAsync();
        var profile = await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var item = await ShopItemRepo.GetAsync(input.ShopItemId);
        if (!item.IsActive)
        {
            throw new BusinessException("EnglishCenter:ShopItemInactive", "Vật phẩm không còn bán.");
        }
        if (profile.SpiritStones < item.PriceSpiritStones)
        {
            throw new BusinessException(GamificationErrorCodes.NotEnoughSpiritStones,
                $"Cần {item.PriceSpiritStones} linh thạch để đổi {item.NameVi}.");
        }
        profile.SpiritStones -= item.PriceSpiritStones;

        switch (item.Type)
        {
            case ShopItemType.AvatarFrame:
                await AddInventoryAsync(userId, item.Id, 1);
                profile.EquippedAvatarFrameItemId = item.Id;
                break;
            case ShopItemType.Title:
                await AddInventoryAsync(userId, item.Id, 1);
                profile.EquippedTitleItemId = item.Id;
                break;
            case ShopItemType.HeartRefill:
                profile.Hearts = Math.Min(config.MaxHearts, profile.Hearts + item.EffectValue);
                break;
            case ShopItemType.PetFood:
            case ShopItemType.StreakFreeze:
                await AddInventoryAsync(userId, item.Id, item.EffectValue);
                break;
        }
        await ProfileRepo.UpdateAsync(profile, autoSave: true);
        await Engine.EvaluateAchievementsAsync(userId, profile);
        return await BuildProfileDtoAsync(profile);
    }

    private async Task AddInventoryAsync(Guid userId, Guid shopItemId, int quantity)
    {
        var existing = await InventoryRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.ShopItemId == shopItemId);
        if (existing == null)
        {
            await InventoryRepo.InsertAsync(new UserInventoryItem(
                GuidGenerator.Create(), userId, shopItemId, Engine.Now)
            {
                TenantId = CurrentTenant.Id,
                Quantity = quantity
            }, autoSave: true);
        }
        else
        {
            existing.Quantity += quantity;
            await InventoryRepo.UpdateAsync(existing, autoSave: true);
        }
    }

    // ---------- Thành tựu / cấp bậc / thử thách ngày ----------

    public virtual async Task<List<AchievementDto>> GetAchievementsAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        await Engine.EvaluateAchievementsAsync(CurrentUserId, profile);
        var definitions = (await AchievementDefRepo.GetListAsync()).OrderBy(x => x.SortOrder).ToList();
        var mine = (await UserAchievementRepo.GetListAsync(x => x.UserId == CurrentUserId))
            .ToDictionary(x => x.AchievementDefinitionId);
        return definitions.Select(x =>
        {
            mine.TryGetValue(x.Id, out var ua);
            return new AchievementDto
            {
                Id = x.Id, Code = x.Code, Type = x.Type, NameVi = x.NameVi, NameEn = x.NameEn,
                DescriptionVi = x.DescriptionVi, Icon = x.Icon, TargetValue = x.TargetValue,
                Progress = Math.Min(ua?.Progress ?? 0, x.TargetValue),
                IsUnlocked = ua?.IsUnlocked ?? false,
                UnlockedAt = ua?.UnlockedAt,
                RewardSpiritStones = x.RewardSpiritStones
            };
        }).ToList();
    }

    public virtual async Task<List<LevelDefinitionDto>> GetLevelsAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var levels = (await LevelRepo.GetListAsync()).OrderBy(x => x.Level).ToList();
        return levels.Select(x => new LevelDefinitionDto
        {
            Level = x.Level, NameVi = x.NameVi, NameEn = x.NameEn,
            RequiredStars = x.RequiredStars, Icon = x.Icon,
            IsReached = profile.TotalStars >= x.RequiredStars
        }).ToList();
    }

    public virtual async Task<DailyChallengeDto> GetDailyChallengeAsync()
    {
        await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var challenge = await Engine.GetOrCreateTodayChallengeAsync();
        var progress = await DailyProgressRepo.FirstOrDefaultAsync(
            x => x.UserId == CurrentUserId && x.DailyChallengeId == challenge.Id);
        return ToDailyChallengeDto(challenge, progress);
    }

    public virtual async Task<DailyChallengeDto> ClaimDailyChallengeRewardAsync()
    {
        var profile = await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        var challenge = await Engine.GetOrCreateTodayChallengeAsync();
        var progress = await DailyProgressRepo.FirstOrDefaultAsync(
            x => x.UserId == CurrentUserId && x.DailyChallengeId == challenge.Id);
        if (progress == null || !progress.IsCompleted)
        {
            throw new BusinessException("EnglishCenter:DailyChallengeNotCompleted",
                "Thử thách hôm nay chưa hoàn thành.");
        }
        if (!progress.IsRewardClaimed)
        {
            progress.IsRewardClaimed = true;
            await DailyProgressRepo.UpdateAsync(progress, autoSave: true);
            profile.SpiritStones += challenge.RewardSpiritStones;
            await ProfileRepo.UpdateAsync(profile, autoSave: true);
        }
        return ToDailyChallengeDto(challenge, progress);
    }

    private static DailyChallengeDto ToDailyChallengeDto(
        DailyChallenge challenge, UserDailyChallengeProgress? progress) => new DailyChallengeDto
    {
        Id = challenge.Id, Date = challenge.Date, GameType = challenge.GameType,
        TitleVi = challenge.TitleVi, TitleEn = challenge.TitleEn,
        TargetCorrectCount = challenge.TargetCorrectCount,
        CorrectCount = progress?.CorrectCount ?? 0,
        IsCompleted = progress?.IsCompleted ?? false,
        IsRewardClaimed = progress?.IsRewardClaimed ?? false,
        RewardSpiritStones = challenge.RewardSpiritStones
    };

    // ---------- Hội viên / cấu hình ----------

    public virtual async Task<MembershipBenefitsDto> GetMyMembershipAsync()
    {
        await Engine.GetOrCreateProfileAsync(CurrentUserId, CurrentDisplayName);
        return await Engine.GetBenefitsAsync(CurrentUserId);
    }

    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual async Task<MembershipBenefitsDto> ActivateMembershipAsync(ActivateMembershipInputDto input)
    {
        var now = Engine.Now;
        await MembershipRepo.InsertAsync(new LearnerMembership(
            GuidGenerator.Create(), input.UserId, input.Type, now, now.AddDays(Math.Max(1, input.DurationDays)))
        {
            TenantId = CurrentTenant.Id,
            FamilyGroupId = input.FamilyGroupId,
            SourceOrderId = input.SourceOrderId,
            IsActive = true
        }, autoSave: true);
        return await Engine.GetBenefitsAsync(input.UserId);
    }

    public virtual async Task<GamificationConfigDto> GetConfigAsync() =>
        ToConfigDto(await Engine.GetOrCreateConfigAsync());

    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual async Task<GamificationConfigDto> UpdateConfigAsync(GamificationConfigDto input)
    {
        var config = await Engine.GetOrCreateConfigAsync();
        config.MaxHearts = Math.Max(1, input.MaxHearts);
        config.HeartRefillMinutes = Math.Max(1, input.HeartRefillMinutes);
        config.DailyFreeHearts = Math.Max(0, input.DailyFreeHearts);
        config.RewardedVideoEnabled = input.RewardedVideoEnabled;
        config.RewardedVideoHearts = Math.Max(0, input.RewardedVideoHearts);
        config.SpiritStonesPerCorrectAnswer = Math.Max(0, input.SpiritStonesPerCorrectAnswer);
        config.SpiritStonesPerStar = Math.Max(0, input.SpiritStonesPerStar);
        config.CheckInRewardSpiritStones = Math.Max(0, input.CheckInRewardSpiritStones);
        config.MakeupCheckInCostSpiritStones = Math.Max(0, input.MakeupCheckInCostSpiritStones);
        config.PetFeedCostSpiritStones = Math.Max(0, input.PetFeedCostSpiritStones);
        config.WrongAnswerCapacityFree = Math.Max(0, input.WrongAnswerCapacityFree);
        config.WrongAnswerCapacityPremium = Math.Max(0, input.WrongAnswerCapacityPremium);
        config.BattleInviteExpireMinutes = Math.Max(1, input.BattleInviteExpireMinutes);
        config.BattleQuestionCount = Math.Max(1, input.BattleQuestionCount);
        config.GameQuestionCount = Math.Max(1, input.GameQuestionCount);
        await ConfigRepo.UpdateAsync(config, autoSave: true);
        return ToConfigDto(config);
    }

    private static GamificationConfigDto ToConfigDto(GamificationConfig c) => new GamificationConfigDto
    {
        MaxHearts = c.MaxHearts, HeartRefillMinutes = c.HeartRefillMinutes,
        DailyFreeHearts = c.DailyFreeHearts, RewardedVideoEnabled = c.RewardedVideoEnabled,
        RewardedVideoHearts = c.RewardedVideoHearts,
        SpiritStonesPerCorrectAnswer = c.SpiritStonesPerCorrectAnswer,
        SpiritStonesPerStar = c.SpiritStonesPerStar,
        CheckInRewardSpiritStones = c.CheckInRewardSpiritStones,
        MakeupCheckInCostSpiritStones = c.MakeupCheckInCostSpiritStones,
        PetFeedCostSpiritStones = c.PetFeedCostSpiritStones,
        WrongAnswerCapacityFree = c.WrongAnswerCapacityFree,
        WrongAnswerCapacityPremium = c.WrongAnswerCapacityPremium,
        BattleInviteExpireMinutes = c.BattleInviteExpireMinutes,
        BattleQuestionCount = c.BattleQuestionCount,
        GameQuestionCount = c.GameQuestionCount
    };

    // ---------- Bạn bè ----------

    public virtual async Task<List<FriendDto>> GetFriendsAsync()
    {
        var userId = CurrentUserId;
        await Engine.GetOrCreateProfileAsync(userId, CurrentDisplayName);
        var friendships = await FriendshipRepo.GetListAsync(
            x => x.UserId == userId || x.FriendUserId == userId);
        var result = new List<FriendDto>();
        foreach (var friendship in friendships)
        {
            var otherId = friendship.UserId == userId ? friendship.FriendUserId : friendship.UserId;
            var otherProfile = await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == otherId);
            result.Add(new FriendDto
            {
                UserId = otherId,
                DisplayName = otherProfile?.DisplayName,
                Status = friendship.Status,
                IsIncomingRequest = friendship.FriendUserId == userId && friendship.Status == FriendshipStatus.Pending,
                TotalStars = otherProfile?.TotalStars ?? 0,
                Level = otherProfile?.Level ?? 1
            });
        }
        return result;
    }

    public virtual async Task<FriendDto> AddFriendAsync(AddFriendInputDto input)
    {
        var userId = CurrentUserId;
        if (input.FriendUserId == userId)
        {
            throw new BusinessException("EnglishCenter:CannotAddSelf", "Không thể kết bạn với chính mình.");
        }
        var existing = await FriendshipRepo.FirstOrDefaultAsync(x =>
            (x.UserId == userId && x.FriendUserId == input.FriendUserId)
            || (x.UserId == input.FriendUserId && x.FriendUserId == userId));
        if (existing == null)
        {
            existing = new LearnerFriendship(GuidGenerator.Create(), userId, input.FriendUserId)
            {
                TenantId = CurrentTenant.Id,
                Status = FriendshipStatus.Pending
            };
            await FriendshipRepo.InsertAsync(existing, autoSave: true);
        }
        var otherProfile = await ProfileRepo.FirstOrDefaultAsync(x => x.UserId == input.FriendUserId);
        return new FriendDto
        {
            UserId = input.FriendUserId,
            DisplayName = otherProfile?.DisplayName,
            Status = existing.Status,
            TotalStars = otherProfile?.TotalStars ?? 0,
            Level = otherProfile?.Level ?? 1
        };
    }

    public virtual async Task AcceptFriendAsync(Guid friendUserId)
    {
        var friendship = await FriendshipRepo.FirstOrDefaultAsync(x =>
            x.UserId == friendUserId && x.FriendUserId == CurrentUserId);
        if (friendship == null)
        {
            throw new BusinessException("EnglishCenter:FriendRequestNotFound", "Không tìm thấy lời mời kết bạn.");
        }
        friendship.Status = FriendshipStatus.Accepted;
        await FriendshipRepo.UpdateAsync(friendship, autoSave: true);
    }
}
