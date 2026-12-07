/** 99000 -> "99.000đ". Tự nhóm chữ số để không phụ thuộc dữ liệu ICU của runtime. */
export function formatVnd(amount: number): string {
  const digits = String(Math.round(Math.abs(amount)));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}${grouped}đ`;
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
