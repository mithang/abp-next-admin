# Tài liệu vận hành English Center

Tài liệu cho trung tâm tự triển khai và vận hành English Center
(1–10 cơ sở) trên nền abp-next-admin:

- [GO-LIVE.md](GO-LIVE.md) — checklist go-live theo thứ tự: domain/HTTPS,
  PostgreSQL/Redis, thứ tự ghi đè cấu hình, tắt seed demo, tích hợp
  AI/Zalo/VietQR/VNPay/MoMo/push, dữ liệu thật, phân quyền, backup/restore,
  giám sát, kiểm tra flow CRM → VietQR → báo cáo phụ huynh, rollback.
- [ENV-EXAMPLE.md](ENV-EXAMPLE.md) — mẫu biến môi trường và file cấu hình
  production (placeholder) cho backend AllInOne, DbMigrator, admin vben5,
  student web, student mobile.
- [scripts/backup-postgres.sh](scripts/backup-postgres.sh) — backup
  PostgreSQL định dạng custom, kiểm tra file + checksum, dọn bản cũ.
- [scripts/restore-postgres.sh](scripts/restore-postgres.sh) — restore có
  xác nhận, kiểm tra checksum, dùng cho diễn tập khôi phục và sự cố thật.

Tài liệu kỹ thuật module: [README module English Center](../../aspnet-core/modules/english-center/README.md).
Khởi động nền AllInOne: [docs/startup-aio-readme.md](../startup-aio-readme.md).
