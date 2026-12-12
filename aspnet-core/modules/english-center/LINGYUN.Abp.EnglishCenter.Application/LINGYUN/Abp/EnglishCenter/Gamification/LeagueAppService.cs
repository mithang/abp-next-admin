using Microsoft.AspNetCore.Authorization;
using Volo.Abp;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>
/// League tuần opt-in (B13): tuần thứ Hai–Chủ Nhật giờ VN, XP tuần tính từ
/// mốc BaselineXp lúc opt-in trừ vào LearnerProfile.ExperiencePoints hiện có
/// (làm bài/truyện/game cộng XP là tự lên hạng, không cần ghi thêm ở nơi khác).
/// </summary>
[Authorize(GamificationPermissions.Gamification.Play)]
public class LeagueAppService : ApplicationService, ILeagueAppService
{
    protected LearnerEngine Engine { get; }
    protected IRepository<LeagueEntry, Guid> LeagueRepo { get; }
    protected IRepository<LearnerProfile, Guid> ProfileRepo { get; }

    public LeagueAppService(
        LearnerEngine engine,
        IRepository<LeagueEntry, Guid> leagueRepo,
        IRepository<LearnerProfile, Guid> profileRepo)
    {
        Engine = engine; LeagueRepo = leagueRepo; ProfileRepo = profileRepo;
    }

    private Guid CurrentUserId => CurrentUser.GetId();

    private string CurrentWeekStartKey() =>
        LeagueRules.WeekStartKey(VietnamTime.ToVietnam(Engine.Now));

    public virtual async Task<LeagueMeDto> GetMyLeagueAsync()
    {
        var userId = CurrentUserId;
        await Engine.GetOrCreateProfileAsync(userId, CurrentUser.Name ?? CurrentUser.UserName);
        var weekStart = CurrentWeekStartKey();
        var standings = await BuildStandingsAsync(weekStart);
        var mine = standings.FirstOrDefault(x => x.UserId == userId);
        var myWeeklyXp = mine?.WeeklyXp ?? 0;
        var (tier, tierNameVi, tierNameEn) = LeagueRules.TierFor(myWeeklyXp);

        return new LeagueMeDto
        {
            OptedIn = mine != null,
            WeekStartDate = weekStart,
            WeekEndDate = LeagueRules.WeekEndKey(weekStart),
            Tier = tier,
            TierNameVi = tierNameVi,
            TierNameEn = tierNameEn,
            MyRank = mine?.Rank,
            MyWeeklyXp = myWeeklyXp,
            TotalParticipants = standings.Count,
            PromotionCount = LeagueRules.PromotionCount,
            Entries = standings.Take(LeagueRules.MaxEntriesForLearner).ToList()
        };
    }

    public virtual async Task<LeagueOptInResultDto> OptInAsync()
    {
        var userId = CurrentUserId;
        var profile = await Engine.GetOrCreateProfileAsync(
            userId, CurrentUser.Name ?? CurrentUser.UserName);
        var weekStart = CurrentWeekStartKey();

        var existing = await LeagueRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.WeekStartDate == weekStart);
        if (existing != null)
        {
            // Idempotent: giữ nguyên baseline cũ, không reset XP tuần.
            return new LeagueOptInResultDto
            {
                OptedIn = true,
                AlreadyOptedIn = true,
                WeekStartDate = weekStart,
                WeekEndDate = LeagueRules.WeekEndKey(weekStart),
                BaselineXp = existing.BaselineXp
            };
        }

        var entry = new LeagueEntry(
            GuidGenerator.Create(), userId, weekStart, profile.ExperiencePoints, Engine.Now)
        {
            TenantId = CurrentTenant.Id
        };
        await LeagueRepo.InsertAsync(entry, autoSave: true);
        return new LeagueOptInResultDto
        {
            OptedIn = true,
            AlreadyOptedIn = false,
            WeekStartDate = weekStart,
            WeekEndDate = LeagueRules.WeekEndKey(weekStart),
            BaselineXp = entry.BaselineXp
        };
    }

    public virtual async Task<LeagueOptOutResultDto> OptOutAsync()
    {
        var userId = CurrentUserId;
        var weekStart = CurrentWeekStartKey();
        var existing = await LeagueRepo.FirstOrDefaultAsync(
            x => x.UserId == userId && x.WeekStartDate == weekStart);
        if (existing != null)
        {
            await LeagueRepo.DeleteAsync(existing, autoSave: true);
        }
        return new LeagueOptOutResultDto
        {
            OptedIn = false,
            WeekStartDate = weekStart,
            WeekEndDate = LeagueRules.WeekEndKey(weekStart)
        };
    }

    [Authorize(GamificationPermissions.Gamification.Manage)]
    public virtual async Task<LeagueAdminStandingsDto> GetAdminStandingsAsync(string? weekStartDate)
    {
        string weekStart;
        if (string.IsNullOrWhiteSpace(weekStartDate))
        {
            weekStart = CurrentWeekStartKey();
        }
        else if (LeagueRules.TryParseKey(weekStartDate, out var parsed))
        {
            // Chuẩn hoá về thứ Hai của tuần chứa ngày được truyền vào.
            weekStart = LeagueRules.WeekStartKey(parsed);
        }
        else
        {
            throw new BusinessException("EnglishCenter:LeagueInvalidWeek",
                "Ngày bắt đầu tuần không hợp lệ (định dạng yyyy-MM-dd).");
        }

        var standings = await BuildStandingsAsync(weekStart);
        return new LeagueAdminStandingsDto
        {
            WeekStartDate = weekStart,
            WeekEndDate = LeagueRules.WeekEndKey(weekStart),
            TotalParticipants = standings.Count,
            PromotionCount = LeagueRules.PromotionCount,
            Entries = standings
        };
    }

    /// <summary>
    /// Bảng xếp hạng đầy đủ của 1 tuần: chỉ người opt-in, weeklyXp giảm dần,
    /// hoà thì opt-in sớm hơn xếp trước. Rank tuần tự 1..n.
    /// </summary>
    private async Task<List<LeagueEntryDto>> BuildStandingsAsync(string weekStart)
    {
        var entries = await LeagueRepo.GetListAsync(x => x.WeekStartDate == weekStart);
        if (entries.Count == 0) return new List<LeagueEntryDto>();

        var userIds = entries.Select(x => x.UserId).ToList();
        var profiles = await ProfileRepo.GetListAsync(x => userIds.Contains(x.UserId));
        var profileByUser = profiles.ToDictionary(x => x.UserId);

        var ordered = entries
            .Select(entry =>
            {
                profileByUser.TryGetValue(entry.UserId, out var profile);
                return new
                {
                    entry.UserId,
                    DisplayName = profile?.DisplayName,
                    WeeklyXp = LeagueRules.WeeklyXp(
                        profile?.ExperiencePoints ?? entry.BaselineXp, entry.BaselineXp),
                    entry.OptedInAt
                };
            })
            .OrderByDescending(x => x.WeeklyXp)
            .ThenBy(x => x.OptedInAt)
            .ToList();

        return ordered.Select((x, i) =>
        {
            var (tier, tierNameVi, tierNameEn) = LeagueRules.TierFor(x.WeeklyXp);
            return new LeagueEntryDto
            {
                Rank = i + 1,
                UserId = x.UserId,
                DisplayName = x.DisplayName,
                WeeklyXp = x.WeeklyXp,
                Tier = tier,
                TierNameVi = tierNameVi,
                TierNameEn = tierNameEn,
                IsMe = x.UserId == CurrentUserId
            };
        }).ToList();
    }
}
