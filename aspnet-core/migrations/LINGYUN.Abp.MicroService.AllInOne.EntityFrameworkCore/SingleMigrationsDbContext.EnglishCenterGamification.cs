// Mirror cấu hình model Learning/Gamification cho DbContext migration tập trung
// (SingleMigrationsDbContext) để migration tạo đủ 21 bảng Ec* gamification/learning.
// Nguồn gốc: modules/english-center/.../EntityFrameworkCore/Gamification/
// EnglishCenterDbContextLearningGamification.cs (partial của EnglishCenterDbContext,
// agent 5). Khi agent 5 đổi model, cập nhật cả hai nơi hoặc tách extension dùng chung.
using LINGYUN.Abp.EnglishCenter;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.EntityFrameworkCore.Modeling;

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore;

/// <summary>
/// Phần Learning/Gamification của DbContext (agent 5). Backend core cần:
/// - khai báo EnglishCenterDbContext là partial class,
/// - khai báo + gọi: partial void ConfigureLearningGamification(ModelBuilder modelBuilder);
///   trong OnModelCreating,
/// - AddDefaultRepositories(includeAllEntities: true) để generic IRepository hoạt động.
/// </summary>
public partial class SingleMigrationsDbContext
{
    partial void ConfigureLearningGamification(ModelBuilder modelBuilder)
    {
        var prefix = EnglishCenterConsts.DbTablePrefix; // "Ec"
        var schema = EnglishCenterConsts.DbSchema;

        modelBuilder.Entity<LearningAttempt>(b =>
        {
            b.ToTable(prefix + "LearningAttempts", schema);
            b.ConfigureByConvention();
            b.Property(x => x.QuestionIdsJson).HasMaxLength(4000);
            b.HasIndex(x => new { x.UserId, x.Status });
            b.HasIndex(x => x.BattleId);
            b.HasIndex(x => x.CourseChapterId);
        });

        modelBuilder.Entity<AttemptAnswer>(b =>
        {
            b.ToTable(prefix + "AttemptAnswers", schema);
            b.ConfigureByConvention();
            b.Property(x => x.SkillTag).HasMaxLength(128);
            b.Property(x => x.UserAnswerJson).HasMaxLength(4000);
            b.HasIndex(x => new { x.UserId, x.AnsweredAt });
            b.HasIndex(x => x.AttemptId);
            b.HasIndex(x => x.QuestionId);
        });

        modelBuilder.Entity<ChapterProgress>(b =>
        {
            b.ToTable(prefix + "ChapterProgresses", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.UserId, x.CourseChapterId }).IsUnique();
        });

        modelBuilder.Entity<WrongAnswer>(b =>
        {
            b.ToTable(prefix + "WrongAnswers", schema);
            b.ConfigureByConvention();
            b.Property(x => x.SkillTag).HasMaxLength(128);
            b.HasIndex(x => new { x.UserId, x.QuestionId }).IsUnique();
            b.HasIndex(x => new { x.UserId, x.IsResolved, x.NextReviewAt });
        });

        modelBuilder.Entity<GamificationConfig>(b =>
        {
            b.ToTable(prefix + "GamificationConfigs", schema);
            b.ConfigureByConvention();
        });

        modelBuilder.Entity<LearnerProfile>(b =>
        {
            b.ToTable(prefix + "LearnerProfiles", schema);
            b.ConfigureByConvention();
            b.Property(x => x.DisplayName).HasMaxLength(256);
            b.Property(x => x.LastDailyHeartGrantDate).HasMaxLength(10);
            b.Property(x => x.LastCheckInDate).HasMaxLength(10);
            b.HasIndex(x => x.UserId).IsUnique();
            b.HasIndex(x => x.TotalStars);
        });

        modelBuilder.Entity<LevelDefinition>(b =>
        {
            b.ToTable(prefix + "LevelDefinitions", schema);
            b.ConfigureByConvention();
            b.Property(x => x.NameVi).IsRequired().HasMaxLength(128);
            b.Property(x => x.NameEn).IsRequired().HasMaxLength(128);
            b.Property(x => x.Icon).HasMaxLength(64);
            b.HasIndex(x => new { x.TenantId, x.Level }).IsUnique();
        });

        modelBuilder.Entity<PetDefinition>(b =>
        {
            b.ToTable(prefix + "PetDefinitions", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Code).IsRequired().HasMaxLength(64);
            b.Property(x => x.NameVi).IsRequired().HasMaxLength(128);
            b.Property(x => x.NameEn).IsRequired().HasMaxLength(128);
            b.Property(x => x.Icon).HasMaxLength(64);
            b.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<UserPet>(b =>
        {
            b.ToTable(prefix + "UserPets", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Nickname).HasMaxLength(128);
            b.Ignore(x => x.PetLevel);
            b.HasIndex(x => new { x.UserId, x.PetDefinitionId }).IsUnique();
        });

        modelBuilder.Entity<ShopItem>(b =>
        {
            b.ToTable(prefix + "ShopItems", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Code).IsRequired().HasMaxLength(64);
            b.Property(x => x.NameVi).IsRequired().HasMaxLength(256);
            b.Property(x => x.NameEn).IsRequired().HasMaxLength(256);
            b.Property(x => x.Icon).HasMaxLength(64);
            b.Property(x => x.StyleValue).HasMaxLength(512);
            b.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<UserInventoryItem>(b =>
        {
            b.ToTable(prefix + "UserInventoryItems", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.UserId, x.ShopItemId }).IsUnique();
        });

        modelBuilder.Entity<AchievementDefinition>(b =>
        {
            b.ToTable(prefix + "AchievementDefinitions", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Code).IsRequired().HasMaxLength(64);
            b.Property(x => x.NameVi).IsRequired().HasMaxLength(256);
            b.Property(x => x.NameEn).IsRequired().HasMaxLength(256);
            b.Property(x => x.Icon).HasMaxLength(64);
            b.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<UserAchievement>(b =>
        {
            b.ToTable(prefix + "UserAchievements", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.UserId, x.AchievementDefinitionId }).IsUnique();
        });

        modelBuilder.Entity<DailyCheckIn>(b =>
        {
            b.ToTable(prefix + "DailyCheckIns", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Date).IsRequired().HasMaxLength(10);
            b.HasIndex(x => new { x.UserId, x.Date }).IsUnique();
        });

        modelBuilder.Entity<DailyChallenge>(b =>
        {
            b.ToTable(prefix + "DailyChallenges", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Date).IsRequired().HasMaxLength(10);
            b.Property(x => x.TitleVi).IsRequired().HasMaxLength(256);
            b.Property(x => x.TitleEn).IsRequired().HasMaxLength(256);
            b.HasIndex(x => new { x.TenantId, x.Date }).IsUnique();
        });

        modelBuilder.Entity<UserDailyChallengeProgress>(b =>
        {
            b.ToTable(prefix + "UserDailyChallengeProgresses", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.UserId, x.DailyChallengeId }).IsUnique();
        });

        modelBuilder.Entity<Battle>(b =>
        {
            b.ToTable(prefix + "Battles", schema);
            b.ConfigureByConvention();
            b.Property(x => x.InviteCode).IsRequired().HasMaxLength(16);
            b.Property(x => x.QuestionIdsJson).HasMaxLength(4000);
            b.HasIndex(x => x.InviteCode);
            b.HasIndex(x => x.CreatorUserId);
            b.HasIndex(x => x.OpponentUserId);
            b.HasIndex(x => x.WinnerUserId);
        });

        modelBuilder.Entity<LearnerFriendship>(b =>
        {
            b.ToTable(prefix + "LearnerFriendships", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.UserId, x.FriendUserId }).IsUnique();
        });

        modelBuilder.Entity<FamilyGroup>(b =>
        {
            b.ToTable(prefix + "FamilyGroups", schema);
            b.ConfigureByConvention();
            b.Property(x => x.Name).IsRequired().HasMaxLength(256);
            b.Property(x => x.InviteCode).IsRequired().HasMaxLength(32);
            b.HasIndex(x => x.InviteCode).IsUnique();
            b.HasIndex(x => x.OwnerUserId);
        });

        modelBuilder.Entity<FamilyMember>(b =>
        {
            b.ToTable(prefix + "FamilyMembers", schema);
            b.ConfigureByConvention();
            b.HasIndex(x => new { x.FamilyGroupId, x.UserId }).IsUnique();
            b.HasIndex(x => x.UserId);
        });

        modelBuilder.Entity<LearnerMembership>(b =>
        {
            b.ToTable(prefix + "LearnerMemberships", schema);
            b.ConfigureByConvention();
            b.Property(x => x.SourceOrderId).HasMaxLength(128);
            b.HasIndex(x => new { x.UserId, x.IsActive, x.EndsAt });
            b.HasIndex(x => x.FamilyGroupId);
        });

        modelBuilder.Entity<LeagueEntry>(b =>
        {
            b.ToTable(prefix + "LeagueEntries", schema);
            b.ConfigureByConvention();
            b.Property(x => x.WeekStartDate).IsRequired().HasMaxLength(10);
            b.HasIndex(x => new { x.UserId, x.WeekStartDate }).IsUnique();
            b.HasIndex(x => x.WeekStartDate);
        });
    }
}
