#!/usr/bin/env bash
# Restore PostgreSQL cho English Center (mẫu vận hành + diễn tập khôi phục).
#
# Diễn tập (khuyến nghị làm trước, vào DB staging riêng):
#   PGHOST=<db-host> PGDATABASE=english_center_staging PGUSER=english_center_app \
#   ./restore-postgres.sh /srv/english-center/backups/english_center-YYYYMMDD-HHMMSS.dump
#
# Restore thật vào production: dừng backend trước, backup bản hiện tại,
# rồi chạy với CONFIRM_RESTORE=yes. Script từ chối ghi đè nếu chưa xác nhận.
# Mật khẩu KHÔNG nằm trong script: dùng PGPASSWORD do kho secret cấp
# hoặc file ~/.pgpass (quyền 600).
set -euo pipefail

: "${PGHOST:?Thieu PGHOST (host PostgreSQL)}"
: "${PGDATABASE:?Thieu PGDATABASE (database dich)}"
: "${PGUSER:?Thieu PGUSER (user ung dung)}"
PGPORT="${PGPORT:-5432}"

backup_file="${1:-}"
if [[ -z "$backup_file" || ! -f "$backup_file" ]]; then
  echo "Cach dung: $0 <file-backup.dump>" >&2
  exit 1
fi
command -v pg_restore >/dev/null 2>&1 || { echo "LOI: chua cai pg_restore (postgresql-client)" >&2; exit 1; }
command -v psql >/dev/null 2>&1 || { echo "LOI: chua cai psql (postgresql-client)" >&2; exit 1; }

# Kiểm tra checksum nếu có file .sha256 đi kèm.
if [[ -f "${backup_file}.sha256" ]]; then
  (cd "$(dirname "$backup_file")" && sha256sum --check "$(basename "${backup_file}.sha256")")
fi
# File backup phải đọc được trước khi động vào database đích.
pg_restore --list "$backup_file" >/dev/null

echo "Sap restore: $backup_file"
echo "Vao database: $PGDATABASE @ $PGHOST:$PGPORT (user $PGUSER)"
echo "Canh bao: du lieu hien tai trong database dich se bi ghi de."
if [[ "${CONFIRM_RESTORE:-}" != "yes" ]]; then
  read -r -p "Go 'yes' de tiep tuc: " answer
  if [[ "$answer" != "yes" ]]; then
    echo "Da huy, khong thay doi gi."
    exit 1
  fi
fi

# Tạo database đích nếu chưa có (kết nối qua database 'postgres' hệ thống;
# bỏ qua lỗi nếu đã tồn tại hoặc user không có quyền tạo DB).
psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname=postgres \
  --tuples-only --no-align \
  --command="SELECT 1 FROM pg_database WHERE datname = '${PGDATABASE}'" \
  | grep -q 1 \
  || psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname=postgres \
       --command="CREATE DATABASE \"${PGDATABASE}\"" \
  || echo "Luu y: khong tu tao duoc database dich (co the da ton tai hoac thieu quyen)."

# --clean --if-exists: xóa object cũ trước khi tạo lại; --single-transaction:
# lỗi giữa chừng thì rollback toàn bộ, không để DB nửa vời.
# (Không dùng --create vì đã xử lý tạo DB ở trên.)
pg_restore \
  --host="$PGHOST" --port="$PGPORT" \
  --username="$PGUSER" --dbname="$PGDATABASE" \
  --clean --if-exists --single-transaction \
  --no-owner --no-privileges \
  "$backup_file"

echo "Restore xong. Kiem tra nhanh:"
psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$PGDATABASE" \
  --command="SELECT current_database(), now();" \
  --command="SELECT count(*) AS bang_english_center FROM information_schema.tables WHERE table_name LIKE 'Ec%';"
echo "Tiep theo: khoi dong backend tro vao DB nay, kiem tra /healthz,"
echo "dang nhap admin, mo mot hoa don va mot bao cao phu huynh (GO-LIVE muc 9)."
