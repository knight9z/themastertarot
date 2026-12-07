/** 99000 -> "99.000đ". Tự nhóm chữ số để không phụ thuộc dữ liệu ICU của runtime. */
export function formatVnd(amount: number): string {
  const digits = String(Math.round(Math.abs(amount)));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}${grouped}đ`;
}
