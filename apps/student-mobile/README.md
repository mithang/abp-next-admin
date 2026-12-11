# English Center — Student Mobile

App học viên/phụ huynh riêng (Expo SDK 58 / RN 0.88 / Expo Router / Gluestack UI 5 /
NativeWind / TanStack Query / Zustand / RHF+Zod nền / i18next), copy chọn lọc nền
`apps/mobile`, không mang màn hình quản trị. Thiết kế tối gamification, tiếng Việt
mặc định + English (nút VI/EN, `Accept-Language` động).

- Scheme `englishcenter`, redirect OpenIddict `englishcenter://auth`
- Client public PKCE `english-center-student-mobile`, token SecureStore
  (web export: localStorage), refresh + revoke khi logout
- Bundle/package `com.mithang.englishcenter.student`
- API `/api/english-center/*` theo CONTRACT, backend mặc định
  `http://localhost:30000` (đổi bằng `EXPO_PUBLIC_API_URL` /
  `EXPO_PUBLIC_OIDC_AUTHORITY`, xem `.env.example`)
- EAS: `eas.json` (development/preview/production). Push/audio là interface
  an toàn trong `src/lib/device.ts`: chưa cấu hình EAS project/module native
  thì báo trạng thái, không crash.

## Chạy / kiểm tra

```bash
npm install
npm run web          # Expo web port 8082
npm run typecheck
npm run lint
npm test
npm run export:web   # dist/ để QA chụp màn hình
```

## Route chính (QA chụp, viewport mobile ~390x844)

Đăng nhập seed demo (student1) trước; chụp tiếng Việt mặc định + mẫu English
(bấm nút EN ở trang chủ/hồ sơ/login).

| Màn hình | Route web |
| --- | --- |
| Onboarding/Login | `/login` |
| Trung tâm học tập | `/` (tab Trang chủ) |
| Lộ trình bản đồ | `/path` |
| Bài học/câu hỏi | `/chapter/<chapterId>` (bấm chương trong lộ trình) |
| Khu trò chơi | `/games` |
| Nghe hằng ngày | `/game/daily-listening` |
| Ghép câu | `/game/sentence-builder` |
| Nối từ | `/game/word-match` |
| Vượt ải từ vựng | `/game/vocab-challenge` |
| Đại chiến ngữ pháp | `/game/grammar-battle` |
| Sổ câu làm sai | `/wrong-answers` |
| SRS ôn từ | `/srs` |
| Homework | `/homework` |
| Placement | `/placement` |
| AI nói / AI viết | `/ai-speaking`, `/ai-writing` |
| Lịch học/điểm danh | `/schedule` |
| Học phí/VietQR | `/tuition` |
| Battle/bảng xếp hạng | `/battle` |
| Nhóm gia đình | `/family` |
| Hội viên | `/membership` |
| Thành tựu/lịch sử/đổi thưởng | `/achievements` |
| Thông báo | `/notifications` |
| Hồ sơ/ngôn ngữ | `/profile` |

Ảnh QA lưu tại `~/workspace/abp-next-admin-screenshots/english-center/student-mobile/`.
