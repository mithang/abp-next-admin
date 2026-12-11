# @abp/english-center — Admin English Center (vben5)

Package quản trị trung tâm tiếng Anh theo CONTRACT `/api/english-center`, mẫu `@abp/demo`.
Tiếng Việt mặc định, tiếng Anh khi UI chuyển en (`src/locales.ts`). Permission gating
`EnglishCenter.<Feature>.Create/Edit/Delete` qua `v-access:code`.

Màn hình (view vỏ tại `apps/app-antd/src/views/english-center/<slug>/index.vue`,
menu backend trỏ component `english-center/<slug>/index`):

| Slug | Nội dung |
|---|---|
| dashboard | Tổng quan + funnel CRM + nguy cơ nghỉ học |
| crm | Kanban pipeline lead, lịch test/học thử, chuyển thành học viên, funnel |
| students | Học viên 360°, phụ huynh, giáo viên, liên kết PH–con |
| organization | Cơ sở (BranchProfile gắn OU), phòng, ca, kỳ học |
| courses | Khóa, học đoạn, unit, chương, ngân hàng câu hỏi 10 loại (xem trước, bulk JSON) |
| classes | Lớp, buổi học, sinh lịch lặp, dời/hủy buổi, lịch tuần |
| attendance | Điểm danh theo buổi (1 chạm trạng thái), ví học bù, lịch sử |
| finance | Gói học phí, hóa đơn/thu tiền/VietQR, thanh toán/đối soát, công nợ, phiếu thu, sổ quỹ |
| payroll | Lương giáo viên + tính lương kỳ |
| memberships | Gói hội viên cá nhân/gia đình, mua gói, đơn hàng |
| gamification | Cấu hình cấp bậc/thú cưng/tim, thành tựu, bảng xếp hạng |
| reports | Tổng quan, doanh thu/công nợ, chuyên cần, nguy cơ nghỉ |
| settings | Cấu hình payment/Zalo/AI (secret không hiển thị lại) |

Mọi màn hình có loading/empty/error + thử lại, nối API thật, không dữ liệu giả.
