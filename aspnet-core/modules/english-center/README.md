# English Center module

Module ABP (.NET 10) nghiệp vụ trung tâm Anh ngữ trên nền abp-next-admin:
tái sử dụng OrganizationUnits (cơ sở), Identity (user/role), OpenIddict,
Platform menu, AIManagement provider chuẩn OpenAI-compatible; xây mới CRM,
lớp/lịch chống trùng, điểm danh trừ buổi/học bù, học phí/công nợ/VietQR/
VNPay/MoMo, lương giáo viên, hội viên, placement, homework, SRS FSRS,
mastery, AI quota, Zalo OA/ZBS, báo cáo phụ huynh/vận hành.

## Projects
- `LINGYUN.Abp.EnglishCenter.Domain.Shared` — consts, options, localization vi/en
- `LINGYUN.Abp.EnglishCenter.Domain` — entities, VietQR/FSRS, provider interfaces, seed
- `LINGYUN.Abp.EnglishCenter.Application.Contracts` — DTO, service interfaces, permissions, menu vben5
- `LINGYUN.Abp.EnglishCenter.Application` — app services, provider implementations
- `LINGYUN.Abp.EnglishCenter.EntityFrameworkCore` — DbContext (partial, gọi
  `ConfigureLearningGamification(ModelBuilder)` cho phần Gamification/Learning)
- `LINGYUN.Abp.EnglishCenter.HttpApi` — controllers `api/english-center/*`
- `LINGYUN.Abp.EnglishCenter.Tests` — unit test VietQR/FSRS

## Cấu hình (`appsettings` mục `EnglishCenter`)
`SeedEnabled`, `SeedDemoData`, `DemoPassword` (chỉ demo, đổi khi production),
`StudentWebRootUrl`, `StudentMobileRedirectUri`, `ApiScope`.
Secret payment/AI/Zalo cấu hình qua API `PUT api/english-center/settings`
(chỉ CenterAdmin, không trả secret ra client) hoặc appsettings
`EnglishCenter:Ai:ApiKey`... Trống cấu hình thì AI/VNPay/MoMo/Zalo tắt an
toàn và trả lỗi `EnglishCenter:AiNotConfigured` /
`EnglishCenter:PaymentProviderNotConfigured`, không giả lập production.
VietQR sinh payload động thật; gạch nợ bằng `POST payments/{id}/confirm`
(đối soát thủ công/demo hoặc webhook đối tác sau khi verify).

## Seed
Roles CenterAdmin/BranchManager/AcademicStaff/Consultant/Accountant/Teacher/
Student/Parent + grant `EnglishCenter.*` (giáo viên không có quyền tài
chính), cây OU cơ sở + BranchProfile, OpenIddict clients
`english-center-student-web` / `english-center-student-mobile` (public + PKCE),
menu vben5 gắn role + RequiredPermissions. Demo (khi bật cờ): users
teacher1/student1/student2/parent1/consultant1/accountant1 và dữ liệu đủ
mọi màn hình core. Seed idempotent.

## Migration
AllInOne dùng migration tập trung `SingleMigrationsDbContext`
(MySql/PostgreSql/SqlServer trong `aspnet-core/migrations/`), đã đăng ký
`IEnglishCenterDbContext` + `ConfigureEnglishCenter()`. Tạo migration bằng
`dotnet ef migrations add` trên project provider tương ứng.

## Ghi chú đồng nhất entity
Entity core dùng `FullAuditedAggregateRoot + IMultiTenant` (có soft-delete cho
hồ sơ/tài chính), entity Gamification/Learning dùng
`AuditedAggregateRoot + IMultiTenant`. Khác biệt cột audit/soft-delete giữa hai
nhóm là chủ đích; migration tạo đúng theo từng nhóm. Hội viên mua qua
`memberships/purchase` sau khi thanh toán xác nhận sẽ kích hoạt
`LearnerMembership` (gamification) cho học viên/thành viên gia đình.

## Triển khai thật (go-live)
Checklist go-live, mẫu biến môi trường production và script backup/restore
PostgreSQL: [`docs/english-center/`](../../../docs/english-center/README.md)
(bắt đầu từ `GO-LIVE.md`).
