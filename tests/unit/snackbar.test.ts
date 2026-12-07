// Snackbar quản trị (CMP-83): showSnackbar phát sự kiện, Snackbar hiện 4,2 giây, tin mới thay tin cũ.
import { afterEach, describe, expect, it, vi } from 'vitest';
import Snackbar from '../../src/components/admin/Snackbar';
import {
  HIDDEN_SNACKBAR,
  SNACKBAR_EVENT,
  SNACKBAR_MS,
  showSnackbar,
  snackbarReducer,
} from '../../src/components/admin/lib/snackbar';
import { renderComponent } from './helpers/render';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('snackbarReducer', () => {
  it('hiện 4.200 ms rồi ẩn', () => {
    expect(SNACKBAR_MS).toBe(4200);
    const shown = snackbarReducer(HIDDEN_SNACKBAR, {
      type: 'show',
      message: 'Đã gỡ ảnh',
      now: 1000,
    });
    expect(shown).toMatchObject({ message: 'Đã gỡ ảnh', visible: true });
    expect(snackbarReducer(shown, { type: 'tick', now: 1000 + 4199 }).visible).toBe(true);
    const hidden = snackbarReducer(shown, { type: 'tick', now: 1000 + 4200 });
    expect(hidden.visible).toBe(false);
    // Giữ chữ khi ẩn để hiệu ứng mờ dần không làm trống ô trước.
    expect(hidden.message).toBe('Đã gỡ ảnh');
  });

  it('tin thứ hai thay tin đầu và tính lại thời gian; hẹn giờ của tin đầu không ẩn tin hai', () => {
    const first = snackbarReducer(HIDDEN_SNACKBAR, { type: 'show', message: 'Tin 1', now: 0 });
    const second = snackbarReducer(first, { type: 'show', message: 'Tin 2', now: 3000 });
    expect(second).toMatchObject({ message: 'Tin 2', visible: true });
    // Hẹn giờ của tin 1 hết lúc 4.200: tin 2 vẫn hiện.
    expect(snackbarReducer(second, { type: 'tick', now: 4200 })).toMatchObject({
      message: 'Tin 2',
      visible: true,
    });
    expect(snackbarReducer(second, { type: 'tick', now: 3000 + 4200 }).visible).toBe(false);
  });

  it('cùng một chữ hai lần → seq tăng (vùng status đọc lại tin); tick không đổi seq', () => {
    const first = snackbarReducer(HIDDEN_SNACKBAR, { type: 'show', message: 'Đã lưu', now: 0 });
    const again = snackbarReducer(first, { type: 'show', message: 'Đã lưu', now: 100 });
    expect(first.seq).toBe(HIDDEN_SNACKBAR.seq + 1);
    expect(again.seq).toBe(first.seq + 1);
    expect(snackbarReducer(again, { type: 'tick', now: 100 + 4200 }).seq).toBe(again.seq);
  });
});

describe('showSnackbar', () => {
  it('phát CustomEvent admin:snackbar trên document kèm chữ', () => {
    const target = new EventTarget();
    vi.stubGlobal('document', target);
    const received: unknown[] = [];
    target.addEventListener(SNACKBAR_EVENT, (e) => received.push((e as CustomEvent).detail));
    showSnackbar('Đã sao chép');
    expect(SNACKBAR_EVENT).toBe('admin:snackbar');
    expect(received).toEqual([{ message: 'Đã sao chép' }]);
  });
});

describe('Snackbar', () => {
  it('vùng role=status aria-live=polite, đang ẩn, không chứa link', async () => {
    const root = await renderComponent(Snackbar, {});
    const toast = root.querySelector('.toast');
    expect(toast?.getAttribute('role')).toBe('status');
    expect(toast?.getAttribute('aria-live')).toBe('polite');
    expect(toast?.classList.contains('is-on')).toBe(false);
    expect(toast?.querySelector('a')).toBeNull();
  });
});
