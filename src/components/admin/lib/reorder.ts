// Đổi thứ tự bằng nút lên/xuống (DS-115), dùng chung cho EntityList, CatalogList, ListEditor, PhotoRows.

/**
 * Bản sao của `ids` với phần tử ở `index` đổi chỗ với phần tử kề theo hướng `dir` (-1 lên, 1 xuống).
 * Ở đầu hoặc cuối danh sách, hoặc chỉ số ngoài khoảng: bản sao không đổi.
 */
export function moveItem(ids: string[], index: number, dir: -1 | 1): string[] {
  const next = [...ids];
  const target = index + dir;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target] as string, next[index] as string];
  return next;
}
