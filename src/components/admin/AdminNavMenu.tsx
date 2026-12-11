// Nút Menu của khung quản trị (CMP-17): island nhỏ chỉ mở/đóng sheet `#admin-nav` do AdminNav
// render phía server. Trạng thái ở navSheetReducer; phần DOM ngoài island ở setNavSheetOpen.
import { useEffect, useReducer, useRef } from 'preact/hooks';
import {
  CLOSED_NAV_SHEET,
  menuButtonState,
  navSheetReducer,
  setNavSheetOpen,
} from './lib/nav-sheet';

export default function AdminNavMenu() {
  const [state, dispatch] = useReducer(navSheetReducer, CLOSED_NAV_SHEET);
  const button = useRef<HTMLButtonElement>(null);
  const { expanded, label } = menuButtonState(state);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch('escape');
    };
    // Bấm một link trong menu thì đóng sheet (trang mới vẫn tải bình thường).
    const onNavClick = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('a')) dispatch('close');
    };
    // Màn hình rộng ra tới cỡ có menu trái: đóng sheet (bỏ inert, bỏ khoá cuộn).
    const wide = matchMedia('(min-width: 1024px)');
    const onWide = (e: MediaQueryListEvent) => {
      if (e.matches) dispatch('close');
    };
    const nav = document.getElementById('admin-nav');
    document.addEventListener('keydown', onKey);
    nav?.addEventListener('click', onNavClick);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      nav?.removeEventListener('click', onNavClick);
      wide.removeEventListener('change', onWide);
    };
  }, []);

  useEffect(() => {
    setNavSheetOpen(document, state.open);
    if (state.focus === 'first-link') document.querySelector<HTMLElement>('#admin-nav a')?.focus();
    if (state.focus === 'menu-button') button.current?.focus();
  }, [state]);

  return (
    <button
      ref={button}
      type="button"
      class="menu-btn"
      aria-expanded={expanded}
      aria-controls="admin-nav"
      onClick={() => dispatch('toggle')}
    >
      <span class="menu-label">{label}</span>
      <svg class="icon" aria-hidden="true">
        <use href={state.open ? '#i-close' : '#i-menu'} />
      </svg>
    </button>
  );
}
