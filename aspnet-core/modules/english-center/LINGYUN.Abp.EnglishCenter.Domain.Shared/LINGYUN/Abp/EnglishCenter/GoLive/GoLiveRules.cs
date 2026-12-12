namespace LINGYUN.Abp.EnglishCenter.GoLive;

/// <summary>Mức độ của một mục checklist go-live (máy đọc được).</summary>
public static class GoLiveSeverity
{
    public const string Ok = "ok";
    public const string Warn = "warn";
    public const string Blocker = "blocker";
}

/// <summary>
/// Sự kiện thực tế do app service thu thập (chỉ bool/số đếm, KHÔNG chứa secret/giá trị key)
/// để <see cref="GoLiveRules"/> đánh giá checklist go-live.
/// </summary>
public class GoLiveFacts
{
    public string Environment { get; set; } = "Production";
    public bool IsProduction { get; set; }
    public bool SeedDemoDataEnabled { get; set; }
    public bool AllowDemoDataInProduction { get; set; }
    public bool DemoPasswordIsDefault { get; set; }
    /// <summary>Số tài khoản demo (teacher1/student1/...) đang tồn tại trong DB.</summary>
    public int DemoUserCount { get; set; }
    public bool VietQrConfigured { get; set; }
    public int BranchCount { get; set; }
    public int BranchesWithVietQrCount { get; set; }
    public bool ZaloConfigured { get; set; }
    public bool AiConfigured { get; set; }
    public bool AiSpeechConfigured { get; set; }
    public bool VnPayConfigured { get; set; }
    public bool MoMoConfigured { get; set; }
    public bool PushConfigured { get; set; }
    public int RoleCount { get; set; }
    public int ExpectedRoleCount { get; set; }
    public int StudentCount { get; set; }
    public bool StudentWebRootUrlIsLocalhost { get; set; }
}

public class GoLiveCheckItem
{
    public string Key { get; set; } = string.Empty;
    /// <summary>ok | warn | blocker</summary>
    public string Severity { get; set; } = GoLiveSeverity.Ok;
    /// <summary>Đã cấu hình/đạt hay chưa; null nếu mục không phải dạng cấu hình.</summary>
    public bool? Configured { get; set; }
    public string TitleVi { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public string MessageVi { get; set; } = string.Empty;
    public string MessageEn { get; set; } = string.Empty;
    public string? HintVi { get; set; }
    public string? HintEn { get; set; }
}

/// <summary>
/// Đánh giá checklist go-live (B17) thuần logic, song ngữ vi/en, không lộ secret.
/// OverallReady = không còn mục blocker. Kênh tùy chọn (Zalo/AI/VNPay/MoMo/push)
/// chưa cấu hình chỉ là warn vì hệ thống tắt an toàn; VietQR/cơ sở/role/demo ở
/// Production là blocker vì ảnh hưởng trực tiếp vận hành/bảo mật.
/// </summary>
public static class GoLiveRules
{
    public static (List<GoLiveCheckItem> Items, bool OverallReady) Evaluate(GoLiveFacts f)
    {
        var items = new List<GoLiveCheckItem>();

        items.Add(new GoLiveCheckItem
        {
            Key = "environment",
            Severity = GoLiveSeverity.Ok,
            Configured = null,
            TitleVi = "Môi trường chạy",
            TitleEn = "Runtime environment",
            MessageVi = $"Environment hiện tại: {f.Environment}.",
            MessageEn = $"Current environment: {f.Environment}."
        });

        // Seed demo: bật ở Production là blocker (guard sẽ chặn seed trừ opt-in kép).
        var seedItem = new GoLiveCheckItem
        {
            Key = "seedDemoData",
            Configured = f.SeedDemoDataEnabled,
            TitleVi = "Seed dữ liệu demo",
            TitleEn = "Demo data seeding"
        };
        if (!f.SeedDemoDataEnabled)
        {
            seedItem.Severity = GoLiveSeverity.Ok;
            seedItem.MessageVi = "SeedDemoData đang tắt.";
            seedItem.MessageEn = "SeedDemoData is off.";
        }
        else if (f.IsProduction && f.AllowDemoDataInProduction)
        {
            seedItem.Severity = GoLiveSeverity.Blocker;
            seedItem.MessageVi = "SeedDemoData đang BẬT ở Production kèm AllowDemoDataInProduction: tài khoản/dữ liệu demo sẽ được tạo trên hệ thống thật.";
            seedItem.MessageEn = "SeedDemoData is ON in Production with AllowDemoDataInProduction: demo accounts/data will be created on the live system.";
            seedItem.HintVi = "Tắt EnglishCenter:SeedDemoData và EnglishCenter:AllowDemoDataInProduction trước khi go-live.";
            seedItem.HintEn = "Turn off EnglishCenter:SeedDemoData and EnglishCenter:AllowDemoDataInProduction before go-live.";
        }
        else if (f.IsProduction)
        {
            seedItem.Severity = GoLiveSeverity.Blocker;
            seedItem.MessageVi = "SeedDemoData đang BẬT ở Production (guard đã chặn không seed demo, nhưng cấu hình này nguy hiểm nếu đổi môi trường/opt-in).";
            seedItem.MessageEn = "SeedDemoData is ON in Production (the guard blocks demo seeding, but this configuration is dangerous if the environment/opt-in changes).";
            seedItem.HintVi = "Đặt EnglishCenter:SeedDemoData=false ở Production; chỉ bật ở Development/QA.";
            seedItem.HintEn = "Set EnglishCenter:SeedDemoData=false in Production; enable it only in Development/QA.";
        }
        else
        {
            seedItem.Severity = GoLiveSeverity.Warn;
            seedItem.MessageVi = "SeedDemoData đang bật (môi trường không phải Production): tài khoản demo dùng mật khẩu dùng chung.";
            seedItem.MessageEn = "SeedDemoData is on (non-Production environment): demo accounts use a shared password.";
            seedItem.HintVi = "Đảm bảo Production tắt SeedDemoData trước khi mở bán.";
            seedItem.HintEn = "Make sure Production has SeedDemoData off before opening for business.";
        }
        items.Add(seedItem);

        // Mật khẩu demo còn mặc định: chỉ nguy hiểm khi demo được seed/đang tồn tại.
        var passwordItem = new GoLiveCheckItem
        {
            Key = "demoPassword",
            Configured = !f.DemoPasswordIsDefault,
            TitleVi = "Mật khẩu demo",
            TitleEn = "Demo password"
        };
        if (!f.DemoPasswordIsDefault)
        {
            passwordItem.Severity = GoLiveSeverity.Ok;
            passwordItem.MessageVi = "DemoPassword đã được đổi khỏi giá trị mặc định.";
            passwordItem.MessageEn = "DemoPassword has been changed from the default value.";
        }
        else if (f.SeedDemoDataEnabled || f.DemoUserCount > 0)
        {
            passwordItem.Severity = f.IsProduction ? GoLiveSeverity.Blocker : GoLiveSeverity.Warn;
            passwordItem.MessageVi = "DemoPassword còn là giá trị mặc định công khai trong khi seed demo/tài khoản demo đang tồn tại.";
            passwordItem.MessageEn = "DemoPassword is still the public default value while demo seeding/demo accounts exist.";
            passwordItem.HintVi = "Đổi mật khẩu các tài khoản demo hoặc xóa chúng; đặt EnglishCenter:DemoPassword qua biến môi trường/secret nếu vẫn cần seed demo.";
            passwordItem.HintEn = "Change demo account passwords or delete them; set EnglishCenter:DemoPassword via environment/secret if demo seeding is still needed.";
        }
        else
        {
            passwordItem.Severity = GoLiveSeverity.Ok;
            passwordItem.MessageVi = "DemoPassword còn mặc định nhưng seed demo đang tắt và không có tài khoản demo, nên không được sử dụng.";
            passwordItem.MessageEn = "DemoPassword is still the default, but demo seeding is off and no demo accounts exist, so it is unused.";
        }
        items.Add(passwordItem);

        // Tài khoản demo còn sót trong DB thật.
        var demoUsersItem = new GoLiveCheckItem
        {
            Key = "demoUsers",
            Configured = f.DemoUserCount == 0,
            TitleVi = "Tài khoản demo trong hệ thống",
            TitleEn = "Demo accounts in the system"
        };
        if (f.DemoUserCount == 0)
        {
            demoUsersItem.Severity = GoLiveSeverity.Ok;
            demoUsersItem.MessageVi = "Không có tài khoản demo (teacher1/student1/...) trong hệ thống.";
            demoUsersItem.MessageEn = "No demo accounts (teacher1/student1/...) exist in the system.";
        }
        else
        {
            demoUsersItem.Severity = f.IsProduction ? GoLiveSeverity.Blocker : GoLiveSeverity.Warn;
            demoUsersItem.MessageVi = $"Đang có {f.DemoUserCount} tài khoản demo (teacher1/student1/...) trong hệ thống.";
            demoUsersItem.MessageEn = $"{f.DemoUserCount} demo account(s) (teacher1/student1/...) exist in the system.";
            demoUsersItem.HintVi = "Xóa hoặc đổi mật khẩu + khóa các tài khoản demo trước khi go-live.";
            demoUsersItem.HintEn = "Delete, or change passwords and lock, the demo accounts before go-live.";
        }
        items.Add(demoUsersItem);

        // Cơ sở/chi nhánh.
        items.Add(new GoLiveCheckItem
        {
            Key = "branches",
            Severity = f.BranchCount > 0 ? GoLiveSeverity.Ok : GoLiveSeverity.Blocker,
            Configured = f.BranchCount > 0,
            TitleVi = "Cơ sở/chi nhánh",
            TitleEn = "Branches",
            MessageVi = f.BranchCount > 0
                ? $"Đã có {f.BranchCount} cơ sở."
                : "Chưa có cơ sở nào: chưa thể xếp lớp/thu học phí theo cơ sở.",
            MessageEn = f.BranchCount > 0
                ? $"{f.BranchCount} branch(es) exist."
                : "No branch exists yet: classes/tuition cannot be organized by branch.",
            HintVi = f.BranchCount > 0 ? null : "Chạy DbMigrator/seed hoặc tạo cơ sở trong trang quản trị.",
            HintEn = f.BranchCount > 0 ? null : "Run the DbMigrator/seed or create a branch in the admin UI."
        });

        // VietQR: kênh thu học phí chính ở Việt Nam -> blocker nếu chưa cấu hình.
        var vietQrItem = new GoLiveCheckItem
        {
            Key = "vietQr",
            Configured = f.VietQrConfigured,
            TitleVi = "Thu học phí VietQR",
            TitleEn = "VietQR tuition payment"
        };
        if (!f.VietQrConfigured)
        {
            vietQrItem.Severity = GoLiveSeverity.Blocker;
            vietQrItem.MessageVi = "Chưa cấu hình VietQR (BIN + số tài khoản) cho cơ sở nào và chưa có cấu hình mặc định: học viên không quét QR đóng học phí được.";
            vietQrItem.MessageEn = "VietQR (bank BIN + account number) is not configured for any branch and no default is set: students cannot pay tuition by QR.";
            vietQrItem.HintVi = "Điền VietQR cho từng cơ sở hoặc cấu hình Payment:VietQrBankBin/Payment:VietQrAccountNo trong Cài đặt.";
            vietQrItem.HintEn = "Fill in VietQR per branch or set Payment:VietQrBankBin/Payment:VietQrAccountNo in Settings.";
        }
        else if (f.BranchCount > 0 && f.BranchesWithVietQrCount < f.BranchCount)
        {
            vietQrItem.Severity = GoLiveSeverity.Warn;
            vietQrItem.MessageVi = $"VietQR đã cấu hình cho {f.BranchesWithVietQrCount}/{f.BranchCount} cơ sở (hoặc cấu hình mặc định); cơ sở còn lại có thể không tạo được QR riêng.";
            vietQrItem.MessageEn = $"VietQR is configured for {f.BranchesWithVietQrCount}/{f.BranchCount} branch(es) (or a default is set); remaining branches may not generate their own QR.";
            vietQrItem.HintVi = "Bổ sung VietQR cho các cơ sở còn thiếu.";
            vietQrItem.HintEn = "Add VietQR details for the remaining branches.";
        }
        else
        {
            vietQrItem.Severity = GoLiveSeverity.Ok;
            vietQrItem.MessageVi = "VietQR đã cấu hình.";
            vietQrItem.MessageEn = "VietQR is configured.";
        }
        items.Add(vietQrItem);

        // Kênh tùy chọn: chưa cấu hình = warn (tắt an toàn, không giả lập).
        items.Add(OptionalChannel("zalo", "Kênh Zalo OA/ZBS phụ huynh", "Zalo OA/ZBS parent channel", f.ZaloConfigured,
            "Zalo chưa cấu hình AccessToken: thông báo phụ huynh qua Zalo đang tắt an toàn.",
            "Zalo AccessToken is not configured: parent notifications via Zalo are safely off.",
            "Cấu hình Zalo:Enabled/Zalo:AccessToken trong Cài đặt khi có tài khoản OA/ZBS.",
            "Configure Zalo:Enabled/Zalo:AccessToken in Settings once an OA/ZBS account is available."));
        items.Add(OptionalChannel("ai", "AI luyện tập (nói/viết)", "AI practice (speaking/writing)", f.AiConfigured,
            "AI chưa cấu hình khóa API: tính năng AI đang tắt an toàn.",
            "AI API key is not configured: AI features are safely off.",
            "Cấu hình Ai:ApiKey (và Ai:BaseUrl/Ai:Model nếu cần) trong Cài đặt.",
            "Configure Ai:ApiKey (and Ai:BaseUrl/Ai:Model if needed) in Settings."));
        items.Add(OptionalChannel("aiSpeech", "AI chấm phát âm", "AI pronunciation scoring", f.AiSpeechConfigured,
            "Chấm phát âm chưa cấu hình endpoint/khóa riêng: tính năng này đang tắt an toàn.",
            "Pronunciation scoring endpoint/key is not configured: this feature is safely off.",
            "Cấu hình Ai:SpeechEndpoint + Ai:SpeechApiKey trong Cài đặt.",
            "Configure Ai:SpeechEndpoint + Ai:SpeechApiKey in Settings."));
        items.Add(OptionalChannel("vnPay", "Cổng thanh toán VNPay", "VNPay payment gateway", f.VnPayConfigured,
            "VNPay chưa cấu hình TmnCode/HashSecret: cổng này đang tắt, vẫn thu được bằng VietQR/tiền mặt.",
            "VNPay TmnCode/HashSecret is not configured: this gateway is off; VietQR/cash still work.",
            "Cấu hình Payment:VnPay:TmnCode/Payment:VnPay:HashSecret khi ký hợp đồng VNPay.",
            "Configure Payment:VnPay:TmnCode/Payment:VnPay:HashSecret once a VNPay contract is signed."));
        items.Add(OptionalChannel("moMo", "Cổng thanh toán MoMo", "MoMo payment gateway", f.MoMoConfigured,
            "MoMo chưa cấu hình PartnerCode/AccessKey/SecretKey: cổng này đang tắt, vẫn thu được bằng VietQR/tiền mặt.",
            "MoMo PartnerCode/AccessKey/SecretKey is not configured: this gateway is off; VietQR/cash still work.",
            "Cấu hình Payment:MoMo:* khi ký hợp đồng MoMo.",
            "Configure Payment:MoMo:* once a MoMo contract is signed."));

        // Push: module chưa có provider gửi push; cấu hình key chỉ là chuẩn bị tích hợp.
        items.Add(new GoLiveCheckItem
        {
            Key = "push",
            Severity = GoLiveSeverity.Warn,
            Configured = f.PushConfigured,
            TitleVi = "Thông báo đẩy (push)",
            TitleEn = "Push notifications",
            MessageVi = f.PushConfigured
                ? "Đã có cấu hình khóa push, nhưng module chưa có provider gửi push (Expo/FCM) nên thông báo đẩy chưa gửi được."
                : "Chưa cấu hình push và module chưa có provider gửi push (Expo/FCM): nhắc lịch/nhắc học phí qua push chưa hoạt động.",
            MessageEn = f.PushConfigured
                ? "Push keys are configured, but the module has no push-sending provider (Expo/FCM) yet, so push notifications cannot be sent."
                : "Push is not configured and the module has no push-sending provider (Expo/FCM) yet: push reminders are not active.",
            HintVi = "Tích hợp provider Expo/FCM rồi cấu hình Push:ExpoAccessToken hoặc Push:FcmServerKey trong Cài đặt.",
            HintEn = "Integrate an Expo/FCM provider, then configure Push:ExpoAccessToken or Push:FcmServerKey in Settings."
        });

        // Role hệ thống.
        items.Add(new GoLiveCheckItem
        {
            Key = "roles",
            Severity = f.RoleCount >= f.ExpectedRoleCount ? GoLiveSeverity.Ok : GoLiveSeverity.Blocker,
            Configured = f.RoleCount >= f.ExpectedRoleCount,
            TitleVi = "Vai trò & phân quyền",
            TitleEn = "Roles & permissions",
            MessageVi = $"Đã có {f.RoleCount}/{f.ExpectedRoleCount} vai trò English Center.",
            MessageEn = $"{f.RoleCount}/{f.ExpectedRoleCount} English Center roles exist.",
            HintVi = f.RoleCount >= f.ExpectedRoleCount ? null : "Chạy DbMigrator/seed để tạo đủ vai trò và cấp quyền.",
            HintEn = f.RoleCount >= f.ExpectedRoleCount ? null : "Run the DbMigrator/seed to create all roles and grants."
        });

        // Học viên: 0 là bình thường khi mới mở, chỉ warn.
        items.Add(new GoLiveCheckItem
        {
            Key = "students",
            Severity = f.StudentCount > 0 ? GoLiveSeverity.Ok : GoLiveSeverity.Warn,
            Configured = f.StudentCount > 0,
            TitleVi = "Học viên",
            TitleEn = "Students",
            MessageVi = f.StudentCount > 0
                ? $"Đã có {f.StudentCount} hồ sơ học viên."
                : "Chưa có học viên nào (bình thường nếu vừa triển khai; kiểm tra lại nếu đã chuyển dữ liệu).",
            MessageEn = f.StudentCount > 0
                ? $"{f.StudentCount} student profile(s) exist."
                : "No students yet (normal for a fresh deployment; double-check if data was migrated).",
            HintVi = f.StudentCount > 0 ? null : "Nhập học viên qua CRM/tuyển sinh hoặc import dữ liệu.",
            HintEn = f.StudentCount > 0 ? null : "Add students via CRM/admissions or data import."
        });

        // URL web học viên còn localhost ở Production.
        if (f.StudentWebRootUrlIsLocalhost)
        {
            items.Add(new GoLiveCheckItem
            {
                Key = "studentWebRootUrl",
                Severity = f.IsProduction ? GoLiveSeverity.Warn : GoLiveSeverity.Ok,
                Configured = false,
                TitleVi = "Địa chỉ web học viên",
                TitleEn = "Student web URL",
                MessageVi = "StudentWebRootUrl vẫn trỏ localhost: link đăng nhập/redirect cho học viên sẽ sai trên hệ thống thật.",
                MessageEn = "StudentWebRootUrl still points to localhost: student login/redirect links will be wrong on the live system.",
                HintVi = "Đặt EnglishCenter:StudentWebRootUrl thành domain thật và đăng ký redirect URI tương ứng.",
                HintEn = "Set EnglishCenter:StudentWebRootUrl to the real domain and register the matching redirect URI."
            });
        }

        return (items, items.All(x => x.Severity != GoLiveSeverity.Blocker));
    }

    private static GoLiveCheckItem OptionalChannel(
        string key, string titleVi, string titleEn, bool configured,
        string notConfiguredVi, string notConfiguredEn, string hintVi, string hintEn)
        => new()
        {
            Key = key,
            Severity = configured ? GoLiveSeverity.Ok : GoLiveSeverity.Warn,
            Configured = configured,
            TitleVi = titleVi,
            TitleEn = titleEn,
            MessageVi = configured ? $"{titleVi}: đã cấu hình." : notConfiguredVi,
            MessageEn = configured ? $"{titleEn}: configured." : notConfiguredEn,
            HintVi = configured ? null : hintVi,
            HintEn = configured ? null : hintEn
        };
}
