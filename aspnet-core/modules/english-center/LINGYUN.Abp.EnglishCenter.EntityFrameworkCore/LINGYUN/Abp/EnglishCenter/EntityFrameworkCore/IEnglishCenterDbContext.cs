using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Learning;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Data;
using Volo.Abp.EntityFrameworkCore;

namespace LINGYUN.Abp.EnglishCenter.EntityFrameworkCore;

[ConnectionStringName(EnglishCenterConsts.ConnectionStringName)]
public interface IEnglishCenterDbContext : IEfCoreDbContext
{
    DbSet<BranchProfile> BranchProfiles { get; }
    DbSet<Room> Rooms { get; }
    DbSet<Shift> Shifts { get; }
    DbSet<AcademicTerm> AcademicTerms { get; }
    DbSet<Lead> Leads { get; }
    DbSet<Appointment> Appointments { get; }
    DbSet<StudentProfile> StudentProfiles { get; }
    DbSet<ParentProfile> ParentProfiles { get; }
    DbSet<StudentParent> StudentParents { get; }
    DbSet<TeacherProfile> TeacherProfiles { get; }
    DbSet<Course> Courses { get; }
    DbSet<CourseStage> CourseStages { get; }
    DbSet<CourseUnit> CourseUnits { get; }
    DbSet<CourseChapter> CourseChapters { get; }
    DbSet<Question> Questions { get; }
    DbSet<ClassGroup> Classes { get; }
    DbSet<ClassStudent> ClassStudents { get; }
    DbSet<ClassSession> ClassSessions { get; }
    DbSet<Attendance> Attendances { get; }
    DbSet<MakeupCredit> MakeupCredits { get; }
    DbSet<TuitionPackage> TuitionPackages { get; }
    DbSet<Invoice> Invoices { get; }
    DbSet<Payment> Payments { get; }
    DbSet<Receipt> Receipts { get; }
    DbSet<CashbookEntry> CashbookEntrys { get; }
    DbSet<Payroll> Payrolls { get; }
    DbSet<Membership> Memberships { get; }
    DbSet<Lesson> Lessons { get; }
    DbSet<Homework> Homeworks { get; }
    DbSet<HomeworkSubmission> HomeworkSubmissions { get; }
    DbSet<Exam> Exams { get; }
    DbSet<ExamAttempt> ExamAttempts { get; }
    DbSet<Vocabulary> Vocabularys { get; }
    DbSet<SrsCard> SrsCards { get; }
    DbSet<Mastery> Masterys { get; }
    DbSet<AiUsage> AiUsages { get; }
    DbSet<LeaveRequest> LeaveRequests { get; }
    DbSet<StudentChangeRequest> StudentChangeRequests { get; }
    DbSet<StudentCareTask> StudentCareTasks { get; }
    DbSet<CourseCertificate> CourseCertificates { get; }
    DbSet<ListeningStory> ListeningStories { get; }
    DbSet<StoryCompletion> StoryCompletions { get; }
    DbSet<EcSetting> EcSettings { get; }
    DbSet<ZaloMessageLog> ZaloMessageLogs { get; }
    DbSet<ReferralCode> ReferralCodes { get; }
    DbSet<Referral> Referrals { get; }

    // Gamification/Learning (agent 5): DbSet để AddDefaultRepositories đăng ký IRepository
    DbSet<LearningAttempt> LearningAttempts { get; }
    DbSet<AttemptAnswer> AttemptAnswers { get; }
    DbSet<ChapterProgress> ChapterProgresses { get; }
    DbSet<WrongAnswer> WrongAnswers { get; }
    DbSet<GamificationConfig> GamificationConfigs { get; }
    DbSet<LearnerProfile> LearnerProfiles { get; }
    DbSet<LevelDefinition> LevelDefinitions { get; }
    DbSet<PetDefinition> PetDefinitions { get; }
    DbSet<UserPet> UserPets { get; }
    DbSet<ShopItem> ShopItems { get; }
    DbSet<UserInventoryItem> UserInventoryItems { get; }
    DbSet<AchievementDefinition> AchievementDefinitions { get; }
    DbSet<UserAchievement> UserAchievements { get; }
    DbSet<DailyCheckIn> DailyCheckIns { get; }
    DbSet<DailyChallenge> DailyChallenges { get; }
    DbSet<UserDailyChallengeProgress> UserDailyChallengeProgresses { get; }
    DbSet<Battle> Battles { get; }
    DbSet<LearnerFriendship> LearnerFriendships { get; }
    DbSet<FamilyGroup> FamilyGroups { get; }
    DbSet<FamilyMember> FamilyMembers { get; }
    DbSet<LearnerMembership> LearnerMemberships { get; }
    DbSet<LeagueEntry> LeagueEntries { get; }
}
