namespace LINGYUN.Abp.EnglishCenter;

public static class EnglishCenterConsts
{
    public const string ModuleName = "english-center";
    public const string RemoteServiceName = "EnglishCenter";
    public const string DbTablePrefix = "Ec";
    public const string DbSchema = null!;
    public const string ConnectionStringName = "Default";
    public static readonly string[] CefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];
    public static readonly string[] LeadSources = ["Facebook", "Zalo", "Website", "Referral", "WalkIn", "Hotline", "Google", "TikTok", "Other"];
    public static readonly string[] LeadStages = ["New", "Contacted", "PlacementBooked", "Trial", "Negotiating", "Enrolled", "Lost"];
    public static readonly string[] AttendanceStatuses = ["Present", "Late", "Online", "AbsentExcused", "AbsentUnexcused"];
    public static readonly string[] QuestionTypes =
    [
        "VocabularyMeaningMatch", "VocabularyChoice", "MeaningChoice", "DialogueCompletion",
        "ListeningComprehension", "GrammarTense", "SentenceBuilding", "ReadingComprehension",
        "SituationResponse", "InteractiveStory"
    ];
}

public static class EnglishCenterRoles
{
    public const string CenterAdmin = "CenterAdmin";
    public const string BranchManager = "BranchManager";
    public const string AcademicStaff = "AcademicStaff";
    public const string Consultant = "Consultant";
    public const string Accountant = "Accountant";
    public const string Teacher = "Teacher";
    public const string Student = "Student";
    public const string Parent = "Parent";
    public static readonly string[] All = [CenterAdmin, BranchManager, AcademicStaff, Consultant, Accountant, Teacher, Student, Parent];
    public static readonly string[] Staff = [CenterAdmin, BranchManager, AcademicStaff, Consultant, Accountant, Teacher];
}

public static class EnglishCenterErrorCodes
{
    public const string Namespace = "EnglishCenter";
    public const string AiNotConfigured = Namespace + ":AiNotConfigured";
    public const string AiQuotaExceeded = Namespace + ":AiQuotaExceeded";
    public const string VietQrNotConfigured = Namespace + ":VietQrNotConfigured";
    public const string PaymentProviderNotConfigured = Namespace + ":PaymentProviderNotConfigured";
    public const string ZaloNotConfigured = Namespace + ":ZaloNotConfigured";
    public const string ScheduleConflict = Namespace + ":ScheduleConflict";
    public const string InvalidState = Namespace + ":InvalidState";
    public const string ProfileNotFound = Namespace + ":ProfileNotFound";
    public const string RenewalAmountRequired = Namespace + ":RenewalAmountRequired";
    public const string ReconciliationAlreadyProcessed = Namespace + ":ReconciliationAlreadyProcessed";
    public const string ReconciliationInvoiceNotOpen = Namespace + ":ReconciliationInvoiceNotOpen";
    public const string StudentRequestInvalid = Namespace + ":StudentRequestInvalid";
    public const string StudentRequestDuplicatePending = Namespace + ":StudentRequestDuplicatePending";
    public const string StudentRequestNotPending = Namespace + ":StudentRequestNotPending";
    public const string DuplicateLeadPhone = Namespace + ":DuplicateLeadPhone";
    public const string ClassFull = Namespace + ":ClassFull";
    public const string LeaveRequestInvalid = Namespace + ":LeaveRequestInvalid";
    public const string LeaveRequestDuplicate = Namespace + ":LeaveRequestDuplicate";
    public const string LeaveRequestNotPending = Namespace + ":LeaveRequestNotPending";
    public const string MakeupCreditInvalid = Namespace + ":MakeupCreditInvalid";
    public const string MakeupCreditNotAvailable = Namespace + ":MakeupCreditNotAvailable";
    public const string MakeupSlotUnavailable = Namespace + ":MakeupSlotUnavailable";
    public const string CertificateInvalid = Namespace + ":CertificateInvalid";
    public const string CertificateNotEligible = Namespace + ":CertificateNotEligible";
    public const string CertificateAlreadyRevoked = Namespace + ":CertificateAlreadyRevoked";
    public const string StoryInvalid = Namespace + ":StoryInvalid";
    public const string StoryNotAvailable = Namespace + ":StoryNotAvailable";
    public const string ReferralCodeNotFound = Namespace + ":ReferralCodeNotFound";
    public const string ReferralSelfReferral = Namespace + ":ReferralSelfReferral";
    public const string ReferralInvalid = Namespace + ":ReferralInvalid";
    public const string ReferralMonthlyCapExceeded = Namespace + ":ReferralMonthlyCapExceeded";
    public const string ReferralAlreadyRewarded = Namespace + ":ReferralAlreadyRewarded";
    public const string ReferralNotPending = Namespace + ":ReferralNotPending";
    public const string QuestionReviewInvalid = Namespace + ":QuestionReviewInvalid";
    public const string QuestionImportInvalid = Namespace + ":QuestionImportInvalid";
    public const string QuestionNotAvailable = Namespace + ":QuestionNotAvailable";
}

/// <summary>Cấu hình module qua appsettings mục "EnglishCenter" (không chứa secret thật trong repo).</summary>
public class EnglishCenterOptions
{
    public bool SeedEnabled { get; set; } = true;
    public bool SeedDemoData { get; set; }
    public string DemoPassword { get; set; } = "EnglishCenter@123";
    public string StudentWebRootUrl { get; set; } = "http://localhost:3200";
    public string StudentMobileRedirectUri { get; set; } = "englishcenter://auth";
    public string ApiScope { get; set; } = "lingyun-abp-application";
}
