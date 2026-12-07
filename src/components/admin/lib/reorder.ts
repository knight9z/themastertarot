// Đổi thứ tự bằng nút lên/xuống (DS-115), dùng chung cho EntityList, CatalogList, ListEditor, PhotoRows.

/**
 * Bản sao của `ids` với phần tử ở `index` đổi chỗ với phần tử kề theo hướng `dir` (-1 lên, 1 xuống).
 * Ở đầu hoặc cuối danh sách, hoặc chỉ số ngoài khoảng: bản sao không đổi.
 */
export function moveItem<T>(ids: readonly T[], index: number, dir: -1 | 1): T[] {
  const next = [...ids];
  const target = index + dir;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target] as T, next[index] as T];
  return next;
}

/**
 * Đổi chỗ trong một nhóm (gói theo nhóm dịch vụ, PG-13): phần tử ở `index` của nhóm `categoryId`
 * đổi chỗ với phần tử kề trong cùng nhóm. Trả mọi id, nối theo thứ tự nhóm, như body của
 * `PUT /api/admin/sort-order/packages` (đủ mọi id, mục 6.7). Không vượt ra ngoài nhóm.
 */
export function reorderInGroup(
  groups: readonly { categoryId: string; ids: readonly string[] }[],
  categoryId: string,
  index: number,
  dir: -1 | 1,
): string[] {
  return groups.flatMap((group) =>
    group.categoryId === categoryId ? moveItem(group.ids, index, dir) : [...group.ids],
  );
}
