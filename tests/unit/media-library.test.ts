// Thư viện ảnh và audio quản trị (T5.16; PG-21, CMP-54 MediaLibrary/MediaFileCard, CMP-55): render phía
// server (file đang dùng khoá Xoá kèm dòng giải thích và link nơi dùng theo mediaUsageHref, người tải
// lên, panel tải lên có dòng giới hạn 20 MB tạm, chỗ trống) và thao tác trên DOM giả: xoá (focus sang
// thẻ kế), 409 IN_USE (thông báo vàng có link), lỗi xoá + Thử lại, "Xem thêm" (nối không trùng, focus
// thẻ đầu tiên mới hiện, lỗi giữ file đã có + Tải lại), đổi bộ lọc đọc trang 1 qua API.
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MediaLibrary from '../../src/components/admin/MediaLibrary';
import { SNACKBAR_EVENT } from '../../src/components/admin/lib/snackbar';
import type { MediaListItem, MediaRecord, Paged, Usage } from '../../src/shared/api-types';
import type { MediaKind } from '../../src/shared/enums';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

// Tải lên giả: UploadQueue gọi `uploadFile`; test đặt bản ghi server trả về trong `upload.next`.
const upload = vi.hoisted(() => ({ next: null as MediaRecord | null }));
vi.mock('../../src/components/admin/lib/upload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/components/admin/lib/upload')>();
  return {
    ...actual,
    uploadFile: () => ({
      promise: Promise.resolve({ ok: true, data: upload.next }),
      cancel() {},
    }),
  };
});

const READER_JANE: Usage = { entity_type: 'reader', entity_id: 'jane', label: 'Jane' };
const GUIDE_ASTRO: Usage = {
  entity_type: 'draw_guide',
  entity_id: 'astrology',
  label: 'Bản đồ sao',
};

function item(n: number, kind: MediaKind = 'image', usedIn: Usage[] = []): MediaListItem {
  return {
    id: `m${n}`,
    kind,
    url: `https://media.example.test/${kind === 'image' ? 'images' : 'audio'}/m${n}`,
    content_type: kind === 'image' ? 'image/webp' : 'audio/mpeg',
    size_bytes: 245 * 1024,
    width: kind === 'image' ? 1600 : null,
    height: kind === 'image' ? 1200 : null,
    original_filename: `file-${n}.${kind === 'image' ? 'webp' : 'mp3'}`,
    uploaded_by: 'jane@example.vn',
    created_at: '2026-11-30T20:00:00.000Z',
    used_in: usedIn,
  };
}

function paged(items: MediaListItem[], total = items.length, page = 1, pageSize = 30) {
  return { items, page, page_size: pageSize, total } satisfies Paged<MediaListItem>;
}

describe('MediaLibrary (render phía server)', () => {
  it('file đang dùng: Xoá aria-disabled + aria-describedby tới "Gỡ file khỏi nơi đang dùng…", "Đang dùng ở 2 chỗ" với link mediaUsageHref', async () => {
    const root = await renderComponent(MediaLibrary, {
      initial: paged([item(2, 'image', [READER_JANE, GUIDE_ASTRO]), item(1)]),
      kind: null,
    });
    const used = root.querySelector('#mf-m2');
    const del = used?.querySelector('#mf-m2-del');
    expect(del?.getAttribute('aria-disabled')).toBe('true');
    expect(del?.getAttribute('aria-label')).toBe('Xoá file file-2.webp');
    expect(del?.getAttribute('aria-describedby')).toBe('mf-m2-lock');
    expect(root.querySelector('#mf-m2-lock')?.text).toBe(
      'Gỡ file khỏi nơi đang dùng thì mới xoá được.',
    );
    expect(used?.querySelector('.mf-use')?.getAttribute('data-used')).toBe('true');
    expect(used?.querySelector('.mf-use-title')?.text).toBe('Đang dùng ở 2 chỗ');
    expect(
      used?.querySelectorAll('.mf-use a').map((a) => [a.text, a.getAttribute('href')]),
    ).toEqual([
      ['Hồ sơ Reader Jane', '/admin/readers/jane'],
      ['Hướng dẫn Bản đồ sao', '/admin/guides/ban-do-sao'],
    ]);

    const free = root.querySelector('#mf-m1');
    expect(free?.querySelector('#mf-m1-del')?.getAttribute('aria-disabled')).toBeUndefined();
    expect(free?.querySelector('#mf-m1-del')?.getAttribute('aria-describedby')).toBeUndefined();
    expect(free?.querySelector('.mf-lock')).toBeNull();
    expect(free?.querySelector('.mf-use-title')?.text).toBe('Chưa dùng ở đâu');
  });

  it('mỗi file: tên, thông số, "Tải lên <ngày> bởi <uploaded_by>", Mở file tab mới tới url; mọi thẻ tabindex=-1', async () => {
    const root = await renderComponent(MediaLibrary, {
      initial: paged([item(2, 'audio'), item(1)]),
      kind: null,
    });
    const cards = root.querySelectorAll('li.mf');
    expect(cards.map((c) => c.getAttribute('tabindex'))).toEqual(['-1', '-1']);
    expect(cards.map((c) => c.getAttribute('data-kind'))).toEqual(['audio', 'image']);
    const image = root.querySelector('#mf-m1');
    expect(image?.querySelector('.mf-name')?.text).toBe('file-1.webp');
    expect(image?.querySelectorAll('.mf-meta').map((p) => p.text)).toEqual([
      'WebP, 1600 × 1200, 245 KB',
      'Tải lên 01/12/2026 bởi jane@example.vn',
    ]);
    expect(image?.querySelector('img')?.getAttribute('src')).toBe(
      'https://media.example.test/images/m1',
    );
    const open = image?.querySelector('#mf-m1-open');
    expect([open?.getAttribute('href'), open?.getAttribute('target')]).toEqual([
      'https://media.example.test/images/m1',
      '_blank',
    ]);
    expect(open?.getAttribute('aria-label')).toBe('Mở file file-1.webp (mở tab mới)');
    const play = root.querySelector('#mf-m2 .media-play');
    expect(play?.getAttribute('aria-pressed')).toBe('false');
    expect(play?.getAttribute('aria-label')).toBe('Nghe thử file-2.mp3');
  });

  it('panel tải lên: loại nhận, dòng giới hạn 20 MB tạm (data-ph), nút chọn nhiều file; bộ lọc radio, đếm từ total, "Xem thêm file"', async () => {
    const root = await renderComponent(MediaLibrary, {
      initial: paged([item(2), item(1)], 40),
      kind: 'image',
    });
    expect(root.querySelector('[data-ph]')?.text).toBe(
      'Hiện mỗi file tối đa 20 MB. Giới hạn dung lượng chính thức sẽ chốt sau và có thể nhỏ hơn.',
    );
    const input = root.querySelector('input[type=file]');
    expect(input?.hasAttribute('multiple')).toBe(true);
    expect(input?.getAttribute('accept')).toContain('image/webp');
    expect(input?.getAttribute('accept')).toContain('.m4a');
    const radios = root.querySelectorAll('fieldset.seg input[type=radio]');
    expect(radios.map((r) => [r.getAttribute('value'), r.hasAttribute('checked')])).toEqual([
      ['all', false],
      ['image', true],
      ['audio', false],
    ]);
    const more = root.querySelector('.more-row');
    expect(more?.querySelector('.meta')?.text).toBe('Đang hiện 2/40 file');
    expect(more?.querySelector('button')?.text).toBe('Xem thêm file');
    // Vùng status gắn sẵn, trống.
    const status = root.querySelector('.mf-status');
    expect([status?.getAttribute('role'), status?.text]).toEqual(['status', '']);
  });

  it('thư viện trống: chỗ trống có icon, không có bộ lọc; trống theo bộ lọc: "Chưa có file audio nào" + Xem tất cả', async () => {
    const empty = await renderComponent(MediaLibrary, { initial: paged([]), kind: null });
    expect(empty.querySelector('.list-blank-title')?.text).toBe('Chưa có ảnh hay audio nào');
    expect(empty.querySelector('fieldset.seg')).toBeNull();
    expect(empty.querySelector('.mf-list')).toBeNull();

    const audio = await renderComponent(MediaLibrary, { initial: paged([]), kind: 'audio' });
    expect(audio.querySelector('.list-blank-title')?.text).toBe('Chưa có file audio nào');
    expect(audio.querySelector('.list-blank button.btn-text')?.text).toBe('Xem tất cả');
    expect(audio.querySelector('fieldset.seg')).not.toBeNull();
  });
});

// ---------- DOM giả ----------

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

const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);
const byButton = (text: string) => (el: FakeElement) =>
  el.localName === 'button' && el.textContent.trim() === text;

function first(scope: FakeElement, match: (el: FakeElement) => boolean): FakeElement {
  const el = scope.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

async function settle() {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
}

async function click(el: FakeElement) {
  await act(async () => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
    await settle();
  });
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('MediaLibrary trên DOM', () => {
  let dom: Dom;
  let fetchMock: ReturnType<typeof vi.fn>;
  let replaceState: ReturnType<typeof vi.fn>;

  async function mount(initial: Paged<MediaListItem>, kind: MediaKind | null = null) {
    dom = setup();
    fetchMock = vi.fn();
    replaceState = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('history', { replaceState });
    await act(() => render(h(MediaLibrary, { initial, kind }), dom.root as unknown as Element));
  }

  const byId = (id: string) => {
    const el = dom.doc.getElementById(id);
    if (!el) throw new Error(`không có #${id}`);
    return el;
  };
  const openDialog = () => dom.root.findAll((el) => el.localName === 'dialog' && el.open)[0];
  const cardIds = () => dom.root.findAll(hasClass('mf')).map((el) => el.getAttribute('id'));
  const request = (call = 0) => {
    const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
    return [url, init.method];
  };
  const status = () => first(dom.root, hasClass('mf-status')).textContent;

  async function deleteViaDialog(id: string) {
    await click(byId(`mf-${id}-del`));
    const dialog = openDialog();
    if (!dialog) throw new Error('hộp xoá chưa mở');
    await click(first(dialog, byButton('Xoá vĩnh viễn')));
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('xoá file không dùng: hộp nêu tên file; DELETE; thẻ biến mất, đếm giảm, Snackbar, focus nút Xoá của thẻ kế', async () => {
    await mount(paged([item(3), item(2), item(1)], 5));
    await click(byId('mf-m2-del'));
    const dialog = openDialog();
    expect(first(dialog as FakeElement, hasClass('dlg-file')).textContent).toBe('file-2.webp');
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await click(first(dialog as FakeElement, byButton('Xoá vĩnh viễn')));
    expect(request()).toEqual(['/api/admin/media/m2', 'DELETE']);
    expect(cardIds()).toEqual(['mf-m3', 'mf-m1']);
    expect(first(dom.root, hasClass('more-row')).textContent).toContain('Đang hiện 2/4 file');
    expect(dom.snacks).toEqual(['Đã xoá file file-2.webp.']);
    expect(focusedElement()).toBe(byId('mf-m1-del'));
    expect(openDialog()).toBeUndefined();
  });

  it('thẻ kế đang dùng: focus Mở file của nó; xoá thẻ cuối cùng: focus tiêu đề "Các file"', async () => {
    await mount(paged([item(2), item(1, 'image', [READER_JANE])]));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await deleteViaDialog('m2');
    expect(focusedElement()).toBe(byId('mf-m1-open'));

    await mount(paged([item(1)]));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await deleteViaDialog('m1');
    expect(cardIds()).toEqual([]);
    expect(focusedElement()).toBe(byId('mf-list-title'));
    expect(first(dom.root, hasClass('list-blank-title')).textContent).toBe(
      'Chưa có ảnh hay audio nào',
    );
  });

  it('bấm Xoá của file đang dùng: không mở hộp, không gửi gì', async () => {
    await mount(paged([item(1, 'image', [READER_JANE])]));
    await click(byId('mf-m1-del'));
    expect(openDialog()).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('409 IN_USE (vừa được gắn): thông báo vàng trong thẻ có link nơi vừa gắn; thẻ khoá Xoá, "Đang dùng ở 1 chỗ"', async () => {
    await mount(paged([item(2), item(1)]));
    fetchMock.mockResolvedValue(
      json(409, { error: { code: 'IN_USE', message: 'x', usages: [GUIDE_ASTRO] } }),
    );
    await deleteViaDialog('m2');
    const card = byId('mf-m2');
    const notice = first(card, hasClass('notice--warn'));
    expect(notice.textContent).toContain('Chưa xoá được: file vừa được dùng ở nơi khác');
    expect(notice.textContent).toContain('vừa được gắn vào');
    const links = notice.findAll((el) => el.localName === 'a');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Hướng dẫn Bản đồ sao', '/admin/guides/ban-do-sao'],
    ]);
    expect(focusedElement()).toBe(notice);
    expect(cardIds()).toEqual(['mf-m2', 'mf-m1']);
    expect(byId('mf-m2-del').getAttribute('aria-disabled')).toBe('true');
    expect(byId('mf-m2-del').getAttribute('aria-describedby')).toBe('mf-m2-lock');
    expect(first(card, hasClass('mf-use-title')).textContent).toBe('Đang dùng ở 1 chỗ');
    expect(dom.snacks).toEqual([]);
  });

  it('xoá mất mạng: thông báo đỏ trong thẻ + Thử lại; Thử lại thành công thì thẻ biến mất', async () => {
    await mount(paged([item(2), item(1)]));
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await deleteViaDialog('m2');
    const notice = first(byId('mf-m2'), hasClass('notice--error'));
    expect(notice.textContent).toContain('Chưa xoá được file file-2.webp');
    expect(focusedElement()).toBe(notice);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await click(first(notice, byButton('Thử lại')));
    expect(request(1)).toEqual(['/api/admin/media/m2', 'DELETE']);
    expect(cardIds()).toEqual(['mf-m1']);
    expect(focusedElement()).toBe(byId('mf-m1-del'));
  });

  it('"Xem thêm": GET trang kế (bộ lọc giữ nguyên), nối không trùng, focus thẻ đầu tiên mới hiện, đọc số đang hiện', async () => {
    await mount(paged([item(5), item(4)], 4, 1, 2), 'image');
    fetchMock.mockResolvedValue(json(200, paged([item(4), item(3), item(2)], 5, 2, 2)));
    await click(first(dom.root, byButton('Xem thêm file')));
    expect(request()).toEqual(['/api/admin/media?kind=image&page=2', 'GET']);
    expect(cardIds()).toEqual(['mf-m5', 'mf-m4', 'mf-m3', 'mf-m2']);
    expect(focusedElement()).toBe(byId('mf-m3'));
    expect(first(dom.root, hasClass('more-row')).textContent).toContain('Đang hiện 4/5 file');
    expect(status()).toBe('Đang hiện 4/5 file');
  });

  it('"Xem thêm" sau khi đã xoá một file: đọc lại trang 1 để không sót file dồn lên', async () => {
    await mount(paged([item(5), item(4)], 4, 1, 2));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deleteViaDialog('m5');
    fetchMock.mockResolvedValueOnce(json(200, paged([item(4), item(3)], 3, 1, 2)));
    fetchMock.mockResolvedValueOnce(json(200, paged([item(2)], 3, 2, 2)));
    await click(first(dom.root, byButton('Xem thêm file')));
    // Trang 1 chỉ có một file mới: đọc tiếp trang 2 trong cùng lần bấm để đủ một đợt.
    expect([request(1), request(2)]).toEqual([
      ['/api/admin/media?page=1', 'GET'],
      ['/api/admin/media?page=2', 'GET'],
    ]);
    expect(cardIds()).toEqual(['mf-m4', 'mf-m3', 'mf-m2']);
    expect(focusedElement()).toBe(byId('mf-m3'));
  });

  it('"Xem thêm" lỗi: thông báo đỏ + Tải lại dưới danh sách, file đã hiện giữ nguyên; Tải lại thành công thì nối thêm', async () => {
    await mount(paged([item(5), item(4)], 4, 1, 2));
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await click(first(dom.root, byButton('Xem thêm file')));
    const error = first(dom.root, hasClass('load-error'));
    expect(error.textContent).toContain('Chưa tải thêm được file');
    expect(cardIds()).toEqual(['mf-m5', 'mf-m4']);
    expect(dom.root.findAll(byButton('Xem thêm file'))).toHaveLength(0);

    fetchMock.mockResolvedValueOnce(json(200, paged([item(3), item(2)], 4, 2, 2)));
    await click(first(error, byButton('Tải lại')));
    expect(request(1)).toEqual(['/api/admin/media?page=2', 'GET']);
    expect(cardIds()).toEqual(['mf-m5', 'mf-m4', 'mf-m3', 'mf-m2']);
    expect(dom.root.findAll(hasClass('load-error'))).toHaveLength(0);
    expect(focusedElement()).toBe(byId('mf-m3'));
  });

  it('đổi bộ lọc Audio: địa chỉ thành ?kind=audio, GET trang 1 của audio, danh sách thay mới', async () => {
    await mount(paged([item(2), item(1)], 2));
    fetchMock.mockResolvedValue(json(200, paged([item(9, 'audio')], 1)));
    const audio = first(
      dom.root,
      (el) => el.localName === 'input' && el.getAttribute('value') === 'audio',
    );
    await act(async () => {
      audio.dispatchEvent(new Event('change'));
      await settle();
    });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/admin/media?kind=audio');
    expect(request()).toEqual(['/api/admin/media?kind=audio&page=1', 'GET']);
    expect(cardIds()).toEqual(['mf-m9']);
    expect(status()).toBe('Đang hiện 1/1 file');
  });
  it('trống theo bộ lọc: "Xem tất cả" đọc trang 1 của mọi loại, focus tiêu đề "Các file"', async () => {
    await mount(paged([]), 'audio');
    fetchMock.mockResolvedValue(json(200, paged([item(1)], 1)));
    await click(first(dom.root, byButton('Xem tất cả')));
    expect(request()).toEqual(['/api/admin/media?page=1', 'GET']);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/admin/media');
    expect(cardIds()).toEqual(['mf-m1']);
    expect(focusedElement()).toBe(byId('mf-list-title'));
  });
  it('xoá gặp 404 (file đã bị xoá ở nơi khác): như xoá xong, Snackbar riêng, focus thẻ kế', async () => {
    await mount(paged([item(2), item(1)], 2));
    fetchMock.mockResolvedValue(json(404, { error: { code: 'NOT_FOUND', message: 'x' } }));
    await deleteViaDialog('m2');
    expect(cardIds()).toEqual(['mf-m1']);
    expect(dom.root.findAll(hasClass('notice'))).toHaveLength(0);
    expect(dom.snacks).toEqual([
      'File file-2.webp đã được xoá trước đó (có thể ở tab khác hoặc bởi người khác).',
    ]);
    expect(focusedElement()).toBe(byId('mf-m1-del'));
  });

  it('Tải lại sau lỗi "Xem thêm": focus nút Xem thêm đang tải (aria-busy, bấm không gửi thêm)', async () => {
    await mount(paged([item(5), item(4)], 4, 1, 2));
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await click(first(dom.root, byButton('Xem thêm file')));
    let release: (r: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
    await click(first(first(dom.root, hasClass('load-error')), byButton('Tải lại')));
    const more = byId('mf-more');
    expect(focusedElement()).toBe(more);
    expect([more.textContent, more.getAttribute('aria-busy')]).toEqual(['Đang tải', 'true']);
    await click(more);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      release(json(200, paged([item(3), item(2)], 4, 2, 2)));
      await settle();
    });
    expect(cardIds()).toEqual(['mf-m5', 'mf-m4', 'mf-m3', 'mf-m2']);
    expect(focusedElement()).toBe(byId('mf-m3'));
  });

  it('đổi bộ lọc hai lần nhanh, kết quả về ngược thứ tự: chỉ kết quả của lần cuối hiện', async () => {
    await mount(paged([item(2), item(1)], 2));
    const releases: ((r: Response) => void)[] = [];
    fetchMock.mockImplementation(() => new Promise<Response>((r) => releases.push(r)));
    const radio = (value: string) =>
      first(dom.root, (el) => el.localName === 'input' && el.getAttribute('value') === value);
    await act(async () => {
      radio('audio').dispatchEvent(new Event('change'));
      await settle();
    });
    await act(async () => {
      radio('image').dispatchEvent(new Event('change'));
      await settle();
    });
    expect([request(0)[0], request(1)[0]]).toEqual([
      '/api/admin/media?kind=audio&page=1',
      '/api/admin/media?kind=image&page=1',
    ]);
    await act(async () => {
      releases[1]?.(json(200, paged([item(7)], 1)));
      await settle();
    });
    await act(async () => {
      releases[0]?.(json(200, paged([item(8, 'audio')], 1)));
      await settle();
    });
    expect(cardIds()).toEqual(['mf-m7']);
    expect(status()).toBe('Đang hiện 1/1 file');
  });

  /** Chọn một file ở ô chọn file của UploadQueue (upload giả trả `upload.next`). */
  async function pickFile(media: MediaRecord) {
    upload.next = media;
    const input = first(
      dom.root,
      (el) => el.localName === 'input' && el.getAttribute('type') === 'file',
    );
    const file = new File([new Uint8Array(8)], media.original_filename ?? 'x', {
      type: media.content_type,
    });
    await act(async () => {
      Object.assign(input, { files: [file] });
      input.dispatchEvent(new Event('change'));
      await settle();
    });
  }

  const uploaded = (n: number, kind: MediaKind): MediaRecord => {
    const record: Partial<MediaListItem> = item(n, kind);
    delete record.used_in;
    return record as MediaRecord;
  };

  it('tải lên file khớp bộ lọc: lên đầu danh sách, viền vàng (is-new), không đọc lại danh sách', async () => {
    await mount(paged([item(1)], 1));
    await pickFile(uploaded(9, 'image'));
    expect(cardIds()).toEqual(['mf-m9', 'mf-m1']);
    expect(hasClass('is-new')(byId('mf-m9'))).toBe(true);
    expect(hasClass('is-new')(byId('mf-m1'))).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tải lên file khác loại đang lọc: về Tất cả, đọc lại trang 1, file mới có viền vàng', async () => {
    await mount(paged([item(1, 'audio')], 1), 'audio');
    fetchMock.mockResolvedValue(json(200, paged([item(9), item(1, 'audio')], 2)));
    await pickFile(uploaded(9, 'image'));
    expect(replaceState).toHaveBeenCalledWith(null, '', '/admin/media');
    expect(request()).toEqual(['/api/admin/media?page=1', 'GET']);
    expect(cardIds()).toEqual(['mf-m9', 'mf-m1']);
    expect(hasClass('is-new')(byId('mf-m9'))).toBe(true);
    const all = first(
      dom.root,
      (el) => el.localName === 'input' && el.getAttribute('value') === 'all',
    );
    expect((all as unknown as { checked?: boolean }).checked ?? all.hasAttribute('checked')).toBe(
      true,
    );
  });

  it('audio đã đọc xong metadata trước khi hydrate (readyState ≥ 1): thông số có thời lượng', async () => {
    dom = setup();
    vi.stubGlobal('fetch', vi.fn());
    // Preact tạo phần tử bằng createElementNS.
    const create = dom.doc.createElementNS.bind(dom.doc);
    dom.doc.createElementNS = (ns: string | null, tag: string) => {
      const el = create(ns, tag);
      if (tag === 'audio') Object.assign(el, { readyState: 1, duration: 84, paused: true });
      return el;
    };
    await act(() =>
      render(
        h(MediaLibrary, { initial: paged([item(2, 'audio')]), kind: null }),
        dom.root as unknown as Element,
      ),
    );
    expect(first(byId('mf-m2'), hasClass('mf-meta')).textContent).toBe('MP3, 1:24, 245 KB');
  });
});
