using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Data;
using Volo.Abp.EntityFrameworkCore;

namespace LINGYUN.Abp.EnglishCenter.EntityFrameworkCore;

/// <summary>
/// DbContext chính English Center (partial). Agent Gamification/Learning implement
/// partial ConfigureLearningGamification(ModelBuilder) trong file riêng thuộc
/// thư mục Gamification/Learning; chưa có implementation thì lời gọi được bỏ qua
/// khi biên dịch và module vẫn build được.
/// </summary>
[ConnectionStringName(EnglishCenterConsts.ConnectionStringName)]
public partial class EnglishCenterDbContext : AbpDbContext<EnglishCenterDbContext>, IEnglishCenterDbContext
{
    public DbSet<BranchProfile> BranchProfiles { get; set; } = default!;
    public DbSet<Room> Rooms { get; set; } = default!;
    public DbSet<Shift> Shifts { get; set; } = default!;
    public DbSet<AcademicTerm> AcademicTerms { get; set; } = default!;
    public DbSet<Lead> Leads { get; set; } = default!;
    public DbSet<Appointment> Appointments { get; set; } = default!;
    public DbSet<StudentProfile> StudentProfiles { get; set; } = default!;
    public DbSet<ParentProfile> ParentProfiles { get; set; } = default!;
    public DbSet<StudentParent> StudentParents { get; set; } = default!;
    public DbSet<TeacherProfile> TeacherProfiles { get; set; } = default!;
    public DbSet<Course> Courses { get; set; } = default!;
    public DbSet<CourseStage> CourseStages { get; set; } = default!;
    public DbSet<CourseUnit> CourseUnits { get; set; } = default!;
    public DbSet<CourseChapter> CourseChapters { get; set; } = default!;
    public DbSet<Question> Questions { get; set; } = default!;
    public DbSet<ClassGroup> Classes { get; set; } = default!;
    public DbSet<ClassStudent> ClassStudents { get; set; } = default!;
    public DbSet<ClassSession> ClassSessions { get; set; } = default!;
    public DbSet<Attendance> Attendances { get; set; } = default!;
    public DbSet<MakeupCredit> MakeupCredits { get; set; } = default!;
    public DbSet<TuitionPackage> TuitionPackages { get; set; } = default!;
    public DbSet<Invoice> Invoices { get; set; } = default!;
    public DbSet<Payment> Payments { get; set; } = default!;
    public DbSet<Receipt> Receipts { get; set; } = default!;
    public DbSet<CashbookEntry> CashbookEntrys { get; set; } = default!;
    public DbSet<Payroll> Payrolls { get; set; } = default!;
    public DbSet<Membership> Memberships { get; set; } = default!;
    public DbSet<Lesson> Lessons { get; set; } = default!;
    public DbSet<Homework> Homeworks { get; set; } = default!;
    public DbSet<HomeworkSubmission> HomeworkSubmissions { get; set; } = default!;
    public DbSet<Exam> Exams { get; set; } = default!;
    public DbSet<ExamAttempt> ExamAttempts { get; set; } = default!;
    public DbSet<Vocabulary> Vocabularys { get; set; } = default!;
    public DbSet<SrsCard> SrsCards { get; set; } = default!;
    public DbSet<Mastery> Masterys { get; set; } = default!;
    public DbSet<AiUsage> AiUsages { get; set; } = default!;
    public DbSet<LeaveRequest> LeaveRequests { get; set; } = default!;
    public DbSet<StudentChangeRequest> StudentChangeRequests { get; set; } = default!;
    public DbSet<StudentCareTask> StudentCareTasks { get; set; } = default!;
    public DbSet<CourseCertificate> CourseCertificates { get; set; } = default!;
    public DbSet<ListeningStory> ListeningStories { get; set; } = default!;
    public DbSet<StoryCompletion> StoryCompletions { get; set; } = default!;
    public DbSet<EcSetting> EcSettings { get; set; } = default!;
    public DbSet<ZaloMessageLog> ZaloMessageLogs { get; set; } = default!;
    public DbSet<ReferralCode> ReferralCodes { get; set; } = default!;
    public DbSet<Referral> Referrals { get; set; } = default!;


    // Gamification/Learning (agent 5): DbSet để AddDefaultRepositories đăng ký IRepository
    public DbSet<LearningAttempt> LearningAttempts { get; set; } = default!;
    public DbSet<AttemptAnswer> AttemptAnswers { get; set; } = default!;
    public DbSet<ChapterProgress> ChapterProgresses { get; set; } = default!;
    public DbSet<WrongAnswer> WrongAnswers { get; set; } = default!;
    public DbSet<GamificationConfig> GamificationConfigs { get; set; } = default!;
    public DbSet<LearnerProfile> LearnerProfiles { get; set; } = default!;
    public DbSet<LevelDefinition> LevelDefinitions { get; set; } = default!;
    public DbSet<PetDefinition> PetDefinitions { get; set; } = default!;
    public DbSet<UserPet> UserPets { get; set; } = default!;
    public DbSet<ShopItem> ShopItems { get; set; } = default!;
    public DbSet<UserInventoryItem> UserInventoryItems { get; set; } = default!;
    public DbSet<AchievementDefinition> AchievementDefinitions { get; set; } = default!;
    public DbSet<UserAchievement> UserAchievements { get; set; } = default!;
    public DbSet<DailyCheckIn> DailyCheckIns { get; set; } = default!;
    public DbSet<DailyChallenge> DailyChallenges { get; set; } = default!;
    public DbSet<UserDailyChallengeProgress> UserDailyChallengeProgresses { get; set; } = default!;
    public DbSet<Battle> Battles { get; set; } = default!;
    public DbSet<LearnerFriendship> LearnerFriendships { get; set; } = default!;
    public DbSet<FamilyGroup> FamilyGroups { get; set; } = default!;
    public DbSet<FamilyMember> FamilyMembers { get; set; } = default!;
    public DbSet<LearnerMembership> LearnerMemberships { get; set; } = default!;
    public DbSet<LeagueEntry> LeagueEntries { get; set; } = default!;

    public EnglishCenterDbContext(DbContextOptions<EnglishCenterDbContext> options) : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ConfigureEnglishCenter();
        ConfigureLearningGamification(modelBuilder);
    }

    partial void ConfigureLearningGamification(ModelBuilder modelBuilder);
}
