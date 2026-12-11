// Bộ form và danh sách quản trị dùng chung (T5.8): render tĩnh (Astro container) cho cấu trúc và
// trợ năng; DOM giả (helpers/fake-dom) cho luồng lưu của useEntityForm + EntityForm và focus.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { h, render, type ComponentChildren } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import ActiveToggle from '../../src/components/admin/ActiveToggle';
import AdminEmptyState from '../../src/components/admin/AdminEmptyState';
import ChoiceList from '../../src/components/admin/ChoiceList';
import ConfirmDialog from '../../src/components/admin/ConfirmDialog';
import DangerZone from '../../src/components/admin/DangerZone';
import EnglishFieldDisclosure from '../../src/components/admin/EnglishFieldDisclosure';
import EntityForm from '../../src/components/admin/EntityForm';
import { ConflictNotice } from '../../src/components/admin/FormNotice';
import ListEditor from '../../src/components/admin/ListEditor';
import LoadMore from '../../src/components/admin/LoadMore';
import MoneyField from '../../src/components/admin/MoneyField';
import NumberField, { parseWholeNumber } from '../../src/components/admin/NumberField';
import RangeField, { rangeError } from '../../src/components/admin/RangeField';
import ReadinessChecklist from '../../src/components/admin/ReadinessChecklist';
import SaveBar from '../../src/components/admin/SaveBar';
import SegmentedFilter from '../../src/components/admin/SegmentedFilter';
import SelectField from '../../src/components/admin/SelectField';
import { FormSkeleton, ListSkeleton } from '../../src/components/admin/Skeleton';
import TextField from '../../src/components/admin/TextField';
import UrlField from '../../src/components/admin/UrlField';
import type { ApiResult } from '../../src/components/admin/lib/api';
import {
  actionForFailure,
  fieldErrorFor,
  formReducer,
  initialFormState,
  type FieldMeta,
  type FormAction,
  type FormState,
} from '../../src/components/admin/lib/form-state';
import { useEntityForm, type EntityFormApi } from '../../src/components/admin/lib/use-entity-form';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

afterEach(() => {
  vi.unstubAllGlobals();
});

type Bio = { display_name: string; short_bio: { vi: string } };
const INITIAL: Bio = { display_name: 'Mèo', short_bio: { vi: 'Cũ' } };
const FIELDS: FieldMeta[] = [
  { path: 'display_name', label: 'Tên hiển thị', copy: true },
  { path: 'short_bio.vi', label: 'Mô tả ngắn', copy: true },
];

/** EntityFormApi tĩnh từ một chuỗi action (cho render tĩnh, không chạy hook). */
function staticForm(...actions: FormAction<Bio>[]): EntityFormApi<Bio> {
  const state = actions.reduce<FormState<Bio>>(formReducer, initialFormState(INITIAL));
  return {
    state,
    set: () => {},
    update: () => {},
    fieldError: (path) => fieldErrorFor(state.errors, path),
    submit: async () => {},
    reloadLatest: () => {},
    fail: () => {},
    leave: () => {},
  };
}

/** Form hồ sơ rút gọn dùng trong test: hai ô chữ trong EntityForm. */
function bioForm(form: EntityFormApi<Bio>, extra: { viewHref?: string | null } = {}) {
  return h(
    EntityForm<Bio>,
    { form, fields: FIELDS, viewHref: extra.viewHref ?? null },
    h(TextField, {
      path: 'display_name',
      label: 'Tên hiển thị',
      value: form.state.value.display_name,
      onInput: (v: string) => form.set('display_name', v),
      error: form.fieldError('display_name'),
      maxLength: 80,
    }),
    h(TextField, {
      path: 'short_bio.vi',
      label: 'Mô tả ngắn',
      value: form.state.value.short_bio.vi,
      onInput: (v: string) => form.set('short_bio.vi', v),
      error: form.fieldError('short_bio.vi'),
      rows: 4,
      maxLength: 600,
    }),
  );
}

async function renderStatic(node: () => ComponentChildren) {
  return renderComponent(() => node(), {});
}

const EDIT: FormAction<Bio> = { type: 'edit', value: { ...INITIAL, short_bio: { vi: 'Mới' } } };

describe('TextField (CMP-57)', () => {
  it('nhãn for, gợi ý ghi giới hạn, bộ đếm aria-hidden; lỗi → aria-invalid và aria-describedby', async () => {
    const root = await renderComponent(TextField, {
      path: 'short_bio.vi',
      label: 'Mô tả ngắn',
      value: 'abc',
      onInput: () => {},
      hint: 'Hai đến ba câu là vừa.',
      maxLength: 600,
      rows: 4,
      error: 'Không được để trống.',
    });
    const area = root.querySelector('textarea');
    expect(area?.id).toBe('f-short_bio-vi');
    expect(root.querySelector('label')?.getAttribute('for')).toBe('f-short_bio-vi');
    expect(area?.getAttribute('aria-invalid')).toBe('true');
    expect(area?.getAttribute('aria-describedby')).toBe('f-short_bio-vi-err f-short_bio-vi-hint');
    expect(area?.hasAttribute('maxlength')).toBe(false);
    expect(root.querySelector('#f-short_bio-vi-err')?.text).toContain('Không được để trống.');
    expect(root.querySelector('#f-short_bio-vi-hint')?.text).toBe(
      'Hai đến ba câu là vừa. Tối đa 600 ký tự.',
    );
    const counter = root.querySelector('.counter');
    expect(counter?.getAttribute('aria-hidden')).toBe('true');
    expect(counter?.text).toBe('3/600');
  });

  it('không lỗi → không aria-invalid; quá giới hạn → bộ đếm .is-over; tiền tố đường dẫn', async () => {
    const root = await renderComponent(TextField, {
      path: 'id',
      label: 'Đường dẫn hồ sơ',
      value: 'x'.repeat(81),
      onInput: () => {},
      maxLength: 80,
      prefix: '#reader-',
      code: true,
    });
    const input = root.querySelector('input');
    expect(input?.hasAttribute('aria-invalid')).toBe(false);
    expect(root.querySelector('.prefix-input .prefix')?.text).toBe('#reader-');
    expect(root.querySelector('.counter')?.classList.contains('is-over')).toBe(true);
    expect(input?.getAttribute('autocapitalize')).toBe('off');
  });

  it('trường không bắt buộc có dấu "(không bắt buộc)"', async () => {
    const root = await renderComponent(TextField, {
      path: 'author',
      label: 'Người viết',
      value: '',
      onInput: () => {},
      optional: true,
    });
    expect(root.querySelector('label .opt')?.text).toBe('(không bắt buộc)');
  });
});

describe('Lỗi fields của server gắn vào trường theo path (CMP-84 lỗi dữ liệu)', () => {
  it('400 VALIDATION_FAILED → lỗi dưới ô short_bio.vi và tóm tắt đầu form có link tới ô', async () => {
    const serverFailure: ApiResult<Bio> = {
      ok: false,
      kind: 'validation',
      requestId: 'r',
      error: {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Dữ liệu chưa hợp lệ.',
          fields: [{ path: 'short_bio.vi', code: 'required', message: 'Không được để trống.' }],
        },
      },
    };
    if (serverFailure.ok) throw new Error('phải lỗi');
    const form = staticForm(EDIT, { type: 'save' }, actionForFailure(serverFailure));
    const root = await renderStatic(() => bioForm(form));

    const area = root.querySelector('#f-short_bio-vi');
    expect(area?.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('#f-short_bio-vi-err')?.text).toContain('Không được để trống.');
    expect(root.querySelector('#f-display_name')?.hasAttribute('aria-invalid')).toBe(false);

    const notice = root.querySelector('.notices .notice--error');
    expect(notice?.getAttribute('role')).toBe('alert');
    expect(notice?.querySelector('.notice-title')?.text).toBe('Chưa lưu được. Có 1 chỗ cần sửa:');
    const link = notice?.querySelector('ul.errors a');
    expect(link?.getAttribute('href')).toBe('#f-short_bio-vi');
    expect(link?.text).toBe('Mô tả ngắn');
    expect(notice?.querySelector('ul.errors li')?.text).toBe('Mô tả ngắn: Không được để trống.');
    expect(root.querySelector('.save-status')?.text).toBe('Có 1 chỗ cần sửa');
  });

  it('lỗi trong một dòng của danh sách (specialties.vi.2) → link tới trường cha đã khai báo', async () => {
    const form = staticForm(EDIT, {
      type: 'invalid',
      errors: [{ path: 'specialties.vi.2', code: 'too_long', message: 'Tối đa 120 ký tự.' }],
    });
    const root = await renderStatic(() =>
      h(EntityForm<Bio>, {
        form,
        fields: [{ path: 'specialties.vi', label: 'Sở trường' }],
        children: null,
      }),
    );
    const link = root.querySelector('ul.errors a');
    expect(link?.getAttribute('href')).toBe('#f-specialties-vi-2');
    expect(link?.text).toBe('Sở trường');
  });

  it('lỗi không gắn trường (413) → một thông báo chung, không có danh sách', async () => {
    const form = staticForm(EDIT, {
      type: 'invalid',
      errors: [],
      message: 'Dữ liệu gửi lên quá lớn.',
    });
    const root = await renderStatic(() => bioForm(form));
    const notice = root.querySelector('.notices .notice--error');
    expect(notice?.querySelector('.notice-title')?.text).toBe('Chưa lưu được');
    expect(notice?.text).toContain('Dữ liệu gửi lên quá lớn.');
    expect(notice?.querySelector('ul.errors')).toBeNull();
  });
});

describe('EntityForm: trạng thái lưu (CMP-56, CMP-67, CMP-84)', () => {
  it('chưa sửa: Lưu tắt, "Chưa có thay đổi", không có thông báo; khối trường trong fieldset', async () => {
    const root = await renderStatic(() => bioForm(staticForm()));
    const button = root.querySelector('.savebar button');
    expect(button?.getAttribute('type')).toBe('submit');
    // Khoá bằng aria-disabled, không disabled thật: nút giữ được focus; lý do là dòng trạng thái.
    expect(button?.hasAttribute('disabled')).toBe(false);
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(button?.getAttribute('aria-describedby')).toBe(
      root.querySelector('.save-status')?.getAttribute('id'),
    );
    expect(button?.text).toBe('Lưu');
    expect(root.querySelector('.save-status')?.getAttribute('role')).toBe('status');
    expect(root.querySelector('.save-status')?.text).toBe('Chưa có thay đổi');
    expect(root.querySelector('.notices')?.childNodes).toHaveLength(0);
    expect(root.querySelector('fieldset#form-body.stack-panels')).not.toBeNull();
  });

  it('có thay đổi: Lưu bật, chấm vàng (data-tone="dirty")', async () => {
    const root = await renderStatic(() => bioForm(staticForm(EDIT)));
    expect(root.querySelector('.savebar button')?.hasAttribute('disabled')).toBe(false);
    expect(root.querySelector('.savebar button')?.hasAttribute('aria-disabled')).toBe(false);
    expect(root.querySelector('.save-status')?.getAttribute('data-tone')).toBe('dirty');
  });

  it('đang lưu: fieldset tắt, nút aria-busy "Đang lưu"', async () => {
    const root = await renderStatic(() => bioForm(staticForm(EDIT, { type: 'save' })));
    expect(root.querySelector('fieldset#form-body')?.hasAttribute('disabled')).toBe(true);
    const button = root.querySelector('.savebar button');
    expect(button?.getAttribute('aria-busy')).toBe('true');
    expect(button?.text).toBe('Đang lưu');
  });

  it('đã lưu: thông báo xanh không lấy focus + Xem trên website (tab mới)', async () => {
    const form = staticForm(
      EDIT,
      { type: 'save' },
      { type: 'hydrate', value: INITIAL, savedAt: 0 },
    );
    const root = await renderStatic(() => bioForm(form, { viewHref: '/ve-chung-toi#reader-meo' }));
    const notice = root.querySelector('.notices .notice--success');
    expect(notice?.querySelector('.notice-title')?.text).toBe('Đã lưu. Nội dung đã lên website.');
    expect(notice?.hasAttribute('tabindex')).toBe(false);
    const view = notice?.querySelector('a');
    expect(view?.getAttribute('href')).toBe('/ve-chung-toi#reader-meo');
    expect(view?.getAttribute('target')).toBe('_blank');
    expect(root.querySelector('.save-status')?.getAttribute('data-tone')).toBe('ok');
    expect(root.querySelector('.save-link')?.getAttribute('href')).toBe('/ve-chung-toi#reader-meo');
  });

  it('409 STALE_WRITE: thông báo vàng giữ phần đã sửa ở ô chỉ đọc, Lưu khoá (Review Focus 1)', async () => {
    const form = staticForm(EDIT, { type: 'save' }, { type: 'stale' });
    const root = await renderStatic(() => bioForm(form));
    const notice = root.querySelector('.notices .notice--warn');
    expect(notice?.getAttribute('tabindex')).toBe('-1');
    expect(notice?.querySelector('.notice-title')?.text).toBe(
      'Nội dung này vừa được lưu ở nơi khác',
    );
    expect(notice?.text).toContain('chính bạn ở tab khác');
    const items = notice?.querySelectorAll('.copy-box .copy-item') ?? [];
    expect(items).toHaveLength(1);
    expect(items[0]?.querySelector('label')?.text).toBe('Mô tả ngắn');
    const copy = items[0]?.querySelector('textarea');
    expect(copy?.hasAttribute('readonly')).toBe(true);
    expect(copy?.text).toBe('Mới');
    // Vùng báo "chưa sao chép được" gắn sẵn, trống tới khi cần (vùng trực tiếp phải có trước chữ).
    expect(notice?.querySelector('[role="status"]')?.text).toBe('');
    const actions = notice?.querySelectorAll('.notice-actions button').map((b) => b.text.trim());
    expect(actions).toEqual(['Tải lại bản mới nhất', 'Sao chép phần đã sửa']);
    expect(root.querySelector('.savebar button')?.hasAttribute('disabled')).toBe(false);
    expect(root.querySelector('.savebar button')?.getAttribute('aria-disabled')).toBe('true');
    expect(root.querySelector('.save-status')?.text).toBe('Chưa lưu: có bản mới hơn');
  });

  it('lỗi máy chủ: mã X-Request-Id và nút Lưu lại; mất mạng: nội dung vẫn giữ', async () => {
    const server = await renderStatic(() =>
      bioForm(
        staticForm(
          EDIT,
          { type: 'save' },
          { type: 'failed', reason: 'server', requestId: 'req-7f3a9c2e' },
        ),
      ),
    );
    const notice = server.querySelector('.notices .notice--error');
    expect(notice?.querySelector('.notice-title')?.text).toBe('Chưa lưu được do lỗi hệ thống');
    expect(notice?.querySelector('strong')?.text).toBe('req-7f3a9c2e');
    expect(notice?.querySelector('.notice-actions button')?.text).toBe('Lưu lại');
    expect(server.querySelector('.savebar button')?.hasAttribute('disabled')).toBe(false);
    expect(server.querySelector('.savebar button')?.hasAttribute('aria-disabled')).toBe(false);

    const network = await renderStatic(() =>
      bioForm(
        staticForm(EDIT, { type: 'save' }, { type: 'failed', reason: 'network', requestId: null }),
      ),
    );
    expect(network.querySelector('.notice-title')?.text).toBe('Chưa lưu được vì mất kết nối mạng');
    expect(network.querySelector('#f-short_bio-vi')?.text).toBe('Mới');
  });

  it('hết phiên: Đăng nhập lại ở tab mới; không tìm thấy: link quay về, Lưu khoá', async () => {
    const session = await renderStatic(() =>
      bioForm(
        staticForm(EDIT, { type: 'save' }, { type: 'failed', reason: 'session', requestId: null }),
      ),
    );
    const login = session.querySelector('.notice-actions a');
    expect(login?.getAttribute('href')).toBe('/admin');
    expect(login?.getAttribute('target')).toBe('_blank');

    const gone = await renderStatic(() =>
      h(EntityForm<Bio>, {
        form: staticForm(
          EDIT,
          { type: 'save' },
          { type: 'failed', reason: 'not_found', requestId: null },
        ),
        fields: FIELDS,
        back: { href: '/admin/readers', label: 'Về danh sách Reader' },
        children: null,
      }),
    );
    expect(gone.querySelector('.notice-title')?.text).toBe('Không tìm thấy mục này');
    expect(gone.querySelector('.notice-actions a')?.getAttribute('href')).toBe('/admin/readers');
    expect(gone.querySelector('.savebar button')?.hasAttribute('disabled')).toBe(false);
    expect(gone.querySelector('.savebar button')?.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('SaveBar (CMP-67) ngoài form: chế độ Lưu thứ tự', () => {
  it('onSave → nút type=button với nhãn riêng', async () => {
    const root = await renderComponent(SaveBar, {
      tone: 'dirty',
      text: 'Có thay đổi chưa lưu',
      label: 'Lưu thứ tự',
      onSave: () => {},
    });
    const button = root.querySelector('button');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.text).toBe('Lưu thứ tự');
    expect(button?.classList.contains('btn-gold')).toBe(true);
  });
});

describe('ConflictNotice (CMP-84)', () => {
  it('không có trường chữ nào đổi → câu hướng dẫn làm lại, không có nút sao chép', async () => {
    const root = await renderComponent(ConflictNotice, { items: [], onReload: () => {} });
    expect(root.querySelector('.copy-box .hint')?.text).toContain('Sau khi tải lại');
    expect(root.querySelectorAll('.notice-actions button')).toHaveLength(1);
  });
});

describe('MoneyField, NumberField (CMP-59)', () => {
  it('parseWholeNumber: chỉ chữ số, dưới min là lỗi', () => {
    expect(parseWholeNumber('3', 1)).toEqual({ value: 3, invalid: false });
    expect(parseWholeNumber('', 1)).toEqual({ value: null, invalid: false });
    expect(parseWholeNumber('0', 1)).toEqual({ value: null, invalid: true });
    expect(parseWholeNumber('3 câu', 1)).toEqual({ value: null, invalid: true });
  });

  it('MoneyField: ô chữ inputmode numeric, đơn vị đ aria-hidden, xem trước bằng formatVnd', async () => {
    const root = await renderComponent(MoneyField, {
      path: 'price_vnd',
      label: 'Giá',
      value: 99000,
      onChange: () => {},
    });
    const input = root.querySelector('input');
    expect(input?.getAttribute('type')).toBe('text');
    expect(input?.getAttribute('inputmode')).toBe('numeric');
    expect(input?.getAttribute('value')).toBe('99.000');
    expect(root.querySelector('.prefix--end')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.prefix--end')?.text).toBe('đ');
    const preview = root.querySelector('.preview');
    expect(preview?.text).toBe('Website hiện: 99.000đ');
    expect(input?.getAttribute('aria-describedby')).toContain(preview?.id ?? '-');
  });

  it('MoneyField trống: không có xem trước trừ khi truyền emptyPreview', async () => {
    const root = await renderComponent(MoneyField, {
      path: 'price_vnd',
      label: 'Giá',
      value: null,
      onChange: () => {},
    });
    expect(root.querySelector('input')?.getAttribute('value')).toBe('');
    expect(root.querySelector('.preview')).toBeNull();
  });

  it('NumberField có đơn vị riêng ("câu hỏi") và xem trước do màn hình truyền', async () => {
    const root = await renderComponent(NumberField, {
      path: 'max_questions',
      label: 'Số câu hỏi tối đa',
      value: 3,
      onChange: () => {},
      unit: 'câu hỏi',
      preview: (v: number | null) => (v === null ? null : `Tối đa ${v} câu hỏi`),
      optional: true,
    });
    expect(root.querySelector('.prefix--end')?.text).toBe('câu hỏi');
    expect(root.querySelector('.preview')?.text).toBe('Website hiện: Tối đa 3 câu hỏi');
  });
});

describe('RangeField (CMP-60)', () => {
  it('rangeError: trống hoặc < 1, đầu lớn hơn sau → lỗi chung; hợp lệ → null', () => {
    expect(rangeError(3, 5)).toBeNull();
    expect(rangeError(4, 4)).toBeNull();
    expect(rangeError(null, 5)).toBe('Nhập số từ 1 trở lên ở cả hai ô.');
    expect(rangeError(0, 5)).toBe('Nhập số từ 1 trở lên ở cả hai ô.');
    expect(rangeError(Number.NaN, 5)).toBe('Nhập số từ 1 trở lên ở cả hai ô.');
    expect(rangeError(6, 5)).toBe('Số ở ô đầu phải nhỏ hơn hoặc bằng số ở ô sau.');
  });

  it('fieldset có legend, hai ô có id theo path, lỗi → cả hai ô aria-invalid', async () => {
    const root = await renderComponent(RangeField, {
      legend: 'Thời gian nhận kết quả',
      minPath: 'turnaround_days_min',
      maxPath: 'turnaround_days_max',
      min: 6,
      max: 5,
      onChange: () => {},
      unit: 'ngày',
    });
    expect(root.querySelector('fieldset legend')?.text).toBe('Thời gian nhận kết quả');
    const inputs = root.querySelectorAll('input');
    expect(inputs.map((i) => i.id)).toEqual(['f-turnaround_days_min', 'f-turnaround_days_max']);
    expect(inputs.every((i) => i.getAttribute('aria-invalid') === 'true')).toBe(true);
    expect(root.querySelector('.field-error')?.text).toContain('nhỏ hơn hoặc bằng');
    expect(root.querySelector('.preview')).toBeNull();
  });
});

describe('UrlField (CMP-61)', () => {
  it('trống mà bắt buộc → Mở thử tắt; nút có chữ ẩn nêu link và tab mới', async () => {
    const root = await renderComponent(UrlField, {
      path: 'booking_form_url',
      label: 'Link Google Form chung',
      value: '',
      onInput: () => {},
      required: true,
    });
    const input = root.querySelector('input');
    expect(input?.getAttribute('type')).toBe('url');
    const button = root.querySelector('.url-row button');
    expect(button?.hasAttribute('disabled')).toBe(true);
    expect(button?.querySelector('.sr-only')?.text.trim()).toBe(
      'Link Google Form chung (mở ở tab mới)',
    );
  });

  it('link hợp lệ → Mở thử bật; lỗi từ server hiện dưới ô', async () => {
    const root = await renderComponent(UrlField, {
      path: 'fanpage_url',
      label: 'Link fanpage',
      value: 'https://facebook.com/x',
      onInput: () => {},
      required: false,
      error: 'Định dạng chưa đúng.',
    });
    expect(root.querySelector('.url-row button')?.hasAttribute('disabled')).toBe(false);
    expect(root.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('.field-error')?.text).toContain('Định dạng chưa đúng.');
  });
});

describe('SelectField, ChoiceList, EnglishFieldDisclosure (CMP-58, CMP-62, CMP-63)', () => {
  it('SelectField: dòng chọn trống làm placeholder, giá trị đang chọn, chevron, lỗi', async () => {
    const root = await renderComponent(SelectField, {
      path: 'lineage_id',
      label: 'Dòng chảy',
      value: 'hy-lap',
      onChange: () => {},
      placeholder: 'Chọn dòng chảy',
      options: [
        { value: 'hy-lap', label: 'Hy Lạp' },
        { value: 'ai-cap', label: 'Ai Cập' },
      ],
      error: 'Hãy chọn một dòng chảy.',
    });
    const select = root.querySelector('select');
    expect(select?.id).toBe('f-lineage_id');
    expect(select?.getAttribute('aria-invalid')).toBe('true');
    const options = root.querySelectorAll('option');
    expect(options.map((o) => o.getAttribute('value'))).toEqual(['', 'hy-lap', 'ai-cap']);
    expect(root.querySelector('option[selected]')?.getAttribute('value')).toBe('hy-lap');
  });

  it('ChoiceList checkbox: hàng label.choice, mục đã chọn checked, dòng phụ small', async () => {
    const root = await renderComponent(ChoiceList, {
      path: 'tool_ids',
      legend: 'Công cụ',
      type: 'checkbox',
      options: [
        { value: 'buddha', label: 'Bộ Buddha', sub: '3 ảnh bộ bài' },
        { value: 'isis', label: 'Isis Oracle', sub: '2 ảnh bộ bài' },
      ],
      selected: ['isis'],
      onChange: () => {},
    });
    expect(root.querySelector('fieldset#f-tool_ids legend')?.text).toBe('Công cụ');
    const inputs = root.querySelectorAll('.choice-list label.choice input');
    expect(inputs.map((i) => i.getAttribute('type'))).toEqual(['checkbox', 'checkbox']);
    expect(inputs.map((i) => i.hasAttribute('checked'))).toEqual([false, true]);
    expect(root.querySelector('.choice small')?.text).toBe('3 ảnh bộ bài');
  });

  it('EnglishFieldDisclosure: details.en-more đóng mặc định, mở khi open', async () => {
    const closed = await renderComponent(EnglishFieldDisclosure, {});
    expect(closed.querySelector('details.en-more')?.hasAttribute('open')).toBe(false);
    expect(closed.querySelector('summary')?.text).toContain('Thêm bản tiếng Anh');
    expect(closed.querySelector('summary .opt')?.text).toBe('(không bắt buộc)');
    const open = await renderComponent(EnglishFieldDisclosure, { open: true });
    expect(open.querySelector('details.en-more')?.hasAttribute('open')).toBe(true);
  });
});

describe('ListEditor (CMP-65)', () => {
  const props = {
    path: 'specialties.vi',
    legend: 'Sở trường',
    itemLabel: 'Sở trường',
    addLabel: 'Thêm sở trường',
    emptyText: 'Chưa có sở trường nào.',
    onChange: () => {},
  };

  it('mỗi dòng có aria-label, nút nêu nội dung; lên ở đầu và xuống ở cuối tắt', async () => {
    const root = await renderComponent(ListEditor, { ...props, items: ['Công việc', 'Gia đình'] });
    const inputs = root.querySelectorAll('.list-row input');
    expect(inputs.map((i) => i.getAttribute('aria-label'))).toEqual(['Sở trường 1', 'Sở trường 2']);
    const rows = root.querySelectorAll('.list-row');
    const labels = rows[0]?.querySelectorAll('.icon-btn').map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual([
      'Đưa “Công việc” lên trên',
      'Đưa “Công việc” xuống dưới',
      'Xoá “Công việc”',
    ]);
    expect(rows[0]?.querySelectorAll('.icon-btn')[0]?.hasAttribute('disabled')).toBe(true);
    expect(rows[1]?.querySelectorAll('.icon-btn')[1]?.hasAttribute('disabled')).toBe(true);
    expect(root.querySelector('.list-count')?.text).toBe('2/20');
    expect(root.querySelector('.list-empty')).toBeNull();
  });

  it('trống → .list-empty; đủ 20 dòng → nút Thêm tắt', async () => {
    const empty = await renderComponent(ListEditor, { ...props, items: [] });
    expect(empty.querySelector('.list-empty')?.text).toBe('Chưa có sở trường nào.');
    const full = await renderComponent(ListEditor, {
      ...props,
      items: Array.from({ length: 20 }, (_, i) => `Mục ${i}`),
    });
    expect(full.querySelector('.list-foot button')?.hasAttribute('disabled')).toBe(true);
  });

  it('lỗi của từng dòng hiện dưới đúng dòng', async () => {
    const root = await renderComponent(ListEditor, {
      ...props,
      items: ['a', ''],
      errorAt: (i: number) => (i === 1 ? 'Không được để trống.' : undefined),
    });
    const second = root.querySelectorAll('.list-row')[1];
    expect(second?.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
    expect(second?.querySelector('.field-error')?.text).toContain('Không được để trống.');
    expect(second?.querySelector('input')?.id).toBe('f-specialties-vi-1');
  });
});

describe('ActiveToggle, ReadinessChecklist (CMP-66)', () => {
  it('công tắc role=switch; chưa đủ nội dung và đang tắt → khoá; viên trạng thái bằng chữ', async () => {
    const root = await renderComponent(ActiveToggle, {
      checked: false,
      savedActive: false,
      onChange: () => {},
      readiness: { items: [{ label: 'Mô tả ngắn', ok: false, path: 'short_bio.vi' }] },
    });
    const input = root.querySelector('input.switch');
    expect(input?.getAttribute('role')).toBe('switch');
    expect(input?.getAttribute('type')).toBe('checkbox');
    expect(input?.hasAttribute('disabled')).toBe(false);
    expect(input?.getAttribute('aria-disabled')).toBe('true');
    expect(root.querySelector('details.ready')).not.toBeNull();
    expect(root.querySelector('.state-pill')?.text).toBe('Đang ẩn');
    expect(root.querySelector('label.label')?.getAttribute('for')).toBe(input?.id);
  });

  it('bật mà chưa lưu → "Sẽ hiện sau khi bấm Lưu"; tắt bản đang hiện → "Sẽ ẩn sau khi bấm Lưu"', async () => {
    const on = await renderComponent(ActiveToggle, {
      checked: true,
      savedActive: false,
      onChange: () => {},
    });
    expect(on.querySelector('.state-pill')?.text).toBe('Sẽ hiện sau khi bấm Lưu');
    expect(on.querySelector('.state-pill')?.getAttribute('data-on')).toBe('true');
    const off = await renderComponent(ActiveToggle, {
      checked: false,
      savedActive: true,
      onChange: () => {},
    });
    expect(off.querySelector('.state-pill')?.text).toBe('Sẽ ẩn sau khi bấm Lưu');
  });

  it('ReadinessChecklist: mục thiếu là link tới trường; đang hiện mà thiếu thì tự mở', async () => {
    const root = await renderComponent(ReadinessChecklist, {
      active: true,
      items: [
        { label: 'Ảnh đại diện', ok: true, path: 'thumbnail_media_id' },
        { label: 'Mô tả ngắn', ok: false, path: 'short_bio.vi' },
      ],
    });
    const details = root.querySelector('details.ready');
    expect(details?.hasAttribute('open')).toBe(true);
    expect(root.querySelector('summary')?.text).toContain(
      'Còn thiếu 1 mục nên chưa bật được Hiện trên website',
    );
    expect(root.querySelector('li.is-ok a')).toBeNull();
    expect(root.querySelector('li.is-missing a')?.getAttribute('href')).toBe('#f-short_bio-vi');
    const ok = await renderComponent(ReadinessChecklist, {
      active: false,
      items: [{ label: 'Ảnh đại diện', ok: true, path: 'thumbnail_media_id' }],
    });
    expect(ok.querySelector('details')?.hasAttribute('open')).toBe(false);
    expect(ok.querySelector('summary')?.text).toContain('Đã đủ nội dung để hiện trên website');
  });
});

describe('ConfirmDialog, DangerZone (CMP-68, CMP-69)', () => {
  it('dialog.dlg có aria-labelledby trỏ tới tiêu đề; nút an toàn đứng trước', async () => {
    const root = await renderComponent(ConfirmDialog, {
      open: false,
      title: 'Xoá vĩnh viễn hồ sơ Mèo?',
      cancelLabel: 'Giữ hồ sơ',
      confirmLabel: 'Xoá vĩnh viễn',
      tone: 'danger',
      onCancel: () => {},
      onConfirm: () => {},
    });
    const dialog = root.querySelector('dialog.dlg');
    const titleId = dialog?.getAttribute('aria-labelledby');
    expect(root.querySelector(`#${titleId}`)?.text).toBe('Xoá vĩnh viễn hồ sơ Mèo?');
    const buttons = root.querySelectorAll('.dlg-actions button');
    expect(buttons.map((b) => b.text.trim())).toEqual(['Giữ hồ sơ', 'Xoá vĩnh viễn']);
    expect(buttons[1]?.classList.contains('btn-danger-solid')).toBe(true);
  });

  it('ConfirmDialog chỉ có nút đóng khi không truyền confirmLabel (hộp "Chưa xoá được")', async () => {
    const root = await renderComponent(ConfirmDialog, {
      open: false,
      title: 'Chưa xoá được',
      cancelLabel: 'Đã hiểu',
      onCancel: () => {},
    });
    expect(root.querySelectorAll('.dlg-actions button').map((b) => b.text)).toEqual(['Đã hiểu']);
  });

  it('DangerZone: bản đang hiện → nút Xoá tắt kèm lý do nối bằng aria-describedby', async () => {
    const root = await renderComponent(DangerZone, {
      title: 'Xoá hồ sơ',
      buttonLabel: 'Xoá hồ sơ Mèo',
      disabledReason:
        'Chỉ xoá được hồ sơ đang ẩn. Tắt Hiện trên website, bấm Lưu, rồi quay lại đây.',
      confirm: {
        title: 'Xoá vĩnh viễn hồ sơ Mèo?',
        body: 'Không hoàn tác được.',
        cancelLabel: 'Giữ hồ sơ',
        confirmLabel: 'Xoá vĩnh viễn',
      },
      onConfirm: () => {},
    });
    expect(root.querySelector('section.panel#delete-panel h2')?.text).toBe('Xoá hồ sơ');
    const button = root.querySelector('button.btn-danger');
    expect(button?.hasAttribute('disabled')).toBe(true);
    const hint = root.querySelector(`#${button?.getAttribute('aria-describedby')}`);
    expect(hint?.text).toContain('Chỉ xoá được hồ sơ đang ẩn');
  });
});

describe('LoadMore (CMP-81)', () => {
  it('chế độ href: thẻ <a> tới trang kế, dùng được không cần JS; đếm "Đang hiện x/y"', async () => {
    const root = await renderComponent(LoadMore, {
      shown: 30,
      total: 75,
      href: '/admin/history?page=2',
    });
    const link = root.querySelector('.more-row a');
    expect(link?.getAttribute('href')).toBe('/admin/history?page=2');
    expect(link?.classList.contains('btn')).toBe(true);
    expect(root.querySelector('.more-row button')).toBeNull();
    expect(root.querySelector('.more-row .meta')?.text).toBe('Đang hiện 30/75');
  });

  it('chế độ fetch: nút Xem thêm; đã hết → không render', async () => {
    const more = await renderComponent(LoadMore, { shown: 10, total: 24, onMore: () => {} });
    expect(more.querySelector('.more-row button')?.text).toBe('Xem thêm');
    const done = await renderComponent(LoadMore, { shown: 24, total: 24, onMore: () => {} });
    expect(done.querySelector('.more-row')).toBeNull();
  });
});

describe('SegmentedFilter (CMP-73)', () => {
  it('dạng link: nav có aria-label, mục đang chọn aria-current="true", số đếm .seg-n', async () => {
    const root = await renderComponent(SegmentedFilter, {
      label: 'Chọn danh mục',
      value: 'cong-cu',
      options: [
        { value: 'dong-chay', label: 'Dòng chảy', href: '#dong-chay' },
        { value: 'cong-cu', label: 'Công cụ', href: '#cong-cu', count: 4 },
      ],
    });
    const nav = root.querySelector('nav.seg');
    expect(nav?.getAttribute('aria-label')).toBe('Chọn danh mục');
    const links = root.querySelectorAll('nav.seg a');
    expect(links.map((a) => a.getAttribute('aria-current') ?? null)).toEqual([null, 'true']);
    expect(links[1]?.querySelector('.seg-n')?.text).toBe('4');
  });

  it('dạng lọc tại chỗ: fieldset.seg, legend ẩn, radio thật', async () => {
    const root = await renderComponent(SegmentedFilter, {
      label: 'Lọc theo trạng thái',
      name: 'bl-filter',
      value: 'on',
      onChange: () => {},
      options: [
        { value: 'all', label: 'Tất cả', count: 24 },
        { value: 'on', label: 'Đang bật', count: 22 },
      ],
    });
    expect(root.querySelector('fieldset.seg legend.sr-only')?.text).toBe('Lọc theo trạng thái');
    const radios = root.querySelectorAll('fieldset.seg input[type="radio"]');
    expect(radios.map((r) => r.hasAttribute('checked'))).toEqual([false, true]);
  });

  it('số đếm viết theo kiểu Việt Nam (1.505), như các số khác của trang', async () => {
    const root = await renderComponent(SegmentedFilter, {
      label: 'Lọc',
      value: 'all',
      options: [{ value: 'all', label: 'Tất cả', href: '?', count: 1505 }],
    });
    expect(root.querySelector('.seg-n')?.text).toBe('1.505');
  });
});

describe('AdminEmptyState (CMP-87)', () => {
  it('danh sách trống: .list-blank có tiêu đề, lời dẫn và một hành động', async () => {
    const root = await renderComponent(AdminEmptyState, {
      variant: 'blank',
      icon: 'i-user',
      title: 'Chưa có Reader nào',
      text: 'Thêm hồ sơ đầu tiên.',
      action: { href: '/admin/readers/new', label: 'Thêm Reader' },
    });
    expect(root.querySelector('.list-blank .list-blank-title')?.text).toBe('Chưa có Reader nào');
    expect(root.querySelector('.list-blank .notice-actions a')?.getAttribute('href')).toBe(
      '/admin/readers/new',
    );
  });

  it('lọc không khớp: không icon, có "Xem tất cả" (nút hoặc link)', async () => {
    const button = await renderComponent(AdminEmptyState, {
      variant: 'filtered',
      title: 'Không có thông điệp nào đang tắt',
      text: 'Mọi thông điệp đều đang bật.',
      onShowAll: () => {},
    });
    expect(button.querySelector('.list-blank svg')).toBeNull();
    expect(button.querySelector('.list-blank button.btn-text')?.text).toBe('Xem tất cả');
    const link = await renderComponent(AdminEmptyState, {
      variant: 'filtered',
      title: 'Không có file nào',
      text: 'Thử bộ lọc khác.',
      showAllHref: '/admin/media',
    });
    expect(link.querySelector('a.btn-text')?.getAttribute('href')).toBe('/admin/media');
    expect(link.querySelector('a.btn-text')?.text).toBe('Xem tất cả');
    // @ts-expect-error biến thể lọc phải có một cách bỏ lọc (onShowAll hoặc showAllHref)
    void h(AdminEmptyState, { variant: 'filtered', title: 't', text: 'x' });
  });

  it('trong form: .list-empty; nhóm gói trống: .ent-group-empty', async () => {
    const inline = await renderComponent(AdminEmptyState, {
      variant: 'inline',
      text: 'Chưa có ảnh nào.',
    });
    expect(inline.querySelector('p.list-empty')?.text).toBe('Chưa có ảnh nào.');
    const group = await renderComponent(AdminEmptyState, {
      variant: 'group',
      text: 'Nhóm này chưa có gói nên không hiện trên website.',
      action: { href: '/admin/packages/new?category=x', label: 'Thêm gói vào nhóm này' },
    });
    expect(group.querySelector('.ent-group-empty a')?.text).toBe('Thêm gói vào nhóm này');
  });
});

describe('Skeleton (CMP-86)', () => {
  it('FormSkeleton, ListSkeleton: khung aria-hidden="true" kèm chữ ẩn cho trình đọc màn hình', async () => {
    const form = await renderComponent(FormSkeleton, { label: 'Đang tải hồ sơ' });
    expect(form.querySelector('.skel-page')?.getAttribute('aria-hidden')).toBe('true');
    expect(form.querySelectorAll('.skel-panel').length).toBeGreaterThan(0);
    // Vùng role=status gắn sẵn và trống; chữ điền sau khi gắn (xem admin-kit-dom.test.ts).
    expect(form.querySelector('[role="status"]')?.text).toBe('');
    const list = await renderComponent(ListSkeleton, { rows: 3, variant: 'package' });
    expect(list.querySelector('.skel-list')?.getAttribute('aria-hidden')).toBe('true');
    expect(list.querySelectorAll('.skel-ent.skel-ent--pkg')).toHaveLength(3);
    expect(list.querySelector('[role="status"]')).not.toBeNull();
  });

  it('CSS: có đủ các lớp của khung form CMP-56 (trừ .where, .where-row của màn hình nội dung)', () => {
    const css = readFileSync(join(import.meta.dirname, '../../src/styles/admin.css'), 'utf8');
    const classes = ['panel', 'panel-head', 'panel-title', 'panel-desc', 'stack', 'stack-sm'];
    for (const name of [...classes, 'stack-panels', 'notices']) {
      expect(css, `.${name}`).toMatch(new RegExp(`\\.${name}(?![\\w-])[^{]*\\{`));
    }
  });

  it('CSS: khung xương chỉ nhấp nháy khi người dùng không bật giảm chuyển động', () => {
    const css = readFileSync(join(import.meta.dirname, '../../src/styles/admin.css'), 'utf8');
    const animated = [...css.matchAll(/([^{}]*)\{[^{}]*animation:[^;]*pulse/g)].map((m) => m.index);
    expect(animated.length).toBeGreaterThan(0);
    for (const index of animated) {
      const before = css.slice(0, index);
      const open = before.lastIndexOf('@media (prefers-reduced-motion: no-preference)');
      expect(open).toBeGreaterThan(before.lastIndexOf('\n}'));
    }
  });
});

describe('useEntityForm + EntityForm trên DOM (luồng lưu)', () => {
  type Harness = { api: EntityFormApi<Bio> | null };

  function mount(save: (v: Bio) => Promise<ApiResult<Bio>>, schema = z.object({})) {
    const doc = new FakeDocument();
    const win = new EventTarget();
    const reload = vi.fn();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    vi.stubGlobal('location', { reload });
    const harness: Harness = { api: null };
    function App() {
      const form = useEntityForm<Bio>({ initial: INITIAL, schema, save });
      harness.api = form;
      return bioForm(form);
    }
    // Gắn vào tài liệu như trang thật: getElementById, isConnected và việc trả focus mới chạy đúng.
    const root = doc.documentElement.appendChild(doc.createElement('div'));
    return { doc, win, reload, harness, root, App };
  }

  function api(h: Harness): EntityFormApi<Bio> {
    if (!h.api) throw new Error('chưa render');
    return h.api;
  }

  function unloadBlocked(win: EventTarget): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    win.dispatchEvent(event);
    return event.defaultPrevented;
  }

  beforeEach(() => resetFocus());

  it('sửa → Lưu → 409 STALE_WRITE: thông báo vàng nhận focus, bản nháp giữ, Lưu khoá; Tải lại bản mới nhất tắt chặn rời trang rồi tải lại', async () => {
    const save = vi.fn(async (): Promise<ApiResult<Bio>> => ({
      ok: false,
      kind: 'stale',
      error: { error: { code: 'STALE_WRITE', message: 'x' } },
      requestId: 'r1',
    }));
    const { win, reload, harness, root, App } = mount(save);
    await act(() => render(h(App, {}), root as unknown as Element));
    expect(unloadBlocked(win)).toBe(false);

    await act(() => api(harness).set('short_bio.vi', 'Mới'));
    expect(api(harness).state.status).toBe('dirty');
    expect(unloadBlocked(win)).toBe(true);

    await act(() => api(harness).submit());
    expect(save).toHaveBeenCalledWith({ ...INITIAL, short_bio: { vi: 'Mới' } });
    const state = api(harness).state;
    expect(state).toMatchObject({ status: 'stale', canSave: false });
    expect(state.draftSnapshot).toEqual({ ...INITIAL, short_bio: { vi: 'Mới' } });

    const notice = focusedElement();
    expect(notice?.getAttribute('class')).toContain('notice--warn');
    const button = root.findAll((el) => el.localName === 'button' && el.textContent === 'Lưu')[0];
    expect(button?.hasAttribute('disabled')).toBe(false);
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(unloadBlocked(win)).toBe(true);

    await act(() => api(harness).reloadLatest());
    expect(reload).toHaveBeenCalledTimes(1);
    expect(unloadBlocked(win)).toBe(false);
    await act(() => render(null, root as unknown as Element));
  });

  it('kiểm tra phía trình duyệt bằng schema: không gọi API, lỗi gắn vào ô, tóm tắt nhận focus', async () => {
    const save = vi.fn(async (v: Bio): Promise<ApiResult<Bio>> => ({ ok: true, data: v }));
    const schema = z.object({ short_bio: z.object({ vi: z.string().trim().min(1) }) });
    const { harness, root, App } = mount(save, schema as never);
    await act(() => render(h(App, {}), root as unknown as Element));

    await act(() => api(harness).set('short_bio.vi', '   '));
    await act(() => api(harness).submit());
    expect(save).not.toHaveBeenCalled();
    expect(api(harness).state.status).toBe('invalid');
    expect(api(harness).fieldError('short_bio.vi')).toBe('Không được để trống.');
    expect(focusedElement()?.getAttribute('class')).toContain('notice--error');
    const area = root.findAll((el) => el.getAttribute('id') === 'f-short_bio-vi')[0];
    expect(area?.getAttribute('aria-invalid')).toBe('true');
    await act(() => render(null, root as unknown as Element));
  });

  it('lưu thành công → hydrate bản server trả về: saved, Lưu tắt tới khi sửa tiếp; thông báo thành công không lấy focus, focus về ô đang sửa', async () => {
    const fromServer: Bio = { display_name: 'Mèo', short_bio: { vi: 'Mới (server)' } };
    const save = vi.fn(async (): Promise<ApiResult<Bio>> => ({ ok: true, data: fromServer }));
    const { win, harness, root, App } = mount(save);
    await act(() => render(h(App, {}), root as unknown as Element));
    await act(() => api(harness).set('short_bio.vi', 'Mới'));
    const area = root.findAll((el) => el.getAttribute('id') === 'f-short_bio-vi')[0];
    area?.focus();
    await act(() => api(harness).submit());
    expect(api(harness).state).toMatchObject({
      status: 'saved',
      value: fromServer,
      canSave: false,
    });
    const success = root.findAll((el) =>
      (el.getAttribute('class') ?? '').includes('notice--success'),
    );
    expect(success).toHaveLength(1);
    expect(focusedElement()).not.toBe(success[0]);
    expect(focusedElement()).toBe(area);
    expect(unloadBlocked(win)).toBe(false);
    await act(() => api(harness).set('display_name', 'Mèo 2'));
    expect(api(harness).state).toMatchObject({ status: 'dirty', canSave: true });
    await act(() => render(null, root as unknown as Element));
  });

  it('lưu thành công khi không có gì giữ focus (activeElement là body) → focus về nút Lưu, không về thông báo', async () => {
    const save = vi.fn(async (v: Bio): Promise<ApiResult<Bio>> => ({ ok: true, data: v }));
    const { harness, root, App } = mount(save);
    await act(() => render(h(App, {}), root as unknown as Element));
    await act(() => api(harness).set('short_bio.vi', 'Mới'));
    resetFocus();
    await act(() => api(harness).submit());
    expect(api(harness).state.status).toBe('saved');
    expect(focusedElement()?.getAttribute('id')).toBe('form-save');
    await act(() => render(null, root as unknown as Element));
  });

  it('submit khi chưa sửa hoặc đang lưu → không gọi API lần nữa', async () => {
    let finish: (r: ApiResult<Bio>) => void = () => {};
    const save = vi.fn(() => new Promise<ApiResult<Bio>>((resolve) => (finish = resolve)));
    const { harness, root, App } = mount(save);
    await act(() => render(h(App, {}), root as unknown as Element));
    await act(() => api(harness).submit());
    expect(save).not.toHaveBeenCalled();

    await act(() => api(harness).set('short_bio.vi', 'Mới'));
    let first: Promise<void> = Promise.resolve();
    await act(() => {
      first = api(harness).submit();
      void api(harness).submit();
    });
    expect(save).toHaveBeenCalledTimes(1);
    const fieldset = root.findAll((el) => el.getAttribute('id') === 'form-body')[0];
    expect(fieldset?.hasAttribute('disabled')).toBe(true);
    await act(async () => {
      finish({ ok: false, kind: 'network', error: null, requestId: null });
      await first;
    });
    expect(api(harness).state).toMatchObject({ status: 'failed', canSave: true });
    expect(focusedElement()?.getAttribute('class')).toContain('notice--error');
    await act(() => render(null, root as unknown as Element));
  });
});

describe('ListEditor trên DOM: giữ focus sau khi di chuyển (CMP-65)', () => {
  it('bấm "xuống" ở dòng đầu → onChange theo moveItem, focus ở nút xuống của dòng mới', async () => {
    const doc = new FakeDocument();
    vi.stubGlobal('document', doc);
    resetFocus();
    const root = doc.createElement('div');
    let items = ['Công việc', 'Gia đình', 'Tài chính'];
    const onChange = vi.fn((next: string[]) => {
      items = next;
    });
    const view = () =>
      h(ListEditor, {
        path: 'specialties.vi',
        legend: 'Sở trường',
        itemLabel: 'Sở trường',
        addLabel: 'Thêm sở trường',
        emptyText: 'Chưa có.',
        items,
        onChange,
      });
    await act(() => render(view(), root as unknown as Element));
    const down = (label: string) =>
      root.findAll((el) => el.getAttribute('aria-label') === label)[0] as FakeElement;

    await act(() => {
      down('Đưa “Công việc” xuống dưới').dispatchEvent(new Event('click'));
    });
    expect(onChange).toHaveBeenLastCalledWith(['Gia đình', 'Công việc', 'Tài chính']);
    await act(() => render(view(), root as unknown as Element));
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa “Công việc” xuống dưới');

    // Xuống tới cuối: nút xuống tắt nên focus sang nút lên của cùng dòng.
    await act(() => {
      down('Đưa “Công việc” xuống dưới').dispatchEvent(new Event('click'));
    });
    await act(() => render(view(), root as unknown as Element));
    expect(items).toEqual(['Gia đình', 'Tài chính', 'Công việc']);
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa “Công việc” lên trên');
    await act(() => render(null, root as unknown as Element));
  });
});
