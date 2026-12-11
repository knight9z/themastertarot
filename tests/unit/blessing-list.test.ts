// Thông điệp vũ trụ quản trị (T5.15; PG-20, CMP-77, CMP-78, CMP-80, CMP-81, VAL-17): render phía
// server (số đếm đầu trang như nhau ở mọi bộ lọc, thông điệp đang bật duy nhất bị khoá kèm dòng giải
// thích, "Xem thêm" là link giữ bộ lọc tới `#b-<id>`, chỗ trống theo bộ lọc có "Xem tất cả") và thao
// tác trên DOM giả: bật/tắt lưu ngay, 409 LAST_ACTIVE_BLESSING và STALE_WRITE trong hàng, xoá, sửa
// trong hàng, thêm một và nhiều thông điệp (chặn đoạn quá 1.000 ký tự, dừng ở lỗi đầu tiên).
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BlessingList from '../../src/components/admin/BlessingList';
import { SNACKBAR_EVENT } from '../../src/components/admin/lib/snackbar';
import type { BlessingAdminItem, BlessingAdminPage } from '../../src/shared/api-types';
import type { BlessingFilter } from '../../src/shared/enums';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const T = '2026-12-01T03:00:00.000Z';

function blessing(id: number, isActive = true, en?: string): BlessingAdminItem {
  return {
    id,
    text: en ? { vi: `Thông điệp ${id}`, en } : { vi: `Thông điệp ${id}` },
    is_active: isActive,
    created_at: T,
    updated_at: T,
  };
}

/** Trang dữ liệu: `items` mới nhất trước; số đếm như loadBlessingsPage trả. */
function page(
  items: BlessingAdminItem[],
  counts: { all: number; active: number; total?: number; pageSize?: number },
): BlessingAdminPage {
  return {
    items,
    page: 1,
    page_size: counts.pageSize ?? 30,
    total: counts.total ?? counts.all,
    all_count: counts.all,
    active_count: counts.active,
  };
}

const range = (from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, i) => from - i);

describe('BlessingList (render phía server)', () => {
  it('đầu trang dùng all_count, active_count: giống nhau ở cả ba bộ lọc; bộ lọc là link có số đếm', async () => {
    const all = [blessing(5), blessing(4, false), blessing(3), blessing(2, false), blessing(1)];
    const views: [BlessingFilter, BlessingAdminItem[]][] = [
      ['all', all],
      ['active', all.filter((b) => b.is_active)],
      ['inactive', all.filter((b) => !b.is_active)],
    ];
    for (const [filter, items] of views) {
      const root = await renderComponent(BlessingList, {
        initial: page(items, { all: 5, active: 3, total: items.length }),
        filter,
        nextId: null,
      });
      expect(root.querySelector('.bl-summary')?.text).toBe('5 thông điệp, 3 đang bật');
      const links = root.querySelectorAll('nav.seg a');
      expect(
        links.map((a) => [a.text.replace(/\s+/g, ' ').trim(), a.getAttribute('href')]),
      ).toEqual([
        ['Tất cả 5', '/admin/blessings'],
        ['Đang bật 3', '/admin/blessings?filter=active'],
        ['Đang tắt 2', '/admin/blessings?filter=inactive'],
      ]);
      const current = links.find((a) => a.getAttribute('aria-current') === 'true');
      expect(current?.getAttribute('href')).toBe(
        filter === 'all' ? '/admin/blessings' : `/admin/blessings?filter=${filter}`,
      );
      expect(root.querySelectorAll('li.bl-item')).toHaveLength(items.length);
    }
  });

  it('hàng: số, công tắc có tên, chữ như website, thẻ "Có bản tiếng Anh", ngày sửa, Sửa/Xoá kèm số', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([blessing(7, true, 'Hello'), blessing(6, false)], { all: 2, active: 1 }),
      filter: 'all',
      nextId: null,
    });
    const [first, second] = root.querySelectorAll('li.bl-item');
    expect(first?.getAttribute('id')).toBe('b-7');
    expect(first?.querySelector('.bl-no')?.text).toBe('Số 7');
    expect(first?.querySelector('.bl-text')?.text).toBe('Thông điệp 7');
    expect(first?.querySelector('.bl-tags .tag')?.text).toBe('Có bản tiếng Anh');
    expect(first?.querySelector('.bl-date')?.text).toBe('Sửa lần cuối 01/12/2026');
    const sw = first?.querySelector('input.switch');
    expect(sw?.getAttribute('role')).toBe('switch');
    expect(sw?.getAttribute('aria-label')).toBe('Hiện thông điệp số 7 trên website');
    expect(first?.querySelector('.state-pill')?.text).toBe('Đang bật');
    expect(first?.querySelector('#bl-7-edit')?.getAttribute('aria-label')).toBe(
      'Sửa thông điệp số 7',
    );
    expect(first?.querySelector('#bl-7-del')?.getAttribute('aria-label')).toBe(
      'Xoá thông điệp số 7',
    );
    expect(second?.getAttribute('data-active')).toBe('false');
    expect(second?.querySelector('.state-pill')?.text).toBe('Đang tắt');
    expect(second?.querySelector('.bl-tags')).toBeNull();
    expect(root.querySelector('.list-order')?.text).toBe('Thông điệp mới thêm nằm trên cùng.');
  });

  it('VAL-17: chỉ còn một thông điệp đang bật → công tắc và nút Xoá của nó bị khoá (aria-disabled, không disabled), có dòng giải thích', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([blessing(3, false), blessing(2), blessing(1, false)], { all: 3, active: 1 }),
      filter: 'all',
      nextId: null,
    });
    const locked = root.querySelector('#b-2');
    const sw = locked?.querySelector('input.switch');
    const del = locked?.querySelector('#bl-2-del');
    const lock = locked?.querySelector('.bl-lock');
    expect(lock?.getAttribute('id')).toBe('bl-2-lock');
    expect(lock?.text).toContain('Đây là thông điệp đang bật duy nhất.');
    for (const control of [sw, del]) {
      expect(control?.getAttribute('aria-disabled')).toBe('true');
      expect(control?.getAttribute('aria-describedby')).toBe('bl-2-lock');
      expect(control?.hasAttribute('disabled')).toBe(false);
    }
    // Thông điệp đang tắt: bật được, xoá được, không có dòng khoá.
    const off = root.querySelector('#b-3');
    expect(off?.querySelector('input.switch')?.hasAttribute('aria-disabled')).toBe(false);
    expect(off?.querySelector('#bl-3-del')?.hasAttribute('aria-disabled')).toBe(false);
    expect(off?.querySelector('.bl-lock')).toBeNull();
  });

  it('hai thông điệp đang bật: không hàng nào bị khoá', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([blessing(2), blessing(1)], { all: 2, active: 2 }),
      filter: 'all',
      nextId: null,
    });
    expect(root.querySelector('.bl-lock')).toBeNull();
    expect(root.querySelector('[aria-disabled="true"]')).toBeNull();
  });

  it('?page=2: hiện mục 1–60; "Xem thêm" trỏ page=3, giữ filter, neo #b-<mục mới đầu tiên>; mọi hàng tabindex=-1', async () => {
    const items = range(70, 11).map((id) => blessing(id));
    const root = await renderComponent(BlessingList, {
      initial: page(items, { all: 75, active: 75, pageSize: 60 }),
      filter: 'active',
      nextId: 10,
    });
    const rows = root.querySelectorAll('li.bl-item');
    expect(rows).toHaveLength(60);
    const more = root.querySelector('.more-row');
    expect(more?.querySelector('a')?.getAttribute('href')).toBe(
      '/admin/blessings?filter=active&page=3#b-10',
    );
    expect(more?.querySelector('a')?.text).toBe('Xem thêm thông điệp');
    expect(more?.querySelector('.meta')?.text).toBe('Đang hiện 60/75 thông điệp');
    // Hàng nào cũng nhận được focus khi link "Xem thêm" nhảy tới `#b-<id>` (kể cả sau khi thêm, xoá
    // làm lệch vị trí); -1 không đưa hàng vào thứ tự Tab.
    expect(rows.every((r) => r.getAttribute('tabindex') === '-1')).toBe(true);
  });

  it('bộ lọc Tất cả: "Xem thêm" không ghi filter', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page(
        range(40, 11).map((id) => blessing(id)),
        { all: 40, active: 40 },
      ),
      filter: 'all',
      nextId: 10,
    });
    expect(root.querySelector('.more-row a')?.getAttribute('href')).toBe(
      '/admin/blessings?page=2#b-10',
    );
  });

  it('nextId null và đã hiện hết: không có "Xem thêm", không có dòng đếm', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([blessing(1)], { all: 1, active: 1 }),
      filter: 'all',
      nextId: null,
    });
    expect(root.querySelector('.more-row')).toBeNull();
  });

  it('tới trần 50 trang (1.500 dòng) mà còn mục: giữ dòng đếm "Đang hiện 1.500/1.505", không có link, có câu giải thích', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page(
        range(1505, 6).map((id) => blessing(id)),
        { all: 1505, active: 1505, pageSize: 1500 },
      ),
      filter: 'all',
      nextId: null,
    });
    const more = root.querySelector('.more-row');
    expect(more?.querySelector('.meta')?.text).toBe('Đang hiện 1.500/1.505 thông điệp');
    expect(more?.querySelector('a')).toBeNull();
    expect(more?.querySelector('.bl-cap')?.text).toContain(
      'Trang này hiện tối đa 1.500 thông điệp mới nhất.',
    );
    expect(root.querySelector('.bl-summary')?.text).toBe('1.505 thông điệp, 1.505 đang bật');
  });

  it('tới trần khi đang ở bộ lọc Đang bật: câu giải thích không bảo dùng bộ lọc đang chọn', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page(
        range(1505, 6).map((id) => blessing(id)),
        { all: 1505, active: 1505, pageSize: 1500 },
      ),
      filter: 'active',
      nextId: null,
    });
    const cap = root.querySelector('.bl-cap')?.text ?? '';
    expect(cap).toContain('Trang này hiện tối đa 1.500 thông điệp mới nhất');
    expect(cap).not.toContain('bộ lọc Đang bật');
  });

  it('bộ lọc Đang tắt khi không có → AdminEmptyState ListBlank (filtered) + link "Xem tất cả"', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([], { all: 3, active: 3, total: 0 }),
      filter: 'inactive',
      nextId: null,
    });
    expect(root.querySelector('ul.bl-list')).toBeNull();
    const blank = root.querySelector('.list-blank');
    expect(blank?.querySelector('.list-blank-title')?.text).toBe(
      'Không có thông điệp nào đang tắt',
    );
    expect(blank?.text).toContain('Mọi thông điệp đều đang bật.');
    const link = blank?.querySelector('a');
    expect([link?.text, link?.getAttribute('href')]).toEqual(['Xem tất cả', '/admin/blessings']);
    // Đầu trang và bộ lọc vẫn đủ số.
    expect(root.querySelector('.bl-summary')?.text).toBe('3 thông điệp, 3 đang bật');
    expect(root.querySelector('nav.seg')).not.toBeNull();
  });

  it('chưa có thông điệp nào (EX-13): ListBlank "Chưa có thông điệp nào", không có bộ lọc', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([], { all: 0, active: 0 }),
      filter: 'all',
      nextId: null,
    });
    expect(root.querySelector('.bl-summary')?.text).toBe('Chưa có thông điệp nào');
    expect(root.querySelector('.list-blank-title')?.text).toBe('Chưa có thông điệp nào');
    expect(root.querySelector('.list-blank')?.text).toContain(
      'Website đang ẩn khối Thông điệp vũ trụ',
    );
    expect(root.querySelector('nav.seg')).toBeNull();
    expect(root.querySelector('.list-order')).toBeNull();
  });

  it('ô Thêm thông điệp (bộ đếm 1.000), Thêm nhiều thông điệp, lời nhắc Q-A21 cho Reader', async () => {
    const root = await renderComponent(BlessingList, {
      initial: page([blessing(1)], { all: 1, active: 1 }),
      filter: 'all',
      nextId: null,
      agreementNote: true,
    });
    expect(root.querySelector('#bl-add-title')?.text).toBe('Thêm thông điệp');
    expect(root.querySelector('#f-text-vi')?.tagName).toBe('TEXTAREA');
    expect(root.querySelector('.counter')?.text).toBe('0/1000');
    expect(root.querySelector('details.bulk summary')?.text).toContain(
      'Thêm nhiều thông điệp một lúc',
    );
    expect(root.querySelector('.notice--info')?.text).toContain(
      'thông điệp vũ trụ do chủ dự án nhập và sửa',
    );
    // Vùng status của tiến độ gắn sẵn và đang trống.
    const status = root.querySelector('.bulk-progress [role="status"]');
    expect(status).not.toBeNull();
    expect(status?.text).toBe('');
  });
});

// ---------- DOM giả ----------

type Dom = { doc: FakeDocument; root: FakeElement; snacks: string[] };

function setup(): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('location', { hash: '', reload: vi.fn(), assign: vi.fn() });
  resetFocus();
  const snacks: string[] = [];
  doc.addEventListener(SNACKBAR_EVENT, (e) => {
    snacks.push((e as CustomEvent<{ message: string }>).detail.message);
  });
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root, snacks };
}

const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);
const byButton = (text: string) => (el: FakeElement) =>
  el.localName === 'button' && el.textContent.trim() === text;

function first(scope: FakeElement, match: (el: FakeElement) => boolean): FakeElement {
  const el = scope.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

const byId = (dom: Dom, id: string) => {
  const el = dom.doc.getElementById(id);
  if (!el) throw new Error(`không có #${id}`);
  return el;
};

async function click(el: FakeElement) {
  await act(async () => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

/**
 * Gạt công tắc như trình duyệt: click (huỷ được); không bị huỷ thì ô đổi trạng thái rồi có `change`.
 * DOM giả không có thuộc tính `checked`: Preact ghi trạng thái vào attribute.
 */
async function flip(input: FakeElement) {
  await act(async () => {
    const go = input.dispatchEvent(new Event('click', { cancelable: true }));
    if (go) {
      Object.assign(input, { checked: !input.hasAttribute('checked') });
      input.dispatchEvent(new Event('change'));
    }
    await new Promise((r) => setTimeout(r, 0));
  });
}

/**
 * Công tắc đang bật? `flip` gán thuộc tính `checked` (như trình duyệt khi bấm); từ đó Preact ghi vào
 * thuộc tính đó, nên đọc thuộc tính khi có, không thì attribute của lần render đầu.
 */
const isOn = (input: FakeElement) =>
  (input as unknown as { checked?: boolean }).checked ?? input.hasAttribute('checked');
/** Chữ trong ô: thuộc tính `value` khi test đã gõ vào ô (Preact ghi tiếp vào đó), không thì attribute. */
const valueOf = (el: FakeElement) =>
  (el as unknown as { value?: string }).value ?? el.getAttribute('value');

async function type(el: FakeElement, value: string) {
  await act(() => {
    Object.assign(el, { value });
    el.dispatchEvent(new Event('input'));
  });
}

async function submit(form: FakeElement) {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
  });
}

const openDialog = (dom: Dom) => dom.root.findAll((el) => el.localName === 'dialog' && el.open)[0];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const lastActive = () => json(409, { error: { code: 'LAST_ACTIVE_BLESSING', message: 'x' } });

describe('BlessingList trên DOM', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;

  async function mount(
    initial: BlessingAdminPage,
    filter: BlessingFilter = 'all',
    nextId: number | null = null,
  ) {
    dom = setup();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(h(BlessingList, { initial, filter, nextId }), dom.root as unknown as Element),
    );
  }

  /** Request kế tiếp chờ tới khi gọi hàm trả về (để xem trạng thái lúc đang lưu). */
  function holdNext(): (res: Response) => Promise<void> {
    let release: (r: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
    return async (res) => {
      await act(async () => {
        release(res);
        for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
      });
    };
  }

  const listStatus = () => first(dom.root, hasClass('bl-status')).textContent;

  const summary = () => first(dom.root, hasClass('bl-summary')).textContent;
  const sentBody = (call = 0) =>
    JSON.parse(String((fetchMock.mock.calls[call] as [string, RequestInit])[1].body)) as unknown;
  const request = (call = 0) => {
    const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
    return [url, init.method];
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('khoá: gạt công tắc hay bấm Xoá của thông điệp đang bật duy nhất không gửi gì, công tắc giữ nguyên', async () => {
    await mount(page([blessing(2), blessing(1, false)], { all: 2, active: 1 }));
    const sw = byId(dom, 'bl-2-switch');
    await flip(sw);
    expect(isOn(sw)).toBe(true);
    await click(byId(dom, 'bl-2-del'));
    expect(openDialog(dom)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tắt thông điệp: PUT kèm expected_updated_at; xong thì đếm lại, thông điệp còn lại bị khoá, Snackbar', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    fetchMock.mockResolvedValue(
      json(200, { ...blessing(2, false), updated_at: '2026-12-08T00:00:00.000Z' }),
    );
    await flip(byId(dom, 'bl-2-switch'));
    expect(request()).toEqual(['/api/admin/blessings/2', 'PUT']);
    expect(sentBody()).toEqual({
      text: { vi: 'Thông điệp 2' },
      is_active: false,
      expected_updated_at: T,
    });
    expect(byId(dom, 'b-2').getAttribute('data-active')).toBe('false');
    expect(first(byId(dom, 'b-2'), hasClass('state-pill')).textContent).toBe('Đang tắt');
    expect(summary()).toBe('2 thông điệp, 1 đang bật');
    expect(byId(dom, 'bl-1-switch').getAttribute('aria-disabled')).toBe('true');
    expect(byId(dom, 'bl-1-lock').textContent).toContain('đang bật duy nhất');
    expect(dom.snacks).toEqual(['Đã tắt thông điệp số 2. Website không chọn thông điệp này nữa.']);
  });

  it('409 LAST_ACTIVE_BLESSING (hai người cùng lúc): thông báo vàng trong hàng + Tải lại danh sách, công tắc trả về', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    const respond = holdNext();
    const sw = byId(dom, 'bl-2-switch');
    const row = byId(dom, 'b-2');
    await flip(sw);
    // Đang lưu: công tắc ở trạng thái muốn đổi sang, pill "Đang lưu…".
    expect(isOn(sw)).toBe(false);
    expect(row.getAttribute('data-active')).toBe('false');
    expect(first(row, hasClass('state-pill')).textContent).toBe('Đang lưu…');
    await respond(lastActive());
    const notice = first(row, hasClass('notice--warn'));
    expect(notice.textContent).toContain('Chưa tắt được: phải còn ít nhất một thông điệp đang bật');
    expect(focusedElement()).toBe(notice);
    expect(isOn(sw)).toBe(true);
    expect(row.getAttribute('data-active')).toBe('true');
    expect(summary()).toBe('2 thông điệp, 2 đang bật');
    await click(first(notice, byButton('Tải lại danh sách')));
    expect(location.reload).toHaveBeenCalled();
  });

  it('409 STALE_WRITE khi bật/tắt: ConflictNotice trong hàng (Tải lại bản mới nhất)', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    fetchMock.mockResolvedValue(json(409, { error: { code: 'STALE_WRITE', message: 'x' } }));
    await flip(byId(dom, 'bl-2-switch'));
    const row = byId(dom, 'b-2');
    const notice = first(row, hasClass('notice--warn'));
    expect(notice.textContent).toContain('Nội dung này vừa được lưu ở nơi khác');
    expect(first(notice, byButton('Tải lại bản mới nhất'))).toBeDefined();
    // Bật/tắt không có chữ để sao chép: câu hướng dẫn riêng, không có ô "Phần bạn đã sửa".
    expect(notice.textContent).toContain('rồi bật hoặc tắt lại nếu cần');
    expect(notice.textContent).not.toContain('sao chép');
    expect(notice.findAll((el) => el.localName === 'details')).toHaveLength(0);
    expect(notice.findAll(byButton('Sao chép phần đã sửa'))).toHaveLength(0);
  });

  it('khoá theo số đang bật dự kiến: đang tắt một trong hai thông điệp đang bật thì hàng còn lại khoá ngay', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    const respond = holdNext();
    await flip(byId(dom, 'bl-2-switch'));
    expect(byId(dom, 'bl-1-switch').getAttribute('aria-disabled')).toBe('true');
    expect(byId(dom, 'bl-1-del').getAttribute('aria-disabled')).toBe('true');
    await flip(byId(dom, 'bl-1-switch'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Lỗi: tắt không thành, hàng còn lại hết khoá.
    await respond(new Response(null, { status: 500 }));
    expect(byId(dom, 'bl-1-switch').hasAttribute('aria-disabled')).toBe(false);
  });

  it('bật/tắt mất mạng: ActionNotice trong hàng nêu số thông điệp', async () => {
    await mount(page([blessing(2, false), blessing(1)], { all: 2, active: 1 }));
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await flip(byId(dom, 'bl-2-switch'));
    const notice = first(byId(dom, 'b-2'), hasClass('notice--error'));
    expect(notice.textContent).toContain('Chưa bật được thông điệp số 2');
    expect(notice.textContent).toContain('Mất kết nối mạng.');
  });

  it('xoá: hộp xác nhận trích thông điệp; DELETE xong → bỏ hàng, đếm lại, focus nút Sửa hàng kế', async () => {
    await mount(page([blessing(3), blessing(2, false), blessing(1)], { all: 3, active: 2 }));
    await click(byId(dom, 'bl-3-del'));
    const dialog = openDialog(dom) as FakeElement;
    expect(dialog.find('h2')?.textContent).toBe('Xoá thông điệp số 3?');
    const quote = dialog.find('blockquote');
    expect(quote?.textContent).toBe('Thông điệp 3');
    // Khung cuộn được bằng bàn phím.
    expect([
      quote?.getAttribute('tabindex'),
      quote?.getAttribute('role'),
      quote?.getAttribute('aria-label'),
    ]).toEqual(['0', 'region', 'Nội dung thông điệp sẽ xoá']);
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await click(first(dialog, byButton('Xoá vĩnh viễn')));
    expect(request()).toEqual(['/api/admin/blessings/3', 'DELETE']);
    expect(dom.doc.getElementById('b-3')).toBeNull();
    expect(summary()).toBe('2 thông điệp, 1 đang bật');
    expect(focusedElement()).toBe(byId(dom, 'bl-2-edit'));
    expect(dom.snacks).toEqual(['Đã xoá thông điệp số 3.']);
    // Còn một thông điệp đang bật: nó bị khoá.
    expect(byId(dom, 'bl-1-del').getAttribute('aria-disabled')).toBe('true');
  });

  it('xoá khi hàng kế đang mở ô sửa: focus vào ô chữ của hàng đó', async () => {
    await mount(page([blessing(3), blessing(2), blessing(1)], { all: 3, active: 3 }));
    await click(byId(dom, 'bl-1-edit'));
    await click(byId(dom, 'bl-2-del'));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await click(first(openDialog(dom) as FakeElement, byButton('Xoá vĩnh viễn')));
    expect(dom.doc.getElementById('b-2')).toBeNull();
    expect(focusedElement()).toBe(byId(dom, 'f-edit-text-vi'));
  });

  it('xoá hết các dòng đã tải mà máy chủ còn mục: không hiện chỗ trống, giữ "Xem thêm" và số đếm', async () => {
    await mount(page([blessing(40)], { all: 40, active: 40 }), 'all', 39);
    await click(byId(dom, 'bl-40-del'));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await click(first(openDialog(dom) as FakeElement, byButton('Xoá vĩnh viễn')));
    expect(dom.root.findAll(hasClass('list-blank'))).toHaveLength(0);
    const more = first(dom.root, hasClass('more-row'));
    expect(more.textContent).toContain('Đang hiện 0/39 thông điệp');
    expect(first(more, (el) => el.localName === 'a').getAttribute('href')).toBe(
      '/admin/blessings?page=2#b-39',
    );
    expect(focusedElement()).toBe(byId(dom, 'bl-list-title'));
  });

  it('xoá gặp 409 LAST_ACTIVE_BLESSING: đóng hộp, thông báo vàng "Chưa xoá được" trong hàng, hàng còn nguyên', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    await click(byId(dom, 'bl-2-del'));
    fetchMock.mockResolvedValue(lastActive());
    await click(first(openDialog(dom) as FakeElement, byButton('Xoá vĩnh viễn')));
    expect(openDialog(dom)).toBeUndefined();
    const notice = first(byId(dom, 'b-2'), hasClass('notice--warn'));
    expect(notice.textContent).toContain('Chưa xoá được: phải còn ít nhất một thông điệp đang bật');
    expect(notice.textContent).toContain('rồi xoá thông điệp này');
    expect(summary()).toBe('2 thông điệp, 2 đang bật');
  });

  it('sửa trong hàng: PUT chữ mới kèm expected_updated_at và trạng thái hiện tại; xong thì thông báo xanh, focus về Sửa', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    await click(byId(dom, 'bl-2-edit'));
    const field = byId(dom, 'f-edit-text-vi');
    expect(focusedElement()).toBe(field);
    expect(valueOf(field)).toBe('Thông điệp 2');
    await type(field, 'Bình an mỗi ngày');
    const saved = {
      ...blessing(2),
      text: { vi: 'Bình an mỗi ngày' },
      updated_at: '2026-12-08T00:00:00.000Z',
    };
    fetchMock.mockResolvedValue(json(200, saved));
    await submit(first(byId(dom, 'b-2'), (el) => el.localName === 'form'));
    expect(request()).toEqual(['/api/admin/blessings/2', 'PUT']);
    expect(sentBody()).toEqual({
      text: { vi: 'Bình an mỗi ngày' },
      is_active: true,
      expected_updated_at: T,
    });
    const row = byId(dom, 'b-2');
    expect(first(row, hasClass('bl-text')).textContent).toBe('Bình an mỗi ngày');
    expect(first(row, hasClass('notice--success')).textContent).toContain('Đã lưu.');
    expect(focusedElement()).toBe(byId(dom, 'bl-2-edit'));
    // Ô sửa (và vùng status của nó) đã gỡ: vùng status cố định của danh sách đọc câu đã lưu.
    expect(listStatus()).toBe('Đã lưu thông điệp số 2. Nội dung đã lên website.');
  });

  it('sửa trong hàng: quá 1.000 ký tự báo dưới ô, không gửi; 409 STALE_WRITE giữ phần đã sửa để sao chép', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    await click(byId(dom, 'bl-2-edit'));
    const field = byId(dom, 'f-edit-text-vi');
    await type(field, 'x'.repeat(1001));
    const form = first(byId(dom, 'b-2'), (el) => el.localName === 'form');
    await submit(form);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(byId(dom, 'f-edit-text-vi-err').textContent).toContain('Tối đa 1000 ký tự.');
    expect(focusedElement()).toBe(field);

    await type(field, 'Bản của tôi');
    fetchMock.mockResolvedValue(json(409, { error: { code: 'STALE_WRITE', message: 'x' } }));
    await submit(form);
    const notice = first(byId(dom, 'b-2'), hasClass('notice--warn'));
    expect(notice.textContent).toContain('Nội dung này vừa được lưu ở nơi khác');
    expect(notice.findAll((el) => el.localName === 'textarea').map(valueOf)).toEqual([
      'Bản của tôi',
    ]);
  });

  it('Esc huỷ sửa: focus về nút Sửa; mở hàng khác khi đang có thay đổi thì giữ hàng đang sửa', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    await click(byId(dom, 'bl-2-edit'));
    await type(byId(dom, 'f-edit-text-vi'), 'Đổi');
    await click(byId(dom, 'bl-1-edit'));
    expect(dom.snacks).toEqual(['Lưu hoặc huỷ phần đang sửa ở thông điệp số 2 trước.']);
    expect(first(byId(dom, 'b-2'), hasClass('bl-edit'))).toBeDefined();
    expect(focusedElement()).toBe(byId(dom, 'f-edit-text-vi'));

    // DOM giả không lan sự kiện lên cha: gửi thẳng tới form (trình duyệt: keydown từ ô nổi lên form).
    await act(() => {
      first(byId(dom, 'b-2'), (el) => el.localName === 'form').dispatchEvent(
        Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }),
      );
    });
    expect(byId(dom, 'b-2').findAll(hasClass('bl-edit'))).toHaveLength(0);
    expect(focusedElement()).toBe(byId(dom, 'bl-2-edit'));
  });

  it('thêm thông điệp: POST bật sẵn; hàng mới lên đầu (is-new), đếm lại', async () => {
    await mount(page([blessing(1)], { all: 1, active: 1 }));
    await type(byId(dom, 'f-text-vi'), '  Hôm nay trời trong  ');
    fetchMock.mockResolvedValue(json(201, { ...blessing(9), text: { vi: 'Hôm nay trời trong' } }));
    await submit(first(dom.root, (el) => el.localName === 'form'));
    expect(request()).toEqual(['/api/admin/blessings', 'POST']);
    expect(sentBody()).toEqual({ text: { vi: '  Hôm nay trời trong  ' }, is_active: true });
    const rows = dom.root.findAll(hasClass('bl-item'));
    expect(rows.map((r) => r.getAttribute('id'))).toEqual(['b-9', 'b-1']);
    expect(hasClass('is-new')(rows[0] as FakeElement)).toBe(true);
    expect(summary()).toBe('2 thông điệp, 2 đang bật');
    expect(valueOf(byId(dom, 'f-text-vi'))).toBe('');
    // Thông điệp cũ không còn là thông điệp đang bật duy nhất.
    expect(byId(dom, 'bl-1-switch').hasAttribute('aria-disabled')).toBe(false);
  });

  it('thêm thông điệp chỉ có dấu cách: báo "Không được để trống" dưới ô, focus ô, không gửi', async () => {
    await mount(page([blessing(1)], { all: 1, active: 1 }));
    const field = byId(dom, 'f-text-vi');
    await type(field, '   ');
    await submit(first(dom.root, (el) => el.localName === 'form'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(byId(dom, 'f-text-vi-err').textContent).toContain('Không được để trống');
    expect(focusedElement()).toBe(field);
  });

  it('thêm nhiều: đoạn quá 1.000 ký tự chặn gửi và nêu số thứ tự (VAL-17)', async () => {
    await mount(page([blessing(1)], { all: 1, active: 1 }));
    const area = byId(dom, 'f-bulk');
    await type(area, `A\n\n${'x'.repeat(1001)}\n\nC\n\n${'y'.repeat(1200)}`);
    expect(byId(dom, 'bulk-count').textContent).toBe('Sẽ thêm 4 thông điệp.');
    const err = byId(dom, 'f-bulk-err');
    expect(err.textContent).toBe(
      'Thông điệp thứ 2 dài 1.001 ký tự, tối đa 1.000. Thông điệp thứ 4 dài 1.200 ký tự, tối đa 1.000. Hãy rút gọn hoặc tách đôi.',
    );
    expect(area.getAttribute('aria-invalid')).toBe('true');
    const button = first(dom.root, byButton('Lưu 4 thông điệp'));
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('aria-describedby')).toBe('f-bulk-err');
    await submit(first(dom.root, hasClass('bulk-body')));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('thêm nhiều: lỗi ở mục 3/4 → 2 hàng mới, ô giữ mục 3–4, báo "Đã thêm 2/4"; Lưu lần nữa không gửi lặp', async () => {
    await mount(page([blessing(1)], { all: 1, active: 1 }));
    const area = byId(dom, 'f-bulk');
    await type(area, 'M1\n\nM2\n\nM3\n\nM4');
    let nextId = 10;
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const { text } = JSON.parse(String(init.body)) as { text: { vi: string } };
      if (text.vi === 'M3' && nextId === 12) {
        nextId++;
        throw new TypeError('offline');
      }
      return json(201, { ...blessing(nextId++), text });
    });
    const form = first(dom.root, hasClass('bulk-body'));
    await submit(form);
    expect(
      fetchMock.mock.calls.map(
        ([, init]) => JSON.parse(String((init as RequestInit).body)).text.vi,
      ),
    ).toEqual(['M1', 'M2', 'M3']);
    expect(valueOf(area)).toBe('M3\n\nM4');
    expect(dom.root.findAll(hasClass('bl-item')).map((r) => r.getAttribute('id'))).toEqual([
      'b-11',
      'b-10',
      'b-1',
    ]);
    expect(summary()).toBe('3 thông điệp, 3 đang bật');
    const notice = first(form, hasClass('notice--error'));
    expect(notice.textContent).toContain('Đã thêm 2/4 thông điệp. 2 thông điệp chưa thêm được.');
    expect(notice.textContent).toContain('Mất kết nối mạng.');
    expect(notice.textContent).toContain('các thông điệp đã thêm không bị thêm lại');
    expect(focusedElement()).toBe(notice);

    // Ô còn chữ: rời trang thì trình duyệt hỏi lại.
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);

    await submit(form);
    expect(
      fetchMock.mock.calls
        .slice(3)
        .map(([, init]) => JSON.parse(String((init as RequestInit).body)).text.vi),
    ).toEqual(['M3', 'M4']);
    expect(valueOf(area)).toBe('');
    expect(first(form, hasClass('notice--success')).textContent).toContain(
      'Đã lưu 2 thông điệp. Nội dung đã lên website.',
    );
    expect(summary()).toBe('5 thông điệp, 5 đang bật');
    const done = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(done);
    expect(done.defaultPrevented).toBe(false);
  });

  it('thêm nhiều: tiến độ "Đang thêm x/n" ở vùng status (gắn sẵn khi trống) và ProgressBar', async () => {
    await mount(page([blessing(1)], { all: 1, active: 1 }));
    await type(byId(dom, 'f-bulk'), 'A\n\nB');
    let release: (r: Response) => void = () => {};
    fetchMock
      .mockResolvedValueOnce(json(201, blessing(5)))
      .mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
    const form = first(dom.root, hasClass('bulk-body'));
    const status = first(form, (el) => el.getAttribute('role') === 'status');
    expect(status.textContent).toBe('');
    expect(listStatus()).toBe('');
    await submit(form);
    expect(status.textContent).toBe('Đang thêm 1/2');
    const bar = first(form, (el) => el.getAttribute('role') === 'progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    await act(async () => {
      release(json(201, blessing(6)));
      for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    });
    // Xong: cùng vùng status đọc kết quả (thông báo xanh không lấy focus nên không tự đọc).
    expect(status.textContent).toBe('Đã lưu 2 thông điệp. Nội dung đã lên website.');
    expect(form.findAll((el) => el.getAttribute('role') === 'progressbar')).toHaveLength(0);
  });

  it('bộ lọc Đang tắt: thêm thông điệp (đang bật) không vào danh sách lọc, đếm vẫn tăng', async () => {
    await mount(page([blessing(2, false)], { all: 3, active: 2, total: 1 }), 'inactive');
    await type(byId(dom, 'f-text-vi'), 'Mới');
    fetchMock.mockResolvedValue(json(201, { ...blessing(9), text: { vi: 'Mới' } }));
    await submit(first(dom.root, (el) => el.localName === 'form'));
    expect(dom.root.findAll(hasClass('bl-item')).map((r) => r.getAttribute('id'))).toEqual(['b-2']);
    expect(summary()).toBe('4 thông điệp, 3 đang bật');
    expect(first(dom.root, hasClass('notice--success')).textContent).toContain(
      'không có trong bộ lọc Đang tắt',
    );
  });

  it('bộ lọc Đang tắt: thêm nhiều thông điệp → thông báo nói vì sao chúng không hiện trong danh sách', async () => {
    await mount(page([blessing(2, false)], { all: 3, active: 2, total: 1 }), 'inactive');
    await type(byId(dom, 'f-bulk'), 'A\n\nB');
    fetchMock
      .mockResolvedValueOnce(json(201, blessing(8)))
      .mockResolvedValueOnce(json(201, blessing(9)));
    const form = first(dom.root, hasClass('bulk-body'));
    await submit(form);
    expect(dom.root.findAll(hasClass('bl-item')).map((r) => r.getAttribute('id'))).toEqual(['b-2']);
    const notice = first(form, hasClass('notice--success'));
    expect(notice.textContent).toContain('Đã lưu 2 thông điệp.');
    expect(notice.textContent).toContain('không có trong bộ lọc Đang tắt');
    // Vùng status (trình đọc màn hình) cũng nói câu đó, không chỉ thông báo nhìn thấy.
    const status = form.findAll((el) => el.getAttribute('role') === 'status')[0];
    expect(status?.textContent).toContain('không có trong bộ lọc Đang tắt');
  });

  it('khoá theo số đang bật dự kiến: đang bật một thông điệp (chưa xong) không mở khoá thông điệp đang bật duy nhất', async () => {
    await mount(page([blessing(2), blessing(1, false)], { all: 2, active: 1 }));
    const respond = holdNext();
    await flip(byId(dom, 'bl-1-switch'));
    // Bật có thể lỗi: tới khi máy chủ xác nhận, thông điệp 2 vẫn là thông điệp đang bật duy nhất.
    expect(byId(dom, 'bl-2-switch').getAttribute('aria-disabled')).toBe('true');
    // Chính hàng đang bật chỉ bận, không mang dòng giải thích khoá VAL-17 (WB5 M4).
    expect(byId(dom, 'b-1').findAll(hasClass('bl-lock'))).toHaveLength(0);
    expect(byId(dom, 'bl-1-switch').getAttribute('aria-describedby')).toBeNull();
    await respond(json(200, { ...blessing(1), updated_at: '2026-12-02T00:00:00.000Z' }));
    expect(byId(dom, 'bl-2-switch').hasAttribute('aria-disabled')).toBe(false);
  });

  it('hàng đang chờ xoá không bị khoá (không hiện dòng giải thích VAL-17)', async () => {
    await mount(page([blessing(2), blessing(1)], { all: 2, active: 2 }));
    const respond = holdNext();
    await click(byId(dom, 'bl-2-del'));
    await click(first(openDialog(dom)!, byButton('Xoá vĩnh viễn')));
    // Hàng đang xoá chỉ bận (aria-busy), không mang dòng giải thích khoá.
    expect(byId(dom, 'b-2').findAll(hasClass('bl-lock'))).toHaveLength(0);
    expect(byId(dom, 'bl-2-switch').getAttribute('aria-describedby')).toBeNull();
    // Hàng còn lại thì khoá: sau khi xoá xong chỉ còn nó đang bật.
    expect(byId(dom, 'bl-1-switch').getAttribute('aria-disabled')).toBe('true');
    await respond(new Response(null, { status: 204 }));
  });
});
