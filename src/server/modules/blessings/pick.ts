// Chọn thông điệp vũ trụ trong ngày bằng hàm tất định (TD-16, system-architecture.md mục 5.5).
// Cùng danh sách, cùng ngày, cùng seed thì luôn cùng kết quả. Chạy được ở workerd và Node.
import type { BlessingMode } from '../../../config/config';

/**
 * Băm SHA-256 của `date` (chế độ `global` hoặc không có seed) hoặc `date:seed`, lấy 4 byte đầu
 * (big-endian, không dấu) chia lấy dư cho số thông điệp. `date` là `YYYY-MM-DD` giờ Việt Nam.
 */
export async function pickBlessing(
  activeIds: readonly number[],
  date: string,
  seed: string | null,
  mode: BlessingMode,
): Promise<number | null> {
  if (activeIds.length === 0) return null;
  const sorted = [...activeIds].sort((a, b) => a - b);
  const key = mode === 'global' || seed === null ? date : `${date}:${seed}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const n = new DataView(digest).getUint32(0, false);
  return sorted[n % sorted.length] ?? null;
}
