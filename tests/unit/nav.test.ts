import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import PublicLayout from '../../src/layouts/PublicLayout.astro';
import { CLOSED_MENU, menuReducer, setMenuOpen } from '../../src/scripts/nav';
import { renderComponent } from './helpers/render';

describe('setMenuOpen: phần dưới sheet không nhận focus khi menu mở (WCAG 2.4.11)', () => {
  it('mở → main, chân trang, skip link inert; đóng → bỏ inert', async () => {
    const rendered = await renderComponent(PublicLayout, {
      title: 'x',
      description: 'y',
      links: {
        bookingFormUrl: 'https://forms.gle/abc',
        fanpageUrl: null,
        messengerUrl: 'https://m.me/x',
        contactEmail: null,
      },
    });
    const root = parse(rendered.toString());
    const behind = ['main#main', '.site-footer', '.skip-link'].map((s) => root.querySelector(s)!);
    const sheet = root.querySelector('#nav-sheet')!;
    const button = root.querySelector('.menu-btn')!;

    setMenuOpen(root as unknown as ParentNode, true);
    for (const el of behind) expect(el.hasAttribute('inert')).toBe(true);
    expect(sheet.hasAttribute('hidden')).toBe(false);
    expect(sheet.hasAttribute('inert')).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.querySelector('.menu-label')!.text).toBe('Đóng');
    expect(root.querySelector('body')!.classList.contains('no-scroll')).toBe(true);

    setMenuOpen(root as unknown as ParentNode, false);
    for (const el of behind) expect(el.hasAttribute('inert')).toBe(false);
    expect(sheet.hasAttribute('hidden')).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.querySelector('.menu-label')!.text).toBe('Menu');
    expect(root.querySelector('body')!.classList.contains('no-scroll')).toBe(false);
  });
});

describe('menuReducer (menu điện thoại)', () => {
  it('open: mở sheet, đưa focus vào mục đầu', () => {
    expect(menuReducer(CLOSED_MENU, 'open')).toEqual({ open: true, focus: 'first-item' });
  });

  it('escape khi đang mở: đóng và trả focus về nút Menu', () => {
    const opened = menuReducer(CLOSED_MENU, 'open');
    expect(menuReducer(opened, 'escape')).toEqual({ open: false, focus: 'menu-button' });
  });

  it('escape khi đang đóng: không đổi gì, không cướp focus', () => {
    expect(menuReducer(CLOSED_MENU, 'escape')).toEqual({ open: false, focus: null });
  });

  it('close (bấm một mục, màn hình rộng ra): đóng, không chuyển focus', () => {
    const opened = menuReducer(CLOSED_MENU, 'open');
    expect(menuReducer(opened, 'close')).toEqual({ open: false, focus: null });
  });

  it('toggle: đóng thì mở, mở thì đóng', () => {
    const opened = menuReducer(CLOSED_MENU, 'toggle');
    expect(opened).toEqual({ open: true, focus: 'first-item' });
    expect(menuReducer(opened, 'toggle')).toEqual({ open: false, focus: null });
  });
});
