// urlFieldState (T5.8, CMP-61): lỗi của ô link và nút "Mở thử" (VAL-23, EX-20).
import { describe, expect, it } from 'vitest';
import { urlFieldState } from '../../src/components/admin/lib/url-field';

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

  it('https:// sai dạng (khoảng trắng, thiếu tên miền) → invalid', () => {
    expect(urlFieldState('https://', { required: true }).error).toBe('invalid');
    expect(urlFieldState('https://forms gle/x', { required: true }).error).toBe('invalid');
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
