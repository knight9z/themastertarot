// urlFieldState (T5.8, CMP-61): lỗi của ô link và nút "Mở thử" (VAL-23, EX-20).
import { afterEach, describe, expect, it } from 'vitest';
import { urlFieldState } from '../../src/components/admin/lib/url-field';
import { siteSettingsUpdateSchema } from '../../src/shared/schemas/site-settings';
import { canParseUrl } from '../../src/shared/url';

describe('urlFieldState', () => {
  it('trống mà bắt buộc → required, không mở thử được', () => {
    expect(urlFieldState('', { required: true })).toEqual({ canTry: false, error: 'required' });
    expect(urlFieldState('   ', { required: true })).toEqual({ canTry: false, error: 'required' });
  });

  it('trống mà không bắt buộc → không lỗi (website ẩn link), không mở thử được', () => {
    expect(urlFieldState('', { required: false })).toEqual({ canTry: false, error: null });
  });

  it('http:// → lỗi riêng "http"', () => {
    expect(urlFieldState('http://forms.gle/x', { required: true })).toEqual({
      canTry: false,
      error: 'http',
    });
    expect(urlFieldState('HTTP://forms.gle/x', { required: false }).error).toBe('http');
  });

  it('không bắt đầu bằng https:// → not_https', () => {
    expect(urlFieldState('forms.gle/x', { required: true })).toEqual({
      canTry: false,
      error: 'not_https',
    });
  });

  it('HTTPS:// viết hoa → not_https, khớp schema của server (phân biệt hoa thường)', () => {
    expect(urlFieldState('HTTPS://forms.gle/x', { required: true })).toEqual({
      canTry: false,
      error: 'not_https',
    });
  });

  it('https:// sai dạng (khoảng trắng, thiếu tên miền) → invalid', () => {
    expect(urlFieldState('https://', { required: true }).error).toBe('invalid');
    expect(urlFieldState('https://forms gle/x', { required: true }).error).toBe('invalid');
  });

  it.each([
    ['ký tự rộng 0', 'https://forms.gle/\u200bx'],
    ['ký tự điều khiển', 'https://forms.gle/x\u0007'],
    ['tên đăng nhập', 'https://user@forms.gle/x'],
    ['tên đăng nhập và mật khẩu', 'https://user:pass@forms.gle/x'],
    ['chỉ mật khẩu', 'https://:pass@forms.gle/x'],
  ])('https:// có %s → invalid, như schema của server', (_label, value) => {
    expect(urlFieldState(value, { required: true }).error).toBe('invalid');
  });

  it('https:// hợp lệ → mở thử được, không lỗi; khoảng trắng hai đầu được bỏ', () => {
    expect(urlFieldState('https://forms.gle/x', { required: true })).toEqual({
      canTry: true,
      error: null,
    });
    expect(urlFieldState('  https://m.me/themasterstarot ', { required: false })).toEqual({
      canTry: true,
      error: null,
    });
  });

  it('đang lưu → Mở thử tắt, lỗi vẫn tính', () => {
    expect(urlFieldState('https://forms.gle/x', { required: true, saving: true })).toEqual({
      canTry: false,
      error: null,
    });
    expect(urlFieldState('', { required: true, saving: true }).error).toBe('required');
  });
});

describe('canParseUrl: không dựa vào URL.canParse (WebKit trước Safari 17 chưa có, NFR-03)', () => {
  const original = URL.canParse;
  afterEach(() => {
    URL.canParse = original;
  });

  function withoutCanParse() {
    // Mô phỏng iOS 16, trình duyệt trong app Zalo, Facebook.
    (URL as unknown as { canParse: undefined }).canParse = undefined;
  }

  it('đúng dạng → true; sai dạng → false', () => {
    withoutCanParse();
    expect(canParseUrl('https://forms.gle/x')).toBe(true);
    expect(canParseUrl('https://')).toBe(false);
    expect(canParseUrl('không phải link')).toBe(false);
  });

  it('urlFieldState chạy được khi không có URL.canParse', () => {
    withoutCanParse();
    expect(urlFieldState('https://forms.gle/x', { required: true })).toEqual({
      canTry: true,
      error: null,
    });
    expect(urlFieldState('https://', { required: true }).error).toBe('invalid');
  });

  it('schema cài đặt chung (chạy cả ở trình duyệt) không ném lỗi khi không có URL.canParse', () => {
    withoutCanParse();
    const base = {
      booking_form_url: 'https://forms.gle/x',
      fanpage_url: null,
      messenger_url: null,
      contact_email: null,
      expected_updated_at: '2026-12-01T00:00:00.000Z',
    };
    expect(siteSettingsUpdateSchema.safeParse(base).success).toBe(true);
    expect(
      siteSettingsUpdateSchema.safeParse({ ...base, booking_form_url: 'https://' }).success,
    ).toBe(false);
  });
});
