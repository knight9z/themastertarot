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

/** Gắn hành vi cho `.menu-btn` và `#nav-sheet` do SiteHeader render. */
export function initNav(doc: Document): void {
  const button = doc.querySelector<HTMLButtonElement>('.menu-btn');
  const sheet = button && doc.getElementById(button.getAttribute('aria-controls') ?? '');
  if (!button || !sheet || button.dataset.ready) return;
  button.dataset.ready = '1';
  const label = button.querySelector('.menu-label');
  let state = CLOSED_MENU;

  const dispatch = (event: MenuEvent) => {
    const next = menuReducer(state, event);
    if (next.open !== state.open) {
      button.setAttribute('aria-expanded', String(next.open));
      if (label)
        label.textContent =
          (next.open ? button.dataset.labelClose : button.dataset.labelOpen) ?? '';
      sheet.hidden = !next.open;
      doc.body.classList.toggle('no-scroll', next.open);
    }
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
  // Màn hình rộng ra tới cỡ có menu ngang: đóng sheet để không khoá cuộn.
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => {
    if (e.matches) dispatch('close');
  });
}
