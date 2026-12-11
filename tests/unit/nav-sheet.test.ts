// Menu quản trị dưới 1024 px (CMP-17, page-specifications.md mục 2.4): nút Menu mở/đóng sheet,
// Esc đóng và trả focus về nút Menu, khoá cuộn trang khi mở, focus vào link đầu.
import { describe, expect, it } from 'vitest';
import AdminNavMenu from '../../src/components/admin/AdminNavMenu';
import {
  CLOSED_NAV_SHEET,
  menuButtonState,
  navSheetReducer,
  setNavSheetOpen,
} from '../../src/components/admin/lib/nav-sheet';
import AdminLayout from '../../src/layouts/AdminLayout.astro';
import type { AdminUser } from '../../src/shared/api-types';
import { renderComponent } from './helpers/render';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

describe('navSheetReducer', () => {
  it('mở → aria-expanded=true, khoá cuộn, focus vào link đầu; bấm lần nữa → đóng', () => {
    const opened = navSheetReducer(CLOSED_NAV_SHEET, 'toggle');
    expect(opened).toEqual({ open: true, focus: 'first-link' });
    expect(menuButtonState(opened)).toEqual({ expanded: 'true', label: 'Đóng' });
    const closed = navSheetReducer(opened, 'toggle');
    expect(closed).toEqual({ open: false, focus: null });
    expect(menuButtonState(closed)).toEqual({ expanded: 'false', label: 'Menu' });
  });

  it('Esc khi đang mở → đóng, trả focus về nút Menu; Esc khi đã đóng → không làm gì', () => {
    const opened = navSheetReducer(CLOSED_NAV_SHEET, 'toggle');
    expect(navSheetReducer(opened, 'escape')).toEqual({ open: false, focus: 'menu-button' });
    expect(navSheetReducer(CLOSED_NAV_SHEET, 'escape')).toBe(CLOSED_NAV_SHEET);
  });

  it('close (bấm link trong menu, màn hình rộng ra) → đóng, không kéo focus', () => {
    const opened = navSheetReducer(CLOSED_NAV_SHEET, 'toggle');
    expect(navSheetReducer(opened, 'close')).toEqual({ open: false, focus: null });
  });
});

describe('AdminNavMenu (nút Menu)', () => {
  it('render phía server: đóng, aria-expanded=false, điều khiển #admin-nav, nhãn Menu', async () => {
    const root = await renderComponent(AdminNavMenu, {});
    const button = root.querySelector('button.menu-btn');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.getAttribute('aria-expanded')).toBe('false');
    expect(button?.getAttribute('aria-controls')).toBe('admin-nav');
    expect(button?.querySelector('.menu-label')?.text).toBe('Menu');
  });
});

describe('setNavSheetOpen trên khung AdminLayout', () => {
  it('mở → sheet is-open, body khoá cuộn, nội dung phía sau inert; đóng → trả lại', async () => {
    const root = await renderComponent(AdminLayout, { title: 'x', user: OWNER, current: 'home' });
    const nav = root.querySelector('#admin-nav')!;
    const body = root.querySelector('body')!;
    const behind = ['main#main', '.skip-link'].map((s) => root.querySelector(s)!);

    setNavSheetOpen(root as unknown as ParentNode, true);
    expect(nav.classList.contains('is-open')).toBe(true);
    expect(body.classList.contains('no-scroll')).toBe(true);
    for (const el of behind) expect(el.hasAttribute('inert')).toBe(true);
    expect(nav.hasAttribute('inert')).toBe(false);

    setNavSheetOpen(root as unknown as ParentNode, false);
    expect(nav.classList.contains('is-open')).toBe(false);
    expect(body.classList.contains('no-scroll')).toBe(false);
    for (const el of behind) expect(el.hasAttribute('inert')).toBe(false);
  });
});
