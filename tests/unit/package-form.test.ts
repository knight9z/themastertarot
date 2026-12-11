// Form gói (T5.11; PG-14, CMP-56, CMP-59, CMP-60, CMP-62, CMP-66, VAL-14, VAL-20–VAL-22, EX-10,
// EX-11, Q-C05, Q-C11, D-20): giá trị ban đầu, body gửi API (thuần), kiểm tra phía trình duyệt bằng
// schema dùng chung, danh sách kiểm tra đủ nội dung, ghi chú Reader, và form render phía server.
import { describe, expect, it } from 'vitest';
import OfferingChoice from '../../src/components/admin/OfferingChoice';
import PackageForm, { fieldMeta } from '../../src/components/admin/PackageForm';
import { changedTexts, fieldId } from '../../src/components/admin/lib/form-state';
import {
  packageFormSchema,
  packageFormState,
  packageReadiness,
  packageRequestBody,
  packageViewHref,
  shownReaderNames,
  toggleOffering,
  type PackageFormState,
} from '../../src/components/admin/lib/package-form';
import type { PackageCategoryChoice, PackageReaderChoice } from '../../src/shared/admin-views';
import type { PackageRecord } from '../../src/shared/api-types';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';
import { PACKAGE_MISSING_FIELD_ERRORS } from '../../src/shared/readiness';
import { renderComponent } from './helpers/render';

const CATEGORIES: PackageCategoryChoice[] = [
  { id: 'hien-tai', name: 'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai' },
  { id: 'vong-lap-tam-thuc', name: 'Gọi tên vòng lặp tâm thức' },
];

const READERS: PackageReaderChoice[] = [
  { id: 'meo', name: 'Mèo', sub: 'Trung Hoa, Trương Quả Lão', isActive: true },
  { id: 'lan-uyen', name: 'Lan Uyên', sub: 'Hy Lạp, Athena', isActive: true },
  { id: 'jane', name: 'Jane', sub: 'Ai Cập, Isis', isActive: false },
];

function record(patch: Partial<PackageRecord> = {}): PackageRecord {
  return {
    id: 'tarot-basic',
    category_id: 'hien-tai',
    name: { vi: 'Tarot basic' },
    summary: { vi: '1–3 câu hỏi đơn giản và ngắn' },
    description: { vi: 'Giới thiệu **chi tiết**', en: 'Details' },
    method: 'tarot',
    price_vnd: 99000,
    max_questions: 3,
    deliverables: ['audio', 'spread_photo'],
    turnaround_days_min: 3,
    turnaround_days_max: 5,
    follow_up_scope: null,
    offerings: [
      { reader_id: 'meo', display_name: 'Mèo', is_active: true },
      { reader_id: 'jane', display_name: 'Jane', is_active: false },
    ],
    is_active: true,
    sort_order: 1,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    ...patch,
  };
}

describe('packageFormState: giá trị ban đầu', () => {
  it('từ bản ghi: chữ giữ cả hai bản, offering giữ cả dòng đang tắt', () => {
    const state = packageFormState(record(), null);
    expect(state).toMatchObject({
      id: 'tarot-basic',
      category_id: 'hien-tai',
      name: { vi: 'Tarot basic', en: '' },
      summary: { vi: '1–3 câu hỏi đơn giản và ngắn', en: '' },
      follow_up_scope: { vi: '', en: '' },
      method: 'tarot',
      price_vnd: 99000,
      offerings: [
        { reader_id: 'meo', is_active: true },
        { reader_id: 'jane', is_active: false },
      ],
      expected_updated_at: '2026-12-01T00:00:00.000Z',
    });
  });

  it('thêm mới: đang ẩn, 3–5 ngày (Q-A09), chưa chọn phương pháp, nhóm chọn sẵn nếu có', () => {
    expect(packageFormState(null, null)).toMatchObject({
      id: '',
      category_id: '',
      method: '',
      price_vnd: null,
      turnaround_days_min: 3,
      turnaround_days_max: 5,
      deliverables: [],
      offerings: [],
      is_active: false,
    });
    expect(packageFormState(null, 'vong-lap-tam-thuc').category_id).toBe('vong-lap-tam-thuc');
  });
});

describe('toggleOffering, shownReaderNames (VAL-20, EX-10)', () => {
  it('bỏ chọn giữ dòng với is_active = false; chọn Reader mới thêm dòng', () => {
    const state = packageFormState(record(), null);
    expect(toggleOffering(state.offerings, 'meo', false)).toEqual([
      { reader_id: 'meo', is_active: false },
      { reader_id: 'jane', is_active: false },
    ]);
    expect(toggleOffering(state.offerings, 'lan-uyen', true)).toEqual([
      { reader_id: 'meo', is_active: true },
      { reader_id: 'jane', is_active: false },
      { reader_id: 'lan-uyen', is_active: true },
    ]);
  });

  it('chỉ Reader đã chọn mà hồ sơ đang hiện mới hiện ở trang gói, theo thứ tự Reader', () => {
    const offerings = [
      { reader_id: 'jane', is_active: true },
      { reader_id: 'lan-uyen', is_active: true },
      { reader_id: 'meo', is_active: false },
    ];
    expect(shownReaderNames(offerings, READERS)).toEqual(['Lan Uyên']);
  });
});

describe('packageRequestBody', () => {
  it('sửa: body đủ trường như PUT, chữ trống thành null, không gửi id', () => {
    const body = packageRequestBody(packageFormState(record(), null), 'edit');
    expect(body).toEqual({
      category_id: 'hien-tai',
      name: { vi: 'Tarot basic' },
      summary: { vi: '1–3 câu hỏi đơn giản và ngắn' },
      description: { vi: 'Giới thiệu **chi tiết**', en: 'Details' },
      method: 'tarot',
      price_vnd: 99000,
      max_questions: 3,
      deliverables: ['audio', 'spread_photo'],
      turnaround_days_min: 3,
      turnaround_days_max: 5,
      follow_up_scope: null,
      offerings: [
        { reader_id: 'meo', is_active: true },
        { reader_id: 'jane', is_active: false },
      ],
      is_active: true,
      expected_updated_at: '2026-12-01T00:00:00.000Z',
    });
  });

  it('tạo mới: gửi id, không gửi expected_updated_at', () => {
    const body = packageRequestBody({ ...packageFormState(null, null), id: 'goi-moi' }, 'create');
    expect(body).toMatchObject({ id: 'goi-moi' });
    expect(body).not.toHaveProperty('expected_updated_at');
  });
});

describe('packageFormSchema: kiểm tra phía trình duyệt bằng schema dùng chung', () => {
  const errorsOf = (state: PackageFormState, mode: 'create' | 'edit') => {
    const parsed = packageFormSchema(mode).safeParse(state, { reportInput: true });
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error).map((e) => [e.path, e.code]);
  };
  const messagesOf = (state: PackageFormState) => {
    const parsed = packageFormSchema('edit').safeParse(state, { reportInput: true });
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error).map((e) => [e.path, e.message]);
  };
  const base = packageFormState(record(), null);

  it('bản ghi hợp lệ → không lỗi; giá trống (Liên hệ) hợp lệ', () => {
    expect(errorsOf(base, 'edit')).toEqual([]);
    expect(errorsOf({ ...base, price_vnd: null, max_questions: null }, 'edit')).toEqual([]);
  });

  it('tạo mới: thiếu tên, nhóm, phương pháp → required tại đúng path; đường dẫn `new` (D-20)', () => {
    const empty = { ...packageFormState(null, null), id: 'new' };
    expect(errorsOf(empty, 'create')).toEqual([
      ['id', 'invalid_format'],
      ['category_id', 'required'],
      ['name.vi', 'required'],
      ['method', 'required'],
    ]);
  });

  it('giá "99k" hoặc 0 → câu của ô giá; số câu hỏi sai → câu của ô số (VAL-14, VAL-22)', () => {
    expect(messagesOf({ ...base, price_vnd: Number.NaN })).toEqual([
      ['price_vnd', 'Chỉ nhập chữ số, vd. 99.000. Để trống nếu muốn website hiện Liên hệ.'],
    ]);
    expect(messagesOf({ ...base, max_questions: Number.NaN })).toEqual([
      ['max_questions', 'Chỉ nhập chữ số.'],
    ]);
  });

  it('số ngày đầu > cuối, hoặc ô trống → một lỗi chung ở ô ngày đầu (VAL-21)', () => {
    expect(messagesOf({ ...base, turnaround_days_min: 6, turnaround_days_max: 5 })).toEqual([
      ['turnaround_days_min', 'Số ở ô đầu phải nhỏ hơn hoặc bằng số ở ô sau.'],
    ]);
    expect(messagesOf({ ...base, turnaround_days_min: null, turnaround_days_max: null })).toEqual([
      ['turnaround_days_min', 'Nhập số từ 1 trở lên ở cả hai ô.'],
    ]);
  });

  it('mô tả ngắn quá 600 ký tự → too_long tại summary.vi', () => {
    expect(errorsOf({ ...base, summary: { vi: 'a'.repeat(601), en: '' } }, 'edit')).toEqual([
      ['summary.vi', 'too_long'],
    ]);
  });
});

describe('packageViewHref, packageReadiness', () => {
  it('"Xem trên website" → /dich-vu/<id> chỉ khi gói đã lưu và đang hiện', () => {
    expect(packageViewHref(packageFormState(record(), null))).toBe('/dich-vu/tarot-basic');
    expect(packageViewHref(packageFormState(record({ is_active: false }), null))).toBeNull();
  });

  it('mục thiếu khớp packages_active_complete, path khớp lỗi 400 của server', () => {
    const state = { ...packageFormState(record(), null), description: { vi: ' ', en: '' } };
    const items = packageReadiness(state);
    expect(items.map((i) => i.label)).toEqual([
      'Mô tả ngắn',
      'Giới thiệu chi tiết',
      'Ít nhất một kết quả nhận được',
    ]);
    expect(items.filter((i) => !i.ok).map((i) => i.path)).toEqual(['description.vi']);
    expect(items.map((i) => i.path)).toEqual(
      Object.values(PACKAGE_MISSING_FIELD_ERRORS).map((e) => e.path),
    );
  });
});

describe('PackageForm render phía server', () => {
  const props = (patch: Record<string, unknown> = {}) => ({
    initial: record(),
    categories: CATEGORIES,
    readers: READERS,
    mode: 'edit',
    ...patch,
  });

  it('giá 99000 → "Website hiện: 99.000đ"; giá trống → "Liên hệ, kèm link nhắn qua Messenger."', async () => {
    const root = await renderComponent(PackageForm, props());
    expect(root.querySelector(`#${fieldId('price_vnd')}-preview`)?.text).toBe(
      'Website hiện: 99.000đ',
    );
    expect(root.querySelector(`#${fieldId('price_vnd')}`)?.getAttribute('value')).toBe('99.000');

    const contact = await renderComponent(
      PackageForm,
      props({ initial: record({ price_vnd: null }) }),
    );
    expect(contact.querySelector(`#${fieldId('price_vnd')}-preview`)?.text).toBe(
      'Website hiện: Liên hệ, kèm link nhắn qua Messenger.',
    );
  });

  it('số câu hỏi và thời gian nhận kết quả xem trước bằng câu của trang gói', async () => {
    const root = await renderComponent(PackageForm, props());
    expect(root.querySelector(`#${fieldId('max_questions')}-preview`)?.text).toBe(
      'Website hiện: Tối đa 3 câu hỏi',
    );
    expect(root.querySelector(`#${fieldId('turnaround_days_min')}-range-preview`)?.text).toBe(
      'Website hiện: 3–5 ngày kể từ ngày hoàn thành thanh toán',
    );
  });

  it('không chọn Reader nào đang hiện → ghi chú "Sắp ra mắt", không có nút Đặt lịch (EX-10)', async () => {
    const root = await renderComponent(PackageForm, props({ initial: record({ offerings: [] }) }));
    const note = root.querySelector('.reader-note');
    expect(note?.getAttribute('data-tone')).toBe('warn');
    expect(note?.text).toContain('Trang gói sẽ ghi Sắp ra mắt và không có nút Đặt lịch');
    expect(note?.querySelector('a')?.getAttribute('href')).toBe(`#${fieldId('offerings')}`);
  });

  it('chưa có hồ sơ Reader nào: link "Chọn Reader" và lỗi offerings có chỗ đến (khối trống nhận focus)', async () => {
    const root = await renderComponent(
      PackageForm,
      props({ initial: record({ offerings: [] }), readers: [] }),
    );
    const href = root.querySelector('.reader-note a')?.getAttribute('href');
    expect(href).toBe(`#${fieldId('offerings')}`);
    const target = root.querySelector(`[id="${fieldId('offerings')}"]`);
    expect(target?.getAttribute('tabindex')).toBe('-1');
    expect(target?.querySelector('.list-empty')?.text).toBe(
      'Chưa có hồ sơ Reader nào. Thêm Reader ở mục Reader trước.',
    );

    const withError = await renderComponent(OfferingChoice, {
      readers: [],
      offerings: [],
      onChange: () => {},
      error: 'Lỗi thử',
    });
    const errId = `${fieldId('offerings')}-err`;
    expect(withError.querySelector(`#${errId}`)?.text).toBe('Lỗi thử');
    expect(
      withError.querySelector(`#${fieldId('offerings')}`)?.getAttribute('aria-describedby'),
    ).toBe(errId);
  });

  it('409: giá trong danh sách sao chép hiện dạng "120.000đ" như ô giá', () => {
    const draft = { ...packageFormState(record(), null), price_vnd: 120000 };
    expect(changedTexts(draft, packageFormState(record(), null), fieldMeta())).toEqual([
      { label: 'Giá', text: '120.000đ' },
    ]);
  });

  it('có Reader đang hiện → "Reader nhận gói, hiện ở trang gói: Mèo."', async () => {
    const root = await renderComponent(PackageForm, props());
    const note = root.querySelector('.reader-note');
    expect(note?.hasAttribute('data-tone')).toBe(false);
    expect(note?.text).toBe('Reader nhận gói, hiện ở trang gói: Mèo.');
  });

  it('phương pháp: bốn lựa chọn, không có Kinh Dịch (Q-C11)', async () => {
    const root = await renderComponent(PackageForm, props());
    const options = root.querySelectorAll(`#${fieldId('method')} option`);
    expect(options.map((o) => [o.getAttribute('value'), o.text])).toEqual([
      ['', 'Chọn phương pháp'],
      ['tarot', 'Tarot'],
      ['astrology', 'Chiêm tinh, bản đồ sao'],
      ['mixed', 'Kết hợp nhiều phương pháp'],
      ['other', 'Khác'],
    ]);
    expect(options.some((o) => o.text.includes('Kinh Dịch'))).toBe(false);
  });

  it('kết quả nhận được: nhãn trùng trang gói công khai; Reader nhận gói theo thứ tự, hồ sơ ẩn có cảnh báo', async () => {
    const root = await renderComponent(PackageForm, props());
    const deliverables = root.querySelectorAll(`#${fieldId('deliverables')} .choice-text > span`);
    expect(deliverables.map((s) => s.text)).toEqual([
      'File ghi âm MP3',
      'Tài liệu PDF',
      'Ảnh trải bài',
      'Bản tổng kết',
      'Bài thực hành thiền',
    ]);
    const readers = root.querySelectorAll(`#${fieldId('offerings')} .choice`);
    expect(readers.map((r) => r.querySelector('.choice-text > span')?.text)).toEqual([
      'Mèo',
      'Lan Uyên',
      'Jane',
    ]);
    expect(readers.map((r) => r.querySelector('input')?.hasAttribute('checked'))).toEqual([
      true,
      false,
      false,
    ]);
    expect(readers[2]?.querySelector('small.warn')?.text).toBe(
      'Hồ sơ đang ẩn nên chưa hiện ở trang gói',
    );
  });

  it('nhóm dịch vụ: gợi ý có link Danh mục nằm trong aria-describedby của select', async () => {
    const root = await renderComponent(PackageForm, props());
    const select = root.querySelector(`#${fieldId('category_id')}`);
    const hintId = `${fieldId('category_id')}-hint`;
    expect(select?.getAttribute('aria-describedby')?.split(' ')).toContain(hintId);
    expect(root.querySelector(`#${hintId} a.link`)?.getAttribute('href')).toBe(
      '/admin/catalog#nhom-dich-vu',
    );
  });

  it.each(Object.values(PACKAGE_MISSING_FIELD_ERRORS).map((e) => e.path))(
    'path lỗi thiếu trường %s gắn đúng một ô',
    async (path) => {
      const root = await renderComponent(PackageForm, props());
      expect(root.querySelectorAll(`[id="${fieldId(path)}"]`)).toHaveLength(1);
    },
  );

  it('thêm mới: ô "Đường dẫn trang gói" tiền tố /dich-vu/, nhóm chọn sẵn, nút "Tạo gói", không có Xoá', async () => {
    const root = await renderComponent(
      PackageForm,
      props({ initial: null, mode: 'create', defaultCategoryId: 'vong-lap-tam-thuc' }),
    );
    expect(root.querySelector(`label[for="${fieldId('id')}"]`)?.text).toContain(
      'Đường dẫn trang gói',
    );
    expect(root.querySelector('.prefix')?.text).toBe('/dich-vu/');
    const selected = root.querySelectorAll(`#${fieldId('category_id')} option[selected]`);
    expect(selected.map((o) => o.getAttribute('value'))).toEqual(['vong-lap-tam-thuc']);
    expect(root.querySelector('#form-save')?.text).toBe('Tạo gói');
    expect(root.querySelector('#delete-panel')).toBeNull();
  });

  it('sửa: không có ô đường dẫn; khối Xoá tắt khi gói đang hiện', async () => {
    const root = await renderComponent(PackageForm, props());
    expect(root.querySelector(`#${fieldId('id')}`)).toBeNull();
    const del = root.querySelector('#delete-panel');
    expect(del?.text).toContain('Xoá gói Tarot basic');
    expect(del?.querySelector('button')?.hasAttribute('disabled')).toBe(true);
  });
});
