// Menu điện thoại (CMP-11, page-specifications.md mục 2.2): mở, đóng, Esc trả focus về nút Menu,
// khoá cuộn trang khi mở. JS trình duyệt thuần, không framework (TD-05).

export type MenuEvent = 'open' | 'close' | 'toggle' | 'escape';
/** `focus`: nơi cần chuyển focus sau lần chuyển trạng thái này (`null` = giữ nguyên). */
export type MenuState = { open: boolean; focus: 'first-item' | 'menu-button' | null };

export const CLOSED_MENU: MenuState = { open: false, focus: null };

export function menuReducer(state: MenuState, event: MenuEvent): MenuState {
  switch (event) {
    case 'open':
      return { open: true, focus: 'first-item' };
    case 'toggle':
      return state.open ? CLOSED_MENU : { open: true, focus: 'first-item' };
    case 'escape':
      return state.open ? { open: false, focus: 'menu-button' } : CLOSED_MENU;
    case 'close':
      return CLOSED_MENU;
  }
}

/** Phần trang nằm dưới sheet: `inert` khi menu mở để Tab và con trỏ trình đọc màn hình không
 * đi vào nội dung bị sheet che (WCAG 2.2 SC 2.4.11). Header (nút Menu) vẫn dùng được. */
const BEHIND_SHEET = ['main#main', '.site-footer', '.skip-link'];

/**
 * Áp trạng thái mở/đóng lên DOM do PublicLayout render. Chỉ dùng thao tác thuộc tính và
 * `querySelector` để test được trên HTML đã parse.
 */
export function setMenuOpen(root: ParentNode, open: boolean): void {
  const button = root.querySelector('.menu-btn');
  const sheet = root.querySelector('#nav-sheet');
  if (!button || !sheet) return;
  button.setAttribute('aria-expanded', String(open));
  const label = button.querySelector('.menu-label');
  if (label) {
    label.textContent = button.getAttribute(open ? 'data-label-close' : 'data-label-open') ?? '';
  }
  if (open) sheet.removeAttribute('hidden');
  else sheet.setAttribute('hidden', '');
  for (const selector of BEHIND_SHEET) {
    const el = root.querySelector(selector);
    if (open) el?.setAttribute('inert', '');
    else el?.removeAttribute('inert');
  }
  const body = root.querySelector('body');
  if (open) body?.classList.add('no-scroll');
  else body?.classList.remove('no-scroll');
}

/** Gắn hành vi cho `.menu-btn` và `#nav-sheet` do SiteHeader render. */
export function initNav(doc: Document): void {
  const button = doc.querySelector<HTMLButtonElement>('.menu-btn');
  const sheet = doc.getElementById('nav-sheet');
  if (!button || !sheet || button.dataset.ready) return;
  button.dataset.ready = '1';
  let state = CLOSED_MENU;

  const dispatch = (event: MenuEvent) => {
    const next = menuReducer(state, event);
    if (next.open !== state.open) setMenuOpen(doc, next.open);
    state = next;
    if (next.focus === 'first-item') sheet.querySelector<HTMLElement>('a')?.focus();
    if (next.focus === 'menu-button') button.focus();
  };

  button.addEventListener('click', () => dispatch('toggle'));
  sheet.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) dispatch('close');
  });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') dispatch('escape');
  });
  // Màn hình rộng ra tới cỡ có menu ngang: đóng sheet (bỏ inert, bỏ khoá cuộn).
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => {
    if (e.matches) dispatch('close');
  });
}
