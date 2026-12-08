#!/usr/bin/env bash
# Sao lưu D1 (T7.3; system-architecture.md mục 9.5, TD-23): xuất D1 ra file SQL, ghi vào R2
# `tmt-backups/d1/backup-YYYY-MM-DD.sql` (ngày UTC), đọc lại object vừa ghi và so với file đã xuất.
# Workflow .github/workflows/backup.yml chạy `scripts/backup.sh --remote` mỗi tuần.
#
# Cách dùng: scripts/backup.sh --remote|--local [--config <file cấu hình wrangler>]
#
# - `--remote`: D1 và R2 thật (cần CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID). `--local`: D1 và R2
#   local của wrangler, lưu ở `.wrangler/state` cạnh file cấu hình (`wrangler d1 export` không có
#   `--persist-to`, nên muốn dùng thư mục state khác thì trỏ `--config` tới file cấu hình đặt ở đó).
# - `--config`: mặc định `wrangler.jsonc`. Luôn truyền `-c` để ghim cấu hình: wrangler 4.171 chỉ cho
#   `deploy` (và preview, versions) theo file chuyển hướng `.wrangler/deploy/config.json` mà
#   `npm run build` ghi ra; `-c` giữ đúng cấu hình gốc nếu bản sau mở rộng chuyển hướng sang `d1`, `r2`.
# - Database chọn theo binding `DB`, không theo tên: đổi binding sang database khác (khôi phục vào
#   database mới, runbook mục 3) thì không phải sửa script.
# - Chạy lại trong cùng một ngày UTC thì ghi đè bản của ngày đó.
# - Log của wrangler đi qua bộ lọc ẩn mọi URL: export từ xa in một signed URL tải được bản xuất trong
#   một giờ, không để lộ trong log của GitHub Actions. Script không in biến môi trường nào.
# - Mã thoát: 0 khi đã ghi và đọc lại khớp; 1 khi có bước hỏng; 2 khi sai cách dùng.
set -euo pipefail

readonly DATABASE_BINDING=DB
readonly BUCKET=tmt-backups
readonly PREFIX=d1

usage() {
  echo "Cách dùng: scripts/backup.sh --remote|--local [--config <file cấu hình wrangler>]" >&2
  exit 2
}

fail() {
  echo "Sao lưu thất bại: $1" >&2
  exit 1
}

mode=""
config="wrangler.jsonc"
while (($# > 0)); do
  case "$1" in
    --remote | --local)
      [[ -z "$mode" ]] || usage
      mode="$1"
      shift
      ;;
    --config)
      [[ $# -ge 2 && -n "$2" ]] || usage
      config="$2"
      shift 2
      ;;
    *) usage ;;
  esac
done
[[ -n "$mode" ]] || usage

name="backup-$(date -u +%Y-%m-%d).sql"
object="${BUCKET}/${PREFIX}/${name}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
exported="${work}/${name}"
fetched="${work}/fetched.sql"

# `npx wrangler …` với file cấu hình và chế độ đã chọn; mọi URL trong log thay bằng <URL đã ẩn>.
wrangler() {
  npx wrangler "$@" -c "$config" "$mode" 2>&1 | sed -E 's#https?://[^[:space:]]+#<URL đã ẩn>#g'
}

echo "Sao lưu D1 (${mode#--}) → ${object}"

wrangler d1 export "$DATABASE_BINDING" --output "$exported" --skip-confirmation ||
  fail "Xuất D1 thất bại."
if ! grep -q 'CREATE TABLE' "$exported"; then
  fail "file xuất không có CREATE TABLE (rỗng hoặc sai database)."
fi
size="$(wc -c <"$exported" | tr -d ' ')"

wrangler r2 object put "$object" --file "$exported" --content-type application/sql ||
  fail "Ghi lên R2 thất bại."

wrangler r2 object get "$object" --file "$fetched" || fail "Đọc lại object thất bại."
fetched_size="$(wc -c <"$fetched" | tr -d ' ')"
if [[ "$fetched_size" != "$size" ]]; then
  fail "object đọc lại khác kích thước: ${fetched_size} byte, file xuất ${size} byte."
fi
cmp -s "$exported" "$fetched" || fail "object đọc lại khác nội dung file xuất."

echo "Đã sao lưu ${object} (${size} byte), đọc lại khớp."
