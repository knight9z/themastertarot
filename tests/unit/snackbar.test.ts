// Snackbar quản trị (CMP-83): showSnackbar phát sự kiện, Snackbar hiện 4,2 giây, tin mới thay tin cũ.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Snackbar from '../../src/components/admin/Snackbar';
import {
  HIDDEN_SNACKBAR,
  SNACKBAR_EVENT,
  SNACKBAR_MS,
  showSnackbar,
  snackbarReducer,
} from '../../src/components/admin/lib/snackbar';
import { FakeDocument, FakeElement } from './helpers/fake-dom';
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

describe('Snackbar render trên DOM (Preact)', () => {
  /** Vùng status không bao giờ bị giấu khỏi trình đọc màn hình bằng thuộc tính. */
  function expectExposed(toast: FakeElement) {
    expect(toast.hasAttribute('aria-hidden')).toBe(false);
    expect(toast.hasAttribute('hidden')).toBe(false);
  }

  it('vùng status có sẵn và trống trước tin đầu; cùng chữ hai lần → span mới', async () => {
    const doc = new FakeDocument();
    vi.stubGlobal('document', doc);
    const root = doc.createElement('div');
    await act(() => render(h(Snackbar, {}), root as unknown as Element));

    const toast = root.find('div');
    if (!toast) throw new Error('không thấy .toast');
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(toast.getAttribute('class')).toBe('toast');
    expect(toast.textContent).toBe('');
    expectExposed(toast);

    await act(() => showSnackbar('Đã lưu'));
    const first = toast.find('span');
    expect(first?.textContent).toBe('Đã lưu');
    expect(toast.getAttribute('class')).toBe('toast is-on');
    expectExposed(toast);

    await act(() => showSnackbar('Đã lưu'));
    const second = toast.find('span');
    expect(second?.textContent).toBe('Đã lưu');
    expect(second).not.toBe(first);
    expect(toast.childNodes).toHaveLength(1);
    expect(root.find('div')).toBe(toast);
    expectExposed(toast);

    await act(() => render(null, root as unknown as Element));
  });

  it('hiện đúng 4,2 giây rồi ẩn (bỏ is-on), giữ chữ để mờ dần', async () => {
    vi.useFakeTimers();
    try {
      const doc = new FakeDocument();
      vi.stubGlobal('document', doc);
      const root = doc.createElement('div');
      await act(() => render(h(Snackbar, {}), root as unknown as Element));
      const toast = root.find('div');
      if (!toast) throw new Error('không thấy .toast');

      await act(() => showSnackbar('Đã lưu'));
      expect(toast.getAttribute('class')).toBe('toast is-on');
      await act(() => void vi.advanceTimersByTime(SNACKBAR_MS - 1));
      expect(toast.getAttribute('class')).toBe('toast is-on');
      await act(() => void vi.advanceTimersByTime(1));
      expect(toast.getAttribute('class')).toBe('toast');
      expect(toast.find('span')?.textContent).toBe('Đã lưu');
      expectExposed(toast);

      await act(() => render(null, root as unknown as Element));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('CSS snackbar (admin.css)', () => {
  // Bỏ chú thích: chỉ xét khai báo.
  const css = readFileSync(join(import.meta.dirname, '../../src/styles/admin.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  /** Khai báo của mọi khối có đúng selector này (gộp lại), để khối viết sau không lọt kiểm tra. */
  function block(selector: string): string {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = [...css.matchAll(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, 'g'))];
    if (matches.length === 0) throw new Error(`không thấy khối ${selector}`);
    return matches.map((m) => m[1] ?? '').join('\n');
  }

  it('vùng .toast luôn trong cây trợ năng: không đặt visibility trên chính vùng status', () => {
    expect(block('.toast')).not.toMatch(/visibility/);
    expect(block('.toast.is-on')).not.toMatch(/visibility/);
  });

  it('chỉ ẩn chữ con sau khi mờ xong; hiện lại ngay khi bật', () => {
    const hidden = block('.toast > span');
    expect(hidden).toMatch(/visibility:\s*hidden/);
    expect(hidden).toMatch(/transition:\s*visibility 0s linear 0\.2s/);
    const shown = block('.toast.is-on > span');
    expect(shown).toMatch(/visibility:\s*visible/);
    expect(shown).toMatch(/transition-delay:\s*0s/);
  });
});
