#!/usr/bin/env bash
# Backup PostgreSQL cho English Center (mẫu vận hành).
#
# Cách dùng:
#   PGHOST=<db-host> PGDATABASE=english_center PGUSER=english_center_app \
#   BACKUP_DIR=/srv/english-center/backups ./backup-postgres.sh
#
# Mật khẩu KHÔNG nằm trong script: dùng biến PGPASSWORD do kho secret cấp,
# hoặc file ~/.pgpass (quyền 600). Không commit file backup vào Git.
set -euo pipefail

: "${PGHOST:?Thieu PGHOST (host PostgreSQL)}"
: "${PGDATABASE:?Thieu PGDATABASE (ten database)}"
: "${PGUSER:?Thieu PGUSER (user ung dung)}"
PGPORT="${PGPORT:-5432}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
# Số ngày giữ backup local; bản ngoài server quản lý riêng.
RETENTION_DAYS="${RETENTION_DAYS:-14}"

command -v pg_dump >/dev/null 2>&1 || { echo "LOI: chua cai pg_dump (postgresql-client)" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"

timestamp="$(date +%Y%m%d-%H%M%S)"
out="$BACKUP_DIR/${PGDATABASE}-${timestamp}.dump"
tmp="${out}.tmp"

# Định dạng custom (-Fc): nén sẵn, restore chọn lọc được bằng pg_restore.
# Ghi ra file tạm rồi đổi tên để không để lại file dở dang khi bị ngắt.
pg_dump \
  --host="$PGHOST" --port="$PGPORT" \
  --username="$PGUSER" --dbname="$PGDATABASE" \
  --format=custom --compress=9 \
  --no-owner --no-privileges \
  --file="$tmp"

# Kiểm tra file backup đọc được (liệt kê nội dung) trước khi coi là thành công.
pg_restore --list "$tmp" >/dev/null
mv "$tmp" "$out"
chmod 600 "$out"
sha256sum "$out" > "${out}.sha256"
chmod 600 "${out}.sha256"

echo "Backup xong: $out ($(du -h "$out" | cut -f1))"

# Dọn backup local quá hạn (chỉ file do script này tạo).
find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name "${PGDATABASE}-*.dump" -o -name "${PGDATABASE}-*.dump.sha256" \) \
  -mtime +"$RETENTION_DAYS" -print -delete

echo "Luu y: sao chep ban backup ra ngoai server (object storage/may khac)"
echo "va dien tap restore dinh ky - xem docs/english-center/GO-LIVE.md muc 9."
