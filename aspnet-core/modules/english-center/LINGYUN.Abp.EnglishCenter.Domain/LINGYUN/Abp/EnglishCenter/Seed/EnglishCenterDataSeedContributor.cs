using LINGYUN.Abp.EnglishCenter.Crm;
using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Reconciliation;
using LINGYUN.Abp.EnglishCenter.Referrals;
using LINGYUN.Abp.EnglishCenter.Stories;
using Microsoft.Extensions.Options;
using OpenIddict.Abstractions;
using Volo.Abp.Authorization.Permissions;
using Volo.Abp.Data;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Domain.Services;
using Volo.Abp.Identity;
using Volo.Abp.MultiTenancy;
using Volo.Abp.OpenIddict.Applications;
using Volo.Abp.PermissionManagement;

namespace LINGYUN.Abp.EnglishCenter.Seed;

/// <summary>
/// Seed English Center idempotent: roles + grant permission, cây OrganizationUnit
/// cơ sở + BranchProfile, OpenIddict clients học viên (public + PKCE), settings mặc
/// định; dữ liệu demo (users teacher1/student1/student2/parent1/consultant1/
/// accountant1, CRM, lớp/lịch/điểm danh, tài chính...) chỉ khi
/// EnglishCenter:SeedDemoData=true. Mật khẩu demo lấy từ EnglishCenter:DemoPassword.
/// </summary>
public class EnglishCenterDataSeedContributor : DomainService, IDataSeedContributor, ITransientDependency
{
    private readonly EnglishCenterOptions _options;
    private readonly IdentityRoleManager _roleManager;
    private readonly IdentityUserManager _userManager;
    private readonly OrganizationUnitManager _ouManager;
    private readonly IPermissionDataSeeder _permissionDataSeeder;
    private readonly IAbpApplicationManager _applicationManager;
    private readonly ICurrentTenant _currentTenant;

    public EnglishCenterDataSeedContributor(
        IOptions<EnglishCenterOptions> options,
        IdentityRoleManager roleManager,
        IdentityUserManager userManager,
        OrganizationUnitManager ouManager,
        IPermissionDataSeeder permissionDataSeeder,
        IAbpApplicationManager applicationManager,
        ICurrentTenant currentTenant)
    {
        _options = options.Value;
        _roleManager = roleManager;
        _userManager = userManager;
        _ouManager = ouManager;
        _permissionDataSeeder = permissionDataSeeder;
        _applicationManager = applicationManager;
        _currentTenant = currentTenant;
    }

    private IRepository<T, Guid> Repo<T>() where T : class, Volo.Abp.Domain.Entities.IEntity<Guid>
        => LazyServiceProvider.LazyGetRequiredService<IRepository<T, Guid>>();

    private static readonly string[] Features =
    [
        "Dashboard","Branches","Rooms","Shifts","AcademicTerms","Leads","Appointments","Students","Parents","Teachers",
        "Courses","CourseStages","Units","Chapters","Questions","Classes","Sessions","Attendance","MakeupCredits",
        "TuitionPackages","Invoices","Payments","Debts","Receipts","Cashbook","Payroll","Memberships","Lessons",
        "Homeworks","Exams","Placement","Vocabulary","Srs","Mastery","Ai","ParentPortal","Reports","Settings",
        "StudentPortal","TeacherPortal","Renewals","Reconciliation","StudentRequests","Certificates"
    ];

    private static List<string> Perms(IEnumerable<string> features, params string[] actions)
    {
        var result = new List<string>();
        foreach (var feature in features)
        {
            result.Add($"EnglishCenter.{feature}");
            foreach (var action in actions) result.Add($"EnglishCenter.{feature}.{action}");
        }
        return result;
    }

    private static Dictionary<string, List<string>> RolePermissions()
    {
        var all = Perms(Features, "Create", "Edit", "Delete");
        all.AddRange(["EnglishCenter.Payments.Confirm", "EnglishCenter.Attendance.Mark",
            "EnglishCenter.Sessions.Generate", "EnglishCenter.Payroll.Calculate", "EnglishCenter.Ai.Use",
            "EnglishCenter.StudentRequests.Approve",
            "EnglishCenter.Certificates.Issue", "EnglishCenter.Certificates.Revoke",
            "EnglishCenter.Stories", "EnglishCenter.Stories.Manage",
            "EnglishCenter.Learning", "EnglishCenter.Learning.Play",
            "EnglishCenter.Gamification", "EnglishCenter.Gamification.Play", "EnglishCenter.Gamification.Manage"]);
        var play = new[] { "EnglishCenter.Learning", "EnglishCenter.Learning.Play",
            "EnglishCenter.Gamification", "EnglishCenter.Gamification.Play" };
        var academic = Perms(["Dashboard", "TuitionPackages", "Memberships", "Leads", "Appointments", "Renewals"])
            .Concat(Perms(["Reports"], "Create", "Edit"))
            .Concat(Perms(["Students", "Parents", "Teachers", "Courses", "CourseStages", "Units", "Chapters", "Questions",
                "Classes", "Sessions", "Attendance", "MakeupCredits", "Lessons", "Homeworks", "Exams", "Placement",
                "Vocabulary", "Srs", "Mastery", "Branches", "Rooms", "Shifts", "AcademicTerms", "ParentPortal"], "Create", "Edit"))
            .Concat(Perms(["StudentRequests"], "Create", "Edit"))
            .Concat(Perms(["Certificates"], "Issue"))
            .Concat(["EnglishCenter.Attendance.Mark", "EnglishCenter.Sessions.Generate", "EnglishCenter.Ai", "EnglishCenter.Ai.Use"]).ToList();
        return new Dictionary<string, List<string>>
        {
            [EnglishCenterRoles.CenterAdmin] = all,
            [EnglishCenterRoles.BranchManager] = all.Where(p => !p.StartsWith("EnglishCenter.Settings") && p != "EnglishCenter.Gamification.Manage").ToList(),
            [EnglishCenterRoles.AcademicStaff] = academic,
            [EnglishCenterRoles.Consultant] = Perms(["Dashboard", "Branches", "Courses", "TuitionPackages", "Placement"])
                .Concat(Perms(["Reports"], "Create", "Edit"))
                .Concat(Perms(["Leads", "Appointments"], "Create", "Edit", "Delete"))
                .Concat(Perms(["Students", "Parents"], "Create"))
                .Concat(Perms(["Renewals", "StudentRequests"], "Create", "Edit")).ToList(),
            [EnglishCenterRoles.Accountant] = Perms(["Dashboard", "Branches", "Students", "Parents", "Teachers", "Reports"])
                .Concat(Perms(["TuitionPackages", "Invoices", "Payments", "Debts", "Receipts", "Cashbook", "Payroll", "Memberships", "Reconciliation", "StudentRequests"], "Create", "Edit", "Delete"))
                .Concat(Perms(["Renewals"], "Create", "Edit"))
                .Concat(["EnglishCenter.Payments.Confirm", "EnglishCenter.Payroll.Calculate", "EnglishCenter.StudentRequests.Approve"]).ToList(),
            // Giáo viên KHÔNG có quyền tài chính (Invoices/Payments/Debts/Cashbook/Payroll).
            [EnglishCenterRoles.Teacher] = Perms(["TeacherPortal", "Classes", "Sessions", "Students", "Courses", "CourseStages",
                    "Units", "Chapters", "Questions", "Exams", "Placement", "Vocabulary", "MakeupCredits"])
                .Concat(Perms(["Attendance", "Lessons", "Homeworks", "Srs", "Mastery", "ParentPortal"], "Create", "Edit"))
                .Concat(["EnglishCenter.Attendance.Mark", "EnglishCenter.Ai", "EnglishCenter.Ai.Use",
                    "EnglishCenter.Stories", "EnglishCenter.Stories.Manage"]).Concat(play).ToList(),
            [EnglishCenterRoles.Student] = Perms(["StudentPortal", "Courses", "CourseStages", "Units", "Chapters", "Classes",
                    "Sessions", "Attendance", "Homeworks", "Exams", "Placement", "Vocabulary", "Lessons", "MakeupCredits",
                    "Invoices", "Payments", "Debts", "Receipts", "TuitionPackages", "Mastery"])
                .Concat(Perms(["Srs", "Memberships", "ParentPortal", "StudentRequests"], "Create"))
                .Concat(["EnglishCenter.Ai", "EnglishCenter.Ai.Use"]).Concat(play).ToList(),
            [EnglishCenterRoles.Parent] = Perms(["Students", "Attendance", "Invoices", "Payments", "Debts", "Receipts", "Courses", "Classes",
                    "Sessions", "Homeworks", "Mastery", "TuitionPackages", "MakeupCredits"])
                .Concat(Perms(["ParentPortal", "Memberships", "StudentRequests"], "Create")).Concat(play).ToList()
        };
    }

    public async Task SeedAsync(DataSeedContext context)
    {
        if (!_options.SeedEnabled) return;
        using (_currentTenant.Change(context.TenantId))
        {
            await SeedRolesAndPermissionsAsync(context.TenantId);
            var (branch1, branch2) = await SeedOrganizationAsync(context.TenantId);
            await SeedSettingsAsync();
            if (context.TenantId == null) await SeedOpenIddictClientsAsync();
            if (_options.SeedDemoData) await SeedDemoDataAsync(branch1, branch2);
        }
    }

    private async Task SeedRolesAndPermissionsAsync(Guid? tenantId)
    {
        foreach (var roleName in EnglishCenterRoles.All)
        {
            if (await _roleManager.FindByNameAsync(roleName) == null)
            {
                await _roleManager.CreateAsync(new IdentityRole(GuidGenerator.Create(), roleName, tenantId)
                {
                    IsPublic = true,
                    IsStatic = true
                });
            }
        }
        foreach (var (role, permissions) in RolePermissions())
        {
            await _permissionDataSeeder.SeedAsync(
                RolePermissionValueProvider.ProviderName, role, permissions.ToArray(), tenantId: tenantId);
        }
    }

    private async Task<OrganizationUnit> GetOrCreateOuAsync(string displayName, Guid? parentId)
    {
        var ouRepo = Repo<OrganizationUnit>();
        var existing = await ouRepo.FirstOrDefaultAsync(x => x.DisplayName == displayName && x.ParentId == parentId);
        if (existing != null) return existing;
        var ou = new OrganizationUnit(GuidGenerator.Create(), displayName, parentId, _currentTenant.Id);
        await _ouManager.CreateAsync(ou);
        // Flush để OU cha tồn tại trong DB trước khi tạo OU con (ValidateParentTenant).
        var uowManager = LazyServiceProvider.LazyGetRequiredService<Volo.Abp.Uow.IUnitOfWorkManager>();
        if (uowManager.Current != null) await uowManager.Current.SaveChangesAsync();
        return ou;
    }

    private async Task<(BranchProfile, BranchProfile)> SeedOrganizationAsync(Guid? tenantId)
    {
        var root = await GetOrCreateOuAsync("English Center", null);
        var ou1 = await GetOrCreateOuAsync("Cơ sở 1 - Quận 1", root.Id);
        var ou2 = await GetOrCreateOuAsync("Cơ sở 2 - Thủ Đức", root.Id);
        await GetOrCreateOuAsync("Phòng đào tạo", root.Id);
        await GetOrCreateOuAsync("Phòng tuyển sinh", root.Id);
        await GetOrCreateOuAsync("Phòng kế toán", root.Id);

        var branchRepo = Repo<BranchProfile>();
        async Task<BranchProfile> GetOrCreateBranch(OrganizationUnit ou, string code, string name, string address)
        {
            var existing = await branchRepo.FirstOrDefaultAsync(x => x.OrganizationUnitId == ou.Id);
            if (existing != null)
            {
                // Bổ sung VietQR demo nếu branch tạo từ lần seed hệ thống trước.
                if (_options.SeedDemoData && string.IsNullOrWhiteSpace(existing.VietQrAccountNo))
                {
                    existing.VietQrBankBin = "970436";
                    existing.VietQrAccountNo = "0123456789";
                    existing.VietQrAccountName = "ENGLISH CENTER DEMO";
                    await branchRepo.UpdateAsync(existing, autoSave: true);
                }
                return existing;
            }
            var branch = new BranchProfile(GuidGenerator.Create(), tenantId)
            {
                OrganizationUnitId = ou.Id,
                Code = code,
                Name = name,
                Address = address,
                Phone = "0900000000",
                Email = $"{code.ToLowerInvariant()}@englishcenter.local",
                OpeningHours = "08:00-21:00",
                IsActive = true
            };
            if (_options.SeedDemoData)
            {
                // Tài khoản VietQR DEMO để quét thử, đổi khi production.
                branch.VietQrBankBin = "970436";
                branch.VietQrAccountNo = "0123456789";
                branch.VietQrAccountName = "ENGLISH CENTER DEMO";
            }
            await branchRepo.InsertAsync(branch, autoSave: true);
            return branch;
        }

        var branch1 = await GetOrCreateBranch(ou1, "CS1", "Cơ sở 1 - Quận 1", "123 Nguyễn Huệ, Quận 1, TP.HCM");
        var branch2 = await GetOrCreateBranch(ou2, "CS2", "Cơ sở 2 - Thủ Đức", "456 Võ Văn Ngân, Thủ Đức, TP.HCM");
        return (branch1, branch2);
    }

    private async Task SeedSettingsAsync()
    {
        var repo = Repo<EcSetting>();
        (string Key, string Value, string Description)[] defaults =
        [
            ("Center:Name", "Trung tâm Anh ngữ", "Tên trung tâm in trên biên lai"),
            ("Ai:MonthlyQuotaPerStudent", "100", "Hạn mức AI mỗi học viên/tháng"),
            ("Ai:WorkspaceName", "english-center", "AIManagement workspace"),
            ("Ai:Model", "gpt-4o-mini", "AI Model"),
            ("Zalo:Enabled", "false", "Bật kênh Zalo (true/false)"),
            ("Attendance:DeductUnexcusedAbsent", "true", "Vắng không phép có trừ buổi"),
            ("Gamification:HeartsPerDay", "5", "Số tim mỗi ngày"),
            ("Gamification:RewardVideoEnabled", "true", "Bật video thưởng tim")
        ];
        foreach (var (key, value, description) in defaults)
        {
            if (!await repo.AnyAsync(x => x.Key == key))
            {
                await repo.InsertAsync(new EcSetting(GuidGenerator.Create(), _currentTenant.Id)
                {
                    Key = key, Value = value, Description = description
                }, autoSave: true);
            }
        }
    }

    private async Task SeedOpenIddictClientsAsync()
    {
        var scopes = new[]
        {
            OpenIddictConstants.Scopes.OpenId, OpenIddictConstants.Scopes.Profile,
            OpenIddictConstants.Scopes.Email, OpenIddictConstants.Scopes.Roles,
            OpenIddictConstants.Scopes.OfflineAccess, _options.ApiScope
        };
        await CreateClientAsync(
            clientId: "english-center-student-web",
            displayName: "English Center Student Web",
            applicationType: OpenIddictConstants.ApplicationTypes.Web,
            redirectUris: [$"{_options.StudentWebRootUrl.TrimEnd('/')}/auth/callback"],
            postLogoutRedirectUris: [$"{_options.StudentWebRootUrl.TrimEnd('/')}/"],
            scopes: scopes);
        await CreateClientAsync(
            clientId: "english-center-student-mobile",
            displayName: "English Center Student Mobile",
            applicationType: OpenIddictConstants.ApplicationTypes.Native,
            // englishcenter://auth cho native + localhost cho bản export web khi dev/QA.
            redirectUris: [_options.StudentMobileRedirectUri, "http://localhost:8082/auth", "http://localhost:8082/"],
            postLogoutRedirectUris: [_options.StudentMobileRedirectUri, "http://localhost:8082/"],
            scopes: scopes);
    }

    private async Task CreateClientAsync(string clientId, string displayName, string applicationType,
        string[] redirectUris, string[] postLogoutRedirectUris, string[] scopes)
    {
        if (await _applicationManager.FindByClientIdAsync(clientId) != null) return;
        var descriptor = new AbpApplicationDescriptor
        {
            ClientId = clientId,
            ClientType = OpenIddictConstants.ClientTypes.Public,
            ConsentType = OpenIddictConstants.ConsentTypes.Implicit,
            DisplayName = displayName,
            ApplicationType = applicationType
        };
        foreach (var uri in redirectUris) descriptor.RedirectUris.Add(new Uri(uri));
        foreach (var uri in postLogoutRedirectUris) descriptor.PostLogoutRedirectUris.Add(new Uri(uri));
        descriptor.Permissions.UnionWith(
        [
            OpenIddictConstants.Permissions.Endpoints.Authorization,
            OpenIddictConstants.Permissions.Endpoints.Token,
            OpenIddictConstants.Permissions.Endpoints.EndSession,
            OpenIddictConstants.Permissions.GrantTypes.AuthorizationCode,
            OpenIddictConstants.Permissions.GrantTypes.RefreshToken,
            OpenIddictConstants.Permissions.ResponseTypes.Code
        ]);
        foreach (var scope in scopes)
        {
            descriptor.Permissions.Add(OpenIddictConstants.Permissions.Prefixes.Scope + scope);
        }
        // PKCE bắt buộc tường minh cho public client.
        descriptor.Requirements.Add(OpenIddictConstants.Requirements.Features.ProofKeyForCodeExchange);
        await _applicationManager.CreateAsync(descriptor);
    }

    private async Task<IdentityUser> GetOrCreateUserAsync(string userName, string fullName, string role, Guid? ouId)
    {
        var user = await _userManager.FindByNameAsync(userName);
        if (user == null)
        {
            user = new IdentityUser(GuidGenerator.Create(), userName, $"{userName}@englishcenter.local", _currentTenant.Id)
            {
                Name = fullName
            };
            var result = await _userManager.CreateAsync(user, _options.DemoPassword);
            if (!result.Succeeded)
            {
                throw new Volo.Abp.AbpException(
                    $"Seed user {userName} failed: {string.Join(", ", result.Errors.Select(e => e.Description))}");
            }
        }
        if (!await _userManager.IsInRoleAsync(user, role))
        {
            await _userManager.AddToRoleAsync(user, role);
        }
        if (ouId.HasValue)
        {
            var ou = await Repo<OrganizationUnit>().FindAsync(ouId.Value);
            if (ou != null)
            {
                try { await _userManager.AddToOrganizationUnitAsync(user, ou); }
                catch { /* đã thuộc OU */ }
            }
        }
        return user;
    }

    private async Task<T> GetOrCreateAsync<T>(Func<Task<T?>> find, Func<T> create) where T : EcEntity
    {
        var existing = await find();
        if (existing != null) return existing;
        var entity = create();
        await Repo<T>().InsertAsync(entity, autoSave: true);
        return entity;
    }

    /// <summary>Demo seed: lùi CreationTime để SLA/báo cáo chuyển đổi có dữ
    /// liệu thật (setter protected nên dùng reflection, lỗi thì bỏ qua).</summary>
    private static T BackdateCreation<T>(T entity, DateTime creationTime) where T : EcEntity
    {
        try
        {
            typeof(T).GetProperty(nameof(EcEntity.CreationTime))
                ?.GetSetMethod(nonPublic: true)?.Invoke(entity, [creationTime]);
        }
        catch { /* giữ CreationTime mặc định */ }
        return entity;
    }

    private async Task SeedDemoDataAsync(BranchProfile branch1, BranchProfile branch2)
    {
        var today = Clock.Now.Date;
        var teacherUser = await GetOrCreateUserAsync("teacher1", "Nguyễn Văn Giáo", EnglishCenterRoles.Teacher, branch1.OrganizationUnitId);
        var student1User = await GetOrCreateUserAsync("student1", "Trần Minh Anh", EnglishCenterRoles.Student, branch1.OrganizationUnitId);
        var student2User = await GetOrCreateUserAsync("student2", "Lê Hoàng Nam", EnglishCenterRoles.Student, branch1.OrganizationUnitId);
        var parentUser = await GetOrCreateUserAsync("parent1", "Trần Thị Lan", EnglishCenterRoles.Parent, branch1.OrganizationUnitId);
        var consultantUser = await GetOrCreateUserAsync("consultant1", "Phạm Thu Hằng", EnglishCenterRoles.Consultant, branch1.OrganizationUnitId);
        var consultant2User = await GetOrCreateUserAsync("consultant2", "Nguyễn Quốc Bảo", EnglishCenterRoles.Consultant, branch2.OrganizationUnitId);
        await GetOrCreateUserAsync("accountant1", "Vũ Đức Kế", EnglishCenterRoles.Accountant, branch1.OrganizationUnitId);

        var teacher = await GetOrCreateAsync(
            () => Repo<TeacherProfile>().FirstOrDefaultAsync(x => x.Code == "GV01"),
            () => new TeacherProfile(GuidGenerator.Create(), _currentTenant.Id)
            {
                UserId = teacherUser.Id, Code = "GV01", FullName = "Nguyễn Văn Giáo", Phone = "0901111111",
                Email = "teacher1@englishcenter.local", BranchId = branch1.Id, Specialties = "IELTS, Giao tiếp",
                CefrLevel = "C1", HourlyRate = 250000, RatePerSession = 375000, Status = "Active",
                Bio = "Giáo viên IELTS 8.0, 6 năm kinh nghiệm."
            });
        var teacher2 = await GetOrCreateAsync(
            () => Repo<TeacherProfile>().FirstOrDefaultAsync(x => x.Code == "GV02"),
            () => new TeacherProfile(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "GV02", FullName = "Sarah Johnson", Phone = "0902222222", BranchId = branch2.Id,
                Specialties = "Speaking, Kids", CefrLevel = "C2", HourlyRate = 350000, RatePerSession = 525000, Status = "Active"
            });

        var student1 = await GetOrCreateAsync(
            () => Repo<StudentProfile>().FirstOrDefaultAsync(x => x.Code == "HV001"),
            () => new StudentProfile(GuidGenerator.Create(), _currentTenant.Id)
            {
                UserId = student1User.Id, Code = "HV001", FullName = "Trần Minh Anh", Phone = "0911111111",
                Email = "student1@englishcenter.local", DateOfBirth = new DateTime(2012, 5, 20), BranchId = branch1.Id,
                CefrLevel = "A2", Status = "Active", Goal = "IELTS 6.5", RemainingSessions = 20, TotalSessions = 24,
                GuardianName = "Trần Thị Lan", GuardianPhone = "0933333333", ConsentMedia = true, ConsentData = true,
                EnrollmentDate = today.AddDays(-30)
            });
        var student2 = await GetOrCreateAsync(
            () => Repo<StudentProfile>().FirstOrDefaultAsync(x => x.Code == "HV002"),
            () => new StudentProfile(GuidGenerator.Create(), _currentTenant.Id)
            {
                UserId = student2User.Id, Code = "HV002", FullName = "Lê Hoàng Nam", Phone = "0922222222",
                Email = "student2@englishcenter.local", DateOfBirth = new DateTime(2011, 9, 15), BranchId = branch1.Id,
                CefrLevel = "B1", Status = "Active", Goal = "Giao tiếp tự tin", RemainingSessions = 2, TotalSessions = 24,
                GuardianName = "Trần Thị Lan", GuardianPhone = "0933333333", ConsentData = true,
                EnrollmentDate = today.AddDays(-60)
            });
        var parent = await GetOrCreateAsync(
            () => Repo<ParentProfile>().FirstOrDefaultAsync(x => x.Phone == "0933333333"),
            () => new ParentProfile(GuidGenerator.Create(), _currentTenant.Id)
            {
                UserId = parentUser.Id, FullName = "Trần Thị Lan", Phone = "0933333333",
                Email = "parent1@englishcenter.local", Address = "Quận 1, TP.HCM", Occupation = "Kinh doanh"
            });
        foreach (var student in new[] { student1, student2 })
        {
            await GetOrCreateAsync(
                () => Repo<StudentParent>().FirstOrDefaultAsync(x => x.StudentId == student.Id && x.ParentId == parent.Id),
                () => new StudentParent(GuidGenerator.Create(), _currentTenant.Id)
                {
                    StudentId = student.Id, ParentId = parent.Id, Relationship = "Mẹ",
                    IsPrimary = true, CanViewFinance = true, CanViewReports = true
                });
        }

        // Phòng / ca / kỳ học
        var rooms = new List<Room>();
        foreach (var (branch, code, name, capacity) in new[]
        {
            (branch1, "P101", "Phòng 101", 16), (branch1, "P102", "Phòng 102", 12),
            (branch2, "P201", "Phòng 201", 20), (branch2, "P202", "Phòng 202", 10)
        })
        {
            rooms.Add(await GetOrCreateAsync(
                () => Repo<Room>().FirstOrDefaultAsync(x => x.Code == code),
                () => new Room(GuidGenerator.Create(), _currentTenant.Id)
                { BranchId = branch.Id, Code = code, Name = name, Capacity = capacity, Floor = "1", IsActive = true }));
        }
        foreach (var (name, start, end) in new[] { ("Ca sáng", 540, 630), ("Ca chiều", 840, 930), ("Ca tối", 1080, 1170) })
        {
            await GetOrCreateAsync(
                () => Repo<Shift>().FirstOrDefaultAsync(x => x.Name == name),
                () => new Shift(GuidGenerator.Create(), _currentTenant.Id)
                { Name = name, StartMinutes = start, EndMinutes = end, IsActive = true });
        }
        var term = await GetOrCreateAsync(
            () => Repo<AcademicTerm>().FirstOrDefaultAsync(x => x.Code == "2026-HK1"),
            () => new AcademicTerm(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "2026-HK1", Name = "Học kỳ 1 năm 2026",
                StartDate = today.AddDays(-30), EndDate = today.AddDays(120), IsCurrent = true
            });

        // Khóa học 4 học đoạn + stage/unit/chapter/question mẫu
        var courses = new List<Course>();
        foreach (var (code, name, level, stage, fee) in new[]
        {
            ("EC-A1", "Tiếng Anh Nhập môn A1", "A1", "Nhập môn", 4800000m),
            ("EC-A2", "Tiếng Anh Sơ cấp A2", "A2", "Sơ cấp", 5600000m),
            ("EC-B1", "Tiếng Anh Nâng cao B1", "B1", "Nâng cao", 6800000m),
            ("EC-B2", "Tiếng Anh Cao cấp B2 - IELTS", "B2", "Cao cấp", 8500000m)
        })
        {
            courses.Add(await GetOrCreateAsync(
                () => Repo<Course>().FirstOrDefaultAsync(x => x.Code == code),
                () => new Course(GuidGenerator.Create(), _currentTenant.Id)
                {
                    Code = code, Name = name, CefrLevel = level, StageName = stage,
                    Description = $"Khóa {stage} theo khung CEFR {level}, 24 buổi.",
                    TotalSessions = 24, DurationWeeks = 8, TuitionFee = fee, IsActive = true
                }));
        }
        var stages = new List<CourseStage>();
        var chapters = new List<CourseChapter>();
        for (var i = 0; i < courses.Count; i++)
        {
            var course = courses[i];
            // Mã học đoạn thống nhất với seed Gamification/Learning để không trùng 8 học đoạn.
            var stageCode = course.CefrLevel switch
            {
                "A1" => "beginner", "A2" => "elementary", "B1" => "advanced", _ => "expert"
            };
            var stage = await GetOrCreateAsync(
                () => Repo<CourseStage>().FirstOrDefaultAsync(x => x.Code == stageCode || x.Name == course.StageName),
                () =>
                {
                    var created = new CourseStage(GuidGenerator.Create(), _currentTenant.Id)
                    {
                        CourseId = course.Id, Code = stageCode, Name = course.StageName!,
                        CefrLevel = course.CefrLevel, Order = i + 1, IsActive = true,
                        Description = $"Học đoạn {course.StageName}"
                    };
                    created.SetProperty("NameEn", course.CefrLevel switch
                    {
                        "A1" => "Beginner", "A2" => "Elementary", "B1" => "Advanced", _ => "Expert"
                    });
                    created.SetProperty("Icon", course.CefrLevel switch
                    {
                        "A1" => "🌱", "A2" => "🌿", "B1" => "🌳", _ => "🏔️"
                    });
                    created.SetProperty("Color", course.CefrLevel switch
                    {
                        "A1" => "#22c55e", "A2" => "#3b82f6", "B1" => "#f59e0b", _ => "#a855f7"
                    });
                    return created;
                });
            stages.Add(stage);
            var unit = await GetOrCreateAsync(
                () => Repo<CourseUnit>().FirstOrDefaultAsync(x => x.Code == $"{stageCode}-unit-1" || x.StageId == stage.Id),
                () => new CourseUnit(GuidGenerator.Create(), _currentTenant.Id)
                {
                    CourseId = course.Id, StageId = stage.Id, Code = $"{stageCode}-unit-1",
                    Name = $"Unit 1 - {course.StageName}", Order = 1, IsActive = true
                });
            for (var c = 1; c <= 2; c++)
            {
                var chapterCode = $"{stageCode}-unit-1-chapter-{c}";
                var chapterOrder = c;
                chapters.Add(await GetOrCreateAsync(
                    () => Repo<CourseChapter>().FirstOrDefaultAsync(x => x.Code == chapterCode || (x.UnitId == unit.Id && x.Order == chapterOrder)),
                    () => new CourseChapter(GuidGenerator.Create(), _currentTenant.Id)
                    {
                        UnitId = unit.Id, Code = chapterCode, Name = $"Chương {c} - {course.StageName}",
                        Order = c, IsActive = true
                    }));
            }
        }
        await SeedQuestionsAsync(courses, chapters);

        // CRM (B5): 12 lead đa nguồn chuẩn, đủ trạng thái; có follow-up quá
        // hạn/hôm nay/sắp tới, SLA đạt/trễ và tư vấn phụ trách khác nhau để
        // màn CRM + báo cáo chuyển đổi có dữ liệu thật khi DB trống.
        // GetOrCreate theo Phone: DB cũ giữ nguyên lead đã có, chỉ thêm lead mới.
        var seedNow = Clock.Now;
        // (tên, nguồn, trạng thái, cơ sở 1/2, tư vấn 1/2/0=chưa phân công,
        //  tạo cách đây giờ, liên hệ đầu sau phút (null=chưa), số lần liên hệ,
        //  follow-up lệch ngày (null=không hẹn, 0=hôm nay))
        var leadSeeds = new (string Name, string Source, string Stage, int Branch, int Assignee,
            double CreatedHoursAgo, double? FirstContactAfterMinutes, int Attempts, double? FollowUpInDays)[]
        {
            ("Đỗ Văn An", "Facebook", "New", 1, 1, 50, null, 0, -1),          // SLA trễ + follow-up quá hạn
            ("Bùi Thị Bình", "Zalo", "New", 1, 1, 3.5, null, 0, null),        // SLA sắp đến hạn
            ("Hoàng Văn Cường", "TikTok", "New", 2, 0, 1, null, 0, 2),        // SLA đang chờ, chưa phân công
            ("Ngô Thị Dung", "Facebook", "Contacted", 1, 1, 72, 25, 2, 0),    // follow-up hôm nay
            ("Đặng Văn Em", "Referral", "Contacted", 2, 2, 96, 90, 3, -2),    // follow-up quá hạn
            ("Lý Thị Phương", "Website", "Contacted", 1, 2, 30, 320, 1, 1),   // liên hệ đầu trễ SLA
            ("Trịnh Văn Giang", "Hotline", "PlacementBooked", 1, 1, 120, 15, 2, 0),
            ("Vũ Thị Hạnh", "Google", "Trial", 2, 2, 144, 45, 4, 3),
            ("Phan Văn Khánh", "Facebook", "Negotiating", 1, 1, 168, 60, 5, 1),
            ("Tạ Thị Lan", "Zalo", "Enrolled", 2, 2, 240, 20, 3, null),
            ("Chu Văn Minh", "Referral", "Enrolled", 1, 1, 336, 35, 2, null),
            ("Đinh Thị Nga", "WalkIn", "Lost", 2, 0, 192, 180, 2, null)
        };
        for (var i = 0; i < leadSeeds.Length; i++)
        {
            var seed = leadSeeds[i];
            var phone = $"09400000{i:00}";
            var createdAt = seedNow.AddHours(-seed.CreatedHoursAgo);
            var firstContactedAt = seed.FirstContactAfterMinutes.HasValue
                ? createdAt.AddMinutes(seed.FirstContactAfterMinutes.Value) : (DateTime?)null;
            await GetOrCreateAsync(
                () => Repo<Lead>().FirstOrDefaultAsync(x => x.Phone == phone),
                () => BackdateCreation(new Lead(GuidGenerator.Create(), _currentTenant.Id)
                {
                    FullName = seed.Name, Phone = phone,
                    NormalizedPhone = LeadRules.NormalizePhone(phone),
                    Email = $"lead{i}@example.local",
                    Source = seed.Source, Stage = seed.Stage,
                    BranchId = seed.Branch == 1 ? branch1.Id : branch2.Id,
                    CourseId = courses[seed.Branch].Id,
                    AssignedToUserId = seed.Assignee switch
                    {
                        1 => consultantUser.Id,
                        2 => consultant2User.Id,
                        _ => null
                    },
                    Note = $"Lead demo trạng thái {seed.Stage} (nguồn {LeadRules.SourceLabelVi(seed.Source)})",
                    ExpectedStartDate = today.AddDays(7 + i),
                    FirstContactedAt = firstContactedAt,
                    LastContactedAt = firstContactedAt?.AddHours(Math.Max(0, seed.Attempts - 1) * 5),
                    ContactAttempts = seed.Attempts,
                    NextFollowUpAt = seed.FollowUpInDays.HasValue
                        ? (seed.FollowUpInDays.Value == 0
                            ? today.AddHours(15)
                            : seedNow.AddDays(seed.FollowUpInDays.Value))
                        : null,
                    FollowUpNote = seed.FollowUpInDays.HasValue
                        ? "Gọi lại tư vấn lộ trình và lịch học thử" : null,
                    LostReason = seed.Stage == "Lost" ? "Chưa sắp xếp được thời gian" : null
                }, createdAt));
        }
        await GetOrCreateAsync(
            () => Repo<Appointment>().FirstOrDefaultAsync(x => x.Phone == "0955555555"),
            () => new Appointment(GuidGenerator.Create(), _currentTenant.Id)
            {
                FullName = "Hồ Văn Hải", Phone = "0955555555", BranchId = branch1.Id, Type = "Placement",
                ScheduledAt = today.AddDays(1).AddHours(18), DurationMinutes = 45, Status = "Scheduled",
                TeacherId = teacher.Id
            });
        await GetOrCreateAsync(
            () => Repo<Appointment>().FirstOrDefaultAsync(x => x.Phone == "0966666666"),
            () => new Appointment(GuidGenerator.Create(), _currentTenant.Id)
            {
                FullName = "Mai Thị Kim", Phone = "0966666666", BranchId = branch2.Id, Type = "Trial",
                ScheduledAt = today.AddDays(2).AddHours(9), DurationMinutes = 60, Status = "Scheduled",
                TeacherId = teacher2.Id
            });

        // Lớp / lịch / điểm danh
        var class1 = await GetOrCreateAsync(
            () => Repo<ClassGroup>().FirstOrDefaultAsync(x => x.Code == "LOP-A2-01"),
            () => new ClassGroup(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "LOP-A2-01", Name = "Lớp A2 buổi tối", CourseId = courses[1].Id, BranchId = branch1.Id,
                RoomId = rooms[0].Id, TeacherId = teacher.Id, AcademicTermId = term.Id,
                StartDate = today.AddDays(-14), EndDate = today.AddDays(42), MaxStudents = 16,
                Status = "Active", DaysOfWeek = "1,3,5", StartMinutes = 1080, EndMinutes = 1170
            });
        var class2 = await GetOrCreateAsync(
            () => Repo<ClassGroup>().FirstOrDefaultAsync(x => x.Code == "LOP-B1-01"),
            () => new ClassGroup(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "LOP-B1-01", Name = "Lớp B1 cuối tuần", CourseId = courses[2].Id, BranchId = branch2.Id,
                RoomId = rooms[2].Id, TeacherId = teacher2.Id, AcademicTermId = term.Id,
                StartDate = today.AddDays(-7), EndDate = today.AddDays(49), MaxStudents = 20,
                Status = "Active", DaysOfWeek = "6,7", StartMinutes = 540, EndMinutes = 660
            });
        foreach (var (cls, student) in new[] { (class1, student1), (class1, student2), (class2, student2) })
        {
            await GetOrCreateAsync(
                () => Repo<ClassStudent>().FirstOrDefaultAsync(x => x.ClassId == cls.Id && x.StudentId == student.Id),
                () => new ClassStudent(GuidGenerator.Create(), _currentTenant.Id)
                {
                    ClassId = cls.Id, StudentId = student.Id, EnrolledAt = today.AddDays(-14),
                    Status = "Active", RemainingSessions = student.RemainingSessions
                });
        }
        // Demo tái đăng ký/gia hạn (B1): lớp/gói hết hạn trong 7/14/30 ngày
        // tính từ thời điểm seed; seed lại khi dữ liệu demo đã quá cũ thì
        // làm mới ngày kết thúc để màn hình gia hạn luôn có dữ liệu mẫu.
        var renewalClass7 = await GetOrCreateAsync(
            () => Repo<ClassGroup>().FirstOrDefaultAsync(x => x.Code == "LOP-A2-GIAHAN"),
            () => new ClassGroup(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "LOP-A2-GIAHAN", Name = "Lớp A2 sắp kết thúc (demo gia hạn)", CourseId = courses[1].Id,
                BranchId = branch1.Id, RoomId = rooms[0].Id, TeacherId = teacher.Id, AcademicTermId = term.Id,
                StartDate = today.AddDays(-51), EndDate = today.AddDays(5), MaxStudents = 16,
                Status = "Active", DaysOfWeek = "2,4,6", StartMinutes = 1080, EndMinutes = 1170
            });
        var renewalClass14 = await GetOrCreateAsync(
            () => Repo<ClassGroup>().FirstOrDefaultAsync(x => x.Code == "LOP-B1-GIAHAN"),
            () => new ClassGroup(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "LOP-B1-GIAHAN", Name = "Lớp B1 sắp kết thúc (demo gia hạn)", CourseId = courses[2].Id,
                BranchId = branch2.Id, RoomId = rooms[2].Id, TeacherId = teacher2.Id, AcademicTermId = term.Id,
                StartDate = today.AddDays(-44), EndDate = today.AddDays(12), MaxStudents = 20,
                Status = "Active", DaysOfWeek = "1,3,5", StartMinutes = 540, EndMinutes = 660
            });
        foreach (var (cls, student, remaining, endInDays) in new[]
        {
            (renewalClass7, student1, 3, 5), (renewalClass14, student2, 4, 12)
        })
        {
            if (cls.EndDate.Date < today.AddDays(-30))
            {
                cls.StartDate = today.AddDays(endInDays - 56);
                cls.EndDate = today.AddDays(endInDays);
                cls.Status = "Active";
                await Repo<ClassGroup>().UpdateAsync(cls, autoSave: true);
            }
            await GetOrCreateAsync(
                () => Repo<ClassStudent>().FirstOrDefaultAsync(x => x.ClassId == cls.Id && x.StudentId == student.Id),
                () => new ClassStudent(GuidGenerator.Create(), _currentTenant.Id)
                {
                    ClassId = cls.Id, StudentId = student.Id, EnrolledAt = today.AddDays(-51),
                    Status = "Active", RemainingSessions = remaining
                });
        }
        foreach (var (student, planName, price, endInDays) in new[]
        {
            (student2, "Hội viên cá nhân (demo gia hạn)", 990000m, 6),
            (student1, "Hội viên tháng (demo gia hạn)", 1490000m, 25)
        })
        {
            var membership = await GetOrCreateAsync(
                () => Repo<Membership>().FirstOrDefaultAsync(x => x.StudentId == student.Id && x.PlanName == planName),
                () => new Membership(GuidGenerator.Create(), _currentTenant.Id)
                {
                    StudentId = student.Id, PlanName = planName, Type = "Personal", Price = price,
                    StartDate = today.AddDays(endInDays - 30), EndDate = today.AddDays(endInDays), Status = "Active"
                });
            if (membership.EndDate.Date < today.AddDays(-30))
            {
                membership.StartDate = today.AddDays(endInDays - 30);
                membership.EndDate = today.AddDays(endInDays);
                membership.Status = "Active";
                await Repo<Membership>().UpdateAsync(membership, autoSave: true);
            }
        }
        // Lead đã chuyển đổi gắn tư vấn phụ trách để báo cáo gia hạn theo tư vấn có dữ liệu.
        await GetOrCreateAsync(
            () => Repo<Lead>().FirstOrDefaultAsync(x => x.ConvertedStudentId == student1.Id),
            () => BackdateCreation(new Lead(GuidGenerator.Create(), _currentTenant.Id)
            {
                FullName = student1.FullName, Phone = student1.GuardianPhone ?? "0933333333",
                NormalizedPhone = LeadRules.NormalizePhone(student1.GuardianPhone ?? "0933333333"),
                Source = "Referral", Stage = "Enrolled", BranchId = branch1.Id, CourseId = courses[1].Id,
                AssignedToUserId = consultantUser.Id, ConvertedStudentId = student1.Id,
                Note = "Lead demo đã chuyển đổi thành học viên HV001",
                FirstContactedAt = Clock.Now.AddDays(-13).AddMinutes(40),
                LastContactedAt = Clock.Now.AddDays(-12), ContactAttempts = 3
            }, Clock.Now.AddDays(-13)));

        // Lớp A2 song song (B9): cùng khóa với LOP-A2-01 nhưng khác thứ để
        // học viên lớp chính có buổi học bù khả thi (không trùng lịch enrolled).
        var makeupClass = await GetOrCreateAsync(
            () => Repo<ClassGroup>().FirstOrDefaultAsync(x => x.Code == "LOP-A2-02"),
            () => new ClassGroup(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "LOP-A2-02", Name = "Lớp A2 buổi tối 2", CourseId = courses[1].Id, BranchId = branch1.Id,
                RoomId = rooms[1].Id, TeacherId = teacher.Id, AcademicTermId = term.Id,
                StartDate = today.AddDays(-7), EndDate = today.AddDays(49), MaxStudents = 16,
                Status = "Active", DaysOfWeek = "2,4,6", StartMinutes = 1080, EndMinutes = 1170
            });
        if (makeupClass.EndDate.Date < today.AddDays(14))
        {
            makeupClass.StartDate = today.AddDays(-7);
            makeupClass.EndDate = today.AddDays(49);
            makeupClass.Status = "Active";
            await Repo<ClassGroup>().UpdateAsync(makeupClass, autoSave: true);
        }

        // Seed lại trên DB demo cũ: kéo dài lớp chính để luôn có buổi tương lai
        // cho đơn nghỉ phép/học bù mẫu.
        foreach (var cls in new[] { class1, class2 })
        {
            if (cls.EndDate.Date >= today.AddDays(14)) continue;
            cls.EndDate = today.AddDays(49);
            cls.Status = "Active";
            await Repo<ClassGroup>().UpdateAsync(cls, autoSave: true);
        }

        var sessions = await SeedSessionsAsync(class1);
        await SeedSessionsAsync(class2);
        await SeedSessionsAsync(makeupClass);
        foreach (var session in sessions.Where(s => s.Date < today).Take(4))
        {
            foreach (var student in new[] { student1, student2 })
            {
                await GetOrCreateAsync(
                    () => Repo<Attendance>().FirstOrDefaultAsync(x => x.SessionId == session.Id && x.StudentId == student.Id),
                    () => new Attendance(GuidGenerator.Create(), _currentTenant.Id)
                    {
                        SessionId = session.Id, StudentId = student.Id,
                        Status = student == student2 && session.Date.Day % 2 == 0 ? "AbsentExcused" : "Present",
                        MarkedByUserId = teacherUser.Id, Deducted = true
                    });
            }
        }
        var demoCredit = await GetOrCreateAsync(
            () => Repo<MakeupCredit>().FirstOrDefaultAsync(x => x.StudentId == student2.Id && x.Status == "Available"),
            () => new MakeupCredit(GuidGenerator.Create(), _currentTenant.Id)
            {
                StudentId = student2.Id, Reason = "Vắng có phép (demo)", Status = "Available",
                ExpiresAt = today.AddDays(30)
            });
        if (demoCredit.Reason?.Contains("(demo)") == true)
        {
            // Gắn buổi nguồn lớp A2 đã qua + làm mới hạn để slot học bù demo
            // luôn tìm được buổi cùng khóa LOP-A2-02 khi seed lại.
            var changed = false;
            if (demoCredit.SourceSessionId == null)
            {
                demoCredit.SourceSessionId = sessions.Where(s => s.Date < today)
                    .OrderByDescending(s => s.Date).FirstOrDefault()?.Id;
                changed = demoCredit.SourceSessionId != null;
            }
            if (demoCredit.ExpiresAt == null || demoCredit.ExpiresAt.Value.Date < today.AddDays(7))
            {
                demoCredit.ExpiresAt = today.AddDays(30);
                changed = true;
            }
            if (changed) await Repo<MakeupCredit>().UpdateAsync(demoCredit, autoSave: true);
        }

        await SeedFinanceAsync(branch1, courses[1], student1, student2, teacher, today);
        await SeedStudentChangeRequestsDemoAsync(class1, class2, student1, student2, today);
        await SeedLearningAsync(courses[1], class1, student1, today);
        await SeedStoriesAsync();
        await SeedLeagueDemoAsync(student1User, student2User);
        await SeedReferralDemoAsync(student1User);
    }

    /// <summary>
    /// Demo B14 (chỉ SeedDemoData): mã giới thiệu EC-ANH26X cho student1
    /// (đã có mã khác thì giữ mã cũ) + 2 lượt giới thiệu mẫu kèm Lead nguồn
    /// Referral: 1 Rewarded (đã thưởng 100 linh thạch vào LearnerProfile,
    /// cộng đúng 1 lần lúc tạo) và 1 Pending chờ nhân viên convert.
    /// Idempotent theo UserId của mã và NormalizedPhone của referral.
    /// </summary>
    private async Task SeedReferralDemoAsync(IdentityUser student1User)
    {
        var now = Clock.Now.Kind == DateTimeKind.Utc
            ? Clock.Now
            : DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc);

        var code = await Repo<ReferralCode>().FirstOrDefaultAsync(x => x.UserId == student1User.Id);
        if (code == null)
        {
            var codeText = await Repo<ReferralCode>().AnyAsync(x => x.Code == "EC-ANH26X")
                ? ReferralRules.GenerateCode()
                : "EC-ANH26X";
            code = new ReferralCode(GuidGenerator.Create(), _currentTenant.Id)
            {
                UserId = student1User.Id,
                Code = codeText,
                ReferrerName = "Trần Minh Anh"
            };
            await Repo<ReferralCode>().InsertAsync(code, autoSave: true);
        }

        var demos = new[]
        {
            (Name: "Phạm Thu Hằng", Phone: "0977777777", Rewarded: true),
            (Name: "Đỗ Văn Khánh", Phone: "0988888888", Rewarded: false)
        };
        foreach (var demo in demos)
        {
            var existing = await Repo<Referral>().FirstOrDefaultAsync(
                x => x.NormalizedPhone == demo.Phone);
            if (existing != null) continue;

            var lead = await GetOrCreateAsync(
                () => Repo<Lead>().FirstOrDefaultAsync(x => x.NormalizedPhone == demo.Phone),
                () => new Lead(GuidGenerator.Create(), _currentTenant.Id)
                {
                    FullName = demo.Name,
                    Phone = demo.Phone,
                    NormalizedPhone = demo.Phone,
                    Source = "Referral",
                    Stage = demo.Rewarded ? "Enrolled" : "New",
                    Note = $"Giới thiệu bạn bè qua mã {code.Code} (người giới thiệu: Trần Minh Anh). (demo)"
                });

            var referral = new Referral(GuidGenerator.Create(), _currentTenant.Id)
            {
                ReferralCodeId = code.Id,
                ReferrerUserId = student1User.Id,
                Code = code.Code,
                ReferredName = demo.Name,
                ReferredPhone = demo.Phone,
                NormalizedPhone = demo.Phone,
                Status = demo.Rewarded
                    ? ReferralRules.StatusRewarded
                    : ReferralRules.StatusPending,
                RewardSpiritStones = demo.Rewarded ? ReferralRules.RewardPerConversion : 0,
                LeadId = lead.Id,
                ConvertedTime = demo.Rewarded ? now.AddDays(-2) : null,
                Note = "Dữ liệu demo giới thiệu bạn bè."
            };
            if (demo.Rewarded) BackdateCreation(referral, now.AddDays(-5));
            await Repo<Referral>().InsertAsync(referral, autoSave: true);

            if (demo.Rewarded)
            {
                var profile = await Repo<LearnerProfile>().FirstOrDefaultAsync(
                    x => x.UserId == student1User.Id);
                if (profile != null)
                {
                    profile.SpiritStones += ReferralRules.RewardPerConversion;
                    await Repo<LearnerProfile>().UpdateAsync(profile, autoSave: true);
                }
            }
        }
    }

    /// <summary>
    /// Demo B13 (chỉ SeedDemoData): LearnerProfile cho student1/student2 (nếu chưa có,
    /// không ghi đè XP đã kiếm), kết bạn Accepted giữa 2 bạn để thách đấu trực tiếp,
    /// opt-in league tuần hiện tại với baseline lệch nhau (weeklyXp demo 650/480).
    /// Idempotent theo UserId / cặp bạn / (UserId, WeekStartDate); profile chưa tồn tại
    /// thì tạo mới nên không crash dù seed contributor khác chạy trước/sau.
    /// </summary>
    private async Task SeedLeagueDemoAsync(IdentityUser student1User, IdentityUser student2User)
    {
        var now = Clock.Now.Kind == DateTimeKind.Utc
            ? Clock.Now
            : DateTime.SpecifyKind(Clock.Now, DateTimeKind.Utc);
        DateTime vietnamNow;
        try
        {
            vietnamNow = TimeZoneInfo.ConvertTimeFromUtc(
                now, TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh"));
        }
        catch
        {
            vietnamNow = now.AddHours(7); // VN không có DST
        }
        var weekStart = LeagueRules.WeekStartKey(vietnamNow);

        var demoLearners = new[]
        {
            (User: student1User, DisplayName: "Trần Minh Anh", Xp: 1250, Stars: 86, WeeklyXp: 650),
            (User: student2User, DisplayName: "Lê Hoàng Nam", Xp: 980, Stars: 64, WeeklyXp: 480)
        };
        foreach (var demo in demoLearners)
        {
            var profile = await Repo<LearnerProfile>().FirstOrDefaultAsync(
                x => x.UserId == demo.User.Id);
            if (profile == null)
            {
                profile = new LearnerProfile(GuidGenerator.Create(), demo.User.Id, now)
                {
                    TenantId = _currentTenant.Id,
                    DisplayName = demo.DisplayName,
                    ExperiencePoints = demo.Xp,
                    TotalStars = demo.Stars,
                    SpiritStones = 120,
                    Level = 5
                };
                await Repo<LearnerProfile>().InsertAsync(profile, autoSave: true);
            }

            var entry = await Repo<LeagueEntry>().FirstOrDefaultAsync(
                x => x.UserId == demo.User.Id && x.WeekStartDate == weekStart);
            if (entry == null)
            {
                await Repo<LeagueEntry>().InsertAsync(new LeagueEntry(
                    GuidGenerator.Create(), demo.User.Id, weekStart,
                    Math.Max(0, profile.ExperiencePoints - demo.WeeklyXp), now)
                {
                    TenantId = _currentTenant.Id
                }, autoSave: true);
            }
        }

        var friendship = await Repo<LearnerFriendship>().FirstOrDefaultAsync(x =>
            (x.UserId == student1User.Id && x.FriendUserId == student2User.Id)
            || (x.UserId == student2User.Id && x.FriendUserId == student1User.Id));
        if (friendship == null)
        {
            await Repo<LearnerFriendship>().InsertAsync(new LearnerFriendship(
                GuidGenerator.Create(), student1User.Id, student2User.Id)
            {
                TenantId = _currentTenant.Id,
                Status = FriendshipStatus.Accepted
            }, autoSave: true);
        }
        else if (friendship.Status != FriendshipStatus.Accepted)
        {
            friendship.Status = FriendshipStatus.Accepted;
            await Repo<LearnerFriendship>().UpdateAsync(friendship, autoSave: true);
        }
    }

    /// <summary>
    /// Thư viện truyện demo (B12): 8 truyện song ngữ published, idempotent
    /// theo TitleEn; chỉ chạy khi SeedDemoData bật (gọi từ SeedDemoDataAsync).
    /// </summary>
    private async Task SeedStoriesAsync()
    {
        foreach (var item in StorySeedData.Stories)
        {
            await GetOrCreateAsync(
                () => Repo<ListeningStory>().FirstOrDefaultAsync(x => x.TitleEn == item.TitleEn),
                () => new ListeningStory(GuidGenerator.Create(), _currentTenant.Id)
                {
                    TitleVi = item.TitleVi,
                    TitleEn = item.TitleEn,
                    Stage = item.Stage,
                    Level = item.Level,
                    SummaryVi = item.SummaryVi,
                    SummaryEn = item.SummaryEn,
                    CoverIcon = item.CoverIcon,
                    EstimatedMinutes = item.EstimatedMinutes,
                    XpReward = item.XpReward,
                    SpiritStoneReward = item.SpiritStoneReward,
                    ScriptJson = StoryRules.Serialize(item.Script),
                    VocabularyJson = StoryRules.Serialize(item.Vocabulary),
                    QuestionsJson = StoryRules.Serialize(item.Questions),
                    SortOrder = item.SortOrder,
                    IsPublished = true
                });
        }
    }

    private async Task<List<ClassSession>> SeedSessionsAsync(ClassGroup cls)
    {
        var days = cls.DaysOfWeek.Split(',').Select(int.Parse).ToHashSet();
        var result = new List<ClassSession>();
        for (var date = cls.StartDate.Date; date <= cls.EndDate.Date; date = date.AddDays(1))
        {
            var dayNumber = ((int)date.DayOfWeek + 6) % 7 + 1;
            if (!days.Contains(dayNumber)) continue;
            var session = await GetOrCreateAsync(
                () => Repo<ClassSession>().FirstOrDefaultAsync(x =>
                    x.ClassId == cls.Id && x.Date == date && x.StartMinutes == cls.StartMinutes),
                () => new ClassSession(GuidGenerator.Create(), _currentTenant.Id)
                {
                    ClassId = cls.Id, BranchId = cls.BranchId, RoomId = cls.RoomId, TeacherId = cls.TeacherId,
                    Date = date, StartMinutes = cls.StartMinutes, EndMinutes = cls.EndMinutes,
                    Topic = cls.Name, Status = date < Clock.Now.Date ? "Completed" : "Scheduled"
                });
            result.Add(session);
        }
        return result;
    }

    private async Task SeedQuestionsAsync(List<Course> courses, List<CourseChapter> chapters)
    {
        (string Type, string Level, string Skill, string Content, string Options, string Answer)[] questions =
        [
            ("VocabularyMeaningMatch", "A1", "Vocabulary", "Ghép từ 'apple' với nghĩa đúng", "[\"quả táo\",\"quả cam\",\"quả chuối\"]", "quả táo"),
            ("VocabularyChoice", "A1", "Vocabulary", "Choose the correct word: I ___ a student.", "[\"am\",\"is\",\"are\"]", "am"),
            ("MeaningChoice", "A2", "Reading", "What does 'borrow' mean?", "[\"mượn\",\"cho mượn\",\"mua\"]", "mượn"),
            ("DialogueCompletion", "A2", "Speaking", "A: How are you? B: ___", "[\"I'm fine, thanks.\",\"I'm 10 years old.\",\"It's blue.\"]", "I'm fine, thanks."),
            ("ListeningComprehension", "B1", "Listening", "Nghe đoạn hội thoại và chọn nơi diễn ra", "[\"At a restaurant\",\"At school\",\"At the airport\"]", "At a restaurant"),
            ("GrammarTense", "B1", "Grammar", "She ___ to school every day.", "[\"go\",\"goes\",\"going\"]", "goes"),
            ("SentenceBuilding", "B1", "Grammar", "Sắp xếp: / yesterday / I / football / played", "[\"I played football yesterday\",\"Yesterday football I played\",\"Played I football yesterday\"]", "I played football yesterday"),
            ("ReadingComprehension", "B2", "Reading", "Đọc đoạn văn: ý chính là gì?", "[\"Lợi ích của đọc sách\",\"Lịch sử thể thao\",\"Cách nấu ăn\"]", "Lợi ích của đọc sách"),
            ("SituationResponse", "B2", "Speaking", "Bạn đến muộn, nói gì với giáo viên?", "[\"Sorry I'm late.\",\"See you later.\",\"Good night.\"]", "Sorry I'm late."),
            ("InteractiveStory", "A2", "Reading", "Truyện tương tác: nhân vật nên làm gì tiếp theo?", "[\"Ask for help\",\"Run away\",\"Sleep\"]", "Ask for help"),
            ("VocabularyChoice", "A2", "Vocabulary", "The opposite of 'hot' is ___", "[\"cold\",\"warm\",\"big\"]", "cold"),
            ("GrammarTense", "A2", "Grammar", "They ___ TV last night.", "[\"watch\",\"watched\",\"watches\"]", "watched"),
            ("GrammarTense", "B2", "Grammar", "If I ___ rich, I would travel the world.", "[\"am\",\"was\",\"were\"]", "were"),
            ("VocabularyChoice", "B2", "Vocabulary", "Choose the synonym of 'rapid'", "[\"fast\",\"slow\",\"weak\"]", "fast"),
            ("GrammarTense", "C1", "Grammar", "Hardly ___ arrived when it started to rain.", "[\"had I\",\"I had\",\"did I have\"]", "had I"),
            ("VocabularyChoice", "C1", "Vocabulary", "Choose the synonym of 'meticulous'", "[\"careful\",\"careless\",\"quick\"]", "careful"),
            ("VocabularyChoice", "A1", "Vocabulary", "What color is the sky?", "[\"Blue\",\"Green\",\"Red\"]", "Blue"),
            ("GrammarTense", "A1", "Grammar", "He ___ a book.", "[\"have\",\"has\",\"having\"]", "has")
        ];
        foreach (var q in questions)
        {
            var course = courses.FirstOrDefault(c => c.CefrLevel == q.Level) ?? courses[0];
            await GetOrCreateAsync(
                () => Repo<Question>().FirstOrDefaultAsync(x => x.Content == q.Content),
                () => new Question(GuidGenerator.Create(), _currentTenant.Id)
                {
                    CourseId = course.Id, ChapterId = chapters.FirstOrDefault()?.Id, Type = q.Type,
                    CefrLevel = q.Level, Skill = q.Skill, Content = q.Content, OptionsJson = q.Options,
                    CorrectAnswer = q.Answer, Explanation = "Đáp án mẫu demo.", Score = 1, IsActive = true
                });
        }
    }

    private async Task SeedFinanceAsync(BranchProfile branch, Course course, StudentProfile student1,
        StudentProfile student2, TeacherProfile teacher, DateTime today)
    {
        var package = await GetOrCreateAsync(
            () => Repo<TuitionPackage>().FirstOrDefaultAsync(x => x.Code == "GOI-24"),
            () => new TuitionPackage(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "GOI-24", Name = "Gói 24 buổi", CourseId = course.Id, Type = "Course",
                SessionCount = 24, Price = course.TuitionFee, DurationDays = 90,
                Description = "Gói học phí theo khóa 24 buổi", IsActive = true
            });
        await GetOrCreateAsync(
            () => Repo<TuitionPackage>().FirstOrDefaultAsync(x => x.Code == "GOI-THANG"),
            () => new TuitionPackage(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "GOI-THANG", Name = "Gói tháng 8 buổi", Type = "Monthly", SessionCount = 8,
                Price = 2000000, DurationDays = 30, IsActive = true
            });

        var invoice1 = await GetOrCreateAsync(
            () => Repo<Invoice>().FirstOrDefaultAsync(x => x.Code == "INV-DEMO-001"),
            () => new Invoice(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "INV-DEMO-001", StudentId = student1.Id, BranchId = branch.Id,
                TuitionPackageId = package.Id, Amount = package.Price, PaidAmount = package.Price,
                DueDate = today.AddDays(-20), IssuedAt = today.AddDays(-30), Status = "Paid",
                Note = "Hóa đơn demo đã thanh toán"
            });
        var payment1 = await GetOrCreateAsync(
            () => Repo<Payment>().FirstOrDefaultAsync(x => x.Code == "PAY-DEMO-001"),
            () => new Payment(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "PAY-DEMO-001", InvoiceId = invoice1.Id, StudentId = student1.Id,
                Amount = package.Price, Method = "VietQR", Status = "Confirmed", Provider = "VietQR",
                TransactionRef = "EC PAY-DEMO-001", PaidAt = today.AddDays(-25), Note = "Đối soát thủ công demo"
            });
        await GetOrCreateAsync(
            () => Repo<Receipt>().FirstOrDefaultAsync(x => x.Code == "RCPT-DEMO-001"),
            () => new Receipt(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "RCPT-DEMO-001", PaymentId = payment1.Id, StudentId = student1.Id,
                Amount = package.Price, IssuedAt = today.AddDays(-25)
            });
        await GetOrCreateAsync(
            () => Repo<CashbookEntry>().FirstOrDefaultAsync(x => x.RelatedPaymentId == payment1.Id),
            () => new CashbookEntry(GuidGenerator.Create(), _currentTenant.Id)
            {
                Date = today.AddDays(-25), Type = "Income", Category = "VietQR", Amount = package.Price,
                Description = "Thu học phí demo INV-DEMO-001", BranchId = branch.Id, RelatedPaymentId = payment1.Id
            });
        await GetOrCreateAsync(
            () => Repo<Invoice>().FirstOrDefaultAsync(x => x.Code == "INV-DEMO-002"),
            () => new Invoice(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "INV-DEMO-002", StudentId = student2.Id, BranchId = branch.Id,
                TuitionPackageId = package.Id, Amount = package.Price, PaidAmount = 2000000,
                DueDate = today.AddDays(-5), IssuedAt = today.AddDays(-35), Status = "Overdue",
                Note = "Hóa đơn demo quá hạn, trả một phần"
            });
        await GetOrCreateAsync(
            () => Repo<Invoice>().FirstOrDefaultAsync(x => x.Code == "INV-DEMO-003"),
            () => new Invoice(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "INV-DEMO-003", StudentId = student1.Id, BranchId = branch.Id,
                Amount = 1500000, DueDate = today.AddDays(7), IssuedAt = today, Status = "Unpaid",
                Note = "Phí tài liệu demo"
            });
        await GetOrCreateAsync(
            () => Repo<Membership>().FirstOrDefaultAsync(x => x.StudentId == student1.Id && x.PlanName == "Hội viên gia đình"),
            () => new Membership(GuidGenerator.Create(), _currentTenant.Id)
            {
                StudentId = student1.Id, PlanName = "Hội viên gia đình", Type = "Family", Price = 2990000,
                StartDate = today.AddDays(-10), EndDate = today.AddDays(355), Status = "Active",
                MemberStudentIdsJson = $"[\"{student1.Id}\",\"{student2.Id}\"]"
            });
        await SeedReconciliationDemoAsync(branch, student2, today);
        var period = today.ToString("yyyy-MM");
        await GetOrCreateAsync(
            () => Repo<Payroll>().FirstOrDefaultAsync(x => x.TeacherId == teacher.Id && x.Period == period),
            () => new Payroll(GuidGenerator.Create(), _currentTenant.Id)
            {
                TeacherId = teacher.Id, Period = period, SessionCount = 6, Hours = 9,
                RatePerSession = teacher.RatePerSession, GrossAmount = 6 * teacher.RatePerSession,
                NetAmount = 6 * teacher.RatePerSession, Status = "Draft", CalculatedAt = Clock.Now
            });
    }

    /// <summary>
    /// Demo đối soát VietQR (B3): 2 giao dịch chưa khớp + 1 đã khớp mẫu,
    /// idempotent theo TransactionRef; chỉ chạy khi SeedDemoData bật
    /// (SeedFinanceAsync chỉ được gọi trong SeedDemoDataAsync).
    /// </summary>
    private async Task SeedReconciliationDemoAsync(BranchProfile branch, StudentProfile student2, DateTime today)
    {
        async Task<Payment> GetOrCreateReconPayment(string code, string transactionRef, decimal amount,
            string transferContent, string senderName, string status, string reason,
            Invoice? invoice, StudentProfile? student, DateTime transactionDate)
        {
            return await GetOrCreateAsync(
                () => Repo<Payment>().FirstOrDefaultAsync(x =>
                    x.Provider == ReconciliationRules.Provider && x.TransactionRef == transactionRef),
                () => new Payment(GuidGenerator.Create(), _currentTenant.Id)
                {
                    Code = code, InvoiceId = invoice?.Id, StudentId = student?.Id, Amount = amount,
                    Method = ReconciliationRules.Method, Provider = ReconciliationRules.Provider,
                    Status = status == ReconciliationRules.StatusMatched ? "Confirmed" : "Pending",
                    TransactionRef = transactionRef, PaidAt = transactionDate,
                    Note = ReconciliationRules.SerializeNote(new ReconciliationNote
                    {
                        TransferContent = transferContent, SenderName = senderName,
                        SourceName = "Sao kê demo", TransactionDate = transactionDate,
                        Status = status, MatchReason = reason
                    })
                });
        }

        // Chưa khớp 1: nội dung không chứa mã hóa đơn.
        await GetOrCreateReconPayment("PAY-RECON-DEMO-001", "DEMO-RECON-UNMATCHED-001", 500000,
            "PHU HUYNH CHUYEN TIEN HOC PHI", "TRAN THI LAN",
            ReconciliationRules.StatusUnmatched, ReconciliationRules.NoCodeReason(),
            null, null, today.AddDays(-1));
        // Chưa khớp 2: mã hóa đơn không tồn tại (kế toán khớp tay sang INV-DEMO-003 còn nợ 1.500.000).
        await GetOrCreateReconPayment("PAY-RECON-DEMO-002", "DEMO-RECON-UNMATCHED-002", 1500000,
            "Thanh toan hoc phi INV-DEMO-999", "TRAN THI LAN",
            ReconciliationRules.StatusUnmatched, ReconciliationRules.UnknownCodeReason("INVDEMO999"),
            null, null, today.AddDays(-1));

        // Đã khớp mẫu: hóa đơn riêng đã trả đủ + phiếu thu + sổ quỹ nhất quán.
        var reconInvoice = await GetOrCreateAsync(
            () => Repo<Invoice>().FirstOrDefaultAsync(x => x.Code == "INV-DEMO-RECON-001"),
            () => new Invoice(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "INV-DEMO-RECON-001", StudentId = student2.Id, BranchId = branch.Id,
                Amount = 1200000, PaidAmount = 1200000, DueDate = today.AddDays(-2),
                IssuedAt = today.AddDays(-9), Status = "Paid",
                Note = "Hóa đơn demo đối soát VietQR đã khớp"
            });
        var matched = await GetOrCreateReconPayment("PAY-RECON-DEMO-003", "DEMO-RECON-MATCHED-001", 1200000,
            "THANH TOAN INV-DEMO-RECON-001", "TRAN THI LAN",
            ReconciliationRules.StatusMatched, ReconciliationRules.MatchedReason(reconInvoice.Code),
            reconInvoice, student2, today.AddDays(-2));
        await GetOrCreateAsync(
            () => Repo<Receipt>().FirstOrDefaultAsync(x => x.PaymentId == matched.Id),
            () => new Receipt(GuidGenerator.Create(), _currentTenant.Id)
            {
                Code = "RCPT-RECON-DEMO-001", PaymentId = matched.Id, StudentId = student2.Id,
                Amount = matched.Amount, IssuedAt = today.AddDays(-2),
                Note = "Đối soát VietQR demo: THANH TOAN INV-DEMO-RECON-001"
            });
        await GetOrCreateAsync(
            () => Repo<CashbookEntry>().FirstOrDefaultAsync(x => x.RelatedPaymentId == matched.Id),
            () => new CashbookEntry(GuidGenerator.Create(), _currentTenant.Id)
            {
                Date = today.AddDays(-2), Type = "Income", Category = "VietQR", Amount = matched.Amount,
                Description = $"Thu tiền {matched.Code} hóa đơn {reconInvoice.Code}",
                BranchId = branch.Id, RelatedPaymentId = matched.Id
            });
    }

    /// <summary>
    /// Demo yêu cầu học viên (B4): 3 yêu cầu Pending hoàn phí/bảo lưu/chuyển
    /// lớp gắn học viên/lớp/hóa đơn seed thật, idempotent theo học viên +
    /// type + lý do demo (duyệt xong seed lại không tạo thêm). Chỉ chạy khi
    /// SeedDemoData bật (gọi từ SeedDemoDataAsync).
    /// </summary>
    private async Task SeedStudentChangeRequestsDemoAsync(ClassGroup class1, ClassGroup class2,
        StudentProfile student1, StudentProfile student2, DateTime today)
    {
        var invoice1 = await Repo<Invoice>().FirstOrDefaultAsync(x => x.Code == "INV-DEMO-001");
        (StudentProfile Student, string Type, string Reason, Guid? From, Guid? To,
            Guid? InvoiceId, decimal? Amount, DateTime? Effective, DateTime? Resume)[] demos =
        [
            (student1, "Refund", "Gia đình chuyển nơi ở, xin hoàn một phần học phí (demo B4)",
                null, null, invoice1?.Id, 1000000m, today.AddDays(7), null),
            (student2, "Reserve", "Về quê dài ngày, xin bảo lưu khóa học (demo B4)",
                class1.Id, null, null, null, today.AddDays(3), today.AddDays(33)),
            (student1, "Transfer", "Muốn chuyển sang lớp cuối tuần cho tiện lịch học (demo B4)",
                class1.Id, class2.Id, null, null, today.AddDays(7), null)
        ];
        foreach (var demo in demos)
        {
            if (demo.Type == "Refund" && (invoice1 == null || invoice1.PaidAmount < demo.Amount))
                continue;
            await GetOrCreateAsync(
                () => Repo<StudentChangeRequest>().FirstOrDefaultAsync(x =>
                    x.StudentId == demo.Student.Id && x.Type == demo.Type && x.Reason == demo.Reason),
                () => new StudentChangeRequest(GuidGenerator.Create(), _currentTenant.Id)
                {
                    StudentId = demo.Student.Id, Type = demo.Type, Status = "Pending",
                    Reason = demo.Reason, FromClassId = demo.From, ToClassId = demo.To,
                    InvoiceId = demo.InvoiceId, RequestedAmount = demo.Amount,
                    EffectiveDate = demo.Effective, ResumeDate = demo.Resume
                });
        }
    }

    private async Task SeedLearningAsync(Course course, ClassGroup cls, StudentProfile student, DateTime today)
    {
        var lesson = await GetOrCreateAsync(
            () => Repo<Lesson>().FirstOrDefaultAsync(x => x.Title == "Bài 1: Giới thiệu bản thân"),
            () => new Lesson(GuidGenerator.Create(), _currentTenant.Id)
            {
                CourseId = course.Id, Title = "Bài 1: Giới thiệu bản thân",
                Content = "Hello! My name is... I am from Vietnam. Nice to meet you!",
                Order = 1, CefrLevel = course.CefrLevel
            });
        var homework = await GetOrCreateAsync(
            () => Repo<Homework>().FirstOrDefaultAsync(x => x.Title == "Bài tập: Viết đoạn giới thiệu"),
            () => new Homework(GuidGenerator.Create(), _currentTenant.Id)
            {
                ClassId = cls.Id, LessonId = lesson.Id, Title = "Bài tập: Viết đoạn giới thiệu",
                Description = "Viết 80-100 từ giới thiệu bản thân.", DueAt = today.AddDays(3), MaxScore = 10
            });
        await GetOrCreateAsync(
            () => Repo<HomeworkSubmission>().FirstOrDefaultAsync(x => x.HomeworkId == homework.Id && x.StudentId == student.Id),
            () => new HomeworkSubmission(GuidGenerator.Create(), _currentTenant.Id)
            {
                HomeworkId = homework.Id, StudentId = student.Id,
                Content = "Hello, my name is Minh Anh. I am 14 years old and I love English.",
                SubmittedAt = today, Status = "Submitted"
            });
        var questionIds = (await Repo<Question>().GetListAsync(x => x.IsActive)).Take(10).Select(x => x.Id).ToList();
        await GetOrCreateAsync(
            () => Repo<Exam>().FirstOrDefaultAsync(x => x.Title == "Đề kiểm tra giữa kỳ A2"),
            () => new Exam(GuidGenerator.Create(), _currentTenant.Id)
            {
                Title = "Đề kiểm tra giữa kỳ A2", Type = "Midterm", CourseId = course.Id,
                DurationMinutes = 45, TotalScore = questionIds.Count,
                QuestionIdsJson = System.Text.Json.JsonSerializer.Serialize(questionIds), IsActive = true
            });

        (string Word, string Meaning, string Level)[] words =
        [
            ("apple", "quả táo", "A1"), ("school", "trường học", "A1"), ("friend", "bạn bè", "A1"),
            ("happy", "vui vẻ", "A1"), ("book", "cuốn sách", "A1"), ("journey", "hành trình", "A2"),
            ("borrow", "mượn", "A2"), ("weather", "thời tiết", "A2"), ("healthy", "khỏe mạnh", "A2"),
            ("decide", "quyết định", "A2"), ("environment", "môi trường", "B1"), ("achieve", "đạt được", "B1"),
            ("opportunity", "cơ hội", "B1"), ("knowledge", "kiến thức", "B1"), ("challenge", "thử thách", "B1"),
            ("significant", "quan trọng", "B2"), ("efficient", "hiệu quả", "B2"), ("perspective", "góc nhìn", "B2"),
            ("meticulous", "tỉ mỉ", "C1"), ("inevitable", "không thể tránh khỏi", "C1")
        ];
        foreach (var (word, meaning, level) in words)
        {
            var vocab = await GetOrCreateAsync(
                () => Repo<Vocabulary>().FirstOrDefaultAsync(x => x.Word == word),
                () => new Vocabulary(GuidGenerator.Create(), _currentTenant.Id)
                {
                    Word = word, MeaningVi = meaning, Pronunciation = $"/{word}/",
                    Example = $"I use the word '{word}' every day.", CefrLevel = level, Topic = "General"
                });
            await GetOrCreateAsync(
                () => Repo<SrsCard>().FirstOrDefaultAsync(x => x.StudentId == student.Id && x.VocabularyId == vocab.Id),
                () => new SrsCard(GuidGenerator.Create(), _currentTenant.Id)
                {
                    StudentId = student.Id, VocabularyId = vocab.Id, Front = word, Back = meaning,
                    DueAt = Clock.Now, State = "New"
                });
        }
        foreach (var skill in new[] { "Listening", "Speaking", "Reading", "Writing", "Grammar", "Vocabulary" })
        {
            await GetOrCreateAsync(
                () => Repo<Mastery>().FirstOrDefaultAsync(x => x.StudentId == student.Id && x.Skill == skill && x.Topic == "General"),
                () => new Mastery(GuidGenerator.Create(), _currentTenant.Id)
                {
                    StudentId = student.Id, Skill = skill, Topic = "General",
                    CefrLevel = student.CefrLevel, Score = 65
                });
        }
        // Đơn nghỉ demo gắn buổi học tương lai gần nhất của lớp để duyệt là
        // sinh MakeupCredit + Attendance Excused (B9); seed lại thì làm mới
        // buổi/ngày nếu buổi cũ đã qua.
        var nextSession = (await Repo<ClassSession>().GetListAsync(
                x => x.ClassId == cls.Id && x.Date > today && x.Status != "Cancelled"))
            .OrderBy(x => x.Date).FirstOrDefault();
        var demoLeave = await GetOrCreateAsync(
            () => Repo<LeaveRequest>().FirstOrDefaultAsync(x => x.StudentId == student.Id && x.Status == "Pending"),
            () => new LeaveRequest(GuidGenerator.Create(), _currentTenant.Id)
            {
                StudentId = student.Id, SessionId = nextSession?.Id,
                FromDate = nextSession?.Date.Date ?? today.AddDays(2),
                ToDate = nextSession?.Date.Date ?? today.AddDays(2),
                Reason = "Gia đình có việc (demo)", Status = "Pending"
            });
        if (demoLeave.Reason.Contains("(demo)") && nextSession != null
            && (demoLeave.SessionId == null || demoLeave.FromDate.Date <= today))
        {
            demoLeave.SessionId = nextSession.Id;
            demoLeave.FromDate = nextSession.Date.Date;
            demoLeave.ToDate = nextSession.Date.Date;
            await Repo<LeaveRequest>().UpdateAsync(demoLeave, autoSave: true);
        }

        // Chứng chỉ demo (B10) cho học viên seed: điểm khớp dữ liệu seed thật
        // (chuyên cần 100% các buổi đã điểm danh, mastery 65, chưa có điểm
        // thi/bài tập đã chấm nên tổng kết = mastery chuẩn hoá = 65, Fair).
        // Mã xác thực cố định EC-DEMO-2026 để QA verify công khai; chỉ chạy
        // khi SeedDemoData bật (SeedLearningAsync gọi từ SeedDemoDataAsync).
        var demoCertNo = $"EC-{today.Year}-0001";
        if (await Repo<CourseCertificate>().AnyAsync(x => x.CertificateNo == demoCertNo))
            demoCertNo = $"EC-DEMO-{today.Year}";
        await GetOrCreateAsync(
            () => Repo<CourseCertificate>().FirstOrDefaultAsync(x => x.VerificationCode == "EC-DEMO-2026"),
            () => new CourseCertificate(GuidGenerator.Create(), _currentTenant.Id)
            {
                StudentId = student.Id, ClassId = cls.Id, CourseId = course.Id,
                CertificateNo = demoCertNo, VerificationCode = "EC-DEMO-2026",
                Status = "Issued", IssuedAt = Clock.Now,
                FinalScore = 65, Grade = "Fair", CefrLevel = course.CefrLevel,
                AttendancePercent = 100, HomeworkPercent = null,
                ExamPercent = null, MasteryPercent = 65,
                Note = "Chứng chỉ demo (B10)"
            });
    }
}
