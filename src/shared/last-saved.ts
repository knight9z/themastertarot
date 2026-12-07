import type { LastSaved } from './api-types';
import { vnDateTimeDisplay } from './dates';

/** Dạng hiển thị của dòng "Lưu lần cuối {at} bởi {by}" (CMP-18). */
export type LastSavedView = { at: string; by: string };

/**
 * `last_saved` của mọi `…EditView` (lấy thẳng từ `get…ForEdit`) → dạng hiển thị: giờ Việt Nam
 * dd/mm/yyyy HH:mm; người lưu là tên hiển thị, chưa có (người đã bị xoá) thì email (PG-12, F38).
 */
export function toLastSavedView(ls: LastSaved | null): LastSavedView | null {
  if (!ls) return null;
  return { at: vnDateTimeDisplay(new Date(ls.at)), by: ls.actor_display_name ?? ls.actor_email };
}
