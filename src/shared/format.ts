/**
 * 1500 -> "1.500" (làm tròn tới số nguyên, nhóm hàng nghìn bằng dấu chấm). Không phụ thuộc dữ liệu
 * ICU. NaN, Infinity ném RangeError: giá và số đếm luôn là số nguyên đã kiểm, không in "NaN".
 */
export function formatInteger(n: number): string {
  if (!Number.isFinite(n)) throw new RangeError(`formatInteger: ${n} không phải số hữu hạn`);
  const rounded = Math.round(n);
  const grouped = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${rounded < 0 ? '-' : ''}${grouped}`;
}

/** 99000 -> "99.000đ". Tự nhóm chữ số để không phụ thuộc dữ liệu ICU của runtime. */
export function formatVnd(amount: number): string {
  return `${formatInteger(amount)}đ`;
}

/**
 * Chữ cho `<meta name="description">` (PG-04): gộp khoảng trắng; dài hơn `max` ký tự thì cắt ở
 * ranh giới từ cuối cùng và thêm "…", tổng không quá `max`.
 */
export function metaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max - 1);
  const cut = head.lastIndexOf(' ');
  return `${(cut > 0 ? head.slice(0, cut) : head).trimEnd()}…`;
}

/**
 * Dung lượng file theo cách đọc của người Việt (dấu phẩy thập phân), cơ số 1024 như giới hạn
 * `LIMITS.uploadBytes` (20 MB = 20 × 1024 × 1024): "512 B", "96 KB", "1,8 MB", "21 MB".
 * `round = 'up'`: làm tròn lên (file vượt giới hạn một chút ghi "20,1 MB", không ghi "20 MB").
 */
export function formatFileSize(bytes: number, round: 'nearest' | 'up' = 'nearest'): string {
  const fit = round === 'up' ? Math.ceil : Math.round;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${fit(bytes / 1024)} KB`;
  const mb = fit((bytes / (1024 * 1024)) * 10) / 10;
  return `${String(mb).replace('.', ',')} MB`;
}

/** Thời lượng audio: 84 → "1:24". */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
