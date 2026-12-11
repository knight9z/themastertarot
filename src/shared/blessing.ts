// Dạng seed của `GET /api/blessing/today` (api-specification.md mục 5.1): trình duyệt tạo (UUID),
// tối đa 64 ký tự. Dùng chung cho handler (sai dạng trả 400) và script của BlessingBlock (không
// gửi seed sai dạng).
export const BLESSING_SEED_PATTERN = /^[A-Za-z0-9-]{1,64}$/;
