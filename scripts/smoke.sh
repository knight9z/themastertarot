#!/usr/bin/env bash
# Smoke test sau khi deploy (T7.2; system-architecture.md mục 8, TD-22): `GET /` và `GET /api/health`
# phải trả 200. Job `deploy` trong .github/workflows/ci.yml chạy script này sau `wrangler deploy`.
#
# Cách dùng: scripts/smoke.sh <base-url>     (vd. https://tmt-web.<tài-khoản>.workers.dev)
#
# - Khi có cả CF_ACCESS_CLIENT_ID và CF_ACCESS_CLIENT_SECRET (service token Cloudflare Access, để qua
#   Access đang bảo vệ toàn bộ `workers.dev`), gửi hai header CF-Access-Client-Id/-Secret. Giá trị không
#   in ra log và không nằm trên dòng lệnh curl (đọc qua process substitution, không lộ trong `ps`).
# - Không đi theo chuyển hướng: 302 tới trang đăng nhập Access nghĩa là service token sai, tính là lỗi.
# - Worker vừa deploy có thể chậm vài giây: mỗi route thử tối đa SMOKE_ATTEMPTS lần (mặc định 5), cách
#   nhau SMOKE_DELAY_SECONDS giây (mặc định 5); mỗi request tối đa SMOKE_TIMEOUT_SECONDS giây (mặc định 10).
# - Mã thoát: 0 khi mọi route trả 200; 1 khi có route không trả 200; 2 khi sai cách dùng.
set -euo pipefail

if [[ $# -ne 1 || -z "$1" ]]; then
  echo "Cách dùng: scripts/smoke.sh <base-url>" >&2
  exit 2
fi

base_url="${1%/}"
attempts="${SMOKE_ATTEMPTS:-5}"
delay="${SMOKE_DELAY_SECONDS:-5}"
timeout="${SMOKE_TIMEOUT_SECONDS:-10}"
use_token=false
if [[ -n "${CF_ACCESS_CLIENT_ID:-}" && -n "${CF_ACCESS_CLIENT_SECRET:-}" ]]; then
  use_token=true
fi

# In status HTTP của một request (000 khi không kết nối được hoặc hết thời gian).
http_status() {
  local url="$1"
  local curl_args=(--silent --output /dev/null --write-out '%{http_code}' --max-time "$timeout")
  if [[ "$use_token" == true ]]; then
    curl "${curl_args[@]}" --header @<(
      printf 'CF-Access-Client-Id: %s\nCF-Access-Client-Secret: %s\n' \
        "$CF_ACCESS_CLIENT_ID" "$CF_ACCESS_CLIENT_SECRET"
    ) "$url" || true
  else
    curl "${curl_args[@]}" "$url" || true
  fi
}

# Kiểm một route; trả 0 khi được 200 trong số lần thử cho phép.
check_route() {
  local path="$1" attempt status
  for ((attempt = 1; attempt <= attempts; attempt++)); do
    status="$(http_status "${base_url}${path}")"
    status="${status:-000}"
    if [[ "$status" == 200 ]]; then
      echo "GET ${path} → 200"
      return 0
    fi
    if ((attempt < attempts)); then
      echo "GET ${path} → ${status} (lần ${attempt}/${attempts}), thử lại sau ${delay} giây"
      sleep "$delay"
    else
      echo "GET ${path} → ${status} (lần ${attempt}/${attempts}), dừng" >&2
    fi
  done
  return 1
}

echo "Smoke test: ${base_url}"
failed=0
for path in / /api/health; do
  check_route "$path" || failed=1
done

if ((failed)); then
  echo "Smoke test thất bại: có route không trả 200." >&2
  exit 1
fi
echo "Smoke test đạt."
