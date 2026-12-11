// mayRestoreFocus (src/components/admin/lib/focus.ts): khi nào được dời focus sau một việc tự xảy ra.
// document.activeElement giả: chỉ cần các thuộc tính hàm này đọc.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mayRestoreFocus } from '../../src/components/admin/lib/focus';

type Fake = { isConnected: boolean; matches(selector: string): boolean };

const el = (opts: { connected?: boolean; disabled?: boolean } = {}): Fake => ({
  isConnected: opts.connected ?? true,
  matches: (selector) => selector === ':disabled' && opts.disabled === true,
});

function withActive(active: Fake | null) {
  const body = el();
  vi.stubGlobal('document', { activeElement: active ?? body, body });
}

describe('mayRestoreFocus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('không có gì giữ focus (body) hoặc phần tử đã bị gỡ → được dời', () => {
    withActive(null);
    expect(mayRestoreFocus(null)).toBe(true);
    withActive(el({ connected: false }));
    expect(mayRestoreFocus(null)).toBe(true);
  });

  it('focus ở chính khối root → được dời', () => {
    const root = el();
    withActive(root);
    expect(mayRestoreFocus(root as unknown as Element)).toBe(true);
  });

  it('người dùng đang ở một nút còn bấm được → để yên', () => {
    withActive(el());
    expect(mayRestoreFocus(el() as unknown as Element)).toBe(false);
  });

  // Chrome giữ activeElement ở nút vừa bị tắt (vd. "Thêm ảnh" khi đủ 20 ảnh): focus coi như đã mất.
  it('phần tử giữ focus vừa bị tắt (:disabled) → được dời', () => {
    withActive(el({ disabled: true }));
    expect(mayRestoreFocus(el() as unknown as Element)).toBe(true);
  });
});
