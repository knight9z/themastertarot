// So sánh ảnh chụp before/after của nhật ký thay đổi (T5.18, CMP-79): chỉ trường đổi, mảng so cả
// giá trị, giá trị thành chữ đọc được và ổn định, nhãn trường dễ hiểu.
import { describe, expect, it } from 'vitest';
import { auditFieldLabel, diffFields } from '../../src/shared/audit-diff';

describe('diffFields', () => {
  it('chỉ trả trường đổi, đường dẫn chấm vào LocText', () => {
    expect(diffFields({ a: 1, b: { vi: 'x' } }, { a: 1, b: { vi: 'y' } })).toEqual([
      { path: 'b.vi', before: 'x', after: 'y' },
    ]);
  });

  it('không đổi gì → mảng rỗng; thứ tự khoá trong object không tính là đổi', () => {
    expect(diffFields({ a: { vi: 'x', en: 'y' } }, { a: { en: 'y', vi: 'x' } })).toEqual([]);
    expect(diffFields(null, null)).toEqual([]);
  });

  it('mảng so theo toàn bộ giá trị, hiện mỗi phần tử một dòng', () => {
    expect(diffFields({ ids: ['a', 'b'] }, { ids: ['a', 'b'] })).toEqual([]);
    expect(diffFields({ ids: ['a', 'b'] }, { ids: ['b', 'a'] })).toEqual([
      { path: 'ids', before: 'a\nb', after: 'b\na' },
    ]);
    expect(
      diffFields(
        { specialties: { vi: ['Công việc'] } },
        { specialties: { vi: ['Công việc', 'Gia đình'] } },
      ),
    ).toEqual([{ path: 'specialties.vi', before: 'Công việc', after: 'Công việc\nGia đình' }]);
  });

  it('mảng object: mỗi phần tử là JSON khoá xếp theo thứ tự chữ cái (ổn định)', () => {
    const before = { offerings: [{ reader_id: 'meo', is_active: true }] };
    const after = { offerings: [{ is_active: false, reader_id: 'meo' }] };
    expect(diffFields(before, after)).toEqual([
      {
        path: 'offerings',
        before: '{"is_active":true,"reader_id":"meo"}',
        after: '{"is_active":false,"reader_id":"meo"}',
      },
    ]);
  });

  it('thêm (before null): mọi trường có giá trị nằm ở cột Sau; null và mảng rỗng bỏ qua', () => {
    expect(
      diffFields(null, {
        id: 'meo',
        name: { vi: 'Mèo', en: null },
        tool_ids: [],
        price_vnd: 99000,
        is_active: false,
        note: null,
      }),
    ).toEqual([
      { path: 'id', before: null, after: 'meo' },
      { path: 'name.vi', before: null, after: 'Mèo' },
      { path: 'price_vnd', before: null, after: '99000' },
      { path: 'is_active', before: null, after: 'Không' },
    ]);
  });

  it('xoá (after null hoặc undefined): giá trị nằm ở cột Trước', () => {
    const before = { text: { vi: 'Lắng nghe' }, is_active: true };
    const expected = [
      { path: 'text.vi', before: 'Lắng nghe', after: null },
      { path: 'is_active', before: 'Có', after: null },
    ];
    expect(diffFields(before, null)).toEqual(expected);
    expect(diffFields(before, undefined)).toEqual(expected);
  });

  it('trường LocText từ null thành có nội dung và ngược lại', () => {
    expect(diffFields({ full_bio: null }, { full_bio: { vi: 'Mới' } })).toEqual([
      { path: 'full_bio.vi', before: null, after: 'Mới' },
    ]);
    expect(diffFields({ full_bio: { vi: 'Cũ', en: 'Old' } }, { full_bio: null })).toEqual([
      { path: 'full_bio.vi', before: 'Cũ', after: null },
      { path: 'full_bio.en', before: 'Old', after: null },
    ]);
  });

  it('trường chỉ có ở một phía', () => {
    expect(diffFields({ a: 'x' }, { b: 'y' })).toEqual([
      { path: 'b', before: null, after: 'y' },
      { path: 'a', before: 'x', after: null },
    ]);
  });

  it('đổi kiểu (object ↔ chữ) so như giá trị lá', () => {
    expect(diffFields({ v: { vi: 'x' } }, { v: 'x' })).toEqual([
      { path: 'v', before: '{"vi":"x"}', after: 'x' },
    ]);
  });

  it('chữ dài và xuống dòng giữ nguyên (component tự xuống dòng, không cắt)', () => {
    const long = `${'a'.repeat(5000)}\n\n**b**`;
    expect(diffFields({ body: { vi: long } }, { body: { vi: 'ngắn' } })).toEqual([
      { path: 'body.vi', before: long, after: 'ngắn' },
    ]);
  });

  it('chuỗi rỗng khác null nhưng hiện như trống', () => {
    expect(diffFields({ a: '' }, { a: null })).toEqual([]);
  });
});

describe('auditFieldLabel', () => {
  it('tên trường quen thuộc → nhãn tiếng Việt', () => {
    expect(auditFieldLabel('short_bio.vi')).toBe('Mô tả ngắn');
    expect(auditFieldLabel('booking_form_url')).toBe('Link form đặt lịch');
  });

  it('bản tiếng Anh có hậu tố', () => {
    expect(auditFieldLabel('short_bio.en')).toBe('Mô tả ngắn (tiếng Anh)');
  });

  it('trường lạ giữ nguyên đường dẫn', () => {
    expect(auditFieldLabel('la_qua.vi')).toBe('la_qua.vi');
    expect(auditFieldLabel('toString')).toBe('toString');
  });
});
