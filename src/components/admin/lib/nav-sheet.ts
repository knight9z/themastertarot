// Menu quản trị dưới 1024 px (CMP-17, page-specifications.md mục 2.4): sheet toàn màn hình, nút
// Menu/Đóng, Esc đóng và trả focus về nút Menu, khoá cuộn trang khi mở, focus vào link đầu.
// Trạng thái là hàm thuần; island AdminNavMenu chỉ nối sự kiện và DOM.
import { ta } from '../../../i18n/t';

export type NavSheetEvent = 'toggle' | 'escape' | 'close';
/** `focus`: nơi cần chuyển focus sau lần chuyển trạng thái này (`null` = giữ nguyên). */
export type NavSheetState = { open: boolean; focus: 'first-link' | 'menu-button' | null };

export const CLOSED_NAV_SHEET: NavSheetState = { open: false, focus: null };

export function navSheetReducer(state: NavSheetState, event: NavSheetEvent): NavSheetState {
  switch (event) {
    case 'toggle':
      return state.open ? CLOSED_NAV_SHEET : { open: true, focus: 'first-link' };
    case 'escape':
      return state.open ? { open: false, focus: 'menu-button' } : state;
    case 'close':
      return CLOSED_NAV_SHEET;
  }
}

/** `aria-expanded` và nhãn của nút Menu theo trạng thái. */
export function menuButtonState(state: NavSheetState): {
  expanded: 'true' | 'false';
  label: string;
} {
  return state.open
    ? { expanded: 'true', label: ta('admin.menu.close') }
    : { expanded: 'false', label: ta('admin.menu.open') };
}

/** Phần trang nằm dưới sheet: `inert` khi sheet mở (WCAG 2.2 SC 2.4.11); thanh trên vẫn dùng được. */
const BEHIND_SHEET = ['main#main', '.skip-link'];

/**
 * Áp trạng thái mở/đóng lên phần khung do AdminLayout render (ngoài island): `#admin-nav.is-open`,
 * khoá cuộn `body`, `inert` cho nội dung phía sau. Chỉ dùng thao tác thuộc tính và
 * `querySelector` để test được trên HTML đã parse.
 */
export function setNavSheetOpen(root: ParentNode, open: boolean): void {
  const nav = root.querySelector('#admin-nav');
  if (!nav) return;
  if (open) nav.classList.add('is-open');
  else nav.classList.remove('is-open');
  const body = root.querySelector('body');
  if (open) body?.classList.add('no-scroll');
  else body?.classList.remove('no-scroll');
  for (const selector of BEHIND_SHEET) {
    const el = root.querySelector(selector);
    if (open) el?.setAttribute('inert', '');
    else el?.removeAttribute('inert');
  }
}
