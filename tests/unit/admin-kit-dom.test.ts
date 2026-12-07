// Bộ component quản trị trên DOM giả (T5.8, vòng sửa 1): luồng nhập, xác nhận, xoá, focus và trợ năng
// mà render tĩnh không kiểm được.
import { h, render, type ComponentChildren } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import ActiveToggle from '../../src/components/admin/ActiveToggle';
import ChoiceList from '../../src/components/admin/ChoiceList';
import ConfirmDialog from '../../src/components/admin/ConfirmDialog';
import DangerZone from '../../src/components/admin/DangerZone';
import EnglishFieldDisclosure from '../../src/components/admin/EnglishFieldDisclosure';
import EntityForm from '../../src/components/admin/EntityForm';
import ListEditor from '../../src/components/admin/ListEditor';
import LoadMore from '../../src/components/admin/LoadMore';
import MoneyField from '../../src/components/admin/MoneyField';
import ReadinessChecklist from '../../src/components/admin/ReadinessChecklist';
import SaveBar from '../../src/components/admin/SaveBar';
import { FormSkeleton } from '../../src/components/admin/Skeleton';
import type { ApiResult } from '../../src/components/admin/lib/api';
import { useEntityForm, type EntityFormApi } from '../../src/components/admin/lib/use-entity-form';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';

type Dom = { doc: FakeDocument; root: FakeElement };

function setup(): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  resetFocus();
  // Gắn vào documentElement để getElementById tìm thấy.
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root };
}

async function mount(dom: Dom, node: ComponentChildren) {
  await act(() => render(node, dom.root as unknown as Element));
}

async function unmount(dom: Dom) {
  await act(() => render(null, dom.root as unknown as Element));
}

function byId(dom: Dom, id: string): FakeElement {
  const el = dom.doc.getElementById(id);
  if (!el) throw new Error(`không có #${id}`);
  return el;
}

function first(dom: Dom, match: (el: FakeElement) => boolean): FakeElement {
  const el = dom.root.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

const byText = (text: string) => (el: FakeElement) => el.textContent.trim() === text;
const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);

async function type(el: FakeElement, value: string) {
  (el as unknown as { value: string }).value = value;
  await act(() => {
    el.dispatchEvent(new Event('input'));
  });
}

async function click(el: FakeElement) {
  await act(() => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
  });
}

beforeEach(() => resetFocus());
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MoneyField trên DOM (CMP-59)', () => {
  it('"99k" → onChange(NaN), lỗi money.invalid dưới ô, aria-invalid, ẩn xem trước; trống → null; rời ô → 99.000', async () => {
    const dom = setup();
    const onChange = vi.fn();
    let value: number | null = 99000;
    const view = () =>
      h(MoneyField, {
        path: 'price_vnd',
        label: 'Giá',
        value,
        onChange: (v: number | null) => {
          value = v;
          onChange(v);
        },
      });
    await mount(dom, view());
    const input = byId(dom, 'f-price_vnd');
    expect(dom.root.findAll(hasClass('preview'))).toHaveLength(1);

    await type(input, '99k');
    await mount(dom, view());
    expect(onChange).toHaveBeenLastCalledWith(Number.NaN);
    expect(first(dom, hasClass('field-error')).textContent).toBe(
      'Chỉ nhập chữ số, vd. 99.000. Để trống nếu muốn website hiện Liên hệ.',
    );
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('f-price_vnd-err');
    expect(dom.root.findAll(hasClass('preview'))).toHaveLength(0);

    await type(input, '');
    await mount(dom, view());
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(dom.root.findAll(hasClass('field-error'))).toHaveLength(0);

    await type(input, '99000');
    await act(() => {
      input.dispatchEvent(new Event('blur'));
    });
    await mount(dom, view());
    expect(onChange).toHaveBeenLastCalledWith(99000);
    expect((input as unknown as { value: string }).value).toBe('99.000');
    await unmount(dom);
  });
});

type Price = { price_vnd: number | null };

describe('useEntityForm: chữ sai trong ô số (NaN) báo "Định dạng chưa đúng", không phải "Không được để trống"', () => {
  it('kiểm tra phía trình duyệt cùng cách server (reportInput)', async () => {
    const dom = setup();
    const save = vi.fn(async (v: Price): Promise<ApiResult<Price>> => ({ ok: true, data: v }));
    const harness: { api: EntityFormApi<Price> | null } = { api: null };
    function App() {
      const form = useEntityForm<Price>({
        initial: { price_vnd: 99000 },
        schema: z.object({ price_vnd: z.number().int().positive().nullable() }),
        save,
      });
      harness.api = form;
      return h(
        EntityForm<Price>,
        { form, fields: [{ path: 'price_vnd', label: 'Giá' }] },
        h(MoneyField, {
          path: 'price_vnd',
          label: 'Giá',
          value: form.state.value.price_vnd,
          onChange: (v: number | null) => form.set('price_vnd', v),
          error: form.fieldError('price_vnd'),
        }),
      );
    }
    await mount(dom, h(App, {}));
    await type(byId(dom, 'f-price_vnd'), '99k');
    await act(() => harness.api?.submit());
    expect(save).not.toHaveBeenCalled();
    expect(harness.api?.fieldError('price_vnd')).toBe('Định dạng chưa đúng.');
    const summary = first(dom, hasClass('errors'));
    expect(summary.textContent).toBe('Giá: Định dạng chưa đúng.');
    expect(focusedElement()?.getAttribute('class')).toContain('notice--error');
    await unmount(dom);
  });
});

type Bio = { display_name: string };

describe('Luồng xoá trên form: form.fail và form.leave', () => {
  function harnessApp(onDelete: (form: EntityFormApi<Bio>) => Promise<void>) {
    const harness: { api: EntityFormApi<Bio> | null } = { api: null };
    function App() {
      const form = useEntityForm<Bio>({
        initial: { display_name: 'Mèo' },
        schema: z.object({}),
        save: async (v) => ({ ok: true, data: v }),
      });
      harness.api = form;
      return h(
        EntityForm<Bio>,
        { form, fields: [{ path: 'display_name', label: 'Tên' }] },
        h(DangerZone, {
          title: 'Xoá hồ sơ',
          buttonLabel: 'Xoá hồ sơ Mèo',
          confirm: {
            title: 'Xoá vĩnh viễn?',
            body: 'Không hoàn tác được.',
            cancelLabel: 'Giữ hồ sơ',
            confirmLabel: 'Xoá vĩnh viễn',
          },
          onConfirm: () => onDelete(form),
        }),
      );
    }
    return { harness, App };
  }

  it('xoá lỗi → thông báo lỗi ở vùng thông báo của form, nhận focus sau khi hộp đóng; bản đang sửa giữ nguyên', async () => {
    const dom = setup();
    const { harness, App } = harnessApp(async (form) => {
      form.fail('Chưa xoá được', {
        ok: false,
        kind: 'server',
        error: { error: { code: 'INTERNAL_ERROR', message: 'x' } },
        requestId: 'req-del',
      });
    });
    await mount(dom, h(App, {}));
    await act(() => harness.api?.set('display_name', 'Mèo 2'));
    await click(first(dom, byText('Xoá hồ sơ Mèo')));
    await click(first(dom, byText('Xoá vĩnh viễn')));

    const notice = focusedElement();
    expect(notice?.getAttribute('class')).toContain('notice--error');
    expect(notice?.textContent).toContain('Chưa xoá được');
    expect(notice?.textContent).toContain('req-del');
    expect(harness.api?.state).toMatchObject({
      status: 'dirty',
      canSave: true,
      value: { display_name: 'Mèo 2' },
    });
    const dialog = first(dom, (el) => el.localName === 'dialog');
    expect((dialog as unknown as { open: boolean }).open).toBe(false);
    await unmount(dom);
  });

  it('xoá xong → leave(href): tắt chặn rời trang rồi chuyển trang', async () => {
    const dom = setup();
    const assign = vi.fn();
    vi.stubGlobal('location', { assign, reload: vi.fn() });
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    const { harness, App } = harnessApp(async (form) => form.leave('/admin/readers'));
    await mount(dom, h(App, {}));
    await act(() => harness.api?.set('display_name', 'Mèo 2'));
    const blocked = () => {
      const e = new Event('beforeunload', { cancelable: true }) as Event & {
        returnValue?: unknown;
      };
      win.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(blocked()).toBe(true);
    await click(first(dom, byText('Xoá hồ sơ Mèo')));
    await click(first(dom, byText('Xoá vĩnh viễn')));
    expect(assign).toHaveBeenCalledWith('/admin/readers');
    expect(blocked()).toBe(false);
    await unmount(dom);
  });

  it('beforeunload: đặt cả returnValue (trình duyệt cũ cần để hiện hộp hỏi)', async () => {
    const dom = setup();
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    const { harness, App } = harnessApp(async () => {});
    await mount(dom, h(App, {}));
    await act(() => harness.api?.set('display_name', 'Mèo 2'));
    // `Event.returnValue` của Node là accessor kiểu boolean; BeforeUnloadEvent của trình duyệt giữ chuỗi.
    const e = new Event('beforeunload', { cancelable: true });
    Object.defineProperty(e, 'returnValue', { value: undefined, writable: true });
    win.dispatchEvent(e);
    expect((e as unknown as { returnValue: unknown }).returnValue).toBe('');
    expect(e.defaultPrevented).toBe(true);
    await unmount(dom);
  });
});

describe('Nút đang bận giữ được focus (aria-disabled thay cho disabled)', () => {
  it('SaveBar đang lưu: không có disabled, aria-disabled="true"; bấm không gọi onSave', async () => {
    const dom = setup();
    const onSave = vi.fn();
    await mount(dom, h(SaveBar, { tone: '', text: 'Đang lưu', label: 'Lưu', busy: true, onSave }));
    const button = first(dom, (el) => el.localName === 'button');
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await click(button);
    expect(onSave).not.toHaveBeenCalled();
    await unmount(dom);
  });

  it('SaveBar chưa có thay đổi: vẫn disabled thật', async () => {
    const dom = setup();
    await mount(dom, h(SaveBar, { tone: '', text: 'x', label: 'Lưu', disabled: true }));
    expect(first(dom, (el) => el.localName === 'button').hasAttribute('disabled')).toBe(true);
    await unmount(dom);
  });

  it('ConfirmDialog đang xoá: hai nút aria-disabled, không disabled; bấm không gọi gì', async () => {
    const dom = setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    await mount(
      dom,
      h(ConfirmDialog, {
        open: true,
        title: 'Xoá?',
        confirmLabel: 'Xoá vĩnh viễn',
        busy: true,
        onConfirm,
        onCancel,
      }),
    );
    const buttons = dom.root.findAll((el) => el.localName === 'button');
    expect(buttons.map((b) => b.hasAttribute('disabled'))).toEqual([false, false]);
    expect(buttons.map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
    for (const b of buttons) await click(b);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    await unmount(dom);
  });

  it('LoadMore đang tải: aria-disabled, không disabled', async () => {
    const dom = setup();
    let finish = () => {};
    const onMore = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    await mount(dom, h(LoadMore, { shown: 10, total: 30, onMore }));
    const button = first(dom, (el) => el.localName === 'button');
    await click(button);
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await click(button);
    expect(onMore).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await unmount(dom);
  });
});

describe('ActiveToggle trên DOM (CMP-66)', () => {
  const confirmOff = {
    title: 'Ẩn Mèo khỏi website?',
    body: 'Hồ sơ sẽ không hiện nữa.',
    cancelLabel: 'Giữ hiện',
    confirmLabel: 'Ẩn hồ sơ',
  };

  it('tắt bản đang hiện → hộp xác nhận; Huỷ giữ nguyên, Ẩn hồ sơ → onChange(false)', async () => {
    const dom = setup();
    const onChange = vi.fn();
    await mount(dom, h(ActiveToggle, { checked: true, savedActive: true, onChange, confirmOff }));
    const input = byId(dom, 'f-is_active');
    const dialog = first(dom, (el) => el.localName === 'dialog') as unknown as { open: boolean };
    (input as unknown as { checked: boolean }).checked = false;
    await act(() => {
      input.dispatchEvent(new Event('change'));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect((input as unknown as { checked: boolean }).checked).toBe(true);
    expect(dialog.open).toBe(true);

    await click(first(dom, byText('Giữ hiện')));
    expect(dialog.open).toBe(false);
    expect(onChange).not.toHaveBeenCalled();

    (input as unknown as { checked: boolean }).checked = false;
    await act(() => {
      input.dispatchEvent(new Event('change'));
    });
    await click(first(dom, byText('Ẩn hồ sơ')));
    expect(onChange).toHaveBeenCalledWith(false);
    await unmount(dom);
  });

  it('chưa đủ nội dung và đang tắt → aria-disabled (vẫn focus được), lý do nối bằng aria-describedby; bấm không bật', async () => {
    const dom = setup();
    const onChange = vi.fn();
    await mount(
      dom,
      h(ActiveToggle, {
        checked: false,
        savedActive: false,
        onChange,
        readiness: { items: [{ label: 'Mô tả ngắn', ok: false, path: 'short_bio.vi' }] },
      }),
    );
    const input = byId(dom, 'f-is_active');
    expect(input.hasAttribute('disabled')).toBe(false);
    expect(input.getAttribute('aria-disabled')).toBe('true');
    const reasonId = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    const reasons = reasonId.map((id) => byId(dom, id).textContent);
    expect(reasons.join(' ')).toContain('Còn thiếu 1 mục nên chưa bật được Hiện trên website');

    const click = new Event('click', { cancelable: true });
    await act(() => {
      input.dispatchEvent(click);
    });
    expect(click.defaultPrevented).toBe(true);
    (input as unknown as { checked: boolean }).checked = true;
    await act(() => {
      input.dispatchEvent(new Event('change'));
    });
    expect(onChange).not.toHaveBeenCalled();
    await unmount(dom);
  });
});

describe('ChoiceList trên DOM (CMP-62)', () => {
  it('checkbox: danh sách mới theo thứ tự của options, không theo thứ tự bấm', async () => {
    const dom = setup();
    const onChange = vi.fn();
    await mount(
      dom,
      h(ChoiceList, {
        path: 'tool_ids',
        legend: 'Công cụ',
        type: 'checkbox',
        options: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
          { value: 'c', label: 'C' },
        ],
        selected: ['c'],
        onChange,
      }),
    );
    const box = byId(dom, 'f-tool_ids-0');
    (box as unknown as { checked: boolean }).checked = true;
    await act(() => {
      box.dispatchEvent(new Event('change'));
    });
    expect(onChange).toHaveBeenLastCalledWith(['a', 'c']);
    await unmount(dom);
  });
});

describe('EnglishFieldDisclosure: prop open chỉ mở, không tự đóng khi đang gõ', () => {
  it('open true → false: vẫn mở; false → true: mở', async () => {
    const dom = setup();
    await mount(dom, h(EnglishFieldDisclosure, { open: false }, 'x'));
    const details = first(dom, (el) => el.localName === 'details') as unknown as { open: boolean };
    expect(details.open).toBe(false);
    await mount(dom, h(EnglishFieldDisclosure, { open: true }, 'x'));
    expect(details.open).toBe(true);
    await mount(dom, h(EnglishFieldDisclosure, { open: false }, 'x'));
    expect(details.open).toBe(true);
    await unmount(dom);
  });
});

describe('Nhảy tới trường: tóm tắt lỗi và danh sách kiểm tra dùng chung (jumpToField)', () => {
  it('mục thiếu của ReadinessChecklist: href #fieldId(path), bấm → focus ô, mở phần mở rộng chứa ô', async () => {
    const dom = setup();
    await mount(
      dom,
      h('div', null, [
        h('details', { key: 'd' }, h('input', { id: 'f-short_bio-en', key: 'i' })),
        h(ReadinessChecklist, {
          key: 'r',
          active: false,
          items: [{ label: 'Mô tả tiếng Anh', ok: false, path: 'short_bio.en' }],
        }),
      ]),
    );
    const link = first(dom, (el) => el.localName === 'a');
    expect(link.getAttribute('href')).toBe('#f-short_bio-en');
    const e = new Event('click', { cancelable: true });
    await act(() => {
      link.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    expect(focusedElement()?.getAttribute('id')).toBe('f-short_bio-en');
    const details = first(dom, (el) => el.localName === 'details') as unknown as { open: boolean };
    expect(details.open).toBe(true);
    await unmount(dom);
  });

  it('lỗi của cả danh sách (ListEditor): fieldset nhận focus và aria-describedby trỏ tới dòng lỗi', async () => {
    const dom = setup();
    const harness: { api: EntityFormApi<{ items: string[] }> | null } = { api: null };
    function App() {
      const form = useEntityForm<{ items: string[] }>({
        initial: { items: ['x'] },
        schema: z.object({ items: z.array(z.string()).min(1) }),
        save: async (v) => ({ ok: true, data: v }),
      });
      harness.api = form;
      return h(
        EntityForm<{ items: string[] }>,
        { form, fields: [{ path: 'items', label: 'Sở trường' }] },
        h(ListEditor, {
          path: 'items',
          legend: 'Sở trường',
          itemLabel: 'Sở trường',
          addLabel: 'Thêm',
          emptyText: 'Chưa có.',
          hint: 'Mỗi dòng một ý.',
          items: form.state.value.items,
          onChange: (next: string[]) => form.set('items', next),
          error: form.fieldError('items'),
        }),
      );
    }
    await mount(dom, h(App, {}));
    await act(() => harness.api?.set('items', []));
    await act(() => harness.api?.submit());
    const fieldset = byId(dom, 'f-items');
    expect(fieldset.getAttribute('aria-describedby')?.split(' ')).toEqual([
      'f-items-err',
      'f-items-hint',
    ]);
    const link = first(dom, (el) => el.localName === 'a' && el.getAttribute('href') === '#f-items');
    await click(link);
    expect(focusedElement()).toBe(fieldset);
    await unmount(dom);
  });
});

describe('Vùng thông báo trực tiếp: gắn sẵn khi trống, điền chữ sau', () => {
  it('Skeleton: role=status có chữ sau khi gắn', async () => {
    const dom = setup();
    await mount(dom, h(FormSkeleton, { label: 'Đang tải hồ sơ' }));
    const status = first(dom, (el) => el.getAttribute('role') === 'status');
    expect(status.textContent).toBe('Đang tải hồ sơ');
    await unmount(dom);
  });
});

describe('EntityFormApi.set: kiểu giá trị theo path', () => {
  it('path sai hoặc giá trị sai kiểu là lỗi kiểu (kiểm bằng npm run check)', () => {
    const typed = (form: EntityFormApi<Price>) => {
      form.set('price_vnd', 1);
      form.set('price_vnd', null);
      // @ts-expect-error giá trị sai kiểu theo path
      form.set('price_vnd', '99000');
      // @ts-expect-error path không có trong kiểu form
      form.set('price', 1);
    };
    expect(typed).toBeTypeOf('function');
  });
});
