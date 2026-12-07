import { describe, expect, it } from 'vitest';
import { CLOSED_MENU, menuReducer } from '../../src/scripts/nav';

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
