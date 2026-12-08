// Danh sách sửa tại chỗ (T5.12; CMP-72 CatalogList, CMP-74 RuleMessage, CMP-75 BoundaryNote, D-17):
// render phía server (dòng "Dùng trong hồ sơ: …", tab, aria-label) và thao tác trên DOM giả: hộp
// "Chưa xoá được" mở ngay cho mục đang dùng (không gọi DELETE), 409 IN_USE sau khi xác nhận, lưu một
// dòng, mỗi lúc một dòng mở, lên/xuống lưu ngay, lời nhắc chủ đề tình cảm khi gõ (trễ 250 ms).
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BoundaryNote from '../../src/components/admin/BoundaryNote.astro';
import CatalogList, { TopicList } from '../../src/components/admin/CatalogList';
import RuleMessage from '../../src/components/admin/RuleMessage';
import { SNACKBAR_EVENT } from '../../src/components/admin/lib/snackbar';
import { RULE_DELAY_MS } from '../../src/components/admin/lib/topic-rule';
import type {
  CatalogAdminView,
  LineageRecord,
  TopicRecord,
  Usage,
} from '../../src/shared/api-types';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const T = '2026-12-01T00:00:00.000Z';
const reader = (id: string, label: string): Usage => ({
  entity_type: 'reader',
  entity_id: id,
  label,
});
const pkg = (id: string, label: string): Usage => ({
  entity_type: 'package',
  entity_id: id,
  label,
});
const base = { sort_order: 1, created_at: T, updated_at: T };

function catalog(): CatalogAdminView {
  return {
    lineages: [
      {
        id: 'greek',
        name: { vi: 'Hy Lạp' },
        figure: { vi: 'Athena' },
        ...base,
        usages: [reader('lan-uyen', 'Lan Uyên')],
      },
      {
        id: 'egyptian',
        name: { vi: 'Ai Cập' },
        figure: { vi: 'Isis' },
        ...base,
        usages: [reader('jane', 'Jane')],
      },
      { id: 'thu-nghiem', name: { vi: 'Thử nghiệm' }, figure: { vi: 'Tạm' }, ...base, usages: [] },
    ],
    tools: [
      {
        id: 'tarot-rider',
        name: { vi: 'Tarot Rider' },
        type: 'tarot_deck',
        photos: [
          {
            id: 'm1',
            url: 'https://media.example.test/m1.webp',
            kind: 'image',
            original_filename: 'rider.webp',
            content_type: 'image/webp',
            size_bytes: 1000,
            width: 800,
            height: 1200,
          },
        ],
        ...base,
        usages: [reader('jane', 'Jane')],
      },
      {
        id: 'isis-oracle',
        name: { vi: 'Isis Oracle' },
        type: 'oracle_deck',
        photos: [],
        ...base,
        usages: [],
      },
    ],
    categories: [
      {
        id: 'cau-hoi',
        name: { vi: 'Câu hỏi hiện tại' },
        ...base,
        usages: [pkg('tarot-basic', 'Tarot basic'), pkg('ban-do-sao-co-ban', 'Bản đồ sao cơ bản')],
      },
    ],
  };
}

const TOPICS: TopicRecord[] = [
  { id: 'work', name: { vi: 'Công việc' }, ...base },
  { id: 'family', name: { vi: 'Gia đình' }, ...base },
];

describe('CatalogList (render phía server)', () => {
  it('mỗi dòng chảy có "Dùng trong hồ sơ: …" hoặc "Chưa có Reader nào chọn"; nút có tên mục', async () => {
    const root = await renderComponent(CatalogList, { catalog: catalog() });
    const section = root.querySelector('#s-dong-chay');
    const rows = section?.querySelectorAll('li.cl-row') ?? [];
    expect(rows.map((r) => r.querySelector('.cl-name')?.text)).toEqual([
      'Hy Lạp',
      'Ai Cập',
      'Thử nghiệm',
    ]);
    expect(rows.map((r) => r.querySelector('.cl-sub')?.text)).toEqual(['Athena', 'Isis', 'Tạm']);
    expect(rows.map((r) => r.querySelector('.cl-use')?.text)).toEqual([
      'Dùng trong hồ sơ: Lan Uyên',
      'Dùng trong hồ sơ: Jane',
      'Chưa có Reader nào chọn',
    ]);
    const labels = rows[0]?.querySelectorAll('button').map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual([
      'Sửa dòng chảy Hy Lạp',
      'Đưa Hy Lạp lên trên',
      'Đưa Hy Lạp xuống dưới',
      'Xoá dòng chảy Hy Lạp',
    ]);
    // Mũi tên ở đầu, cuối tắt; nút xoá luôn bấm được.
    expect(
      rows[0]?.querySelector('[aria-label="Đưa Hy Lạp lên trên"]')?.hasAttribute('disabled'),
    ).toBe(true);
    expect(
      rows[2]?.querySelector('[aria-label="Đưa Thử nghiệm xuống dưới"]')?.hasAttribute('disabled'),
    ).toBe(true);
    expect(
      rows[0]?.querySelector('[aria-label="Xoá dòng chảy Hy Lạp"]')?.hasAttribute('disabled'),
    ).toBe(false);
    expect(section?.querySelector('.cl-count')?.text).toBe('3 mục');
    expect(section?.querySelector('.cl-foot button')?.text.trim()).toBe('Thêm dòng chảy');
  });

  it('ba tab dạng link (#dong-chay, #cong-cu, #nhom-dich-vu); render đầu chỉ hiện tab đầu', async () => {
    const root = await renderComponent(CatalogList, { catalog: catalog() });
    const links = root.querySelectorAll('nav.seg a');
    expect(links.map((a) => [a.text.trim(), a.getAttribute('href')])).toEqual([
      ['Dòng chảy', '/admin/catalog#dong-chay'],
      ['Công cụ', '/admin/catalog#cong-cu'],
      ['Nhóm dịch vụ', '/admin/catalog#nhom-dich-vu'],
    ]);
    expect(links[0]?.getAttribute('aria-current')).toBe('true');
    expect(root.querySelector('#s-dong-chay')?.hasAttribute('hidden')).toBe(false);
    expect(root.querySelector('#s-cong-cu')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('#s-nhom-dich-vu')?.hasAttribute('hidden')).toBe(true);
  });

  it('công cụ: ảnh đầu 56 px hoặc ô trống, loại và số ảnh; nhóm: "N gói: …"; lời nhắc Q-A21 ở nhóm', async () => {
    const root = await renderComponent(CatalogList, { catalog: catalog(), agreementNote: true });
    const tools = root.querySelectorAll('#s-cong-cu li.cl-row');
    expect(tools[0]?.querySelector('.cl-thumb img')?.getAttribute('src')).toBe(
      'https://media.example.test/m1.webp',
    );
    expect(tools[0]?.querySelector('.cl-sub')?.text).toBe('Bộ bài Tarot, 1 ảnh bộ bài');
    expect(tools[0]?.querySelector('.cl-use')?.text).toBe('Dùng trong hồ sơ: Jane');
    expect(tools[1]?.querySelector('.cl-thumb--empty')).not.toBeNull();
    expect(tools[1]?.querySelector('.cl-sub')?.text).toBe('Bộ bài Oracle, chưa có ảnh');
    const category = root.querySelector('#s-nhom-dich-vu li.cl-row');
    expect(category?.querySelector('.cl-use')?.text).toBe('2 gói: Tarot basic, Bản đồ sao cơ bản');
    expect(root.querySelector('#s-nhom-dich-vu .notice--info')?.text).toContain(
      'nhóm dịch vụ và gói do chủ dự án sửa',
    );
    expect(root.querySelector('#s-dong-chay .notice--info')).toBeNull();
  });

  it('danh sách trống: câu giải thích, không có ul', async () => {
    const root = await renderComponent(CatalogList, {
      catalog: { lineages: [], tools: [], categories: [] },
    });
    expect(root.querySelector('#s-dong-chay ul')).toBeNull();
    expect(root.querySelector('#s-dong-chay .list-empty')?.text).toBe(
      'Chưa có dòng chảy nào. Reader cần chọn một dòng chảy thì hồ sơ mới lưu được.',
    );
  });
});

describe('Chủ đề: TopicList, BoundaryNote, RuleMessage (render phía server)', () => {
  it('TopicList: dòng chủ đề, không có dòng nơi dùng, nút Thêm chủ đề', async () => {
    const root = await renderComponent(TopicList, { topics: TOPICS });
    expect(
      root.querySelectorAll('li.cl-row').map((r) => r.querySelector('.cl-name')?.text),
    ).toEqual(['Công việc', 'Gia đình']);
    expect(root.querySelector('.cl-use')).toBeNull();
    expect(root.querySelector('.cl-foot button')?.text.trim()).toBe('Thêm chủ đề');
    expect(root.querySelector('.rule-msg')).toBeNull();
  });

  it('dòng chủ đề tình cảm lọt vào D1 (vi hoặc en): vẫn hiện, có RuleMessage để đổi tên hoặc xoá', async () => {
    const root = await renderComponent(TopicList, {
      topics: [
        ...TOPICS,
        { id: 'hen-ho', name: { vi: 'Tình cảm, hẹn hò' }, ...base },
        { id: 'love', name: { vi: 'Đời sống', en: 'Love life' }, ...base },
      ],
    });
    const rows = root.querySelectorAll('li.cl-row');
    expect(rows.map((r) => r.querySelector('.cl-name')?.text)).toEqual([
      'Công việc',
      'Gia đình',
      'Tình cảm, hẹn hò',
      'Đời sống',
    ]);
    expect(rows.map((r) => r.querySelector('.rule-msg') !== null)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(rows[2]?.querySelector('.rule-title')?.text).toBe('Nhóm không nhận xem về tình cảm');
  });

  it('BoundaryNote cố định: ranh giới và link tới nội dung chung scope_disclaimer', async () => {
    const root = await renderComponent(BoundaryNote);
    const note = root.querySelector('section.boundary-note');
    expect(note?.querySelector('.boundary-title')?.text.trim()).toBe('Không xem về tình cảm');
    expect(note?.text).toContain(
      'gia đình, bạn bè, đồng nghiệp được xem; người yêu và hẹn hò thì không',
    );
    expect(note?.text).not.toContain('vợ chồng');
    const link = note?.querySelector('a.link');
    expect(link?.getAttribute('href')).toBe('/admin/content/scope_disclaimer');
    expect(link?.text.trim()).toBe('Nội dung chung, mục Ranh giới chủ đề');
    // Không đóng được: không có nút.
    expect(note?.querySelector('button')).toBeNull();
  });

  it('RuleMessage: "Nhóm không nhận xem về tình cảm" + gợi ý Gia đình, Các mối quan hệ', async () => {
    const root = await renderComponent(RuleMessage, { id: 'f-name-vi-rule' });
    const box = root.querySelector('.rule-msg');
    expect(box?.getAttribute('id')).toBe('f-name-vi-rule');
    expect(box?.querySelector('.rule-title')?.text).toBe('Nhóm không nhận xem về tình cảm');
    expect(box?.text).toContain('Gia đình hoặc Các mối quan hệ');
  });
});

// ---------- DOM giả ----------

type Dom = { doc: FakeDocument; root: FakeElement; snacks: string[] };

function setup(hash = ''): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('location', { hash, reload: vi.fn() });
  vi.stubGlobal('history', { replaceState: vi.fn() });
  resetFocus();
  const snacks: string[] = [];
  doc.addEventListener(SNACKBAR_EVENT, (e) => {
    snacks.push((e as CustomEvent<{ message: string }>).detail.message);
  });
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root, snacks };
}

const byLabel = (label: string) => (el: FakeElement) => el.getAttribute('aria-label') === label;
const byButton = (text: string) => (el: FakeElement) =>
  el.localName === 'button' && el.textContent.trim() === text;
const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);

function first(scope: FakeElement, match: (el: FakeElement) => boolean): FakeElement {
  const el = scope.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

const byId = (dom: Dom, id: string) => dom.doc.getElementById(id) as FakeElement;

/** Bấm rồi chờ request (promise) và render xong. */
async function click(el: FakeElement) {
  await act(async () => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

async function type(el: FakeElement, value: string) {
  await act(() => {
    Object.assign(el, { value });
    el.dispatchEvent(new Event('input'));
  });
}

async function submit(dom: Dom) {
  await act(async () => {
    dom.root.find('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

const openDialog = (dom: Dom) => dom.root.findAll((el) => el.localName === 'dialog' && el.open)[0];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('CatalogList trên DOM', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;

  async function mount(hash = '', agreementNote = false) {
    dom = setup(hash);
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(h(CatalogList, { catalog: catalog(), agreementNote }), dom.root as unknown as Element),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mở tab theo hash (#cong-cu), đổi tab khi hash đổi; hash lạ → tab đầu', async () => {
    await mount('#cong-cu');
    expect(byId(dom, 's-cong-cu').hidden).toBe(false);
    expect(byId(dom, 's-dong-chay').hidden).toBe(true);
    expect(
      first(dom.root, (el) => el.getAttribute('aria-current') === 'true').textContent.trim(),
    ).toBe('Công cụ');

    await act(() => {
      Object.assign(location, { hash: '#nhom-dich-vu' });
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(byId(dom, 's-nhom-dich-vu').hidden).toBe(false);
    expect(byId(dom, 's-cong-cu').hidden).toBe(true);

    await act(() => {
      Object.assign(location, { hash: '#khong-co' });
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(byId(dom, 's-dong-chay').hidden).toBe(false);
  });

  it('xoá mục đang dùng: mở ngay "Chưa xoá được", không gọi DELETE; link tới nơi dùng', async () => {
    await mount();
    await click(first(dom.root, byLabel('Xoá dòng chảy Hy Lạp')));
    expect(fetchMock).not.toHaveBeenCalled();
    const dialog = openDialog(dom);
    expect(dialog?.find('h2')?.textContent).toBe('Chưa xoá được “Hy Lạp”');
    expect(dialog?.textContent).toContain('Dòng chảy này đang được chọn trong hồ sơ của:');
    expect(dialog?.textContent).not.toContain('vừa được dùng');
    const link = dialog?.find('a');
    expect([link?.getAttribute('href'), link?.textContent]).toEqual([
      '/admin/readers/lan-uyen',
      'Lan Uyên',
    ]);
    expect(dialog?.textContent).toContain('bấm Sửa thay vì xoá');

    await click(first(dialog as FakeElement, byButton('Đã hiểu')));
    expect(openDialog(dom)).toBeUndefined();
  });

  it('nhóm đang có gói: "Nhóm này đang có 2 gói:", link tới trang sửa gói', async () => {
    await mount('#nhom-dich-vu');
    await click(first(dom.root, byLabel('Xoá nhóm dịch vụ Câu hỏi hiện tại')));
    const dialog = openDialog(dom);
    expect(dialog?.textContent).toContain('Nhóm này đang có 2 gói:');
    expect(
      dialog?.findAll((el) => el.localName === 'a').map((a) => a.getAttribute('href')),
    ).toEqual(['/admin/packages/tarot-basic', '/admin/packages/ban-do-sao-co-ban']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('xác nhận xoá nhưng DELETE gặp 409 IN_USE: hộp "vừa được dùng" với usages của lỗi', async () => {
    await mount();
    await click(first(dom.root, byLabel('Xoá dòng chảy Thử nghiệm')));
    const confirm = openDialog(dom);
    expect(confirm?.find('h2')?.textContent).toBe('Xoá dòng chảy “Thử nghiệm”?');
    expect(confirm?.textContent).toContain(
      'Dòng chảy này biến mất khỏi danh sách chọn trong hồ sơ Reader.',
    );

    fetchMock.mockResolvedValue(
      json(409, {
        error: { code: 'IN_USE', message: 'x', usages: [reader('meo', 'Mèo')] },
      }),
    );
    await click(first(confirm as FakeElement, byButton('Xoá')));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/lineages/thu-nghiem', 'DELETE']);

    const dialog = openDialog(dom);
    expect(dialog?.find('h2')?.textContent).toBe('Chưa xoá được “Thử nghiệm”');
    expect(dialog?.textContent).toContain(
      'Trong lúc bạn xác nhận, mục này vừa được dùng ở nơi khác. Dòng chảy này đang được chọn trong hồ sơ của:',
    );
    expect(dialog?.find('a')?.getAttribute('href')).toBe('/admin/readers/meo');
    // Dòng cập nhật nơi dùng; lần bấm Xoá sau mở thẳng hộp "Chưa xoá được".
    expect(byId(dom, 's-dong-chay').textContent).toContain('Dùng trong hồ sơ: Mèo');
  });

  it('đóng hộp "Chưa xoá được": focus về nút Xoá đã mở hộp', async () => {
    await mount();
    const del = first(dom.root, byLabel('Xoá dòng chảy Hy Lạp'));
    del.focus();
    await click(del);
    const dialog = openDialog(dom) as FakeElement;
    expect(dialog.contains(focusedElement())).toBe(true);
    await click(first(dialog, byButton('Đã hiểu')));
    expect(openDialog(dom)).toBeUndefined();
    expect(focusedElement()).toBe(del);
  });

  it('xoá lỗi mạng (fetch ném TypeError): đóng hộp, báo lỗi đầu danh sách, dòng còn nguyên', async () => {
    await mount();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await click(first(dom.root, byLabel('Xoá dòng chảy Thử nghiệm')));
    await click(first(openDialog(dom) as FakeElement, byButton('Xoá')));
    expect(openDialog(dom)).toBeUndefined();
    const notice = first(byId(dom, 's-dong-chay'), hasClass('notice--error'));
    expect(notice.textContent).toContain('Chưa xoá được “Thử nghiệm”');
    expect(notice.textContent).toContain('Mất kết nối mạng. Kiểm tra wifi hoặc 4G rồi thử lại.');
    const names = byId(dom, 's-dong-chay')
      .findAll(hasClass('cl-name'))
      .map((el) => el.textContent);
    expect(names).toEqual(['Hy Lạp', 'Ai Cập', 'Thử nghiệm']);
  });

  it('xoá mục chưa dùng: 204 → bỏ dòng, Snackbar, focus nút Sửa của dòng kế', async () => {
    await mount();
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await click(first(dom.root, byLabel('Xoá dòng chảy Thử nghiệm')));
    await click(first(openDialog(dom) as FakeElement, byButton('Xoá')));
    const names = byId(dom, 's-dong-chay')
      .findAll(hasClass('cl-name'))
      .map((el) => el.textContent);
    expect(names).toEqual(['Hy Lạp', 'Ai Cập']);
    expect(openDialog(dom)).toBeUndefined();
    expect(dom.snacks).toContain('Đã xoá dòng chảy “Thử nghiệm”.');
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Sửa dòng chảy Ai Cập');
    expect(byId(dom, 's-dong-chay').textContent).toContain('2 mục');
  });

  it('sửa một dòng: PUT có expected_updated_at; xong dòng xanh "Đã lưu lúc", focus nút Sửa', async () => {
    await mount();
    await click(first(dom.root, byLabel('Sửa dòng chảy Hy Lạp')));
    expect(focusedElement()?.getAttribute('id')).toBe('f-name-vi');
    expect(dom.root.find('form')?.textContent).toContain('Sửa dòng chảy “Hy Lạp”');
    const save = first(dom.root, byButton('Lưu'));
    expect(save.hasAttribute('disabled')).toBe(true);

    await type(byId(dom, 'f-name-vi'), 'Hy Lạp cổ');
    expect(save.hasAttribute('disabled')).toBe(false);
    const record: LineageRecord = {
      id: 'greek',
      name: { vi: 'Hy Lạp cổ' },
      figure: { vi: 'Athena' },
      ...base,
      updated_at: '2026-12-02T00:00:00.000Z',
    };
    fetchMock.mockResolvedValue(json(200, record));
    // Vùng báo cho trình đọc màn hình có sẵn từ đầu (trống), chỉ đổi chữ khi lưu xong.
    const status = first(byId(dom, 's-dong-chay'), hasClass('cl-status'));
    expect([status.getAttribute('role'), status.textContent]).toEqual(['status', '']);
    await submit(dom);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/lineages/greek', 'PUT']);
    expect(JSON.parse(String(init.body))).toEqual({
      name: { vi: 'Hy Lạp cổ' },
      figure: { vi: 'Athena' },
      expected_updated_at: T,
    });
    expect(dom.root.find('form')).toBeNull();
    const row = first(dom.root, hasClass('cl-row'));
    expect(row.textContent).toContain('Hy Lạp cổ');
    expect(row.textContent).toContain('Dùng trong hồ sơ: Lan Uyên');
    const saved = first(row, hasClass('cl-saved'));
    expect(saved.textContent).toMatch(/Đã lưu lúc \d\d:\d\d\. Nội dung đã lên website\./);
    // Dòng xanh chỉ để nhìn; câu báo nằm ở vùng status cố định của khối.
    expect(saved.getAttribute('role')).toBeNull();
    expect(status.textContent).toMatch(/Đã lưu lúc \d\d:\d\d\. Nội dung đã lên website\./);
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Sửa dòng chảy Hy Lạp cổ');
  });

  it('lưu xong khi người dùng đã chuyển focus sang chỗ khác: không kéo focus về nút Sửa', async () => {
    await mount();
    await click(first(dom.root, byLabel('Sửa dòng chảy Hy Lạp')));
    await type(byId(dom, 'f-name-vi'), 'Hy Lạp cổ');
    let reply: (res: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((r) => (reply = r)));
    await submit(dom);
    const other = first(dom.root, byLabel('Xoá dòng chảy Ai Cập'));
    other.focus();
    await act(async () => {
      reply(
        json(200, {
          id: 'greek',
          name: { vi: 'Hy Lạp cổ' },
          figure: { vi: 'Athena' },
          ...base,
          updated_at: '2026-12-02T00:00:00.000Z',
        }),
      );
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(dom.root.find('form')).toBeNull();
    expect(focusedElement()).toBe(other);
  });

  it('mỗi lúc một dòng: đang có thay đổi thì bấm Sửa dòng khác không đóng, focus về ô đang sửa, Snackbar', async () => {
    await mount();
    await click(first(dom.root, byLabel('Sửa dòng chảy Hy Lạp')));
    await type(byId(dom, 'f-name-vi'), 'Hy Lạp mới');
    resetFocus();
    await click(first(dom.root, byLabel('Sửa dòng chảy Ai Cập')));
    expect(dom.root.findAll((el) => el.localName === 'form')).toHaveLength(1);
    expect(dom.root.find('form')?.textContent).toContain('Sửa dòng chảy “Hy Lạp”');
    expect(dom.snacks).toEqual(['Lưu hoặc huỷ phần đang sửa ở “Hy Lạp” trước.']);
    expect(focusedElement()?.getAttribute('id')).toBe('f-name-vi');
  });

  it('dòng đang sửa ở tab khác: bấm Sửa ở tab Công cụ thì quay về tab Dòng chảy', async () => {
    await mount();
    await click(first(dom.root, byLabel('Sửa dòng chảy Hy Lạp')));
    await type(byId(dom, 'f-name-vi'), 'Hy Lạp mới');
    await act(() => {
      Object.assign(location, { hash: '#cong-cu' });
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(byId(dom, 's-dong-chay').hidden).toBe(true);
    resetFocus();
    await click(first(dom.root, byLabel('Sửa công cụ Tarot Rider')));
    expect(byId(dom, 's-dong-chay').hidden).toBe(false);
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '#dong-chay');
    expect(focusedElement()?.getAttribute('id')).toBe('f-name-vi');
  });

  it('chưa đổi gì thì mở dòng khác đóng dòng cũ; Huỷ khi có thay đổi báo "Đã huỷ thay đổi."', async () => {
    await mount();
    await click(first(dom.root, byLabel('Sửa dòng chảy Hy Lạp')));
    await click(first(dom.root, byLabel('Sửa dòng chảy Ai Cập')));
    expect(dom.root.find('form')?.textContent).toContain('Sửa dòng chảy “Ai Cập”');
    expect(dom.snacks).toEqual([]);

    await type(byId(dom, 'f-name-vi'), 'Ai Cập cổ');
    await click(first(dom.root, byButton('Huỷ')));
    expect(dom.root.find('form')).toBeNull();
    expect(dom.snacks).toEqual(['Đã huỷ thay đổi.']);
    expect(byId(dom, 's-dong-chay').textContent).toContain('Ai Cập');
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Sửa dòng chảy Ai Cập');
  });

  it('thêm mục: "Mã nội bộ" tự tạo từ tên; tên trùng mục đã có → lỗi ở ô tên, không gửi', async () => {
    await mount();
    await click(first(dom.root, byButton('Thêm dòng chảy')));
    expect(dom.root.findAll(byButton('Thêm dòng chảy'))).toHaveLength(0);
    expect(first(dom.root, hasClass('cl-slug')).textContent).toBe('chưa có');
    await type(byId(dom, 'f-name-vi'), 'Thử nghiệm');
    await type(byId(dom, 'f-figure-vi'), 'Zeus');
    expect(first(dom.root, hasClass('cl-slug')).textContent).toBe('thu-nghiem');
    await submit(dom);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(byId(dom, 'f-name-vi-err').textContent).toBe(
      'Đã có dòng chảy “Thử nghiệm”. Đặt tên khác.',
    );
  });

  it('thêm mục: POST với id tạo từ tên; 409 ID_TAKEN → báo trùng tên ở ô tên, focus ô', async () => {
    await mount();
    await click(first(dom.root, byButton('Thêm dòng chảy')));
    await type(byId(dom, 'f-name-vi'), 'Ấn Độ');
    await type(byId(dom, 'f-figure-vi'), 'Shiva');
    fetchMock.mockResolvedValue(json(409, { error: { code: 'ID_TAKEN', message: 'x' } }));
    resetFocus();
    await submit(dom);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/lineages', 'POST']);
    expect(JSON.parse(String(init.body))).toEqual({
      id: 'an-do',
      name: { vi: 'Ấn Độ' },
      figure: { vi: 'Shiva' },
    });
    expect(byId(dom, 'f-name-vi-err').textContent).toBe('Đã có dòng chảy “Ấn Độ”. Đặt tên khác.');
    // Một lỗi: không có tóm tắt đầu form, con trỏ về ô.
    expect(dom.root.find('form')?.findAll(hasClass('errors'))).toHaveLength(0);
    expect(focusedElement()?.getAttribute('id')).toBe('f-name-vi');
  });

  it('công cụ: PUT gửi type, photo_ids; 400 min_items (VAL-13) hiện lỗi nêu tên Reader ở ảnh bộ bài', async () => {
    await mount('#cong-cu');
    await click(first(dom.root, byLabel('Sửa công cụ Tarot Rider')));
    const form = dom.root.find('form') as FakeElement;
    expect(form.textContent).toContain(
      'Hiện trong phần chi tiết của Jane và mọi Reader chọn công cụ này sau này.',
    );
    await click(first(form, byLabel('Gỡ ảnh “rider.webp”')));
    const message =
      'Cần giữ ít nhất 1 ảnh: Jane đang hiển thị và chỉ có ảnh bộ bài từ công cụ này.';
    fetchMock.mockResolvedValue(
      json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'x',
          fields: [{ path: 'photo_ids', code: 'min_items', message }],
        },
      }),
    );
    await submit(dom);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/tools/tarot-rider', 'PUT']);
    expect(JSON.parse(String(init.body))).toEqual({
      name: { vi: 'Tarot Rider' },
      type: 'tarot_deck',
      photo_ids: [],
      expected_updated_at: T,
    });
    expect(byId(dom, 'f-photo_ids').textContent).toContain(message);
    // Form vẫn mở, bản đang sửa giữ nguyên.
    expect(dom.root.find('form')).not.toBeNull();
  });

  it('lên/xuống lưu ngay: PUT sort-order đủ id; focus giữ trên nút vừa bấm; Snackbar', async () => {
    await mount();
    fetchMock.mockResolvedValue(json(200, { ids: ['egyptian', 'greek', 'thu-nghiem'] }));
    await click(first(dom.root, byLabel('Đưa Hy Lạp xuống dưới')));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/sort-order/lineages', 'PUT']);
    expect(JSON.parse(String(init.body))).toEqual({ ids: ['egyptian', 'greek', 'thu-nghiem'] });
    const names = byId(dom, 's-dong-chay')
      .findAll(hasClass('cl-name'))
      .map((el) => el.textContent);
    expect(names).toEqual(['Ai Cập', 'Hy Lạp', 'Thử nghiệm']);
    expect(focusedElement()?.getAttribute('aria-label')).toBe('Đưa Hy Lạp xuống dưới');
    expect(dom.snacks).toEqual(['Đã lưu thứ tự mới. Website hiện theo thứ tự này.']);
  });

  it('lên/xuống lỗi mạng: trả thứ tự cũ, báo đầu danh sách', async () => {
    await mount();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await click(first(dom.root, byLabel('Đưa Hy Lạp xuống dưới')));
    const names = byId(dom, 's-dong-chay')
      .findAll(hasClass('cl-name'))
      .map((el) => el.textContent);
    expect(names).toEqual(['Hy Lạp', 'Ai Cập', 'Thử nghiệm']);
    const notice = first(byId(dom, 's-dong-chay'), hasClass('notice--error'));
    expect(notice.textContent).toContain('Chưa lưu được thứ tự mới');
    expect(notice.textContent).toContain('Thứ tự đã trở lại như cũ');
  });
});

describe('TopicList trên DOM: lời nhắc chủ đề tình cảm', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    dom = setup();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() => render(h(TopicList, { topics: TOPICS }), dom.root as unknown as Element));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Danh sách giữ dòng trong state: dựng lại từ đầu với dữ liệu khác. */
  async function remount(topics: TopicRecord[]) {
    await act(() => render(null, dom.root as unknown as Element));
    await act(() => render(h(TopicList, { topics }), dom.root as unknown as Element));
  }

  it('gõ "hẹn hò": sau 250 ms hiện RuleMessage, ô viền vàng (aria-invalid, input--rule), Lưu bị chặn; sửa lại thì ẩn', async () => {
    await click(first(dom.root, byButton('Thêm chủ đề')));
    vi.useFakeTimers();
    const input = byId(dom, 'f-name-vi');
    await type(input, 'hẹn hò');
    // Vùng status cố định có sẵn khi ô tên còn đó, trống tới khi lời nhắc hiện.
    const live = first(dom.root, hasClass('cl-rule-status'));
    expect([live.getAttribute('role'), live.textContent]).toEqual(['status', '']);
    await act(() => {
      vi.advanceTimersByTime(RULE_DELAY_MS - 1);
    });
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(0);
    expect(live.textContent).toBe('');
    await act(() => {
      vi.advanceTimersByTime(1);
    });
    const box = first(dom.root, hasClass('rule-msg'));
    expect(first(box, hasClass('rule-title')).textContent).toBe('Nhóm không nhận xem về tình cảm');
    expect(live.textContent).toContain('Nhóm không nhận xem về tình cảm');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('class')).toBe('input input--rule');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(box.getAttribute('id'));
    // Lưu bị chặn nhưng vẫn trong thứ tự Tab, nêu lý do qua aria-describedby.
    const add = first(dom.root, byButton('Thêm'));
    expect(add.hasAttribute('disabled')).toBe(false);
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(add.getAttribute('aria-describedby')).toBe(live.getAttribute('id'));
    // Không có dòng lỗi đỏ: chỉ lời nhắc.
    expect(dom.root.findAll(hasClass('field-error'))).toHaveLength(0);
    // Đồng hồ giả: gửi form không chờ setTimeout.
    await act(() => {
      dom.root.find('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await type(input, 'Gia đình và họ hàng');
    await act(() => {
      vi.advanceTimersByTime(RULE_DELAY_MS);
    });
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(0);
    expect(live.textContent).toBe('');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(add.hasAttribute('disabled')).toBe(false);
    expect(add.getAttribute('aria-disabled')).toBeNull();
    expect(add.getAttribute('aria-describedby')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('bấm Thêm trước 250 ms: không gửi, lời nhắc hiện ngay', async () => {
    await click(first(dom.root, byButton('Thêm chủ đề')));
    await type(byId(dom, 'f-name-vi'), 'Người yêu');
    await submit(dom);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(1);
    expect(first(dom.root, hasClass('cl-rule-status')).textContent).toContain(
      'Nhóm không nhận xem về tình cảm',
    );
    expect(dom.root.findAll(hasClass('field-error'))).toHaveLength(0);
  });

  it('API trả 400 romance_topic: hiện RuleMessage, không có dòng lỗi đỏ; sửa tên thì ẩn', async () => {
    await click(first(dom.root, byButton('Thêm chủ đề')));
    const input = byId(dom, 'f-name-vi');
    await type(input, 'Bạn đời');
    fetchMock.mockResolvedValue(
      json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'x',
          fields: [{ path: 'name.vi', code: 'romance_topic', message: 'x' }],
        },
      }),
    );
    await submit(dom);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(1);
    expect(dom.root.findAll(hasClass('field-error'))).toHaveLength(0);
    expect(first(dom.root, byButton('Thêm')).getAttribute('aria-disabled')).toBe('true');

    await type(input, 'Bạn bè');
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(0);
    expect(first(dom.root, byButton('Thêm')).getAttribute('aria-disabled')).toBeNull();
  });

  it('sửa dòng chủ đề tình cảm đã lọt vào D1: mở ra là có lời nhắc ngay, chưa cần gõ', async () => {
    await remount([...TOPICS, { id: 'hen-ho', name: { vi: 'Hẹn hò' }, ...base }]);
    await click(first(dom.root, byLabel('Sửa chủ đề Hẹn hò')));
    expect(dom.root.find('form')?.findAll(hasClass('rule-msg'))).toHaveLength(1);
    expect(byId(dom, 'f-name-vi').getAttribute('aria-invalid')).toBe('true');
    expect(first(dom.root, byButton('Lưu')).getAttribute('aria-disabled')).toBe('true');
  });

  it('sửa tên tình cảm thành tên hợp lệ rồi bấm Lưu trước 250 ms: vẫn gửi PUT, lời nhắc ẩn', async () => {
    const flagged = { id: 'hen-ho', name: { vi: 'Hẹn hò' }, ...base };
    await remount([...TOPICS, flagged]);
    await click(first(dom.root, byLabel('Sửa chủ đề Hẹn hò')));
    // Lần kiểm khi gõ đã báo (cờ còn giữ), rồi sửa tên và bấm Lưu ngay, trước lần kiểm kế tiếp.
    await type(byId(dom, 'f-name-vi'), 'Người yêu');
    await act(() => new Promise((r) => setTimeout(r, RULE_DELAY_MS + 10)));
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(1);
    await type(byId(dom, 'f-name-vi'), 'Bạn bè');
    fetchMock.mockResolvedValue(
      json(200, { ...flagged, name: { vi: 'Bạn bè' }, updated_at: '2026-12-02T00:00:00.000Z' }),
    );
    await submit(dom);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('PUT');
    expect(dom.root.findAll(hasClass('rule-msg'))).toHaveLength(0);
  });

  it('xoá chủ đề: hộp xác nhận nhắc hướng dẫn Tarot không tự đổi (link), không có hộp "Chưa xoá được"', async () => {
    await click(first(dom.root, byLabel('Xoá chủ đề Gia đình')));
    const dialog = openDialog(dom);
    expect(dialog?.find('h2')?.textContent).toBe('Xoá chủ đề “Gia đình”?');
    expect(dialog?.textContent).toContain('“Gia đình” không còn hiện trong danh sách chủ đề');
    expect(dialog?.find('a')?.getAttribute('href')).toBe('/admin/guides/tarot');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
