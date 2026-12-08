import { describe, expect, it, vi } from 'vitest';
import errors from '../../src/i18n/errors.vi.json';
import { localizedPath } from '../../src/i18n/routes';
import { t, te } from '../../src/i18n/t';
import { ERROR_CODES, FIELD_ERROR_CODES } from '../../src/shared/api-types';

describe('t()', () => {
  it('trả chuỗi theo khoá', () => {
    expect(t('booking.cta')).toBe('Đặt lịch');
  });

  it('thay {tên} bằng tham số', () => {
    expect(t('reader.thumbnailAlt', { name: 'Mèo' })).toBe('Ảnh đại diện của Mèo');
  });

  it('thiếu tham số thì giữ nguyên chỗ trống', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(t('reader.thumbnailAlt')).toBe('Ảnh đại diện của {name}');
    warn.mockRestore();
  });

  it('khoá không tồn tại bị báo lỗi kiểu lúc biên dịch', () => {
    // Bảo đảm thật là `@ts-expect-error` (`npm run check` lỗi nếu khoá lạ không còn bị chặn).
    // toThrow chỉ là phụ: lúc chạy `ui[key]` là undefined nên format() ném TypeError, không phải
    // t() chủ động kiểm khoá.
    const call = () => {
      // @ts-expect-error khoá không có trong ui.vi.json
      t('khoa-khong-co');
    };
    expect(call).toThrow();
  });
});

describe('errors.vi.json', () => {
  it.each([...ERROR_CODES, ...FIELD_ERROR_CODES])('mã %s có câu thông báo', (code) => {
    expect((errors as Record<string, string>)[code]).toBeTruthy();
  });

  it('te() điền tham số của mẫu theo trường', () => {
    expect(te('too_long', { max: 120 })).toBe('Tối đa 120 ký tự.');
  });

  it('te() với mã lạ dùng thông báo INTERNAL_ERROR thay vì ném lỗi', () => {
    // Ép kiểu chỉ trong test: mô phỏng mã mới của server chưa có bản dịch.
    expect(te('MA_MOI_CUA_SERVER' as 'INTERNAL_ERROR')).toBe(errors.INTERNAL_ERROR);
  });

  it('te() vẫn kiểm tra khoá lúc biên dịch', () => {
    // @ts-expect-error mã không thuộc ErrorCode hay FieldErrorCode
    expect(te('khong-co')).toBe(errors.INTERNAL_ERROR);
  });
});

describe('localizedPath()', () => {
  it('trả đường dẫn tiếng Việt', () => {
    expect(localizedPath('about', 'vi')).toBe('/ve-chung-toi');
    expect(localizedPath('home', 'vi')).toBe('/');
  });
});
