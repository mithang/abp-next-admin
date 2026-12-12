using LINGYUN.Abp.AIManagement.Chats;
using LINGYUN.Abp.AIManagement.EntityFrameworkCore;
using LINGYUN.Abp.AIManagement.Tokens;
using LINGYUN.Abp.AIManagement.Tools;
using LINGYUN.Abp.AIManagement.Workspaces;
using LINGYUN.Abp.BlobManagement;
using LINGYUN.Abp.BlobManagement.EntityFrameworkCore;
using LINGYUN.Abp.DataProtectionManagement;
using LINGYUN.Abp.DataProtectionManagement.EntityFrameworkCore;
using LINGYUN.Abp.Demo.Authors;
using LINGYUN.Abp.Demo.Books;
using LINGYUN.Abp.Demo.EntityFrameworkCore;
using LINGYUN.Abp.EnglishCenter;
using LINGYUN.Abp.EnglishCenter.EntityFrameworkCore;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.Gdpr;
using LINGYUN.Abp.Gdpr.EntityFrameworkCore;
using LINGYUN.Abp.Identity.EntityFrameworkCore;
using LINGYUN.Abp.LocalizationManagement;
using LINGYUN.Abp.LocalizationManagement.EntityFrameworkCore;
using LINGYUN.Abp.MessageService.Chat;
using LINGYUN.Abp.MessageService.EntityFrameworkCore;
using LINGYUN.Abp.MessageService.Groups;
using LINGYUN.Abp.Notifications;
using LINGYUN.Abp.Notifications.EntityFrameworkCore;
using LINGYUN.Abp.Saas.Editions;
using LINGYUN.Abp.Saas.EntityFrameworkCore;
using LINGYUN.Abp.Saas.Tenants;
using LINGYUN.Abp.TaskManagement;
using LINGYUN.Abp.TaskManagement.EntityFrameworkCore;
using LINGYUN.Abp.TextTemplating;
using LINGYUN.Abp.TextTemplating.EntityFrameworkCore;
using LINGYUN.Abp.WebhooksManagement;
using LINGYUN.Abp.WebhooksManagement.EntityFrameworkCore;
using LINGYUN.Platform.Datas;
using LINGYUN.Platform.EntityFrameworkCore;
using LINGYUN.Platform.Layouts;
using LINGYUN.Platform.Menus;
using LINGYUN.Platform.Messages;
using LINGYUN.Platform.Packages;
using LINGYUN.Platform.Portal;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.AuditLogging;
using Volo.Abp.AuditLogging.EntityFrameworkCore;
using Volo.Abp.Data;
using Volo.Abp.EntityFrameworkCore;
using Volo.Abp.FeatureManagement;
using Volo.Abp.FeatureManagement.EntityFrameworkCore;
using Volo.Abp.Identity;
using Volo.Abp.Identity.EntityFrameworkCore;
using Volo.Abp.OpenIddict.Applications;
using Volo.Abp.OpenIddict.Authorizations;
using Volo.Abp.OpenIddict.EntityFrameworkCore;
using Volo.Abp.OpenIddict.Scopes;
using Volo.Abp.OpenIddict.Tokens;
using Volo.Abp.PermissionManagement;
using Volo.Abp.PermissionManagement.EntityFrameworkCore;
using Volo.Abp.SettingManagement;
using Volo.Abp.SettingManagement.EntityFrameworkCore;

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore;

//[ReplaceDbContext(typeof(IAuditLoggingDbContext))]
//[ReplaceDbContext(typeof(IIdentityDbContext))]
//[ReplaceDbContext(typeof(IOpenIddictDbContext))]
//[ReplaceDbContext(typeof(ISaasDbContext))]
//[ReplaceDbContext(typeof(IFeatureManagementDbContext))]
//[ReplaceDbContext(typeof(ISettingManagementDbContext))]
//[ReplaceDbContext(typeof(IPermissionManagementDbContext))]
//[ReplaceDbContext(typeof(ITextTemplatingDbContext))]
//[ReplaceDbContext(typeof(ITaskManagementDbContext))]
//[ReplaceDbContext(typeof(IWebhooksManagementDbContext))]
//[ReplaceDbContext(typeof(IPlatformDbContext))]
//[ReplaceDbContext(typeof(ILocalizationDbContext))]
//[ReplaceDbContext(typeof(INotificationsDbContext))]
//[ReplaceDbContext(typeof(INotificationsDefinitionDbContext))]
//[ReplaceDbContext(typeof(IMessageServiceDbContext))]
//[ReplaceDbContext(typeof(IAbpDataProtectionManagementDbContext))]
//[ReplaceDbContext(typeof(IGdprDbContext))]
//[ReplaceDbContext(typeof(IDemoDbContext))]
//[ReplaceDbContext(typeof(IAIManagementDbContext))]
//[ReplaceDbContext(typeof(IEnglishCenterDbContext))]
//[ReplaceDbContext(typeof(IBlobManagementDbContext))]

[ConnectionStringName("Default")]
public partial class SingleMigrationsDbContext : 
    AbpDbContext<SingleMigrationsDbContext>,
    IAuditLoggingDbContext,
    IIdentityDbContext,
    IOpenIddictDbContext,
    ISaasDbContext,
    IFeatureManagementDbContext,
    ISettingManagementDbContext,
    IPermissionManagementDbContext,
    ITextTemplatingDbContext,
    ITaskManagementDbContext,
    IWebhooksManagementDbContext,
    IPlatformDbContext,
    ILocalizationDbContext,
    INotificationsDbContext,
    INotificationsDefinitionDbContext,
    IMessageServiceDbContext,
    IAbpDataProtectionManagementDbContext,
    IGdprDbContext,
    IDemoDbContext,
    IAIManagementDbContext,
    IBlobManagementDbContext,
    IEnglishCenterDbContext
{
    public SingleMigrationsDbContext(DbContextOptions<SingleMigrationsDbContext> options)
        : base(options)
    {

    }

    public DbSet<AuditLog> AuditLogs { get; set; }

    public DbSet<AuditLogExcelFile> AuditLogExcelFiles { get; set; }

    public DbSet<IdentityUser> Users { get; set; }

    public DbSet<IdentityRole> Roles { get; set; }

    public DbSet<IdentityClaimType> ClaimTypes { get; set; }

    public DbSet<OrganizationUnit> OrganizationUnits { get; set; }

    public DbSet<IdentitySecurityLog> SecurityLogs { get; set; }

    public DbSet<IdentityLinkUser> LinkUsers { get; set; }

    public DbSet<IdentityUserDelegation> UserDelegations { get; set; }

    public DbSet<IdentitySession> Sessions { get; set; }

    public DbSet<OpenIddictApplication> Applications { get; set; }

    public DbSet<OpenIddictAuthorization> Authorizations { get; set; }

    public DbSet<OpenIddictScope> Scopes { get; set; }

    public DbSet<OpenIddictToken> Tokens { get; set; }

    public DbSet<Edition> Editions { get; set; }

    public DbSet<Tenant> Tenants { get; set; }

    public DbSet<TenantConnectionString> TenantConnectionStrings { get; set; }

    public DbSet<FeatureGroupDefinitionRecord> FeatureGroups { get; set; }

    public DbSet<FeatureDefinitionRecord> Features { get; set; }

    public DbSet<FeatureValue> FeatureValues { get; set; }

    public DbSet<Setting> Settings { get; set; }

    public DbSet<SettingDefinitionRecord> SettingDefinitionRecords { get; set; }

    public DbSet<PermissionGroupDefinitionRecord> PermissionGroups { get; set; }

    public DbSet<PermissionDefinitionRecord> Permissions { get; set; }

    public DbSet<PermissionGrant> PermissionGrants { get; set; }

    public DbSet<ResourcePermissionGrant> ResourcePermissionGrants { get; set; }

    public DbSet<TextTemplate> TextTemplates { get; set; }

    public DbSet<TextTemplateDefinition> TextTemplateDefinitions { get; set; }

    public DbSet<BackgroundJobInfo> BackgroundJobInfos { get; set; }

    public DbSet<BackgroundJobAction> BackgroundJobAction { get; set; }

    public DbSet<BackgroundJobLog> BackgroundJobLogs { get; set; }

    public DbSet<WebhookSendRecord> WebhookSendRecord { get; set; }

    public DbSet<WebhookGroupDefinitionRecord> WebhookGroupDefinitionRecords { get; set; }

    public DbSet<WebhookDefinitionRecord> WebhookDefinitionRecords { get; set; }

    public DbSet<Menu> Menus { get; set; }

    public DbSet<Layout> Layouts { get; set; }

    public DbSet<RoleMenu> RoleMenus { get; set; }

    public DbSet<UserMenu> UserMenus { get; set; }

    public DbSet<UserFavoriteMenu> UserFavoriteMenus { get; set; }

    // Namespace của project này nằm dưới LINGYUN.Abp, trong khi framework có namespace LINGYUN.Abp.Data.*,
    // Tên đơn Data sẽ bị phân giải thành namespace, vì vậy ở đây dùng tên đủ điều kiện
    public DbSet<LINGYUN.Platform.Datas.Data> Datas { get; set; }

    public DbSet<DataItem> DataItems { get; set; }

    public DbSet<Package> Packages { get; set; }

    public DbSet<PackageBlob> PackageBlobs { get; set; }

    public DbSet<Enterprise> Enterprises { get; set; }

    public DbSet<EmailMessage> EmailMessages { get; set; }

    public DbSet<SmsMessage> SmsMessages { get; set; }

    public DbSet<Resource> Resources { get; set; }

    public DbSet<Language> Languages { get; set; }

    public DbSet<Text> Texts { get; set; }

    public DbSet<Notification> Notifications { get; set; }

    public DbSet<UserNotification> UserNotifications { get; set; }

    public DbSet<UserSubscribe> UserSubscribes { get; set; }

    public DbSet<NotificationSendRecord> NotificationSendRecords { get; set; }

    public DbSet<NotificationDefinitionGroupRecord> NotificationDefinitionGroupRecords { get; set; }

    public DbSet<NotificationDefinitionRecord> NotificationDefinitionRecords { get; set; }

    public DbSet<UserMessage> UserMessages { get; set; }

    public DbSet<GroupMessage> GroupMessages { get; set; }

    public DbSet<UserChatFriend> UserChatFriends { get; set; }

    public DbSet<UserChatSetting> UserChatSettings { get; set; }

    public DbSet<GroupChatBlack> GroupChatBlacks { get; set; }

    public DbSet<ChatGroup> ChatGroups { get; set; }

    public DbSet<UserChatGroup> UserChatGroups { get; set; }

    public DbSet<UserChatCard> UserChatCards { get; set; }

    public DbSet<UserGroupCard> UserGroupCards { get; set; }

    public DbSet<EntityTypeInfo> EntityTypeInfos { get; set; }

    public DbSet<GdprRequest> Requests { get; set; }

    public DbSet<Book> Books { get; set; }

    public DbSet<Author> Authors { get; set; }

    public DbSet<WorkspaceDefinitionRecord> WorkspaceDefinitions { get; set; }

    public DbSet<AIToolDefinitionRecord> AIToolDefinitions { get; set; }

    public DbSet<TextChatMessageRecord> TextChatMessageRecords { get; set; }

    public DbSet<ConversationRecord> ConversationRecords { get; set; }

    public DbSet<TokenUsageRecord> TokenUsageRecords { get; set; }

    public DbSet<BlobContainer> BlobContainers { get; set; }

    public DbSet<Blob> Blobs { get; set; }

    public DbSet<BranchProfile> BranchProfiles { get; set; }
    public DbSet<Room> Rooms { get; set; }
    public DbSet<Shift> Shifts { get; set; }
    public DbSet<AcademicTerm> AcademicTerms { get; set; }
    public DbSet<Lead> Leads { get; set; }
    public DbSet<Appointment> Appointments { get; set; }
    public DbSet<StudentProfile> StudentProfiles { get; set; }
    public DbSet<ParentProfile> ParentProfiles { get; set; }
    public DbSet<StudentParent> StudentParents { get; set; }
    public DbSet<TeacherProfile> TeacherProfiles { get; set; }
    public DbSet<Course> Courses { get; set; }
    public DbSet<CourseStage> CourseStages { get; set; }
    public DbSet<CourseUnit> CourseUnits { get; set; }
    public DbSet<CourseChapter> CourseChapters { get; set; }
    public DbSet<Question> Questions { get; set; }
    public DbSet<ClassGroup> Classes { get; set; }
    public DbSet<ClassStudent> ClassStudents { get; set; }
    public DbSet<ClassSession> ClassSessions { get; set; }
    public DbSet<Attendance> Attendances { get; set; }
    public DbSet<MakeupCredit> MakeupCredits { get; set; }
    public DbSet<TuitionPackage> TuitionPackages { get; set; }
    public DbSet<Invoice> Invoices { get; set; }
    public DbSet<Payment> Payments { get; set; }
    public DbSet<Receipt> Receipts { get; set; }
    public DbSet<CashbookEntry> CashbookEntrys { get; set; }
    public DbSet<Payroll> Payrolls { get; set; }
    public DbSet<Membership> Memberships { get; set; }
    public DbSet<Lesson> Lessons { get; set; }
    public DbSet<Homework> Homeworks { get; set; }
    public DbSet<HomeworkSubmission> HomeworkSubmissions { get; set; }
    public DbSet<Exam> Exams { get; set; }
    public DbSet<ExamAttempt> ExamAttempts { get; set; }
    public DbSet<Vocabulary> Vocabularys { get; set; }
    public DbSet<SrsCard> SrsCards { get; set; }
    public DbSet<Mastery> Masterys { get; set; }
    public DbSet<AiUsage> AiUsages { get; set; }
    public DbSet<LeaveRequest> LeaveRequests { get; set; }
    public DbSet<StudentChangeRequest> StudentChangeRequests { get; set; }
    public DbSet<StudentCareTask> StudentCareTasks { get; set; }
    public DbSet<CourseCertificate> CourseCertificates { get; set; }
    public DbSet<ListeningStory> ListeningStories { get; set; }
    public DbSet<StoryCompletion> StoryCompletions { get; set; }
    public DbSet<EcSetting> EcSettings { get; set; }
    public DbSet<ZaloMessageLog> ZaloMessageLogs { get; set; }

    public DbSet<LearningAttempt> LearningAttempts { get; set; }
    public DbSet<AttemptAnswer> AttemptAnswers { get; set; }
    public DbSet<ChapterProgress> ChapterProgresses { get; set; }
    public DbSet<WrongAnswer> WrongAnswers { get; set; }
    public DbSet<GamificationConfig> GamificationConfigs { get; set; }
    public DbSet<LearnerProfile> LearnerProfiles { get; set; }
    public DbSet<LevelDefinition> LevelDefinitions { get; set; }
    public DbSet<PetDefinition> PetDefinitions { get; set; }
    public DbSet<UserPet> UserPets { get; set; }
    public DbSet<ShopItem> ShopItems { get; set; }
    public DbSet<UserInventoryItem> UserInventoryItems { get; set; }
    public DbSet<AchievementDefinition> AchievementDefinitions { get; set; }
    public DbSet<UserAchievement> UserAchievements { get; set; }
    public DbSet<DailyCheckIn> DailyCheckIns { get; set; }
    public DbSet<DailyChallenge> DailyChallenges { get; set; }
    public DbSet<UserDailyChallengeProgress> UserDailyChallengeProgresses { get; set; }
    public DbSet<Battle> Battles { get; set; }
    public DbSet<LearnerFriendship> LearnerFriendships { get; set; }
    public DbSet<FamilyGroup> FamilyGroups { get; set; }
    public DbSet<FamilyMember> FamilyMembers { get; set; }
    public DbSet<LearnerMembership> LearnerMemberships { get; set; }
    public DbSet<LeagueEntry> LeagueEntries { get; set; }
    public DbSet<ReferralCode> ReferralCodes { get; set; }
    public DbSet<Referral> Referrals { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ConfigureAuditLogging();
        modelBuilder.ConfigureIdentity();
        modelBuilder.ConfigureOpenIddict();
        modelBuilder.ConfigureSaas();
        modelBuilder.ConfigureFeatureManagement();
        modelBuilder.ConfigureSettingManagement();
        modelBuilder.ConfigurePermissionManagement();
        modelBuilder.ConfigureTextTemplating();
        modelBuilder.ConfigureTaskManagement();
        modelBuilder.ConfigureWebhooksManagement();
        modelBuilder.ConfigurePlatform();
        modelBuilder.ConfigureLocalization();
        modelBuilder.ConfigureNotifications();
        modelBuilder.ConfigureNotificationsDefinition();
        modelBuilder.ConfigureMessageService();
        modelBuilder.ConfigureDataProtectionManagement();
        modelBuilder.ConfigureGdpr();

        modelBuilder.ConfigureDemo();

        modelBuilder.ConfigureAIManagement();

        modelBuilder.ConfigureBlobManagement();

        modelBuilder.ConfigureEnglishCenter();
        ConfigureLearningGamification(modelBuilder);

        modelBuilder.ConfigureIdentityUserInactive();

        modelBuilder.Entity<ResourcePermissionGrant>(b =>
        {
            var maxResourceNameLength = modelBuilder.IsUsingMySQL() ? 128 : PermissionGrantConsts.MaxResourceNameLength;
            var maxResourceKeyLength = modelBuilder.IsUsingMySQL() ? 128 : PermissionGrantConsts.MaxResourceKeyLength;

            b.Property(x => x.ResourceName).HasMaxLength(maxResourceNameLength).IsRequired();
            b.Property(x => x.ResourceKey).HasMaxLength(maxResourceKeyLength).IsRequired();
        });
    }
    partial void ConfigureLearningGamification(ModelBuilder modelBuilder);
}
