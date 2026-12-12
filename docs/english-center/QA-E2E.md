# QA E2E + screenshot regression — English Center (B18)

Runbook kiểm chứng English Center trên **database QA trống, tách riêng** trước
khi commit/push: build → seed demo ở Development → chạy flow kinh doanh E2E
(CRM → học thử → xếp lớp → điểm danh → học phí/VietQR → báo cáo phụ huynh →
gia hạn) → screenshot regression student-web → checklist nghiệm thu.

Tài liệu đi kèm: [GO-LIVE.md](GO-LIVE.md) (triển khai thật, thứ tự ghi đè cấu
hình ở mục 2.2), [ENV-EXAMPLE.md](ENV-EXAMPLE.md) (mẫu biến môi trường).

> **Nguyên tắc secret:** tài liệu này chỉ dùng placeholder `<...>` và biến môi
> trường. Không ghi mật khẩu thật, connection string thật, PAT/API key vào
> tài liệu, script, log hay commit. Mật khẩu demo lấy từ cấu hình seed local
> (`EnglishCenter:DemoPassword`, mặc định trong
> `aspnet-core/modules/english-center/.../EnglishCenterConsts.cs`) và truyền
> qua biến môi trường khi chạy, không hardcode.

## 0. Tổng quan các bước

| # | Bước | Mục | Điều kiện đạt |
|---|---|---|---|
| 1 | Tạo DB PostgreSQL QA trống riêng | 1 | DB mới, chưa có bảng |
| 2 | Build backend + DbMigrator + frontend | 2 | 0 lỗi build/typecheck/test |
| 3 | Chạy DbMigrator seed demo (Development) | 3 | Seed xong, có bảng `Ec*`, user demo đăng nhập được |
| 4 | Chạy backend QA từ thư mục riêng, xác minh đúng DB | 3 | `/healthz` 200 và `pg_stat_activity` chỉ vào DB QA |
| 5 | E2E flow kinh doanh | 4 | Exit code 0, không có FAIL (SKIP phải có lý do) |
| 6 | Screenshot regression student-web | 5 | Không diff ngoài ý muốn; tiếng Việt mặc định, CJK = 0, không tràn ngang |
| 7 | Checklist trước commit/push | 6 | Tick đủ mục bắt buộc |

Quy ước trong runbook: chạy lệnh từ gốc repo `~/workspace/abp-next-admin`
(branch `dev`) trừ khi ghi khác. Tên DB ví dụ: `Platform-EC-QA-B18` — mỗi vòng
QA đổi hậu tố (`B19`, ngày tháng…) để không đụng DB của vòng trước hay DB dev.

## 1. Chuẩn bị database QA trống

- [ ] PostgreSQL đang chạy local (cổng mặc định 5432), có quyền tạo database.
- [ ] Tạo DB **mới hoàn toàn** cho vòng QA này. Không tái sử dụng DB dev
      (`Platform-V70`) hay DB của vòng QA trước: mục đích là chứng minh
      migration + seed chạy được từ DB trống, đúng điều kiện go-live.

```bash
# Placeholder: thay <pg-user> bằng user PostgreSQL local của máy QA.
createdb -h localhost -U <pg-user> "Platform-EC-QA-B18"
psql -h localhost -U <pg-user> -d "Platform-EC-QA-B18" -c '\dt'
# Kỳ vọng: "Did not find any relations." (DB trống thật)
```

- [ ] Redis local đang chạy nếu cấu hình Development bật Redis
      (`appsettings.Development.json` của AllInOne khai `Redis:*`;
      `/healthz` kiểm tra cả DB và Redis — xem GO-LIVE mục 2.1).
- [ ] Ghi lại tên DB QA của vòng này vào checkpoint/báo cáo vòng, để lần sau
      biết DB nào là rác QA có thể xóa. Xóa DB QA cũ bằng `dropdb` chỉ khi
      chắc chắn không còn tiến trình nào nối vào và không cần giữ bằng chứng.

## 2. Build

Yêu cầu phiên bản (theo `package.json`/`csproj` thật trong repo): .NET 10 SDK
(backend/DbMigrator `net10.0`), Node ≥ 20.19 + pnpm ≥ 10 cho vben5
(`apps/vben5/package.json`: `engines`, `packageManager: pnpm@10.28.2`),
Node ≥ 20.9 cho student-web.

### 2.1 Backend AllInOne + DbMigrator

```bash
dotnet build aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/LINGYUN.Abp.MicroService.AllInOne.csproj -c Release
dotnet build aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/LINGYUN.Abp.MicroService.AllInOne.DbMigrator.csproj -c Release
# Project test module English Center: build được là điều kiện tối thiểu;
# chạy test xem lưu ý vstest ở mục 7.
dotnet build aspnet-core/modules/english-center/LINGYUN.Abp.EnglishCenter.Tests/LINGYUN.Abp.EnglishCenter.Tests.csproj -c Release
```

### 2.2 Admin web vben5 (`apps/vben5`, app `@abp/app-antd`)

```bash
cd apps/vben5
pnpm install --frozen-lockfile
pnpm -F @abp/app-antd run typecheck   # vue-tsc --noEmit --skipLibCheck
pnpm build:app                        # turbo build --filter=@abp/app-antd
cd ../..
```

### 2.3 Student web (`apps/student-web`, Next.js, cổng 3200)

```bash
cd apps/student-web
npm ci                # repo có package-lock.json; script theo package.json
npm run typecheck     # tsc --noEmit
npm test              # vitest run
npm run build         # next build (bắt buộc trước test:e2e/screenshot)
cd ../..
```

### 2.4 Student mobile (`apps/student-mobile`, Expo, cổng web dev 8082)

```bash
cd apps/student-mobile
npm ci
npm run typecheck     # tsc --noEmit
npm run lint          # eslint .
npm test              # jest
npm run export:web    # expo export --platform web — bằng chứng bundle được
cd ../..
```

Chỉ chạy phần build/test của bề mặt bị thay đổi trong vòng đó, nhưng trước
khi push một mốc lớn (hoặc khi sửa contract API dùng chung) thì chạy đủ cả 4.

## 3. Seed demo + chạy backend QA — bẫy cấu hình phải tránh

### 3.1 Bẫy đã biết: connection string bị ghi đè về `Platform-V70`

Đây là lỗi QA hay gặp nhất, đã kiểm chứng trên source hiện tại:

- `appsettings.Development.PostgreSql.json` của AllInOne và
  `appsettings.PostgreSql.json` của DbMigrator trong repo đều trỏ mọi
  connection string về database **`Platform-V70`** (DB dev).
- `Program.cs` của AllInOne nạp file đó bằng `AddJsonFile` trong
  `ConfigureAppConfiguration` khi `APPLICATION_DATABASE_PROVIDER=PostgreSql`
  — tức nạp **sau** biến môi trường mặc định, nên
  `ConnectionStrings__Default=...Database=Platform-EC-QA-B18...` đặt qua env
  vẫn bị file trong repo ghi đè về `Platform-V70`. DbMigrator cũng vậy với
  `appsettings.PostgreSql.json`.
- Nếu `AgileConfig:IsEnabled=true`, AgileConfig được nạp **sau cùng** và ghi
  đè cả file lẫn env (xem GO-LIVE mục 2.2). QA local phải để
  `AgileConfig__IsEnabled=false` trừ khi chủ đích test AgileConfig.
- Hệ quả nếu không tránh: DbMigrator seed nhầm vào DB dev, backend QA đọc/ghi
  DB dev, kết quả QA "xanh" nhưng vô nghĩa, và có thể làm bẩn dữ liệu dev.

**Quy tắc bắt buộc:**

1. **Không** chạy backend/DbMigrator QA bằng `dotnet run --project ...` từ
   thư mục project trong repo (cwd đó chứa sẵn appsettings trỏ `Platform-V70`).
2. Publish/build ra **thư mục QA riêng ngoài repo**, sửa appsettings **trong
   bản copy đó** trỏ về DB QA, rồi chạy file `.dll` với cwd là thư mục QA.
3. Sau khi khởi động, **xác minh bằng `pg_stat_activity`** rằng tiến trình
   đang nối đúng DB QA (mục 3.3) trước khi chạy bất kỳ bước E2E nào.
4. Không sửa appsettings trong repo để trỏ DB QA rồi quên revert — đó là
   cách connection string QA lọt vào commit.

### 3.2 Chạy DbMigrator seed demo (chỉ Development)

Seed demo chỉ bật ở Development/QA: `appsettings.json` của DbMigrator và
AllInOne đang để `EnglishCenter:SeedDemoData=false` (an toàn production, kèm
guard chặn seed demo ở Production từ B17), còn
`appsettings.Development.json` của cả hai bật `SeedDemoData=true`. Vì vậy QA
chạy với `ASPNETCORE_ENVIRONMENT=Development` và đặt rõ
`EnglishCenter__SeedDemoData=true` cho chắc chắn, không bao giờ dùng cấu hình
này cho production (GO-LIVE mục 4).

```bash
QA_DIR="$HOME/ec-qa-b18"            # ngoài repo; đổi theo vòng QA
mkdir -p "$QA_DIR/migrator" "$QA_DIR/backend"

# Publish DbMigrator ra thư mục QA
dotnet publish aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/LINGYUN.Abp.MicroService.AllInOne.DbMigrator.csproj \
  -c Release -o "$QA_DIR/migrator"

# Sửa connection string TRONG BẢN COPY ở thư mục QA (không sửa file trong repo):
# appsettings.PostgreSql.json chỉ có ConnectionStrings:Default.
# Thay Database=Platform-V70 bằng Database=Platform-EC-QA-B18 và user/password
# local của máy QA (placeholder — không ghi giá trị thật vào tài liệu/commit).
sed -i 's/Database=Platform-V70/Database=Platform-EC-QA-B18/g' \
  "$QA_DIR/migrator/appsettings.PostgreSql.json"
grep -o 'Database=[^;"]*' "$QA_DIR/migrator/appsettings.PostgreSql.json"
# Kỳ vọng: chỉ còn Database=Platform-EC-QA-B18, không còn Platform-V70.

cd "$QA_DIR/migrator"
ASPNETCORE_ENVIRONMENT=Development \
APPLICATION_DATABASE_PROVIDER=PostgreSql \
EnglishCenter__SeedEnabled=true \
EnglishCenter__SeedDemoData=true \
AgileConfig__IsEnabled=false \
  dotnet LINGYUN.Abp.MicroService.AllInOne.DbMigrator.dll
cd - >/dev/null
```

Kiểm tra sau seed:

```bash
psql -h localhost -U <pg-user> -d "Platform-EC-QA-B18" -c "\dt 'Ec*'"
# Kỳ vọng: thấy các bảng Ec* của English Center.
```

- [ ] DbMigrator chạy xong không lỗi, log không nhắc tới `Platform-V70`.
- [ ] Chạy lại DbMigrator lần hai trên cùng DB QA phải idempotent (không
      nhân đôi role/OU/client) — kiểm tra khi vòng QA có sửa seed.

### 3.3 Chạy backend QA từ cwd riêng + xác minh đúng DB

```bash
dotnet publish aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/LINGYUN.Abp.MicroService.AllInOne.csproj \
  -c Release -o "$QA_DIR/backend"

# AllInOne có 9 connection string (Default, AbpSaas, AbpTenantManagement,
# AbpSettingManagement, AbpPermissionManagement, AbpFeatureManagement,
# AbpTextTemplating, AbpLocalizationManagement, Workflow) + CAP/Quartz nếu
# khai trong file — TẤT CẢ phải cùng trỏ DB QA, chỉ đổi Default là chưa đủ.
sed -i 's/Database=Platform-V70/Database=Platform-EC-QA-B18/g' \
  "$QA_DIR/backend/appsettings.Development.PostgreSql.json"
grep -o 'Database=[^;"]*' "$QA_DIR/backend/appsettings.Development.PostgreSql.json" | sort | uniq -c
# Kỳ vọng: mọi dòng đều là Platform-EC-QA-B18.

cd "$QA_DIR/backend"
ASPNETCORE_ENVIRONMENT=Development \
APPLICATION_DATABASE_PROVIDER=PostgreSql \
ASPNETCORE_URLS=http://localhost:30000 \
EnglishCenter__SeedDemoData=true \
AgileConfig__IsEnabled=false \
  dotnet LINGYUN.Abp.MicroService.AllInOne.dll
# (chạy ở terminal riêng / nền; cổng 30000 khớp SelfUrl/CORS trong
#  appsettings.Development.json và .env.example của student-web)
```

Xác minh bắt buộc trước khi test tiếp:

```bash
curl -fsS http://localhost:30000/healthz
# Kỳ vọng: HTTP 200 (kiểm tra DB + Redis).

psql -h localhost -U <pg-user> -d postgres -c \
  "SELECT datname, usename, application_name, state FROM pg_stat_activity WHERE datname LIKE 'Platform-%';"
# Kỳ vọng: kết nối của backend QA chỉ xuất hiện ở Platform-EC-QA-B18.
# Nếu thấy kết nối mới vào Platform-V70 -> DỪNG, cấu hình vẫn bị ghi đè
# (kiểm tra lại mục 3.1: file provider trong bản copy, AgileConfig, cwd).
```

- [ ] Đăng nhập được bằng tài khoản admin/demo đã seed (mật khẩu truyền qua
      env ở mục 4, không ghi vào tài liệu).
- [ ] Tạo thử một lead CRM qua API/admin rồi kiểm tra bản ghi nằm trong DB QA
      bằng `psql` (bảng lead tiền tố `Ec`), không nằm ở DB dev.

## 4. E2E flow kinh doanh

Script: `docs/english-center/scripts/e2e-business-flow.mjs` (Node ≥ 20, chỉ
dùng `fetch` built-in, không dependency, không secret hardcode — gọi thẳng API
English Center của backend QA ở mục 3, đăng nhập OpenIddict password grant).
Script có **đúng 20 bước**, chạy theo thứ tự và in `PASS`/`FAIL`/`SKIP` từng
bước:

1. Login admin (OpenIddict password grant).
2. Login student (OpenIddict password grant).
3. Login parent (OpenIddict password grant).
4. Chọn dữ liệu seed: lớp `Active` còn chỗ + buổi học (tự generate nếu lớp
   chưa có buổi) + gói học phí đang bán.
5. CRM: kiểm tra trùng SĐT (`leads/check-duplicate`) + tạo lead mới.
6. CRM: ghi liên hệ (stage → `Contacted`, SLA) + chuyển stage `Trial`.
7. Lịch hẹn học thử (appointment `Trial`).
8. Chuyển đổi appointment → học viên, lead → `Enrolled`.
9. Placement test cho học viên mới (trả lời tối đa 12 câu tới khi finished).
10. Xếp lớp: enroll vào lớp seed + kiểm tra có trong danh sách lớp.
11. Điểm danh 1 buổi (`Present`, assert `deducted=true`).
12. Tạo hóa đơn học phí (`Unpaid`, `remainingAmount` = số tiền).
13. VietQR `qrPayload` (assert EMVCo bắt đầu `000201`, trạng thái `Pending`).
14. Ghi payment: confirm VietQR nếu bước 13 có payment, ngược lại thu tiền
    mặt qua `invoices/{id}/pay`.
15. Hóa đơn `Paid` + học viên `Active`/cộng buổi theo gói.
16. Biên lai tự sinh + bản in biên lai (số tiền bằng chữ, mã hóa đơn/payment).
17. Portal học viên: dashboard của mình, không thấy hóa đơn của học viên khác.
18. Portal phụ huynh: chỉ thấy con mình (children + reports + cách ly hồ sơ
    học viên không phải con).
19. Ứng viên tái đăng ký + hóa đơn gia hạn idempotent (gọi hai lần, lần hai
    `created=false`, cùng một invoice).
20. Mua membership thu trực tiếp, kích hoạt ngay (invoice + payment
    `Confirmed` đi kèm).

Dữ liệu tạo mới có hậu tố duy nhất theo timestamp (SĐT/mã/note) nên chạy lại
trên cùng DB QA không đụng ràng buộc trùng; bằng chứng chuẩn của một vòng QA
vẫn là chạy trên DB trống vừa seed (mục 1–3). Cần seed demo chuẩn (lớp/buổi/
gói học phí + user student/parent đã liên kết hồ sơ).

### 4.1 Contract biến môi trường

| Biến | Bắt buộc | Ý nghĩa | Ví dụ (placeholder) |
|---|---|---|---|
| `EC_BASE_URL` | Không | Gốc backend QA (authority OpenIddict + API), không có `/api` ở cuối; mặc định `http://localhost:30000` | `http://localhost:30000` |
| `EC_ADMIN_USER` / `EC_ADMIN_PASSWORD` | Có | User staff có quyền `EnglishCenter.*` (vd `admin`/CenterAdmin) + mật khẩu demo seed local | `<admin-user>` / `<demo-password>` |
| `EC_STUDENT_USER` / `EC_STUDENT_PASSWORD` | Có | User role `Student` đã liên kết StudentProfile (seed: `student1`) | `<student-user>` / `<demo-password>` |
| `EC_PARENT_USER` / `EC_PARENT_PASSWORD` | Có | User role `Parent` đã liên kết con (seed: `parent1`) | `<parent-user>` / `<demo-password>` |
| `EC_CLIENT_SECRET` | Có | Secret của OpenIddict client password-grant (mặc định client `vue-admin-client`, khóa server `OpenIddict:Applications:VueAdmin:ClientSecret` trong bản copy cấu hình QA). Client học viên chỉ có authorization_code + PKCE nên không thay thế được | `<client-secret>` |
| `EC_CLIENT_ID` | Không | Mặc định `vue-admin-client` | `vue-admin-client` |
| `EC_SCOPE` | Không | Mặc định `openid profile email roles phone address offline_access lingyun-abp-application` | — |
| `EC_TIMEOUT_MS` | Không | Timeout mỗi request, mặc định `30000` | `30000` |

Thiếu bất kỳ biến bắt buộc nào (kể cả `EC_CLIENT_SECRET`) thì script in rõ
danh sách biến thiếu và thoát **exit 2**, không chạy nửa vời. Xem thêm:
`node docs/english-center/scripts/e2e-business-flow.mjs --help` (exit 0).

### 4.2 Chạy

```bash
EC_BASE_URL=http://localhost:30000 \
EC_ADMIN_USER='<admin-user>' \
EC_ADMIN_PASSWORD='<demo-password>' \
EC_STUDENT_USER='<student-user>' \
EC_STUDENT_PASSWORD='<demo-password>' \
EC_PARENT_USER='<parent-user>' \
EC_PARENT_PASSWORD='<demo-password>' \
EC_CLIENT_SECRET='<client-secret>' \
  node docs/english-center/scripts/e2e-business-flow.mjs
echo "exit=$?"
```

### 4.3 Đọc kết quả: PASS / FAIL / SKIP + exit code

- Mỗi bước in một dòng `PASS` / `FAIL` / `SKIP` kèm tên bước và bằng chứng
  ngắn (id bản ghi tạo ra, trạng thái hóa đơn…), cuối cùng là dòng tổng kết
  `X PASS, Y FAIL, Z SKIP / 20 bước`. **Không** in mật khẩu/token/secret.
- `SKIP` hợp lệ trong script chỉ gồm: VietQR chưa cấu hình ngân hàng
  (`EnglishCenter:VietQrNotConfigured` — bước 14 khi đó thu tiền mặt thay
  thế), placement không có câu hỏi `Approved` trong ngân hàng, phụ huynh chưa
  liên kết học viên nào, và bước phụ thuộc bị SKIP vì tiền điều kiện của bước
  trước FAIL/SKIP. SKIP không phải PASS: báo cáo vòng phải liệt kê các SKIP
  còn tồn kèm lý do.
- Exit code: `0` = không có FAIL (PASS + SKIP hợp lệ); `1` = có ít nhất một
  bước FAIL (kể cả không kết nối được backend hay đăng nhập thất bại — các
  bước phụ thuộc sau đó SKIP vì thiếu tiền điều kiện) hoặc lỗi không mong
  đợi; `2` = chỉ dành cho thiếu biến môi trường bắt buộc.
- FAIL ở bước đăng nhập, xếp lớp, hóa đơn hoặc thanh toán là lỗi chặn
  commit/push của vòng đó: sửa nguyên nhân rồi chạy lại; bằng chứng chuẩn là
  chạy lại từ DB QA trống mới (mục 1), dù script dùng hậu tố duy nhất để
  chạy lại trên cùng DB không trùng dữ liệu.

## 5. Screenshot regression student-web (Playwright)

Hiện trạng trong repo: `apps/student-web/playwright.config.ts` chạy hai
project `chromium` (Desktop Chrome) và `mobile-chromium` (Pixel 7), locale
`vi-VN`, múi giờ `Asia/Ho_Chi_Minh`, `baseURL` mặc định
`http://localhost:3200`, tự start `npm run start` khi không đặt
`PLAYWRIGHT_BASE_URL`. `e2e/public.spec.ts` assert trang chủ tiếng Việt mặc
định, `/en`, `/login`, `/dashboard` chưa đăng nhập;
`e2e/screenshot-regression.spec.ts` chụp regression các trang công khai/chưa
đăng nhập (trang chủ vi/en, đăng nhập, học thử, khóa học, placement, xác thực
chứng chỉ, dashboard-guard) ở cả desktop lẫn mobile, kèm kiểm tra CJK = 0 và
không tràn ngang. Baseline nằm ở
`e2e/__screenshots__/{platform}/{projectName}/` theo `snapshotPathTemplate`
trong config (tắt animation, ẩn caret, `maxDiffPixelRatio: 0.01`).

### 5.1 Chạy test hiện có

```bash
cd apps/student-web
npm run build                       # bắt buộc: webServer chạy bản build
npx playwright install chromium     # lần đầu trên máy
npm run test:e2e                    # playwright test (cả desktop + mobile)
# Trỏ vào server đã chạy sẵn (ví dụ bản QA) thay vì tự start:
PLAYWRIGHT_BASE_URL=http://localhost:3200 npm run test:e2e
# Máy đã có Chromium hệ thống: PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=<duong-dan-chromium>
# để khỏi tải browser của Playwright (config đã hỗ trợ biến này).
```

### 5.2 Baseline ảnh desktop + mobile

Baseline dự kiến phủ trang công khai/chưa đăng nhập (8 trang × desktop/mobile
= 16 ảnh, cộng `public.spec.ts` 4 test × 2 project = tổng 24 test khi
`npx playwright test --list`). **Hiện repo chưa có baseline PNG nào**
(`e2e/__screenshots__/` chưa tồn tại): lần chạy Playwright thành công đầu tiên
phải tạo baseline bằng `--update-snapshots`, mở từng ảnh review bằng mắt, rồi
chạy lại không cờ để chứng minh PASS trước khi commit baseline. Khi mở rộng
sang màn hình sau đăng nhập:

1. Thêm case vào `e2e/` cho màn hình học viên quan trọng nhất (dashboard/học
   tập sau đăng nhập demo) ở cả hai project desktop + mobile. Màn hình cần
   đăng nhập phải dùng tài khoản demo của DB QA và chờ trạng thái ổn định
   (không chụp lúc loading/skeleton).
2. Tạo baseline lần đầu **có chủ đích**, sau khi đã mở ảnh xem bằng mắt:

   ```bash
   npx playwright test --update-snapshots
   git status --short e2e/   # rà từng file __screenshots__/**/*.png mới
   ```

3. Baseline Playwright (`e2e/__screenshots__/**/*.png`) là **ngoại lệ duy nhất**
   được commit ảnh vào repo (mục 6). Ảnh báo cáo vòng/ảnh gửi user để ngoài
   repo ở `~/workspace/abp-next-admin-screenshots/english-center/`.
4. Khi test báo diff: mở `test-results/` (ảnh actual/diff, đã có trong
   `.gitignore` của student-web cùng `playwright-report/`) và **review diff
   bằng mắt** trước khi quyết định:
   - Diff là thay đổi UI chủ đích và đúng → chạy lại `--update-snapshots`,
     commit baseline mới cùng commit thay đổi UI, ghi rõ trong báo cáo.
   - Diff là hồi quy (vỡ layout, mất chữ, sai ngôn ngữ) → sửa code, **không**
     update baseline để "cho xanh".
   - Diff do dữ liệu/thời gian động (ngày tháng, streak, số liệu seed) → ổn
     định hóa dữ liệu QA hoặc mask vùng động trong test, không nới ngưỡng
     diff tùy tiện.
5. Không update baseline hàng loạt khi chưa xem diff; mỗi lần update phải
   trả lời được "ảnh nào đổi, vì sao đổi".

### 5.3 Quy tắc ảnh nghiệm thu

- [ ] **Tiếng Việt mặc định:** màn hình đầu tiên hiển thị tiếng Việt
      (`<html lang="vi">` như `public.spec.ts` đang assert), bản `/en` chỉ
      khi chủ đích chuyển ngôn ngữ.
- [ ] **CJK = 0:** không ký tự Trung/Nhật/Hàn nào trên màn hình tiếng Việt
      (kiểm tra nhanh bằng text trang: regex `[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]`
      trên `document.body.innerText` phải không có kết quả).
- [ ] **Không tràn ngang:** ở viewport mobile, `document.documentElement.scrollWidth
      <= document.documentElement.clientWidth`; không chữ bị cắt, nút bấm
      không chồng nhau, CTA chính thấy được không cần cuộn ngang.
- [ ] Không lộ dữ liệu thật/secret trong ảnh (chỉ dữ liệu demo QA), không
      chụp kèm mật khẩu/token trên màn hình.
- [ ] Ảnh báo cáo vòng lưu ngoài repo
      (`~/workspace/abp-next-admin-screenshots/english-center/`), đặt tên theo
      vòng/bề mặt, kèm index nếu nhiều ảnh.

## 6. Checklist nghiệm thu trước commit/push

- [ ] Build/test của mọi bề mặt bị chạm đều xanh (mục 2): backend 0 lỗi,
      vben5 typecheck + `build:app`, student-web typecheck/Vitest/build,
      student-mobile typecheck/lint/Jest/export web. Ghi rõ lệnh đã chạy và
      kết quả trong báo cáo vòng; phần không chạy được ghi lý do thật
      (mục 7), không ghi "pass" thay.
- [ ] E2E flow kinh doanh trên DB QA trống: exit 0, liệt kê SKIP còn tồn
      (mục 4.3). Screenshot regression: không diff chưa review (mục 5.2).
- [ ] **Secret scan:** rà diff trước khi commit — không mật khẩu, PAT, API
      key, connection string thật, file `appsettings.Production*.json` chứa
      secret, `.env` thật. Lệnh rà nhanh:

      ```bash
      git status --short
      git diff --cached --stat
      git diff --cached | grep -inE 'password|secret|api[_-]?key|token|connectionstrings' | head -50
      # Mọi kết quả phải là placeholder/tên khóa cấu hình, không phải giá trị thật.
      ```

- [ ] Không commit screenshots báo cáo, `test-results/`,
      `playwright-report/`, thư mục build (`bin/`, `obj/`, `dist/`, `.next/`,
      `node_modules/`), file backup DB, thư mục QA (`$QA_DIR` nằm ngoài repo).
      Ngoại lệ duy nhất: baseline Playwright `e2e/__screenshots__/**/*.png` đã
      review (mục 5.2).
- [ ] Không sửa appsettings trong repo để trỏ DB QA (mục 3.1); nếu có sửa
      cấu hình thật thì diff phải giải thích được từng khóa.
- [ ] Commit chỉ chứa đúng phạm vi vòng; message nêu vòng/tính năng và bằng
      chứng (build/E2E/screenshot). Push `origin/dev`, **không force push**;
      nếu push bị từ chối vì remote đi trước thì fetch/rebase xử lý xung đột
      rồi build lại trước khi push tiếp.
- [ ] Sau push: ghi checkpoint vòng (commit hash, DB QA đã dùng, kết quả
      E2E/screenshot, SKIP/blocker còn tồn) vào hidden_files của goal và báo
      cáo ngắn gọn. Không spam báo cáo khi không có gì mới.

## 7. Troubleshooting

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| API trả HTTP 200 nhưng nghiệp vụ báo lỗi | ABP bọc `BusinessException` trong wrapper response (HTTP 200 kèm `error`/`success=false` tùy cấu hình) — script E2E phải kiểm tra cả body, không chỉ status code | Đọc `error.code`/`error.message` trong body; đối chiếu mã lỗi `EnglishCenter:*` trong `EnglishCenterConsts.cs`. FAIL phải in mã lỗi này, không in token |
| HTTP 403 khi gọi API | Tài khoản thiếu quyền `EnglishCenter.*` của bước đó, hoặc sai phạm vi cơ sở (OU), hoặc dùng tài khoản học viên/phụ huynh cho thao tác admin | Kiểm tra role đã seed gán cho user QA; dùng `EC_ADMIN_USER` cho bước vận hành, tài khoản student/parent chỉ cho bước tự phục vụ của chính họ. 403 đúng kỳ vọng ở bước kiểm tra phân quyền thì ghi PASS cho bước đó, không coi là FAIL |
| Bước VietQR báo `EnglishCenter:VietQrNotConfigured` | Chưa cấu hình ngân hàng VietQR (cấu hình chung `Payment:VietQr*` và `BranchProfile` của cơ sở đều trống) — tính năng tắt an toàn, không giả lập QR | Ghi **SKIP** kèm lý do trong báo cáo. Muốn test thật: cấu hình VietQR demo ở DB QA qua settings admin/API (không hardcode vào repo), chạy lại từ bước hóa đơn. Tương tự `PaymentProviderNotConfigured` (VNPay/MoMo), `ZaloNotConfigured`, `AiNotConfigured` |
| Backend QA nối nhầm `Platform-V70` | File provider trong repo/bản copy ghi đè env, AgileConfig bật, hoặc chạy `dotnet run --project` từ thư mục project | Dừng tiến trình, làm lại đúng mục 3.1–3.3, xác minh `pg_stat_activity` trước khi test tiếp. Dữ liệu đã ghi nhầm vào DB dev phải ghi nhận trong báo cáo vòng |
| `/healthz` không 200 | Redis chưa chạy/sai cấu hình, DB QA chưa seed, hoặc backend chưa khởi động xong | Kiểm tra log khởi động, Redis local, chạy DbMigrator trước backend; chờ healthcheck xanh mới chạy E2E |
| `dotnet test` không chạy được trên máy này | Đã biết: testhost không kết nối được vstest trên máy dev hiện tại, dù project test build thành công | Ghi rõ trong báo cáo: "test project build PASS, `dotnet test` không chạy được do vstest/testhost trên máy này" kèm bằng chứng E2E/build thay thế. Không ghi là test đã pass, không sửa cấu hình test chỉ để né lỗi máy |
| Flutter không build/verify được | Đang chờ user duyệt thẻ hệ thống "Share info with pub.dev" — agent không tự bypass approval | Ghi blocker, chuyển sang việc khác (backend/web/mobile Expo). Không coi Flutter là đã verify; khi có duyệt thì bổ sung vòng QA Flutter riêng |
| Playwright không launch được browser (`Hatch WebGL domain policy is required for browser startup`, hoặc thiếu browser của Playwright) | Máy QA chưa có Playwright browser và Chromium hệ thống bị chính sách WebGL chặn khởi động | Không tự tải browser khi vòng QA cấm tải mạng/bypass chính sách. Ghi blocker chính xác (thông điệp lỗi + exit code), vẫn chạy `npx playwright test --list` để chứng minh đủ 24 test và typecheck/Vitest/build; baseline PNG chỉ tạo được ở máy có browser dùng được (mục 5.2) |
| Playwright diff liên tục dù UI không đổi | Dữ liệu động (ngày, streak, seed), font/animation chưa ổn định, chụp lúc loading | Ổn định dữ liệu QA, chờ trạng thái cuối trước khi chụp, mask vùng động; xem mục 5.2 — không update baseline mù |
| Đăng nhập student-web lỗi redirect/CORS | `NEXT_PUBLIC_*` build-time trỏ sai authority, hoặc `EnglishCenter:StudentWebRootUrl` seed bằng localhost khác cổng đang chạy | Đối chiếu `apps/student-web/.env.example` (API `http://localhost:30000/api/english-center`, authority `http://localhost:30000`, site `http://localhost:3200`); đổi env là phải build lại student-web |

## Phụ lục: nguồn đối chiếu của runbook này

| Nội dung | Nguồn trong repo |
|---|---|
| Thứ tự ghi đè cấu hình, AgileConfig, seed demo, tích hợp | `docs/english-center/GO-LIVE.md`, `ENV-EXAMPLE.md` |
| Nạp `appsettings.<env>.<provider>.json`, AgileConfig nạp cuối | `aspnet-core/services/LINGYUN.Abp.MicroService.AllInOne/Program.cs` |
| DbMigrator nạp `appsettings.<provider>.json` | `aspnet-core/migrations/LINGYUN.Abp.MicroService.AllInOne.DbMigrator/Program.cs` |
| Connection string mặc định trỏ `Platform-V70`, 9 khóa AllInOne | `appsettings.Development.PostgreSql.json` (AllInOne), `appsettings.PostgreSql.json` (DbMigrator) |
| `SeedDemoData=false` mặc định, Development bật `true` | `appsettings.json` + `appsettings.Development.json` của AllInOne và DbMigrator |
| Lệnh build/test frontend, cổng 3200/8082/5666 | `package.json` của `apps/student-web`, `apps/student-mobile`, `apps/vben5`, `apps/vben5/apps/app-antd` |
| Playwright project desktop/mobile, baseline `__screenshots__`, assert tiếng Việt/CJK/tràn ngang | `apps/student-web/playwright.config.ts`, `apps/student-web/e2e/public.spec.ts`, `apps/student-web/e2e/screenshot-regression.spec.ts` |
| Mã lỗi VietQR/thanh toán chưa cấu hình | `EnglishCenterConsts.cs`, `FinanceAppServices.cs` trong module English Center |
