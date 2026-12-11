using LINGYUN.Abp.EnglishCenter.Gamification;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.UI.Navigation;
using Volo.Abp.Data;

namespace LINGYUN.Abp.EnglishCenter.Menus;

/// <summary>
/// Menu vben5 English Center: gắn role hiển thị và RequiredPermissions
/// (EnglishCenter.*) để frontend/backend lọc theo quyền; giáo viên không có menu tài chính.
/// </summary>
public class EnglishCenterMenuDefinitionProvider : NavigationDefinitionProvider
{
    public override void Define(INavigationDefinitionContext context)
    {
        var root = new ApplicationMenu(
            name: "EnglishCenter",
            displayName: "Trung tâm Anh ngữ",
            url: "/english-center",
            component: "",
            description: "English Center",
            icon: "lucide:graduation-cap",
            order: 20)
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Consultant", "Accountant", "Teacher", "admin"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Dashboard.Default)
            .SetProperty("title", "Trung tâm Anh ngữ");
        root.AddItem(new ApplicationMenu("EnglishCenterDashboard", "Tổng quan", "/english-center/dashboard", "/english-center/dashboard/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Consultant", "Accountant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Dashboard.Default)
            .SetProperty("title", "Tổng quan"));
        root.AddItem(new ApplicationMenu("EnglishCenterCrm", "CRM tuyển sinh", "/english-center/crm", "/english-center/crm/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Consultant", "AcademicStaff"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Leads.Default)
            .SetProperty("title", "CRM tuyển sinh"));
        root.AddItem(new ApplicationMenu("EnglishCenterStudents", "Học viên / Phụ huynh / Giáo viên", "/english-center/students", "/english-center/students/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Consultant", "Accountant", "Teacher"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Students.Default)
            .SetProperty("title", "Học viên / Phụ huynh / Giáo viên"));
        root.AddItem(new ApplicationMenu("EnglishCenterOrganization", "Cơ sở / Phòng / Ca / Kỳ học", "/english-center/organization", "/english-center/organization/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Branches.Default)
            .SetProperty("title", "Cơ sở / Phòng / Ca / Kỳ học"));
        root.AddItem(new ApplicationMenu("EnglishCenterCourses", "Khóa học / Ngân hàng câu hỏi", "/english-center/courses", "/english-center/courses/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Teacher"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Courses.Default)
            .SetProperty("title", "Khóa học / Ngân hàng câu hỏi"));
        root.AddItem(new ApplicationMenu("EnglishCenterClasses", "Lớp học / Lịch học", "/english-center/classes", "/english-center/classes/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Teacher"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Classes.Default)
            .SetProperty("title", "Lớp học / Lịch học"));
        root.AddItem(new ApplicationMenu("EnglishCenterAttendance", "Điểm danh / Học bù", "/english-center/attendance", "/english-center/attendance/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Teacher"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Attendance.Default)
            .SetProperty("title", "Điểm danh / Học bù"));
        root.AddItem(new ApplicationMenu("EnglishCenterFinance", "Học phí / Công nợ / VietQR", "/english-center/finance", "/english-center/finance/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Accountant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Invoices.Default)
            .SetProperty("title", "Học phí / Công nợ / VietQR"));
        root.AddItem(new ApplicationMenu("EnglishCenterPayroll", "Lương giáo viên", "/english-center/payroll", "/english-center/payroll/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Accountant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Payroll.Default)
            .SetProperty("title", "Lương giáo viên"));
        root.AddItem(new ApplicationMenu("EnglishCenterMemberships", "Hội viên", "/english-center/memberships", "/english-center/memberships/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Accountant", "AcademicStaff"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Memberships.Default)
            .SetProperty("title", "Hội viên"));
        root.AddItem(new ApplicationMenu("EnglishCenterGamification", "Gamification / Cấp bậc / Thú cưng", "/english-center/gamification", "/english-center/gamification/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff"])
            .SetProperty("RequiredPermissions", GamificationPermissions.Gamification.Manage)
            .SetProperty("title", "Gamification / Cấp bậc / Thú cưng"));
        root.AddItem(new ApplicationMenu("EnglishCenterRenewals", "Tái đăng ký / Gia hạn", "/english-center/renewals", "/english-center/renewals/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Consultant", "Accountant", "AcademicStaff"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Renewals.Default)
            .SetProperty("title", "Tái đăng ký / Gia hạn"));
        root.AddItem(new ApplicationMenu("EnglishCenterReconciliation", "Đối soát VietQR", "/english-center/reconciliation", "/english-center/reconciliation/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "Accountant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Reconciliation.Default)
            .SetProperty("title", "Đối soát VietQR"));
        root.AddItem(new ApplicationMenu("EnglishCenterStudentRequests", "Hoàn phí / Bảo lưu / Chuyển lớp", "/english-center/student-requests", "/english-center/student-requests/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Consultant", "Accountant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.StudentRequests.Default)
            .SetProperty("title", "Hoàn phí / Bảo lưu / Chuyển lớp"));
        root.AddItem(new ApplicationMenu("EnglishCenterReports", "Báo cáo vận hành", "/english-center/reports", "/english-center/reports/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin", "BranchManager", "AcademicStaff", "Accountant", "Consultant"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Reports.Default)
            .SetProperty("title", "Báo cáo vận hành"));
        root.AddItem(new ApplicationMenu("EnglishCenterSettings", "Cấu hình trung tâm", "/english-center/settings", "/english-center/settings/index", icon: "lucide:graduation-cap")
            .WithRoles(["CenterAdmin"])
            .SetProperty("RequiredPermissions", EnglishCenterPermissions.Settings.Default)
            .SetProperty("title", "Cấu hình trung tâm"));
        context.Add(new NavigationDefinition(root));
    }
}
