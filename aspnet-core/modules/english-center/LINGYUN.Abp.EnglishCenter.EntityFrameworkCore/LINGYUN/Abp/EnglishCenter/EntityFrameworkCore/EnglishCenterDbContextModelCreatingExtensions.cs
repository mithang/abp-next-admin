using Microsoft.EntityFrameworkCore;
using Volo.Abp;
using Volo.Abp.EntityFrameworkCore.Modeling;

namespace LINGYUN.Abp.EnglishCenter.EntityFrameworkCore;

public static class EnglishCenterDbContextModelCreatingExtensions
{
    public static void ConfigureEnglishCenter(this ModelBuilder builder)
    {
        Check.NotNull(builder, nameof(builder));

        builder.Entity<BranchProfile>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "BranchProfiles");
            b.ConfigureByConvention();
            b.HasIndex(x => x.OrganizationUnitId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.Address).HasMaxLength(4000);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.Property(x => x.Email).HasMaxLength(512);
            b.Property(x => x.OpeningHours).HasMaxLength(512);
            b.Property(x => x.VietQrBankBin).HasMaxLength(512);
            b.Property(x => x.VietQrAccountNo).HasMaxLength(512);
            b.Property(x => x.VietQrAccountName).HasMaxLength(512);
            b.HasIndex(x => x.OrganizationUnitId).IsUnique();
        });

        builder.Entity<Room>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Rooms");
            b.ConfigureByConvention();
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.Floor).HasMaxLength(512);
        });

        builder.Entity<Shift>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Shifts");
            b.ConfigureByConvention();
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.Name).HasMaxLength(512);
        });

        builder.Entity<AcademicTerm>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "AcademicTerms");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
        });

        builder.Entity<Lead>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Leads");
            b.ConfigureByConvention();
            b.Property(x => x.FullName).HasMaxLength(512);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.Property(x => x.Email).HasMaxLength(512);
            b.Property(x => x.Source).HasMaxLength(512);
            b.Property(x => x.Stage).HasMaxLength(512);
            b.HasIndex(x => x.Stage);
            b.HasIndex(x => x.BranchId);
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Note).HasMaxLength(4000);
            b.Property(x => x.LostReason).HasMaxLength(512);
            b.Property(x => x.NormalizedPhone).HasMaxLength(64);
            b.HasIndex(x => x.NormalizedPhone);
            b.Property(x => x.FollowUpNote).HasMaxLength(2000);
            b.HasIndex(x => x.NextFollowUpAt);
            b.HasIndex(x => x.AssignedToUserId);
        });

        builder.Entity<Appointment>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Appointments");
            b.ConfigureByConvention();
            b.HasIndex(x => x.LeadId);
            b.Property(x => x.FullName).HasMaxLength(512);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.HasIndex(x => x.TeacherId);
            b.Property(x => x.ResultNote).HasMaxLength(4000);
        });

        builder.Entity<StudentProfile>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "StudentProfiles");
            b.ConfigureByConvention();
            b.HasIndex(x => x.UserId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.FullName).HasMaxLength(512);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.Property(x => x.Email).HasMaxLength(512);
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Goal).HasMaxLength(4000);
            b.Property(x => x.GuardianName).HasMaxLength(512);
            b.Property(x => x.GuardianPhone).HasMaxLength(512);
        });

        builder.Entity<ParentProfile>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ParentProfiles");
            b.ConfigureByConvention();
            b.HasIndex(x => x.UserId);
            b.Property(x => x.FullName).HasMaxLength(512);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.Property(x => x.Email).HasMaxLength(512);
            b.Property(x => x.Address).HasMaxLength(4000);
            b.Property(x => x.Occupation).HasMaxLength(512);
        });

        builder.Entity<StudentParent>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "StudentParents");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.HasIndex(x => x.ParentId);
            b.Property(x => x.Relationship).HasMaxLength(512);
            b.HasIndex(x => new { x.StudentId, x.ParentId }).IsUnique();
        });

        builder.Entity<TeacherProfile>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "TeacherProfiles");
            b.ConfigureByConvention();
            b.HasIndex(x => x.UserId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.FullName).HasMaxLength(512);
            b.Property(x => x.Phone).HasMaxLength(512);
            b.HasIndex(x => x.Phone);
            b.Property(x => x.Email).HasMaxLength(512);
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.Specialties).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.HourlyRate).HasPrecision(18, 2);
            b.Property(x => x.RatePerSession).HasPrecision(18, 2);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Bio).HasMaxLength(4000);
        });

        builder.Entity<Course>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Courses");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.StageName).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
            b.Property(x => x.TuitionFee).HasPrecision(18, 2);
        });

        builder.Entity<CourseStage>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "CourseStages");
            b.ConfigureByConvention();
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
        });

        builder.Entity<CourseUnit>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "CourseUnits");
            b.ConfigureByConvention();
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
        });

        builder.Entity<CourseChapter>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "CourseChapters");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
        });

        builder.Entity<Question>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Questions");
            b.ConfigureByConvention();
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.Skill).HasMaxLength(512);
            b.Property(x => x.Content).HasMaxLength(4000);
            b.Property(x => x.OptionsJson).HasMaxLength(4000);
            b.Property(x => x.CorrectAnswer).HasMaxLength(512);
            b.Property(x => x.Explanation).HasMaxLength(4000);
            b.Property(x => x.AudioUrl).HasMaxLength(512);
            b.Property(x => x.ImageUrl).HasMaxLength(512);
            b.Property(x => x.Score).HasPrecision(18, 2);
            // B16 duyệt nội dung: dữ liệu cũ mặc định Approved ở migration.
            b.Property(x => x.ReviewStatus).HasMaxLength(32);
            b.HasIndex(x => x.ReviewStatus);
            b.Property(x => x.ReviewNote).HasMaxLength(4000);
        });

        builder.Entity<ClassGroup>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Classes");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.HasIndex(x => x.CourseId);
            b.HasIndex(x => x.BranchId);
            b.HasIndex(x => x.TeacherId);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.DaysOfWeek).HasMaxLength(512);
        });

        builder.Entity<ClassStudent>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ClassStudents");
            b.ConfigureByConvention();
            b.HasIndex(x => x.ClassId);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.HasIndex(x => new { x.ClassId, x.StudentId });
        });

        builder.Entity<ClassSession>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Sessions");
            b.ConfigureByConvention();
            b.HasIndex(x => x.ClassId);
            b.HasIndex(x => x.BranchId);
            b.HasIndex(x => x.TeacherId);
            b.HasIndex(x => x.Date);
            b.Property(x => x.Topic).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<Attendance>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Attendances");
            b.ConfigureByConvention();
            b.HasIndex(x => x.SessionId);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Note).HasMaxLength(4000);
            b.HasIndex(x => new { x.SessionId, x.StudentId }).IsUnique();
        });

        builder.Entity<MakeupCredit>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "MakeupCredits");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Reason).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
        });

        builder.Entity<TuitionPackage>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "TuitionPackages");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.Property(x => x.Name).HasMaxLength(512);
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.Price).HasPrecision(18, 2);
            b.Property(x => x.Description).HasMaxLength(4000);
        });

        builder.Entity<Invoice>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Invoices");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.HasIndex(x => x.StudentId);
            b.HasIndex(x => x.BranchId);
            b.Property(x => x.Amount).HasPrecision(18, 2);
            b.Property(x => x.Discount).HasPrecision(18, 2);
            b.Property(x => x.PaidAmount).HasPrecision(18, 2);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<Payment>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Payments");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.HasIndex(x => x.InvoiceId);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Amount).HasPrecision(18, 2);
            b.Property(x => x.Method).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Provider).HasMaxLength(512);
            b.Property(x => x.TransactionRef).HasMaxLength(512);
            b.Property(x => x.QrPayload).HasMaxLength(4000);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<Receipt>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Receipts");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(128);
            b.HasIndex(x => x.Code);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Amount).HasPrecision(18, 2);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<CashbookEntry>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "CashbookEntrys");
            b.ConfigureByConvention();
            b.HasIndex(x => x.Date);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.Category).HasMaxLength(512);
            b.Property(x => x.Amount).HasPrecision(18, 2);
            b.Property(x => x.Description).HasMaxLength(4000);
            b.HasIndex(x => x.BranchId);
        });

        builder.Entity<Payroll>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Payrolls");
            b.ConfigureByConvention();
            b.HasIndex(x => x.TeacherId);
            b.Property(x => x.Period).HasMaxLength(512);
            b.HasIndex(x => x.Period);
            b.Property(x => x.RatePerSession).HasPrecision(18, 2);
            b.Property(x => x.GrossAmount).HasPrecision(18, 2);
            b.Property(x => x.Bonus).HasPrecision(18, 2);
            b.Property(x => x.Deduction).HasPrecision(18, 2);
            b.Property(x => x.NetAmount).HasPrecision(18, 2);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
        });

        builder.Entity<Membership>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Memberships");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.HasIndex(x => x.ParentId);
            b.Property(x => x.PlanName).HasMaxLength(512);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.Price).HasPrecision(18, 2);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.MemberStudentIdsJson).HasMaxLength(4000);
        });

        builder.Entity<Lesson>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Lessons");
            b.ConfigureByConvention();
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.Title).HasMaxLength(512);
            b.Property(x => x.Content).HasMaxLength(4000);
            b.Property(x => x.VideoUrl).HasMaxLength(512);
            b.Property(x => x.MaterialUrl).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
        });

        builder.Entity<Homework>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Homeworks");
            b.ConfigureByConvention();
            b.HasIndex(x => x.ClassId);
            b.Property(x => x.Title).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
            b.HasIndex(x => x.DueAt);
            b.Property(x => x.MaxScore).HasPrecision(18, 2);
            b.Property(x => x.AttachmentUrl).HasMaxLength(512);
        });

        builder.Entity<HomeworkSubmission>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "HomeworkSubmissions");
            b.ConfigureByConvention();
            b.HasIndex(x => x.HomeworkId);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Content).HasMaxLength(4000);
            b.Property(x => x.AttachmentUrl).HasMaxLength(512);
            b.Property(x => x.Score).HasPrecision(18, 2);
            b.Property(x => x.Feedback).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
        });

        builder.Entity<Exam>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Exams");
            b.ConfigureByConvention();
            b.Property(x => x.Title).HasMaxLength(512);
            b.Property(x => x.Type).HasMaxLength(512);
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.TotalScore).HasPrecision(18, 2);
            b.Property(x => x.QuestionIdsJson).HasMaxLength(4000);
        });

        builder.Entity<ExamAttempt>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ExamAttempts");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Type).HasMaxLength(512);
            b.Property(x => x.Score).HasPrecision(18, 2);
            b.Property(x => x.MaxScore).HasPrecision(18, 2);
            b.Property(x => x.CefrResult).HasMaxLength(512);
            b.Property(x => x.AnswersJson).HasMaxLength(4000);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.CurrentLevel).HasMaxLength(512);
        });

        builder.Entity<Vocabulary>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Vocabularys");
            b.ConfigureByConvention();
            b.Property(x => x.Word).HasMaxLength(512);
            b.Property(x => x.MeaningVi).HasMaxLength(512);
            b.Property(x => x.Pronunciation).HasMaxLength(512);
            b.Property(x => x.Example).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
            b.Property(x => x.AudioUrl).HasMaxLength(512);
            b.Property(x => x.Topic).HasMaxLength(512);
        });

        builder.Entity<SrsCard>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "SrsCards");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Front).HasMaxLength(512);
            b.Property(x => x.Back).HasMaxLength(512);
            b.HasIndex(x => x.DueAt);
            b.Property(x => x.State).HasMaxLength(512);
        });

        builder.Entity<Mastery>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Masterys");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Skill).HasMaxLength(512);
            b.Property(x => x.Topic).HasMaxLength(512);
            b.Property(x => x.CefrLevel).HasMaxLength(512);
        });

        builder.Entity<AiUsage>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "AiUsages");
            b.ConfigureByConvention();
            b.HasIndex(x => x.UserId);
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Feature).HasMaxLength(512);
            b.Property(x => x.Cost).HasPrecision(18, 2);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<LeaveRequest>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "LeaveRequests");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.HasIndex(x => x.ParentId);
            b.HasIndex(x => x.SessionId);
            b.Property(x => x.Reason).HasMaxLength(512);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.ReviewNote).HasMaxLength(512);
        });

        builder.Entity<StudentChangeRequest>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "StudentChangeRequests");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Type).HasMaxLength(512);
            b.HasIndex(x => x.Type);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Reason).HasMaxLength(4000);
            b.HasIndex(x => x.FromClassId);
            b.HasIndex(x => x.ToClassId);
            b.HasIndex(x => x.InvoiceId);
            b.Property(x => x.RequestedAmount).HasPrecision(18, 2);
            b.Property(x => x.ApprovedAmount).HasPrecision(18, 2);
            b.Property(x => x.ReviewNote).HasMaxLength(4000);
            b.Property(x => x.ExecutionNote).HasMaxLength(4000);
        });

        builder.Entity<StudentCareTask>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "StudentCareTasks");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.Property(x => x.Title).HasMaxLength(512);
            b.Property(x => x.ReasonCodes).HasMaxLength(1024);
            b.Property(x => x.RiskLevel).HasMaxLength(32);
            b.Property(x => x.Priority).HasMaxLength(32);
            b.HasIndex(x => x.Priority);
            b.Property(x => x.Status).HasMaxLength(32);
            b.HasIndex(x => x.Status);
            b.HasIndex(x => x.AssigneeUserId);
            b.Property(x => x.AssigneeName).HasMaxLength(512);
            b.HasIndex(x => x.DueAt);
            b.Property(x => x.Note).HasMaxLength(4000);
            b.Property(x => x.Outcome).HasMaxLength(4000);
        });

        builder.Entity<CourseCertificate>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "CourseCertificates");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StudentId);
            b.HasIndex(x => x.ClassId);
            b.HasIndex(x => x.CourseId);
            b.Property(x => x.CertificateNo).HasMaxLength(32);
            b.HasIndex(x => x.CertificateNo).IsUnique();
            b.Property(x => x.VerificationCode).HasMaxLength(64);
            b.HasIndex(x => x.VerificationCode).IsUnique();
            b.Property(x => x.Status).HasMaxLength(32);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Grade).HasMaxLength(32);
            b.Property(x => x.CefrLevel).HasMaxLength(32);
            b.Property(x => x.RevokeReason).HasMaxLength(4000);
            b.Property(x => x.Note).HasMaxLength(4000);
        });

        builder.Entity<ListeningStory>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ListeningStories");
            b.ConfigureByConvention();
            b.Property(x => x.TitleVi).HasMaxLength(512);
            b.Property(x => x.TitleEn).HasMaxLength(512);
            b.HasIndex(x => x.TitleEn);
            b.HasIndex(x => x.Stage);
            b.Property(x => x.Level).HasMaxLength(32);
            b.Property(x => x.SummaryVi).HasMaxLength(2000);
            b.Property(x => x.SummaryEn).HasMaxLength(2000);
            b.Property(x => x.CoverIcon).HasMaxLength(64);
            // ScriptJson/VocabularyJson/QuestionsJson không giới hạn độ dài
            // (kịch bản dài hơn 4000 ký tự là bình thường).
            b.HasIndex(x => x.IsPublished);
            b.HasIndex(x => x.SortOrder);
        });

        builder.Entity<StoryCompletion>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "StoryCompletions");
            b.ConfigureByConvention();
            b.HasIndex(x => x.StoryId);
            b.HasIndex(x => x.UserId);
            b.HasIndex(x => new { x.StoryId, x.UserId }).IsUnique();
        });

        builder.Entity<EcSetting>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Settings");
            b.ConfigureByConvention();
            b.Property(x => x.Key).HasMaxLength(128);
            b.HasIndex(x => x.Key);
            b.Property(x => x.Value).HasMaxLength(512);
            b.Property(x => x.Description).HasMaxLength(4000);
            b.HasIndex(x => x.Key).IsUnique();
        });

        builder.Entity<ZaloMessageLog>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ZaloMessageLogs");
            b.ConfigureByConvention();
            b.Property(x => x.Recipient).HasMaxLength(512);
            b.Property(x => x.TemplateId).HasMaxLength(512);
            b.Property(x => x.Content).HasMaxLength(4000);
            b.Property(x => x.Status).HasMaxLength(512);
            b.HasIndex(x => x.Status);
            b.Property(x => x.Error).HasMaxLength(4000);
        });

        builder.Entity<ReferralCode>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "ReferralCodes");
            b.ConfigureByConvention();
            b.Property(x => x.Code).HasMaxLength(32);
            b.HasIndex(x => x.Code).IsUnique();
            b.HasIndex(x => x.UserId).IsUnique();
            b.Property(x => x.ReferrerName).HasMaxLength(512);
        });

        builder.Entity<Referral>(b =>
        {
            b.ToTable(EnglishCenterConsts.DbTablePrefix + "Referrals");
            b.ConfigureByConvention();
            b.HasIndex(x => x.ReferralCodeId);
            b.HasIndex(x => x.ReferrerUserId);
            b.Property(x => x.Code).HasMaxLength(32);
            b.HasIndex(x => x.Code);
            b.Property(x => x.ReferredName).HasMaxLength(512);
            b.Property(x => x.ReferredPhone).HasMaxLength(64);
            b.Property(x => x.NormalizedPhone).HasMaxLength(64);
            b.HasIndex(x => x.NormalizedPhone);
            b.Property(x => x.Status).HasMaxLength(32);
            b.HasIndex(x => x.Status);
            b.HasIndex(x => new { x.ReferrerUserId, x.Status, x.ConvertedTime });
            b.HasIndex(x => x.LeadId);
            b.Property(x => x.Note).HasMaxLength(4000);
            b.Property(x => x.RejectReason).HasMaxLength(4000);
        });

    }
}