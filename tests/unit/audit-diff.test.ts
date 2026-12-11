// So sánh ảnh chụp before/after của nhật ký thay đổi (T5.18, CMP-79): chỉ trường đổi, mảng so cả
// giá trị, giá trị thành chữ đọc được và ổn định, nhãn trường dễ hiểu.
import { describe, expect, it } from 'vitest';
import {
  auditFieldLabel,
  auditRefIds,
  auditValueText,
  diffFields,
  type AuditRefs,
} from '../../src/shared/audit-diff';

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

const REFS: AuditRefs = {
  reader: new Map([
    ['meo', 'Mèo'],
    ['jane', 'Jane'],
  ]),
  tool: new Map([['rider', 'Tarot Rider']]),
  lineage: new Map([['greek', 'Hy Lạp']]),
  category: new Map([['tarot', 'Tarot']]),
  media: new Map([
    ['m1', 'jane-dai-dien.webp'],
    ['m2', 'bo-bai.jpg'],
  ]),
};

describe('auditRefIds', () => {
  it('gom id từ trường id, mảng id và offerings[].reader_id của mọi ảnh chụp', () => {
    const ids = auditRefIds([
      { lineage_id: 'greek', tool_ids: ['rider'], thumbnail_id: 'm1', deck_photo_ids: ['m2'] },
      { category_id: 'tarot', offerings: [{ reader_id: 'meo', is_active: true }] },
      { photo_ids: ['m3'], infographic_ids: [], connection_audio_id: null },
      null,
    ]);
    expect(ids.lineage).toEqual(new Set(['greek']));
    expect(ids.tool).toEqual(new Set(['rider']));
    expect(ids.category).toEqual(new Set(['tarot']));
    expect(ids.reader).toEqual(new Set(['meo']));
    expect(ids.media).toEqual(new Set(['m1', 'm2', 'm3']));
  });
});

describe('auditValueText', () => {
  const text = (type: Parameters<typeof auditValueText>[0], path: string, value: unknown) =>
    auditValueText(type, REFS, path, value);

  it('offerings: tên Reader mỗi dòng, Reader đang tắt có ghi chú, Reader đã xoá có id', () => {
    expect(
      text('package', 'offerings', [
        { reader_id: 'meo', is_active: true },
        { reader_id: 'jane', is_active: false },
        { reader_id: 'da-xoa', is_active: true },
      ]),
    ).toBe('Mèo\nJane (đang tắt)\nda-xoa (đã xoá)');
  });

  it('package_offerings (ảnh chụp khi xoá Reader): id gói mỗi dòng, offering đang tắt có ghi chú', () => {
    expect(auditFieldLabel('package_offerings')).toBe('Gói đang nhận');
    expect(
      text('reader', 'package_offerings', [
        { package_id: 'tarot-basic', is_active: true },
        { package_id: 'ban-do-sao-co-ban', is_active: false },
      ]),
    ).toBe('tarot-basic\nban-do-sao-co-ban (đang tắt)');
  });

  it('id media → tên file; media đã xoá → id kèm "(đã xoá)"', () => {
    expect(text('reader', 'thumbnail_id', 'm1')).toBe('jane-dai-dien.webp');
    expect(text('reader', 'deck_photo_ids', ['m2', 'm9'])).toBe('bo-bai.jpg\nm9 (đã xoá)');
    expect(text('tool', 'photo_ids', ['m1'])).toBe('jane-dai-dien.webp');
  });

  it('dòng chảy, nhóm dịch vụ, công cụ → tên', () => {
    expect(text('reader', 'lineage_id', 'greek')).toBe('Hy Lạp');
    expect(text('package', 'category_id', 'tarot')).toBe('Tarot');
    expect(text('reader', 'tool_ids', ['rider', 'cu'])).toBe('Tarot Rider\ncu (đã xoá)');
  });

  it('giá, dung lượng, bật/tắt', () => {
    expect(text('package', 'price_vnd', 99000)).toBe('99.000đ');
    expect(text('media', 'size_bytes', 235520)).toBe('230 KB');
    expect(text('reader', 'is_active', true)).toBe('Đang bật');
    expect(text('blessing', 'is_active', false)).toBe('Đang tắt');
  });

  it('enum → nhãn có sẵn; giá trị lạ giữ nguyên', () => {
    expect(text('package', 'deliverables', ['audio', 'pdf', 'la'])).toBe(
      'File ghi âm MP3\nTài liệu PDF\nla',
    );
    expect(text('package', 'method', 'mixed')).toBe('Kết hợp nhiều phương pháp');
    expect(text('draw_guide', 'method', 'i_ching')).toBe('Kinh Dịch');
    expect(text('tool', 'type', 'oracle_deck')).toBe('Bộ bài Oracle');
    expect(text('media', 'kind', 'audio')).toBe('Audio');
    expect(text('site_content', 'key', 'mission')).toBe('Mục đích phục vụ');
    expect(text('package', 'method', 'la')).toBe('la');
  });

  it('LocText và trường khác giữ nguyên chữ', () => {
    expect(text('reader', 'short_bio.vi', 'Mô tả')).toBe('Mô tả');
    expect(text('reader', 'specialties.vi', ['A', 'B'])).toBe('A\nB');
    expect(text('reader', 'display_name', 'Mèo')).toBe('Mèo');
  });

  it('diffFields dùng formatter: so trên giá trị gốc, hiện chữ đọc được', () => {
    const format = (path: string, value: unknown) => auditValueText('package', REFS, path, value);
    expect(
      diffFields(
        { price_vnd: 99000, offerings: [{ reader_id: 'meo', is_active: true }] },
        { price_vnd: 120000, offerings: [{ reader_id: 'meo', is_active: true }] },
        format,
      ),
    ).toEqual([{ path: 'price_vnd', before: '99.000đ', after: '120.000đ' }]);
  });
});
