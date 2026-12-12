# Mẫu biến môi trường production — English Center

Mẫu cấu hình cho backend AllInOne, DbMigrator, admin vben5, student web và
student mobile. **Toàn bộ giá trị dưới đây là placeholder** (`<...>` hoặc
domain `example`): thay bằng giá trị thật của trung tâm, lưu secret trong
password manager/kho secret của hạ tầng, **không commit file chứa giá trị thật**.

Đọc cùng [GO-LIVE.md](GO-LIVE.md) mục 2.2 về thứ tự ghi đè cấu hình
(appsettings → appsettings theo môi trường → appsettings theo provider →
AgileConfig; riêng English Center thì setting trong DB ghi đè appsettings).

Quy ước biến môi trường .NET: dấu `:` trong khóa cấu hình thành `__`,
ví dụ `EnglishCenter:Ai:ApiKey` → `EnglishCenter__Ai__ApiKey`.
Mảng dùng chỉ số: `App:CorsOrigins:0`, `App:CorsOrigins:1` →
`App__CorsOrigins__0`, `App__CorsOrigins__1`.

> Cảnh báo frontend: biến `NEXT_PUBLIC_*` (student web), `EXPO_PUBLIC_*`
> (student mobile), `VITE_*` (vben5) được **nhúng vào bundle lúc build** và
> ai cũng đọc được. Chỉ đặt URL/client id công khai vào đó, tuyệt đối không
> đặt API key/mật khẩu. Đổi domain là phải build lại.

## 1. Backend AllInOne — biến môi trường

Đặt trong systemd unit / Docker / kho secret của nền tảng chạy backend:

```bash
# Môi trường + provider DB (Program.cs dùng hai biến này để nạp
# appsettings.Production.PostgreSql.json)
ASPNETCORE_ENVIRONMENT=Production
APPLICATION_DATABASE_PROVIDER=PostgreSql
ASPNETCORE_URLS=http://127.0.0.1:30000
TZ=Asia/Ho_Chi_Minh

# Tắt AgileConfig nếu không dùng (khi bật, nó ghi đè cả connection string)
AgileConfig__IsEnabled=false

# Connection strings — AllInOne một DB: tất cả cùng một database.
# Nếu đã khai trong appsettings.Production.PostgreSql.json trên server
# thì chọn MỘT nguồn, tránh hai nơi lệch nhau (xem GO-LIVE mục 2.2).
ConnectionStrings__Default="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpSaas="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpTenantManagement="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpSettingManagement="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpPermissionManagement="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpFeatureManagement="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpTextTemplating="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__AbpLocalizationManagement="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
ConnectionStrings__Workflow="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"

# Redis (nội bộ)
Redis__Configuration="<redis-host>:6379,password=<mat-khau-redis>,defaultDatabase=15"
DistributedLock__Redis__Configuration="<redis-host>:6379,password=<mat-khau-redis>,defaultDatabase=14"
Features__Validation__Redis__Configuration="<redis-host>:6379,password=<mat-khau-redis>,defaultDatabase=13"

# URL công khai + CORS (chỉ origin thật)
App__SelfUrl="https://api.example.vn/"
App__ShowPii=false
App__CorsOrigins__0="https://admin.example.vn"
App__CorsOrigins__1="https://hoc.example.vn"
AuthServer__Authority="https://api.example.vn/"
AuthServer__RequireHttpsMetadata=true

# Secret nền tảng — sinh mới cho production, không dùng giá trị trong repo
StringEncryption__DefaultPassPhrase="<chuoi-ngau-nhien-dai>"
StringEncryption__InitVectorBytes="<chuoi-ngau-nhien>"
StringEncryption__DefaultSalt="<chuoi-ngau-nhien>"
App__SslFile="/srv/english-center/secrets/openiddict.pfx"
App__SslPassword="<mat-khau-file-pfx>"
OpenIddict__Applications__VueAdmin__ClientSecret="<secret-moi>"
OpenIddict__Applications__InternalService__ClientSecret="<secret-moi>"

# English Center: seed + URL học viên (đặt trước lần seed đầu tiên)
EnglishCenter__SeedEnabled=true
EnglishCenter__SeedDemoData=false
EnglishCenter__DemoPassword="<gia-tri-ngau-nhien-khong-dung-lai>"
EnglishCenter__StudentWebRootUrl="https://hoc.example.vn"
EnglishCenter__StudentMobileRedirectUri="englishcenter://auth"
EnglishCenter__ApiScope="lingyun-abp-application"
```

### Tích hợp English Center (chọn cấp qua đây **hoặc** qua settings trong DB)

Setting trong DB (`PUT api/english-center/settings`, CenterAdmin) ghi đè các
giá trị dưới đây. Chỉ khai kênh đã có tài khoản đối tác thật; để trống thì
tính năng tắt an toàn.

```bash
# AI (OpenAI-compatible) + phát âm
EnglishCenter__Ai__ApiKey="<api-key-ai>"
EnglishCenter__Ai__BaseUrl="https://<nha-cung-cap-ai>/v1"
EnglishCenter__Ai__Model="<ten-model>"
EnglishCenter__Ai__MonthlyQuotaPerStudent=100
EnglishCenter__Ai__SpeechApiKey="<api-key-phat-am>"
EnglishCenter__Ai__SpeechEndpoint="https://<nha-cung-cap-phat-am>/<endpoint>"

# Zalo OA/ZBS
EnglishCenter__Zalo__Enabled=true
EnglishCenter__Zalo__AccessToken="<zalo-access-token>"
EnglishCenter__Zalo__TemplateId="<template-id-neu-dung-zbs>"

# VietQR chung (BranchProfile từng cơ sở ghi đè nếu đã khai ở cơ sở)
EnglishCenter__Payment__VietQrBankBin="<ma-bin-ngan-hang>"
EnglishCenter__Payment__VietQrAccountNo="<so-tai-khoan>"
EnglishCenter__Payment__VietQrAccountName="<TEN TAI KHOAN>"

# VNPay (BaseUrl production do đối tác cấp; mặc định trong code là sandbox)
EnglishCenter__Payment__VnPay__TmnCode="<tmn-code>"
EnglishCenter__Payment__VnPay__HashSecret="<hash-secret>"
EnglishCenter__Payment__VnPay__BaseUrl="https://<cong-thanh-toan-vnpay-production>"
EnglishCenter__Payment__VnPay__ReturnUrl="https://hoc.example.vn/payment/return"

# MoMo (Endpoint production do đối tác cấp; mặc định trong code là môi trường test)
EnglishCenter__Payment__MoMo__PartnerCode="<partner-code>"
EnglishCenter__Payment__MoMo__AccessKey="<access-key>"
EnglishCenter__Payment__MoMo__SecretKey="<secret-key>"
EnglishCenter__Payment__MoMo__Endpoint="https://<cong-thanh-toan-momo-production>"
EnglishCenter__Payment__MoMo__ReturnUrl="https://hoc.example.vn/payment/return"
EnglishCenter__Payment__MoMo__IpnUrl="https://api.example.vn/<duong-dan-ipn-theo-hop-dong>"
```

## 2. File cấu hình production trên server (không commit)

Repo **chưa có** `appsettings.Production.json` /
`appsettings.Production.PostgreSql.json` cho AllInOne. Tạo trên server bằng
cách chép cấu trúc file Development tương ứng rồi sửa giá trị, hoặc dùng
khung tối thiểu dưới đây kết hợp biến môi trường ở mục 1. Đặt quyền file
`600`, chủ sở hữu là user chạy backend.

`aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/appsettings.Production.json`
(khung rút gọn — đối chiếu đầy đủ với `appsettings.Development.json`):

```json
{
  "App": {
    "ShowPii": false,
    "SelfUrl": "https://api.example.vn/",
    "CorsOrigins": [
      "https://admin.example.vn",
      "https://hoc.example.vn"
    ],
    "Urls": {
      "Applications": {
        "MVC": { "RootUrl": "https://api.example.vn/" },
        "STS": { "RootUrl": "https://api.example.vn/" },
        "VueVbenAdmin": { "RootUrl": "https://admin.example.vn" }
      }
    }
  },
  "AuthServer": {
    "UseOpenIddict": true,
    "Authority": "https://api.example.vn/",
    "Audience": "all_in_one",
    "ValidAudiences": [ "lingyun-abp-application", "all_in_one" ],
    "RequireHttpsMetadata": true,
    "SwaggerClientId": "vue-oauth-client"
  },
  "OpenIddict": {
    "Applications": {
      "VueAdmin": {
        "ClientId": "vue-admin-client",
        "ClientSecret": "<secret-moi-hoac-cap-qua-bien-moi-truong>",
        "RootUrls": [ "https://admin.example.vn" ]
      },
      "InternalService": {
        "ClientId": "InternalServiceClient",
        "ClientSecret": "<secret-moi-hoac-cap-qua-bien-moi-truong>"
      },
      "VueOAuthClient": {
        "ClientId": "vue-oauth-client",
        "RootUrls": [ "https://admin.example.vn" ]
      },
      "Mobile": {
        "ClientId": "abp-mobile-client",
        "RedirectUris": [ "abpnextadmin://auth" ],
        "PostLogoutRedirectUris": [ "abpnextadmin://auth" ]
      }
    }
  },
  "Redis": {
    "IsEnabled": true,
    "Configuration": "<redis-host>:6379,password=<mat-khau-redis>,defaultDatabase=15",
    "InstanceName": "LINGYUN.Abp.Application"
  },
  "EnglishCenter": {
    "SeedEnabled": true,
    "SeedDemoData": false,
    "DemoPassword": "<gia-tri-ngau-nhien-khong-dung-lai>",
    "StudentWebRootUrl": "https://hoc.example.vn",
    "StudentMobileRedirectUri": "englishcenter://auth",
    "ApiScope": "lingyun-abp-application"
  }
}
```

`appsettings.Production.PostgreSql.json` (cùng thư mục; chép cấu trúc
`appsettings.Development.PostgreSql.json`, gồm cả `CAP`, `Quartz`, `Elsa`
nếu trung tâm dùng các tính năng đó — mọi connection string cùng một DB):

```json
{
  "ConnectionStrings": {
    "Default": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpSaas": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpTenantManagement": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpSettingManagement": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpPermissionManagement": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpFeatureManagement": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpTextTemplating": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "AbpLocalizationManagement": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>",
    "Workflow": "Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
  }
}
```

## 3. DbMigrator

DbMigrator nạp `appsettings.json` + `appsettings.PostgreSql.json` trong
`aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/`
(khi `APPLICATION_DATABASE_PROVIDER=PostgreSql`). Trên server, ghi đè bằng
biến môi trường để không sửa file trong repo:

```bash
ASPNETCORE_ENVIRONMENT=Production
APPLICATION_DATABASE_PROVIDER=PostgreSql
ConnectionStrings__Default="Host=<db-host>;Port=5432;Database=english_center;Username=english_center_app;Password=<mat-khau-db>"
EnglishCenter__SeedEnabled=true
EnglishCenter__SeedDemoData=false
EnglishCenter__DemoPassword="<gia-tri-ngau-nhien-khong-dung-lai>"
EnglishCenter__StudentWebRootUrl="https://hoc.example.vn"
EnglishCenter__StudentMobileRedirectUri="englishcenter://auth"
EnglishCenter__ApiScope="lingyun-abp-application"
```

## 4. Admin vben5 (`apps/vben5/apps/app-antd/.env.production`)

Biến build-time, công khai. Đối chiếu tên biến với file `.env.production`
hiện có trong app — lưu ý file đó trong repo vẫn đang trỏ API mock của
template vben5 và authority localhost, **bắt buộc ghi đè** khi build
production thật (theo mẫu `.env.development` đang chạy với AllInOne):

```bash
VITE_BASE=/
VITE_GLOB_API_URL=https://api.example.vn
VITE_GLOB_AUTH_ONLY_OIDC=true
VITE_GLOB_AUTH_AUTHORITY=https://api.example.vn
# Biến này trong repo chứa chuỗi scope OIDC, giữ nguyên cấu trúc:
VITE_GLOB_AUTH_AUDIENCE="openid email address phone profile offline_access lingyun-abp-application"
VITE_GLOB_AUTH_CLIENT_ID=vue-admin-client
# KHÔNG đặt secret thật vào VITE_* — mọi giá trị đều nằm trong bundle công khai.
```

## 5. Student web (`apps/student-web/.env.local` khi build)

Theo đúng `apps/student-web/.env.example`, đổi sang domain production:

```bash
NEXT_PUBLIC_API_BASE_URL=https://api.example.vn/api/english-center
NEXT_PUBLIC_AUTH_AUTHORITY=https://api.example.vn
NEXT_PUBLIC_AUTH_CLIENT_ID=english-center-student-web
NEXT_PUBLIC_AUTH_SCOPE=openid profile email roles offline_access lingyun-abp-application
NEXT_PUBLIC_SITE_URL=https://hoc.example.vn
```

## 6. Student mobile (`apps/student-mobile`, EAS)

Theo `apps/student-mobile/.env.example`; với bản phát hành đặt trong EAS
environment của profile `production` (không chỉ sửa `.env` máy dev).
Thiếu `EXPO_PUBLIC_API_URL`/`EXPO_PUBLIC_OIDC_AUTHORITY` thì app dùng
`http://localhost:30000` mặc định và không đăng nhập được ngoài máy dev.

```bash
EXPO_PUBLIC_API_URL=https://api.example.vn
EXPO_PUBLIC_OIDC_AUTHORITY=https://api.example.vn
EXPO_PUBLIC_OIDC_CLIENT_ID=english-center-student-mobile
# Để trống = push tắt an toàn; có EAS project thật mới điền
EXPO_PUBLIC_EAS_PROJECT_ID=<eas-project-id>
```

## 7. Kiểm tra nhanh sau khi cấu hình

```bash
curl -fsS https://api.example.vn/healthz
curl -fsS https://api.example.vn/.well-known/openid-configuration | head -c 400
# Đăng nhập thử: admin (admin.example.vn), học viên (hoc.example.vn + app mobile)
# Trạng thái tích hợp (cần token CenterAdmin):
#   GET https://api.example.vn/api/english-center/settings/payment-status
#   GET https://api.example.vn/api/english-center/settings/zalo-status
```
