// Danh sách Reader quản trị (T5.10; PG-11, CMP-70): hàng theo thứ tự, "Còn thiếu N mục", thẻ "Hồ sơ
// của bạn", tóm tắt; chế độ đổi thứ tự lưu một lần qua `PUT /api/admin/sort-order/readers`, lỗi giữ
// nguyên thứ tự đang xếp, 400 khoá Lưu và chỉ còn "Tải lại danh sách". Gói theo nhóm (T5.11; PG-13):
// mỗi nhóm một h2, đổi thứ tự chỉ trong cùng nhóm, PUT gửi đủ mọi id nối theo thứ tự nhóm.
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EntityList from '../../src/components/admin/EntityList';
import GroupedEntityList from '../../src/components/admin/GroupedEntityList';
import ReorderMode from '../../src/components/admin/ReorderMode';
import { SNACKBAR_EVENT } from '../../src/components/admin/lib/snackbar';
import type { EntityGroupView, EntityListItemView } from '../../src/shared/admin-views';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const item = (id: string, name: string, patch: Partial<EntityListItemView> = {}) => ({
  id,
  name,
  href: `/admin/readers/${id}`,
  sub: 'Trung Hoa, Trương Quả Lão',
  thumbnailUrl: `https://media.example.test/${id}.webp`,
  isActive: true,
  missingCount: 0,
  mine: false,
  ...patch,
});

const ITEMS: EntityListItemView[] = [
  item('meo', 'Mèo', { mine: true }),
  item('lan-uyen', 'Lan Uyên'),
  item('jane', 'Jane', { isActive: false, missingCount: 3, thumbnailUrl: null }),
];

describe('EntityList (render phía server)', () => {
  it('hàng theo thứ tự đầu vào, mỗi hàng là link tới form sửa; "Còn thiếu N mục", "Hồ sơ của bạn"', async () => {
    const root = await renderComponent(EntityList, { label: 'Danh sách Reader', items: ITEMS });
    const rows = root.querySelectorAll('li.ent-row');
    expect(rows.map((r) => r.querySelector('.ent-name-text')?.text)).toEqual([
      'Mèo',
      'Lan Uyên',
      'Jane',
    ]);
    expect(rows.map((r) => r.querySelector('a.ent-link')?.getAttribute('href'))).toEqual([
      '/admin/readers/meo',
      '/admin/readers/lan-uyen',
      '/admin/readers/jane',
    ]);
    expect(rows[0]?.querySelector('.tag--mine')?.text).toBe('Hồ sơ của bạn');
    expect(rows[1]?.querySelector('.tag--mine')).toBeNull();
    expect(rows[2]?.querySelector('.tag--warn')?.text).toBe('Còn thiếu 3 mục');
    expect(rows[0]?.querySelector('.tag--warn')).toBeNull();
    expect(rows[2]?.querySelector('.state-pill')?.text).toBe('Đang ẩn');
    expect(rows[2]?.querySelector('.ent-thumb')?.hasAttribute('data-empty')).toBe(true);
    expect(rows[0]?.querySelector('.ent-thumb img')?.getAttribute('src')).toBe(
      'https://media.example.test/meo.webp',
    );
  });
});

describe('ReorderMode (render phía server)', () => {
  it('tóm tắt và nút Thêm Reader; dưới hai hồ sơ thì Đổi thứ tự tắt kèm lý do', async () => {
    const root = await renderComponent(ReorderMode, {
      collection: 'readers',
      items: ITEMS,
      addHref: '/admin/readers/new',
      viewHref: '/ve-chung-toi#reader',
    });
    expect(root.querySelector('.list-summary')?.text).toBe('3 hồ sơ: 2 đang hiện, 1 đang ẩn.');
    expect(root.querySelector('.list-toolbar a')?.getAttribute('href')).toBe('/admin/readers/new');

    const one = await renderComponent(ReorderMode, {
      collection: 'readers',
      items: [ITEMS[0]],
      addHref: '/admin/readers/new',
      viewHref: '/ve-chung-toi#reader',
    });
    const summary = one.querySelector('.list-summary');
    expect(summary?.text).toBe('1 hồ sơ, đang hiện. Cần ít nhất hai hồ sơ để đổi thứ tự.');
    const button = one.querySelector('.list-toolbar button');
    expect(button?.hasAttribute('disabled')).toBe(true);
    expect(button?.getAttribute('aria-describedby')).toBe(summary?.getAttribute('id'));
  });
});

type Dom = { doc: FakeDocument; root: FakeElement; snacks: string[] };

function setup(): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  resetFocus();
  const snacks: string[] = [];
  doc.addEventListener(SNACKBAR_EVENT, (e) => {
    snacks.push((e as CustomEvent<{ message: string }>).detail.message);
  });
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root, snacks };
}

const byText = (text: string) => (el: FakeElement) =>
  el.localName === 'button' && el.textContent.trim() === text;
const byLabel = (label: string) => (el: FakeElement) => el.getAttribute('aria-label') === label;

function first(dom: Dom, match: (el: FakeElement) => boolean): FakeElement {
  const el = dom.root.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

async function click(el: FakeElement) {
  await act(async () => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

const names = (dom: Dom) =>
  dom.root
    .findAll((el) => el.getAttribute('class') === 'ent-name-text')
    .map((el) => el.textContent);

describe('ReorderMode: đổi thứ tự trên DOM', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    dom = setup();
    fetchMock = vi.fn();
    await act(() =>
      render(
        h(ReorderMode, {
          collection: 'readers',
          items: ITEMS,
          addHref: '/admin/readers/new',
          viewHref: '/ve-chung-toi#reader',
          fetch: fetchMock as unknown as typeof fetch,
        }),
        dom.root as unknown as Element,
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('Đổi thứ tự → nút lên/xuống, focus nút đầu tiên bật được; đưa xuống giữ focus và báo vị trí', async () => {
    await click(first(dom, byText('Đổi thứ tự')));
    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('reorder');
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa Mèo xuống vị trí 2');

    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    expect(names(dom)).toEqual(['Lan Uyên', 'Mèo', 'Jane']);
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa Mèo xuống vị trí 3');
    expect(dom.root.findAll((el) => el.getAttribute('role') === 'status')[0]?.textContent).toBe(
      'Đã đưa Mèo tới vị trí 2 trên 3.',
    );

    // Tới hàng cuối: nút xuống tắt, focus sang nút lên của cùng hàng.
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 3')));
    expect(names(dom)).toEqual(['Lan Uyên', 'Jane', 'Mèo']);
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa Mèo lên vị trí 2');
  });

  it('Lưu thứ tự gửi đủ mọi id theo thứ tự mới; xong thì thoát chế độ, báo đã lưu, focus Đổi thứ tự', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ids: ['lan-uyen', 'meo', 'jane'] }), { status: 200 }),
    );
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Lưu thứ tự')));

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/admin/sort-order/readers');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(String(init.body))).toEqual({ ids: ['lan-uyen', 'meo', 'jane'] });

    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('list');
    expect(names(dom)).toEqual(['Lan Uyên', 'Mèo', 'Jane']);
    expect(dom.root.textContent).toContain(
      'Đã lưu thứ tự. Trang Về chúng tôi và các trang gói đã cập nhật.',
    );
    expect(focusedElement()?.textContent.trim()).toBe('Đổi thứ tự');
  });

  it('mất mạng: thứ tự đang xếp giữ nguyên, thông báo đỏ + Lưu lại', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Lưu thứ tự')));

    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('reorder');
    expect(names(dom)).toEqual(['Lan Uyên', 'Mèo', 'Jane']);
    expect(dom.root.textContent).toContain('Chưa lưu được thứ tự vì mất kết nối mạng');
    expect(dom.root.findAll(byText('Lưu lại'))).toHaveLength(1);
  });

  it('400 (danh sách đổi ở nơi khác): thông báo vàng + Tải lại danh sách, Lưu thứ tự tắt', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_FAILED',
            message: 'x',
            fields: [{ path: 'ids', code: 'min_items', message: 'x' }],
          },
        }),
        { status: 400 },
      ),
    );
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Lưu thứ tự')));

    expect(dom.root.textContent).toContain('Danh sách Reader vừa thay đổi ở nơi khác');
    expect(dom.root.findAll(byText('Tải lại danh sách'))).toHaveLength(1);
    const locked = first(dom, byText('Lưu thứ tự'));
    expect(locked.hasAttribute('disabled')).toBe(false);
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    // Khoá: bấm nữa không gửi thêm PUT.
    await click(locked);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Huỷ vẫn còn: thoát chế độ, trả thứ tự cũ.
    await click(first(dom, byText('Huỷ, giữ thứ tự cũ')));
    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('list');
    expect(names(dom)).toEqual(['Mèo', 'Lan Uyên', 'Jane']);
  });

  it('rời trang khi thứ tự mới chưa lưu: beforeunload bị chặn; "Tải lại danh sách" tắt chặn rồi tải lại', async () => {
    const unload = () => {
      const e = new Event('beforeunload', { cancelable: true });
      (window as unknown as EventTarget).dispatchEvent(e);
      return e.defaultPrevented;
    };
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    expect(unload()).toBe(false);
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    expect(unload()).toBe(true);

    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'VALIDATION_FAILED', message: 'x' } }), {
        status: 400,
      }),
    );
    await click(first(dom, byText('Lưu thứ tự')));
    await click(first(dom, byText('Tải lại danh sách')));
    expect(reload).toHaveBeenCalledOnce();
    expect(unload()).toBe(false);
  });

  it('đang lưu: lên/xuống và Huỷ mang aria-disabled, bấm không đổi gì, chỉ một PUT', async () => {
    let resolve: (res: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Lưu thứ tự')));

    const down = first(dom, byLabel('Đưa Lan Uyên xuống vị trí 2'));
    const cancel = first(dom, byText('Huỷ, giữ thứ tự cũ'));
    expect(down.getAttribute('aria-disabled')).toBe('true');
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    const saveButton = first(dom, (el) => el.getAttribute('aria-busy') === 'true');
    expect(saveButton.getAttribute('aria-disabled')).toBe('true');
    await click(down);
    await click(cancel);
    await click(saveButton);
    expect(names(dom)).toEqual(['Lan Uyên', 'Mèo', 'Jane']);
    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('reorder');
    expect(fetchMock).toHaveBeenCalledOnce();

    await act(async () => {
      resolve(new Response(JSON.stringify({ ids: ['lan-uyen', 'meo', 'jane'] }), { status: 200 }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('list');
  });

  it('500: thông báo có mã yêu cầu; "Lưu lại" gửi PUT lần hai cùng thứ tự', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'INTERNAL', message: 'x' } }), {
          status: 500,
          headers: { 'X-Request-Id': 'req-500' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ids: ['lan-uyen', 'meo', 'jane'] }), { status: 200 }),
      );
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Lưu thứ tự')));

    expect(dom.root.textContent).toContain('req-500');
    expect(names(dom)).toEqual(['Lan Uyên', 'Mèo', 'Jane']);
    await click(first(dom, byText('Lưu lại')));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ ids: ['lan-uyen', 'meo', 'jane'] });
    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('list');
  });

  it('Huỷ: trả thứ tự cũ, báo Snackbar, focus về Đổi thứ tự', async () => {
    await click(first(dom, byText('Đổi thứ tự')));
    await click(first(dom, byLabel('Đưa Mèo xuống vị trí 2')));
    await click(first(dom, byText('Huỷ, giữ thứ tự cũ')));

    expect(dom.root.find('ul')?.getAttribute('data-mode')).toBe('list');
    expect(names(dom)).toEqual(['Mèo', 'Lan Uyên', 'Jane']);
    expect(dom.snacks).toEqual(['Đã huỷ. Thứ tự trên website giữ như cũ.']);
    expect(focusedElement()?.textContent.trim()).toBe('Đổi thứ tự');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

const pkg = (id: string, name: string, patch: Partial<EntityListItemView> = {}) => ({
  ...item(id, name),
  href: `/admin/packages/${id}`,
  sub: 'Reader: Mèo, Lan Uyên',
  thumbnailUrl: null,
  price: { text: '99.000đ', empty: false },
  warnTags: [],
  ...patch,
});

const GROUPS: EntityGroupView[] = [
  {
    id: 'hien-tai',
    name: 'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai',
    addHref: '/admin/packages/new?category=hien-tai',
    items: [
      pkg('tarot-basic', 'Tarot basic'),
      pkg('ban-do-sao', 'Bản đồ sao cơ bản', {
        isActive: false,
        missingCount: 3,
        price: { text: 'Chưa có giá', srText: ', website hiện Liên hệ', empty: true },
      }),
      pkg('chuyen-sau', 'Tarot chuyên sâu', {
        sub: 'Chưa có Reader nhận gói',
        warnTags: ['Website hiện Sắp ra mắt'],
      }),
    ],
  },
  {
    id: 'vong-lap-tam-thuc',
    name: 'Gọi tên vòng lặp tâm thức',
    addHref: '/admin/packages/new?category=vong-lap-tam-thuc',
    items: [],
  },
  {
    id: 'su-menh',
    name: 'Giải mã sứ mệnh và bài học linh hồn',
    addHref: '/admin/packages/new?category=su-menh',
    items: [pkg('su-menh-a', 'Sứ mệnh A'), pkg('su-menh-b', 'Sứ mệnh B')],
  },
];

const packageProps = {
  collection: 'packages',
  groups: GROUPS,
  addHref: '/admin/packages/new',
  viewHref: '/dich-vu',
};

describe('GroupedEntityList (render phía server)', () => {
  it('mỗi nhóm một h2 theo thứ tự; hàng gói: giá, "Chưa có giá" + chữ ẩn, thẻ Sắp ra mắt', async () => {
    const root = await renderComponent(GroupedEntityList, { groups: GROUPS });
    const sections = root.querySelectorAll('section.ent-group');
    expect(sections.map((s) => s.querySelector('h2.ent-group-title')?.text)).toEqual(
      GROUPS.map((g) => g.name),
    );
    const firstGroup = sections[0];
    expect(firstGroup?.querySelector('ul')?.getAttribute('aria-labelledby')).toBe(
      firstGroup?.querySelector('h2')?.getAttribute('id'),
    );
    const rows = firstGroup?.querySelectorAll('a.ent-link.ent-link--pkg') ?? [];
    expect(rows.map((r) => r.getAttribute('href'))).toEqual([
      '/admin/packages/tarot-basic',
      '/admin/packages/ban-do-sao',
      '/admin/packages/chuyen-sau',
    ]);
    expect(rows[0]?.querySelector('.ent-thumb')).toBeNull();
    expect(rows[0]?.querySelector('.ent-price')?.text).toBe('99.000đ');
    const empty = rows[1]?.querySelector('.ent-price');
    expect(empty?.hasAttribute('data-empty')).toBe(true);
    expect(empty?.text).toBe('Chưa có giá, website hiện Liên hệ');
    expect(empty?.querySelector('.sr-only')?.text).toBe(', website hiện Liên hệ');
    expect(rows[1]?.querySelector('.tag--warn')?.text).toBe('Còn thiếu 3 mục');
    expect(rows[2]?.querySelectorAll('.tag--warn').map((t) => t.text)).toEqual([
      'Website hiện Sắp ra mắt',
    ]);
  });

  it('nhóm chưa có gói: hàng viền đứt + link "Thêm gói vào nhóm này" chọn sẵn nhóm', async () => {
    const root = await renderComponent(GroupedEntityList, { groups: GROUPS });
    const group = root.querySelectorAll('section.ent-group')[1];
    expect(group?.querySelector('ul')).toBeNull();
    const empty = group?.querySelector('.ent-group-empty');
    expect(empty?.text).toContain('Nhóm này chưa có gói nên không hiện trên website.');
    expect(empty?.querySelector('a')?.getAttribute('href')).toBe(
      '/admin/packages/new?category=vong-lap-tam-thuc',
    );
  });

  it('ReorderMode theo nhóm: tóm tắt đếm mọi gói; Đổi thứ tự bật khi có nhóm ≥ 2 gói', async () => {
    const root = await renderComponent(ReorderMode, packageProps);
    expect(root.querySelector('.list-summary')?.text).toBe('5 gói: 4 đang hiện, 1 đang ẩn.');
    expect(root.querySelector('.list-toolbar button')?.hasAttribute('disabled')).toBe(false);
    expect(root.querySelectorAll('h2.ent-group-title')).toHaveLength(3);

    const single = await renderComponent(ReorderMode, {
      ...packageProps,
      groups: [GROUPS[1], { ...GROUPS[2], items: [GROUPS[2]?.items[0]] }],
    });
    expect(single.querySelector('.list-summary')?.text).toBe(
      '1 gói, đang hiện. Mỗi nhóm cần ít nhất hai gói để đổi thứ tự.',
    );
    expect(single.querySelector('.list-toolbar button')?.hasAttribute('disabled')).toBe(true);
  });
});

describe('ReorderMode theo nhóm: đổi thứ tự trên DOM', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    dom = setup();
    fetchMock = vi.fn();
    await act(() =>
      render(
        h(ReorderMode, {
          collection: 'packages',
          groups: GROUPS,
          addHref: '/admin/packages/new',
          viewHref: '/dich-vu',
          fetch: fetchMock as unknown as typeof fetch,
        }),
        dom.root as unknown as Element,
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('nút lên/xuống chỉ trong nhóm, nhãn "trong nhóm"; PUT gửi đủ mọi id nối theo thứ tự nhóm', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ids: [] }), { status: 200 }));
    await click(first(dom, byText('Đổi thứ tự')));
    expect(focusedElement()?.getAttribute('aria-label')).toBe(
      'Đưa Tarot basic xuống vị trí 2 trong nhóm',
    );
    // Hàng cuối của nhóm đầu không xuống sang nhóm sau; hàng đầu nhóm sau không lên được.
    const lastDown = first(dom, byLabel('Đưa Tarot chuyên sâu xuống vị trí 4 trong nhóm'));
    expect(lastDown.hasAttribute('disabled')).toBe(true);
    const firstUp = first(dom, byLabel('Đưa Sứ mệnh A lên vị trí 0 trong nhóm'));
    expect(firstUp.hasAttribute('disabled')).toBe(true);

    await click(first(dom, byLabel('Đưa Sứ mệnh B lên vị trí 1 trong nhóm')));
    expect(names(dom)).toEqual([
      'Tarot basic',
      'Bản đồ sao cơ bản',
      'Tarot chuyên sâu',
      'Sứ mệnh B',
      'Sứ mệnh A',
    ]);
    expect(dom.root.findAll((el) => el.getAttribute('role') === 'status')[0]?.textContent).toBe(
      'Đã đưa Sứ mệnh B tới vị trí 1 trên 2 trong nhóm.',
    );
    // Lên tới đầu nhóm: nút lên tắt, focus sang nút xuống của cùng hàng.
    expect(focusedElement()?.getAttribute('aria-label')).toBe(
      'Đưa Sứ mệnh B xuống vị trí 2 trong nhóm',
    );

    await click(first(dom, byText('Lưu thứ tự')));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/admin/sort-order/packages');
    expect(JSON.parse(String(init.body))).toEqual({
      ids: ['tarot-basic', 'ban-do-sao', 'chuyen-sau', 'su-menh-b', 'su-menh-a'],
    });
    expect(dom.root.textContent).toContain(
      'Đã lưu thứ tự. Trang chủ và trang Gói dịch vụ đã cập nhật.',
    );
    expect(dom.root.findAll((el) => el.localName === 'h2')).toHaveLength(3);
  });

  it('nhóm trống ở chế độ đổi thứ tự không có link Thêm gói', async () => {
    await click(first(dom, byText('Đổi thứ tự')));
    const empty = dom.root.findAll((el) => el.getAttribute('class') === 'ent-group-empty')[0];
    expect(empty?.textContent).toContain('Nhóm này chưa có gói nên không hiện trên website.');
    expect(empty?.findAll((el) => el.localName === 'a')).toHaveLength(0);
  });
});
