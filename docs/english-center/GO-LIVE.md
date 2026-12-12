# Go-live English Center — checklist triển khai thật

Tài liệu này dành cho trung tâm 1–10 cơ sở tự triển khai English Center trên
nền abp-next-admin (branch `dev`). Làm **theo đúng thứ tự**, tick từng mục,
không mở bán khi còn mục bắt buộc chưa xong.

> **Nguyên tắc secret:** tài liệu này chỉ dùng placeholder dạng `<...>`.
> Không commit mật khẩu, API key, connection string thật, file
> `appsettings.Production*.json` chứa secret, hay file backup vào Git.
> Mọi giá trị mặc định/demo đang có trong repo (mật khẩu demo, client secret,
> `StringEncryption`, tài khoản VietQR demo…) đều phải coi là **đã lộ** và
> thay bằng giá trị riêng của trung tâm trước khi go-live.

Tài liệu đi kèm:

- [ENV-EXAMPLE.md](ENV-EXAMPLE.md) — mẫu biến môi trường / file cấu hình
  production cho backend, admin web, student web, student mobile.
- [scripts/](scripts/) — script mẫu backup/restore PostgreSQL.
- [README module English Center](../../aspnet-core/modules/english-center/README.md)
  — cấu trúc module, seed, quyền.
- [Hướng dẫn khởi động AllInOne](../startup-aio-readme.md) — nền tảng chung
  (một số chi tiết đã cũ, ví dụ .NET 8; bản hiện tại là **.NET 10**).

## 0. Kiến trúc triển khai khuyến nghị

| Thành phần | Đường dẫn trong repo | Cổng dev | Domain production gợi ý |
|---|---|---|---|
| Backend AllInOne (API + AuthServer/OpenIddict + English Center) | `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne` | 30000 | `https://api.<domain>` |
| DbMigrator (chạy migration + seed, chạy một lần mỗi lần nâng cấp) | `aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator` | — | chạy trên server/CI, không public |
| Admin web vben5 (`app-antd`) | `apps/vben5/apps/app-antd` | 5666 | `https://admin.<domain>` |
| Student web (Next.js, học viên/phụ huynh) | `apps/student-web` | 3200 | `https://hoc.<domain>` (hoặc domain chính) |
| Student mobile (Expo, iOS/Android) | `apps/student-mobile` | 8082 (web dev) | build EAS, gọi `https://api.<domain>` |
| PostgreSQL | — | 5432 | chỉ nội bộ, **không** mở ra Internet |
| Redis | — | 6379 | chỉ nội bộ, **không** mở ra Internet |

- [ ] Một máy chủ (VPS) đủ chạy backend + PostgreSQL + Redis cho giai đoạn
      đầu là được; tách DB sang máy/dịch vụ riêng khi số cơ sở/học viên tăng.
      Backend AllInOne là tiến trình nặng nhất — đừng cấp RAM quá thấp.
- [ ] Node ≥ 20.19 (vben5 dùng pnpm ≥ 10; student-web Node ≥ 20.9),
      .NET 10 SDK/runtime trên máy build; server chỉ cần runtime nếu
      publish sẵn.
- [ ] Múi giờ server đặt `Asia/Ho_Chi_Minh` (lịch học, điểm danh, báo cáo
      theo ngày đều nhạy múi giờ). Kiểm tra bằng `timedatectl` / `date`.
- [ ] Chốt trước: domain chính, email quản trị hệ thống, người giữ mật khẩu
      (password manager của trung tâm, không gửi qua chat), ngân hàng nhận
      VietQR cho từng cơ sở.

## 1. Domain, HTTPS, reverse proxy

- [ ] Tạo DNS: `api.`, `admin.`, `hoc.` (hoặc tên tương đương) trỏ về server;
      giảm TTL xuống 300 giây vài ngày trước ngày chuyển đổi để rollback nhanh.
- [ ] Cấp chứng chỉ TLS tự động gia hạn (Let's Encrypt qua Caddy/Nginx
      certbot). Kiểm tra gia hạn tự động chạy được, đặt nhắc kiểm tra hằng tháng.
- [ ] Reverse proxy đứng trước backend; backend chỉ nghe cổng nội bộ
      (ví dụ `127.0.0.1:30000`), firewall chỉ mở 80/443 (và SSH giới hạn IP/khóa).
      PostgreSQL/Redis tuyệt đối không public.
- [ ] Backend đã bật `UseForwardedHeaders` và `appsettings.json` khai
      `Forwarded:ForwardedHeaders = XForwardedFor,XForwardedProto` — proxy
      **phải** gửi `X-Forwarded-For` và `X-Forwarded-Proto: https`, nếu không
      link đăng nhập/redirect sẽ sinh ra `http://` sai scheme. Chỉ tin các
      header này từ proxy của chính mình (không cho client nối thẳng backend).
- [ ] Giới hạn kích thước upload ở proxy đủ cho ảnh/audio bài nộp
      (ví dụ `client_max_body_size 50m;` với Nginx), timeout đủ dài cho
      request AI.
- [ ] Bật HSTS sau khi HTTPS chạy ổn định vài ngày; kiểm tra không còn
      mixed-content (trang https gọi API http) trên admin/student web.

Ví dụ Caddy (placeholder, đổi domain thật):

```caddyfile
api.<domain> {
    reverse_proxy 127.0.0.1:30000
}
admin.<domain> {
    root * /srv/english-center/admin
    try_files {path} /index.html
    file_server
}
hoc.<domain> {
    reverse_proxy 127.0.0.1:3200
}
```

Ví dụ Nginx cho API (rút gọn):

```nginx
server {
    listen 443 ssl;
    server_name api.<domain>;
    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:30000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## 2. PostgreSQL + Redis

### 2.1 Tạo database

- [ ] PostgreSQL bản còn được hỗ trợ (repo dùng Npgsql/EF Core; bản 15/16 là
      lựa chọn an toàn), bật `pg_stat_statements` nếu muốn theo dõi truy vấn chậm.
- [ ] Tạo **user riêng cho ứng dụng**, không dùng superuser `postgres` để chạy app:

```sql
CREATE USER english_center_app WITH PASSWORD '<mat-khau-manh-trong-password-manager>';
CREATE DATABASE english_center OWNER english_center_app;
```

- [ ] Redis chạy nội bộ, có mật khẩu nếu máy dùng chung; cấu hình
      `Redis:Configuration`, `DistributedLock:Redis:Configuration`,
      `Features:Validation:Redis:Configuration` trỏ đúng (xem
      [ENV-EXAMPLE.md](ENV-EXAMPLE.md)). `/healthz` kiểm tra cả DB và Redis.
- [ ] Thư mục lưu file đính kèm (`BlobManagement:FileSystem:BasePath`,
      mặc định `blobs`) nằm trên ổ đĩa được backup, có quyền ghi cho user
      chạy backend, và **không** nằm trong thư mục bị xóa khi deploy bản mới.

### 2.2 Thứ tự ghi đè cấu hình — đọc kỹ, đây là lỗi hay gặp nhất

Backend AllInOne (`Program.cs`) nạp cấu hình theo lớp; lớp sau ghi đè lớp trước:

1. `appsettings.json`
2. `appsettings.<ASPNETCORE_ENVIRONMENT>.json`
   (ví dụ `appsettings.Production.json` — **repo chưa có sẵn file này**,
   chỉ có `appsettings.Development.json`; trung tâm phải tự tạo trên server)
3. `appsettings.<môi trường>.<provider>.json` khi biến
   `APPLICATION_DATABASE_PROVIDER` được đặt
   (ví dụ `appsettings.Production.PostgreSql.json`; bản Development tương ứng
   là `appsettings.Development.PostgreSql.json`)
4. **AgileConfig** nếu `AgileConfig:IsEnabled=true` — nạp **sau cùng** nên
   ghi đè cả connection string trong file/biến môi trường. Trung tâm nhỏ
   không dùng AgileConfig thì để `false`/không khai và xác minh lại.
5. Riêng English Center: setting lưu trong DB (bảng `EcSetting`, sửa qua
   `PUT api/english-center/settings`) **ghi đè** mục `EnglishCenter:*`
   trong appsettings/biến môi trường (xem mục 6).

Hệ quả thực tế cần tránh:

- [ ] Chạy `ASPNETCORE_ENVIRONMENT=Production` mà chưa tạo
      `appsettings.Production.json` thì các khóa chỉ có trong
      `appsettings.Development.json` (`App:SelfUrl`, `App:CorsOrigins`,
      `AuthServer:Authority`, `Redis:*`, `OpenIddict:Applications:*`…) sẽ
      **thiếu** — app có thể lỗi hoặc dùng giá trị mặc định không mong muốn.
      Cách làm đúng: chép cấu trúc của `appsettings.Development.json` thành
      `appsettings.Production.json` trên server rồi sửa domain/secret
      (mẫu ở [ENV-EXAMPLE.md](ENV-EXAMPLE.md)), tương tự chép
      `appsettings.Development.PostgreSql.json` thành
      `appsettings.Production.PostgreSql.json` và thay connection string.
      Hai file production này **không commit** (hoặc commit bản đã bỏ secret
      nếu đội kỹ thuật quản lý được — mặc định là không).
- [ ] Connection string không chỉ có `ConnectionStrings:Default`. File
      PostgreSql mẫu còn khai `AbpSaas`, `AbpTenantManagement`,
      `AbpSettingManagement`, `AbpPermissionManagement`,
      `AbpFeatureManagement`, `AbpTextTemplating`,
      `AbpLocalizationManagement`, `Workflow`, cùng
      `CAP:PostgreSql:ConnectionString` và
      `Quartz:Properties:quartz.dataSource.tkm.connectionString`.
      Với AllInOne một DB, tất cả trỏ về **cùng** database production.
      Chỉ đổi `Default` mà quên các khóa còn lại là cách nhanh nhất để
      "app chạy nhưng ghi vào DB dev".
- [ ] DbMigrator nạp riêng: `appsettings.json` +
      `appsettings.<APPLICATION_DATABASE_PROVIDER>.json`
      (hiện có `appsettings.PostgreSql.json`, chỉ chứa
      `ConnectionStrings:Default`). Connection string của DbMigrator và của
      backend phải trỏ **cùng một DB production**; sửa một nơi quên nơi kia
      sẽ seed nhầm DB.
- [ ] Nếu dùng biến môi trường để cấp secret (khuyến nghị), nhớ biến môi
      trường dạng `ConnectionStrings__Default=...` vẫn có thể bị file
      `appsettings.Production.PostgreSql.json` hoặc AgileConfig ghi đè theo
      thứ tự ở trên — chọn **một** nguồn sự thật cho mỗi khóa và ghi lại
      trong sổ vận hành nội bộ.

### 2.3 Xác minh đang nối đúng DB thật

Làm ngay sau lần chạy đầu tiên, trước khi nhập dữ liệu thật:

- [ ] Từ server, nối bằng chính user của app và kiểm tra:

```bash
psql "host=<db-host> dbname=english_center user=english_center_app" \
  -c '\conninfo' -c "SELECT current_database(), current_user, now();"
psql "host=<db-host> dbname=english_center user=english_center_app" \
  -c "\dt 'Ec*'"   # phải thấy các bảng Ec* của English Center sau DbMigrator
```

- [ ] `curl -fsS https://api.<domain>/healthz` trả 200 (kiểm tra DB + Redis).
- [ ] Tạo một lead CRM thử trên admin với tên dễ nhận diện, rồi kiểm tra
      bản ghi xuất hiện trong DB production bằng `psql` (bảng lead của
      module, tiền tố `Ec`). Xóa/đánh dấu lead thử sau khi xác minh.
      Nếu lead không thấy trong DB này → app đang ghi DB khác, dừng lại
      kiểm tra mục 2.2, chưa go-live.
- [ ] Kiểm tra log khởi động không còn domain `localhost` nào trong
      Authority/CORS/redirect.

## 3. Cấu hình production của backend

- [ ] `ASPNETCORE_ENVIRONMENT=Production`,
      `APPLICATION_DATABASE_PROVIDER=PostgreSql`.
- [ ] `App:SelfUrl` và `AuthServer:Authority` = `https://api.<domain>/`;
      `AuthServer:RequireHttpsMetadata=true` ở production
      (bản Development đang để `false` cho localhost).
- [ ] `App:CorsOrigins` chỉ gồm origin thật của admin + student web
      (ví dụ `https://admin.<domain>`, `https://hoc.<domain>`), bỏ localhost.
- [ ] `App:ShowPii=false` (Development đang `true`).
- [ ] `AllowedHosts` thu hẹp về domain API thay vì `*` nếu hạ tầng cho phép.
- [ ] Sinh **mới** `StringEncryption:DefaultPassPhrase` / `InitVectorBytes` /
      `DefaultSalt` riêng cho production và lưu trong password manager.
      Đổi các giá trị này sau khi đã có dữ liệu mã hóa sẽ làm dữ liệu cũ
      không giải mã được — chốt ngay từ đầu, backup kèm theo.
- [ ] Chứng chỉ ký OpenIddict: `App:SslFile` (mặc định `openiddict.pfx`) +
      `App:SslPassword` phải là chứng chỉ của trung tâm, file `.pfx` không
      commit, quyền đọc chỉ user chạy backend. Backup file này cùng DB.
- [ ] Đổi toàn bộ client secret mặc định trong cấu hình
      (`OpenIddict:Applications:VueAdmin:ClientSecret`,
      `InternalService`, và mục `IdentityServer:Clients:*` tương ứng nếu còn dùng).
      Client học viên `english-center-student-web` /
      `english-center-student-mobile` là public client + PKCE, **không** có secret.
- [ ] `OpenIddict:Applications:VueAdmin:RootUrls` đổi sang
      `https://admin.<domain>`; bỏ các URL localhost.
- [ ] Swagger chỉ bật ở Development (theo `Program.cs`) — xác minh
      `https://api.<domain>/swagger` không mở ở production.
- [ ] `EnglishCenter:StudentWebRootUrl=https://hoc.<domain>` và
      `EnglishCenter:StudentMobileRedirectUri=englishcenter://auth`
      đặt **trước khi chạy DbMigrator lần đầu**, vì seed tạo OpenIddict
      client học viên dựa trên các giá trị này. Nếu đã seed bằng localhost,
      phải sửa redirect URI của client trong DB/admin rồi test đăng nhập lại.
- [ ] Ngôn ngữ mặc định tiếng Việt: `Settings:Abp.Localization.DefaultLanguage=vi`
      (đã có trong `appsettings.json`), kiểm tra màn hình đầu tiên hiển thị
      tiếng Việt, chuyển English được ở student web/mobile.

## 4. DbMigrator, seed và tài khoản quản trị

Thứ tự: backup (nếu nâng cấp) → chạy DbMigrator → khởi động backend →
kiểm tra `/healthz` → đăng nhập admin.

- [ ] Trong cấu hình DbMigrator trên server đặt:
      `EnglishCenter:SeedEnabled=true` (tạo role/quyền/OU/client lần đầu),
      **`EnglishCenter:SeedDemoData=false`**,
      `EnglishCenter:DemoPassword=<gia-tri-ngau-nhien-khong-dung-lai>`
      (đổi cả khi tắt demo, để không còn giá trị mặc định trong repo).
      Lưu ý `appsettings.json` của DbMigrator trong repo đang bật sẵn
      `SeedDemoData=true` cho môi trường dev — production phải ghi đè.
- [ ] Chạy DbMigrator với đúng provider và connection string production, ví dụ:

```bash
cd aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator
ASPNETCORE_ENVIRONMENT=Production APPLICATION_DATABASE_PROVIDER=PostgreSql \
  dotnet run -c Release
# hoặc chạy bản đã publish trên server theo quy trình deploy của trung tâm
```

- [ ] Seed hệ thống (kể cả khi tắt demo) vẫn tạo cây OrganizationUnit mẫu
      gồm 2 cơ sở và các phòng ban, kèm `BranchProfile` tương ứng.
      Sau seed, vào admin **đổi tên/thông tin thành cơ sở thật** của trung tâm
      (tên, địa chỉ, SĐT, email, giờ mở cửa), thêm cơ sở còn lại (tối đa theo
      quy mô 1–10), vô hiệu hóa cơ sở mẫu không dùng. Không để tên/địa chỉ
      mẫu xuất hiện trên biên lai hay trang học viên.
- [ ] VietQR demo chỉ được gắn khi bật `SeedDemoData`; dù vậy vẫn kiểm tra
      từng `BranchProfile` không còn số tài khoản demo trước khi mở bán
      (xem mục 6).
- [ ] Đổi mật khẩu tài khoản quản trị hệ thống mặc định (`admin`) ngay lần
      đăng nhập đầu, bật xác thực 2 lớp (2FA) cho tài khoản này và cho
      mọi tài khoản `CenterAdmin`. Chỉ 1–2 người giữ quyền cao nhất.
- [ ] Nếu DB production **đã từng** chạy seed demo: tắt cờ không tự xóa dữ
      liệu demo. Phải khóa/xóa các user demo (`teacher1`, `student1`,
      `student2`, `parent1`, `consultant1`, `accountant1`…), xóa dữ liệu
      lớp/hóa đơn demo, và đổi mọi mật khẩu đã dùng chung với demo.
      Kiểm tra không đăng nhập được bằng bất kỳ tài khoản demo nào.
- [ ] Chạy lại DbMigrator lần hai phải idempotent (không nhân đôi role,
      OU, client) — thử trên staging trước, ghi lại thời gian chạy để
      ước lượng cửa sổ bảo trì khi nâng cấp.

## 5. Build & deploy từng ứng dụng

### 5.1 Backend AllInOne

- [ ] Publish Release hoặc build image từ
      `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/Dockerfile`.
      Lưu ý `docker-compose.allinone.yml` trong repo đang đặt
      `ASPNETCORE_ENVIRONMENT=Development` và ghi rõ chưa được kiểm chứng
      bằng `docker compose up` thật — nếu dùng compose cho production phải
      sửa môi trường/cấu hình và tự kiểm chứng trên staging trước.
- [ ] Chạy dưới process manager (systemd/Docker restart policy), tự khởi
      động lại khi reboot, log ghi ra nơi có rotation (mục 9).
- [ ] Gắn nhãn phiên bản deploy (commit hash) và giữ bản build trước để rollback.

### 5.2 Admin web vben5 (`apps/vben5/apps/app-antd`)

- [ ] Tạo `.env.production` cho môi trường thật (mẫu ở
      [ENV-EXAMPLE.md](ENV-EXAMPLE.md)): `VITE_GLOB_API_URL`,
      `VITE_GLOB_AUTH_AUTHORITY`, `VITE_GLOB_AUTH_CLIENT_ID`,
      `VITE_GLOB_AUTH_AUDIENCE` trỏ domain production.
      Biến `VITE_*` được **nhúng lúc build** — đổi domain là phải build lại,
      và tuyệt đối không đặt secret thật vào biến `VITE_*` (ai cũng đọc được
      trong bundle).
- [ ] Build: `pnpm install && pnpm --filter @vben/app-antd build`
      (hoặc theo script `build` trong `apps/vben5/apps/app-antd/package.json`),
      deploy thư mục `dist` sau reverse proxy, cấu hình SPA fallback
      `try_files ... /index.html`.
- [ ] Đăng nhập admin, kiểm tra menu English Center hiển thị theo role,
      tiếng Việt mặc định.

### 5.3 Student web (`apps/student-web`)

- [ ] `.env.local`/biến môi trường build: `NEXT_PUBLIC_API_BASE_URL=https://api.<domain>/api/english-center`,
      `NEXT_PUBLIC_AUTH_AUTHORITY=https://api.<domain>`,
      `NEXT_PUBLIC_AUTH_CLIENT_ID=english-center-student-web`,
      `NEXT_PUBLIC_SITE_URL=https://hoc.<domain>` (xem `.env.example` trong app).
      `NEXT_PUBLIC_*` cũng nhúng lúc build và là thông tin công khai.
- [ ] `npm run build && npm run start` (cổng 3200) sau reverse proxy,
      hoặc deploy theo nền tảng Next.js trung tâm chọn.
- [ ] Test đăng nhập học viên thật: redirect về
      `https://hoc.<domain>/auth/callback` thành công, đăng xuất quay về
      trang chủ, không lỗi CORS trên API và `/connect/*`.

### 5.4 Student mobile (`apps/student-mobile`)

- [ ] Đặt biến build production (EAS environment/secrets):
      `EXPO_PUBLIC_API_URL=https://api.<domain>`,
      `EXPO_PUBLIC_OIDC_AUTHORITY=https://api.<domain>`,
      `EXPO_PUBLIC_OIDC_CLIENT_ID=english-center-student-mobile`,
      `EXPO_PUBLIC_EAS_PROJECT_ID=<project-id>` nếu bật push.
      Cảnh báo: `eas.json` profile `production` hiện chỉ khai client id;
      thiếu hai biến API/OIDC thì app rơi về `http://localhost:30000`
      (giá trị mặc định trong `src/lib/config.ts`) và sẽ không đăng nhập
      được ngoài máy dev. Kiểm tra bản build production trên máy thật
      trước khi gửi store.
- [ ] Bundle id/package hiện là `com.mithang.englishcenter.student` —
      đổi sang định danh của trung tâm **trước** lần nộp store đầu tiên
      (đổi sau rất phiền), cập nhật `app.json` tương ứng.
- [ ] Push: chưa cấu hình EAS project/module native thì push tắt an toàn,
      app không crash — nhưng đừng quảng cáo tính năng thông báo đẩy khi
      chưa test nhận push thật trên iOS/Android.
- [ ] Quyền micro (AI luyện nói) và thông báo hiển thị đúng tiếng Việt
      khi hệ điều hành hỏi.

## 6. Tích hợp: AI, Zalo, VNPay, MoMo, VietQR, push

Hai cách cấp cấu hình English Center, chọn một và ghi lại:

1. **Qua admin/API settings** (khuyến nghị cho vận hành): `PUT api/english-center/settings`,
   chỉ role có quyền `EnglishCenter.Settings.Edit` (CenterAdmin).
   Giá trị lưu DB (`EcSetting`) **ghi đè** appsettings/biến môi trường,
   secret không trả ra client khi đọc.
2. **Qua biến môi trường/appsettings** mục `EnglishCenter:*`, ví dụ
   `EnglishCenter__Ai__ApiKey=<...>` (xem [ENV-EXAMPLE.md](ENV-EXAMPLE.md)).

Trống cấu hình thì tính năng tương ứng **tắt an toàn** và trả lỗi thân thiện
(`EnglishCenter:AiNotConfigured`, `EnglishCenter:PaymentProviderNotConfigured`,
`EnglishCenter:ZaloNotConfigured`, `EnglishCenter:VietQrNotConfigured`) —
không giả lập thanh toán/AI. Chỉ bật kênh nào đã có tài khoản đối tác thật
và đã test sandbox.

| Kênh | Khóa cấu hình thật trong code | Ghi chú go-live |
|---|---|---|
| AI (chat/viết) | `Ai:ApiKey`, `Ai:BaseUrl`, `Ai:Model`, `Ai:MonthlyQuotaPerStudent`, `Ai:WorkspaceName` | Đặt hạn mức theo học viên/tháng để kiểm soát chi phí; theo dõi hóa đơn nhà cung cấp tuần đầu |
| AI phát âm | `Ai:SpeechApiKey`, `Ai:SpeechEndpoint` | Thiếu một trong hai là tính năng tắt; test bằng audio thật trên mobile |
| Zalo OA/ZBS | `Zalo:Enabled`, `Zalo:AccessToken`, `Zalo:Endpoint`, `Zalo:TemplateId` | Access token hết hạn theo chính sách Zalo — có quy trình làm mới và người chịu trách nhiệm; kiểm tra `GET api/english-center/settings/zalo-status` |
| VietQR | `Payment:VietQrBankBin`, `Payment:VietQrAccountNo`, `Payment:VietQrAccountName` | **Ưu tiên theo cơ sở**: `BranchProfile` của cơ sở ghi đè cấu hình chung. Quét thử bằng app ngân hàng thật, số tiền nhỏ, kiểm tra nội dung chuyển khoản đối soát được |
| VNPay | `Payment:VnPay:TmnCode`, `Payment:VnPay:HashSecret`, `Payment:VnPay:BaseUrl`, `Payment:VnPay:ReturnUrl` | `BaseUrl` mặc định là sandbox — production phải đổi sang cổng thật của đối tác; `ReturnUrl` là https domain thật |
| MoMo | `Payment:MoMo:PartnerCode`, `Payment:MoMo:AccessKey`, `Payment:MoMo:SecretKey`, `Payment:MoMo:Endpoint`, `Payment:MoMo:ReturnUrl`, `Payment:MoMo:IpnUrl` | `Endpoint` mặc định là môi trường test — đổi sang production khi có hợp đồng; `IpnUrl` phải public https và đối tác gọi tới được |
| Push mobile | `EXPO_PUBLIC_EAS_PROJECT_ID` (phía app) | Xem mục 5.4 |

- [ ] Kiểm tra trạng thái: `GET api/english-center/settings/payment-status`
      và `.../settings/zalo-status` khớp kỳ vọng (kênh nào bật/tắt).
- [ ] Thanh toán online: test trọn vòng sandbox → production số tiền nhỏ:
      tạo hóa đơn → thanh toán → trạng thái hóa đơn cập nhật → biên lai →
      đối soát. Chưa có webhook đối tác xác thực thì gạch nợ theo quy trình
      đối soát thủ công (`POST payments/{id}/confirm`, import sao kê) và
      phân công người đối soát hằng ngày.
- [ ] Không hardcode bất kỳ khóa nào trong code/repo; khi nhân sự nghỉ việc,
      xoay (rotate) các khóa họ từng biết.

## 7. Dữ liệu thật ban đầu

- [ ] Cơ sở (OU + `BranchProfile`): tên, địa chỉ, SĐT, email, giờ mở cửa,
      VietQR từng cơ sở (nếu thu tiền theo cơ sở).
- [ ] Phòng học, ca học, kỳ học; khóa học + học phí + chính sách bảo lưu/
      hoàn phí; lớp học và lịch (kiểm tra chống trùng lịch giáo viên/phòng).
- [ ] Giáo viên, nhân viên tư vấn, kế toán: tạo user thật, gán đúng role +
      đúng cơ sở (OU), mật khẩu tạm buộc đổi lần đầu.
- [ ] Học viên/phụ huynh hiện hữu: import theo quy trình của trung tâm,
      kiểm tra trùng SĐT, liên kết phụ huynh–học viên, số buổi còn lại và
      công nợ đầu kỳ khớp sổ cũ (đối chiếu tổng trước/sau import).
- [ ] Ngân hàng câu hỏi/nội dung học: chỉ nội dung trạng thái **Approved**
      mới hiển thị cho học viên; duyệt lại nội dung seed trước khi mở.
- [ ] Settings vận hành: `Center:Name` (in trên biên lai),
      `Ai:MonthlyQuotaPerStudent`, chính sách trừ buổi khi vắng
      (`Attendance:DeductUnexcusedAbsent`), gamification
      (`Gamification:HeartsPerDay`, `Gamification:RewardVideoEnabled`)
      theo chính sách trung tâm.
- [ ] Mẫu thông báo/báo cáo phụ huynh: kiểm tra tiếng Việt, tên trung tâm,
      kênh gửi (in-app/Zalo) hoạt động với một phụ huynh thử.

## 8. Phân quyền theo role và cơ sở

Role seed sẵn: `CenterAdmin`, `BranchManager`, `AcademicStaff`, `Consultant`,
`Accountant`, `Teacher`, `Student`, `Parent` (quyền `EnglishCenter.*`).

- [ ] Tạo một user thử cho **mỗi role**, đăng nhập kiểm tra:
      giáo viên không thấy chức năng tài chính; tư vấn chỉ thấy CRM thuộc
      phạm vi; kế toán thấy học phí/công nợ/đối soát; quản lý cơ sở chỉ thấy
      dữ liệu cơ sở mình (kiểm tra chéo bằng cách tìm học viên cơ sở khác);
      học viên chỉ thấy dữ liệu của mình; phụ huynh chỉ thấy con đã liên kết.
- [ ] Kiểm tra cả trên student web và mobile (không chỉ admin).
- [ ] Tài khoản nghỉ việc/chuyển cơ sở: khóa hoặc chuyển OU ngay trong ngày.
- [ ] Bật/kiểm tra audit log cho thao tác nhạy cảm (xác nhận thanh toán,
      hoàn phí, sửa công nợ, đổi settings) và biết cách tra cứu khi có tranh chấp.
- [ ] Rà soát lại grant quyền sau mỗi lần nâng cấp module (seed có thể bổ
      sung quyền mới cho role).

## 9. Backup, restore và diễn tập khôi phục

- [ ] Dùng script mẫu trong [scripts/](scripts/) (backup/restore PostgreSQL,
      đọc mật khẩu từ biến môi trường/`~/.pgpass`, không chứa mật khẩu trong script).
- [ ] Lịch backup tự động: tối thiểu hằng đêm; trung tâm đông học viên nên
      cân nhắc nhiều lần/ngày hoặc WAL archiving/PITR. Giữ nhiều thế hệ
      (ví dụ 7 ngày + 4 tuần + 3 tháng) và **một bản ngoài server**
      (object storage/máy khác) — backup cùng ổ đĩa với DB không cứu được
      khi mất máy.
- [ ] Backup kèm: thư mục `blobs` (file đính kèm), file chứng chỉ
      `openiddict.pfx`, cấu hình production (lưu trong password manager/
      kho secret, không phải trong file backup thường), và ghi chú phiên
      bản code tương ứng với bản backup.
- [ ] **Diễn tập restore trước go-live** và định kỳ hằng quý: restore vào
      DB/máy staging riêng, chạy backend trỏ vào DB đó, đăng nhập admin,
      mở một hóa đơn + một báo cáo phụ huynh, ghi lại thời gian khôi phục
      thực tế. Backup chưa restore thử coi như chưa có backup.
- [ ] Đặt mục tiêu rõ: mất tối đa bao nhiêu dữ liệu (RPO) và khôi phục
      trong bao lâu (RTO) — lịch backup phải đáp ứng hai con số đó.
- [ ] Cảnh báo khi backup thất bại (email/Zalo cho người vận hành), kiểm tra
      dung lượng đĩa chứa backup hằng tuần.

## 10. Giám sát, log, health

- [ ] Uptime check ngoài server gọi `https://api.<domain>/healthz` mỗi
      1–5 phút, cảnh báo khi lỗi liên tiếp; kiểm tra thêm trang chủ student
      web và admin (200 + nội dung đúng).
- [ ] Log backend Serilog ghi file theo ngày trong `Logs/`
      (`Info-`, `Warn-`, `Error-`… theo `appsettings.json`) hoặc stdout khi
      chạy container. Bắt buộc có rotation/giới hạn dung lượng và cảnh báo
      đĩa đầy; log không được chứa mật khẩu/API key/token.
- [ ] Theo dõi hằng ngày tuần đầu: lỗi 5xx, lỗi đăng nhập bất thường,
      thanh toán chờ đối soát, tin Zalo gửi thất bại, quota/chi phí AI,
      dung lượng DB/đĩa, chứng chỉ TLS sắp hết hạn.
- [ ] Đồng bộ giờ NTP trên server; lệch giờ làm sai lịch học và token đăng nhập.
- [ ] Có sẵn kênh liên lạc sự cố nội bộ và danh sách người trực khi mở bán
      (kỹ thuật, kế toán đối soát, tư vấn tuyển sinh).

## 11. Kiểm tra flow nghiệp vụ trước khi mở bán

Chạy trọn một vòng bằng dữ liệu thử **trên production** (số tiền nhỏ thật
cho thanh toán), ghi lại kết quả từng bước, sau đó hủy/hoàn theo quy trình:

- [ ] CRM: tạo lead (đủ nguồn Facebook/Zalo/Website/Referral/WalkIn…) →
      tư vấn liên hệ → hẹn placement/học thử → chuyển đổi thành học viên.
- [ ] Xếp lớp: tạo lớp, xếp học viên, lịch học hiển thị đúng trên student
      web/mobile; thử xếp trùng lịch để xác nhận bị chặn.
- [ ] Điểm danh: giáo viên điểm danh một buổi, số buổi còn lại trừ đúng
      chính sách; phụ huynh nhận được thông tin.
- [ ] Học phí/VietQR: phát hành hóa đơn → học viên/phụ huynh quét VietQR
      số tiền nhỏ thật → đối soát/gạch nợ → biên lai in đúng tên trung tâm,
      số tiền bằng chữ → công nợ cập nhật.
- [ ] Báo cáo phụ huynh: gửi báo cáo tuần/tháng cho phụ huynh thử qua kênh
      đã bật (in-app/Zalo), nội dung đúng học viên.
- [ ] Tái đăng ký: học viên sắp hết buổi xuất hiện trong danh sách nhắc
      tái đăng ký, tạo hóa đơn gia hạn và thanh toán được.
- [ ] Học tập: học viên làm một chương (đủ loại câu hỏi), nhận feedback
      đúng/sai ngay, sao/linh thạch/streak cập nhật; sổ câu sai và SRS có dữ liệu.
- [ ] AI (nếu bật): luyện nói/viết trả kết quả, quota trừ đúng; tắt cấu hình
      thử để xác nhận lỗi thân thiện, không treo app.
- [ ] Kiểm tra trên thiết bị thật: Android + iOS (nếu phát hành), mạng 4G
      ngoài trung tâm, đăng nhập/đăng xuất, thông báo.
- [ ] Kiểm tra tiếng Việt mặc định ở mọi bề mặt; bản English ở student
      web/mobile không vỡ layout.

Chỉ mở bán khi toàn bộ vòng trên đạt. Lỗi ở bước thanh toán/đăng nhập là
lỗi chặn go-live, không "mở trước sửa sau".

## 12. Rollback

- [ ] Trước mỗi lần deploy/nâng cấp: backup DB + ghi commit đang chạy +
      giữ bản build/image trước đó sẵn sàng chạy lại.
- [ ] Migration DB thường **không tự rollback** được. Kế hoạch rollback
      gồm: dừng ghi dữ liệu mới (bảo trì), restore backup trước nâng cấp,
      chạy lại bản code cũ. Vì vậy chỉ nâng cấp trong khung giờ thấp điểm
      và đã diễn tập restore (mục 9).
- [ ] Tiêu chí rollback chốt trước: đăng nhập lỗi diện rộng, thanh toán
      ghi sai, mất/sai dữ liệu học viên. Gặp tiêu chí → rollback ngay,
      điều tra sau; không sửa nóng trên production khi chưa rõ nguyên nhân.
- [ ] Rollback frontend độc lập được (deploy lại `dist`/bản Next.js cũ)
      nếu API không đổi contract; mobile đã phát hành store thì không thu
      hồi nhanh được — backend phải tương thích ngược với bản app đang lưu hành.
- [ ] Tắt nhanh tích hợp lỗi bằng cấu hình (ví dụ `Zalo:Enabled=false`,
      gỡ khóa AI/thanh toán) thay vì deploy lại code.
- [ ] Sau rollback: thông báo nội bộ + phụ huynh nếu ảnh hưởng lịch/thanh
      toán, đối soát lại các giao dịch trong cửa sổ sự cố.

## 13. Sau go-live

**7 ngày đầu**

- [ ] Đối soát thanh toán hằng ngày; rà lead mới và SLA liên hệ tư vấn.
- [ ] Đọc log lỗi mỗi sáng; kiểm tra backup chạy thành công mỗi đêm.
- [ ] Thu thập phản hồi giáo viên/phụ huynh, sửa lỗi chặn trước tính năng mới.

**Định kỳ**

- [ ] Hằng tháng: kiểm tra gia hạn TLS, dung lượng đĩa/DB, tài khoản nhân
      sự nghỉ việc, hạn mức/chi phí AI, token Zalo.
- [ ] Hằng quý: diễn tập restore, rà soát phân quyền theo role/cơ sở,
      cập nhật bản vá .NET/Node/PostgreSQL trên staging trước production.
- [ ] Khi thêm cơ sở: tạo OU + `BranchProfile` + VietQR riêng, gán nhân sự
      đúng OU, chạy lại kiểm tra phân quyền chéo cơ sở (mục 8) trước khi
      cơ sở mới nhận học viên.

## Phụ lục: file cấu hình thật trong repo

| File | Vai trò |
|---|---|
| `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/appsettings.json` | Cấu hình gốc backend (EnglishCenter seed flags, Serilog, Forwarded…) |
| `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/appsettings.Development.json` | Mẫu cấu trúc cho `appsettings.Production.json` tự tạo |
| `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/appsettings.Development.PostgreSql.json` | Mẫu cấu trúc cho `appsettings.Production.PostgreSql.json` tự tạo |
| `aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/appsettings.json` | Seed flags + OpenIddict client mẫu cho DbMigrator |
| `aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/appsettings.PostgreSql.json` | Connection string DbMigrator (PostgreSql) |
| `apps/student-web/.env.example` | Biến student web |
| `apps/student-mobile/.env.example`, `apps/student-mobile/eas.json` | Biến student mobile / EAS |
| `apps/vben5/apps/app-antd/.env.production` | Biến build admin vben5 |
| `docker-compose.allinone.yml` | Compose AllInOne mẫu (đang là Development, cần sửa + kiểm chứng) |
