# Student Web — English Center (Next.js)

Web học viên/phụ huynh của English Center, xây mới hoàn toàn theo
`~/workspace/english-center-plan/CONTRACT.md`. Tiếng Việt mặc định, tiếng Anh tại `/en`.

## Chạy dev / build

```bash
cd apps/student-web
cp .env.example .env.local   # chỉnh nếu backend không ở localhost:30000
npm install
npm run dev                  # http://localhost:3200
npm run build && npm run start
npm run typecheck
npm test                     # Vitest (11 test)
npm run test:e2e             # Playwright — cần: npx playwright install chromium
```

Screenshot regression: baseline 16 PNG (8 trang công khai × desktop/mobile)
đã commit tại `e2e/__screenshots__/linux/{chromium,mobile-chromium}/`.
Chạy kiểm tra: `npm run build && npx playwright test e2e/screenshot-regression.spec.ts`
(không cần backend). Cập nhật baseline khi UI đổi có chủ đích:
`npx playwright test e2e/screenshot-regression.spec.ts --update-snapshots`,
rồi chạy lại không `--update-snapshots` để xác nhận ổn định.
Máy đã có Chromium sẵn thì đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=<binary>`
để khỏi tải browser của Playwright. Baseline theo platform (`linux/`) —
máy khác hệ điều hành sẽ sinh thư mục baseline riêng.

Yêu cầu backend AllInOne chạy tại `NEXT_PUBLIC_API_BASE_URL`
(mặc định `http://localhost:30000/api/english-center`) và OpenIddict client
`english-center-student-web` (public + PKCE, redirect
`http://localhost:3200/auth/callback`, post-logout `http://localhost:3200/`).
Backend cần bật **CORS cho origin `http://localhost:3200`** (API + `/connect/*`).

## Kiến trúc

- **Next.js 16 App Router**, React 19, TypeScript strict, RSC cho trang công khai,
  client component cho khu học viên (TanStack Query).
- **Tailwind CSS v4** design tokens (`src/app/globals.css`, `@theme`) +
  component kiểu shadcn/ui (`src/components/ui/*`: Button/Card/Badge/Input/
  Progress/Skeleton/Dialog trên Radix + Lucide + CVA).
- **next-intl**: `vi` mặc định không prefix, `en` prefix `/en`
  (`localePrefix: 'as-needed'`), hreflang/canonical/OG cho trang công khai,
  sitemap/robots; khu học viên `noindex`. 322 key mỗi ngôn ngữ, khớp 1-1.
- **Auth OpenIddict public + PKCE tự implement** (`src/lib/auth/*`):
  discovery `/.well-known/openid-configuration`, `code_verifier` 86 ký tự,
  S256 challenge, `state`+`nonce` kiểm tra ở callback, đổi code tại
  `/connect/token`, userinfo, refresh token (scope `offline_access`, tự refresh
  trước hết hạn + retry 1 lần khi 401), logout qua `end_session_endpoint`
  kèm `id_token_hint`. Token lưu **sessionStorage** (theo tab) thay vì
  localStorage để giảm thời gian tồn tại; không secret nào ở client.
  Chống open-redirect cho `returnTo`.
- **API client tập trung** (`src/lib/api/client.ts` + `endpoints.ts`):
  gắn `Authorization` + `Accept-Language` theo UI, map lỗi ABP
  `{ error: { message, details, code } }` thành `ApiError`
  (nhận diện `EnglishCenter:AiNotConfigured` để báo thân thiện).
- **DTO chịu lỗi** (`src/lib/api/types.ts`): backend xây song song nên UI đọc
  trường có fallback tên (`name/title`, `hearts/tim`, `gems/linhThach`...),
  list nhận cả mảng thuần lẫn `{ totalCount, items }`. Mọi màn hình có
  loading skeleton / empty / error + nút thử lại — không màn hình trắng.
- Zustand cho auth session; React Hook Form + Zod cho form học thử;
  security headers + CSP trong `next.config.ts` (connect-src giới hạn
  origin API/auth, `microphone=(self)` cho AI luyện nói).

## Route chính (để QA chụp màn hình)

Thư mục chụp đề xuất: `~/workspace/abp-next-admin-screenshots/english-center/student-web/`

### Công khai (không cần đăng nhập, SEO)

| Route | Màn hình |
|---|---|
| `/` | Trang chủ (vi) |
| `/en` | Trang chủ (en — mẫu tiếng Anh) |
| `/courses` | Khóa học |
| `/placement` | Giới thiệu kiểm tra trình độ |
| `/trial` | Đăng ký học thử (form RHF+Zod → `POST appointments`) |
| `/login` | Đăng nhập (nút OpenIddict PKCE) |
| `/auth/callback` | Callback PKCE (không chụp trực tiếp) |
| `/en/courses`, `/en/placement`, `/en/trial`, `/en/login` | Bản en tương ứng |

### Khu học viên (đăng nhập student1; không index)

| Route | Màn hình | API chính |
|---|---|---|
| `/dashboard` | Trung tâm học tập: nhiệm vụ, streak/tim/sao/linh thạch, cấp độ, thú cưng, thành tựu, điểm danh ngày | `dashboard/student`, `gamification/profile`, `gamification/check-in`, `gamification/pet/feed`, `achievements` |
| `/path` | Lộ trình bản đồ học đoạn → unit → chương (khóa/mở/hoàn thành, sao) | `learning/path` |
| `/learn/{chapterId}` | Học chương, làm câu hỏi đủ loại (trắc nghiệm, nghe audio, ghép câu chips, nhập text, truyện/đoạn văn) | `learning/chapters/{id}/start`, `learning/attempts` |
| `/games` | Danh sách 5 trò chơi | — |
| `/games/daily-listening` | Nghe hiểu mỗi ngày | `games/daily-listening/start` + `learning/attempts` |
| `/games/sentence-builder` | Ghép câu | `games/sentence-builder/start` + attempts |
| `/games/word-match` | Nối từ với nghĩa | `games/word-match/start` + attempts |
| `/games/vocab-challenge` | Thử thách từ vựng | `games/vocab-challenge/start` + attempts |
| `/games/grammar-battle` | Đấu ngữ pháp | `games/grammar-battle/start` + attempts |
| `/wrong-answers` | Sổ câu làm sai (lọc loại, luyện lại) | `wrong-answers`, `wrong-answers/practice` |
| `/srs` | Ôn từ vựng SRS (lật thẻ, rating 1–4) | `srs/queue`, `srs/review` |
| `/homework` | Bài tập về nhà, nộp bài | `homeworks`, `homeworks/submit` |
| `/exams` | Placement test + bài kiểm tra | `placement/start`, `placement/{id}/answer`, `placement/{id}/result`, `exams` |
| `/ai` | AI luyện nói (ghi âm MediaRecorder/text) & viết, quota | `ai/pronunciation`, `ai/writing`, `ai/quota` |
| `/mastery` | Mức thành thạo theo học đoạn/unit + lịch sử/heatmap | `learning/path`, `learning-history` |
| `/schedule` | Lịch học, điểm danh, buổi học bù | `schedule/week`, `attendance/student/{id}`, `makeup-credits` |
| `/tuition` | Học phí/công nợ, thanh toán VietQR (QR + thông tin CK + xác nhận) | `invoices`, `debts`, `payments/vietqr`, `payments/{id}/confirm` |
| `/membership` | Gói hội viên, nhóm gia đình + mời, bảng xếp hạng (sao/ngày/bạn bè), battle mã mời | `memberships`, `family-groups`, `leaderboards`, `battles` |
| `/notifications` | Thông báo | `notifications` |
| `/profile` | Hồ sơ, vai trò, chuyển ngôn ngữ vi/en, đăng xuất | userinfo claims |
| `/parent` | Phụ huynh: con liên kết, báo cáo, xin nghỉ, đóng phí | `parent/children`, `parent/reports`, `parent/leave-requests` |
| `/en/dashboard` … | Mẫu tiếng Anh của mọi route trên (thêm prefix `/en`) | như trên |

Chưa đăng nhập mà vào route khu học viên sẽ thấy màn hình mời đăng nhập
(không trắng trang) — chụp được cả trạng thái này.

## Giả định cần backend xác nhận

1. `games/{type}/start`: CONTRACT không ghi method — client thử `POST`,
   nếu backend trả 405 thì fallback `GET`.
2. `notifications`: CONTRACT chưa liệt kê endpoint EC riêng — client gọi
   `GET {apiBase}/notifications`; nếu backend đặt route khác, sửa 1 dòng
   trong `src/lib/api/endpoints.ts`.
3. Mastery chưa có endpoint riêng — suy ra từ `learning/path` +
   `learning-history`.
4. Payload nộp đáp án gửi kèm nhiều khóa (`questionId`, `selectedOptionId(s)`,
   `answer/answerText`, `orderedWords`, `chapterId/gameType/examId`) để khớp
   DTO; backend nên bỏ qua khóa thừa.
5. AI phát âm gửi multipart field `audio` (+ `text/prompt` nếu có) hoặc JSON
   `{ text, prompt }` khi nhập text; AI viết gửi `{ text, content, prompt, topic }`.
6. CORS origin `http://localhost:3200` cho API và OpenIddict endpoints;
   client seed cần scope `openid profile email roles offline_access`
   (+ API scope nếu host yêu cầu — chỉnh `NEXT_PUBLIC_AUTH_SCOPE`).
