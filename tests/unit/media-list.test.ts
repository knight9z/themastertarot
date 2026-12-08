// Thư viện ảnh và audio (T5.16; PG-21, CMP-54): hàm thuần của danh sách (reducer, đường dẫn API,
// trang kế khi đã xoá hoặc tải lên, thông báo 409 IN_USE với link nơi đang dùng).
import { describe, expect, it, vi } from 'vitest';
import {
  fetchMoreMedia,
  initialMediaList,
  inUseNotice,
  MORE_EXTRA_REQUESTS,
  mediaListReducer,
  mediaListUrl,
  nextMediaPage,
  usageLink,
  type MediaListState,
} from '../../src/components/admin/lib/media-list';
import type { MediaListItem, MediaRecord, Paged, Usage } from '../../src/shared/api-types';
import type { MediaKind } from '../../src/shared/enums';

function item(n: number, kind: MediaKind = 'image', usedIn: Usage[] = []): MediaListItem {
  return {
    id: `m${n}`,
    kind,
    url: `https://media.example.test/${kind === 'image' ? 'images' : 'audio'}/m${n}`,
    content_type: kind === 'image' ? 'image/webp' : 'audio/mpeg',
    size_bytes: 1024,
    width: kind === 'image' ? 800 : null,
    height: kind === 'image' ? 1200 : null,
    original_filename: `file-${n}`,
    uploaded_by: 'jane@example.vn',
    created_at: '2026-12-01T03:00:00.000Z',
    used_in: usedIn,
  };
}

function paged(items: MediaListItem[], page: number, total: number, pageSize = 30) {
  return { items, page, page_size: pageSize, total } satisfies Paged<MediaListItem>;
}

const state = (items: MediaListItem[], total: number, kind: MediaKind | null = null) =>
  initialMediaList(paged(items, 1, total), kind);

const ids = (s: MediaListState) => s.items.map((m) => m.id);

describe('mediaListUrl', () => {
  it("('image', 2) → /api/admin/media?kind=image&page=2", () => {
    expect(mediaListUrl('image', 2)).toBe('/api/admin/media?kind=image&page=2');
  });

  it('không lọc loại → chỉ có page', () => {
    expect(mediaListUrl(null, 1)).toBe('/api/admin/media?page=1');
    expect(mediaListUrl('audio', 3)).toBe('/api/admin/media?kind=audio&page=3');
  });
});

describe('mediaListReducer', () => {
  it('removeItem bỏ đúng file, tổng giảm 1', () => {
    const s = mediaListReducer(state([item(3), item(2), item(1)], 3), {
      type: 'removeItem',
      id: 'm2',
    });
    expect(ids(s)).toEqual(['m3', 'm1']);
    expect(s.total).toBe(2);
  });

  it('removeItem với id không có trong danh sách: giữ nguyên', () => {
    const before = state([item(1)], 1);
    expect(mediaListReducer(before, { type: 'removeItem', id: 'x' })).toEqual(before);
  });

  it('appendPage nối trang kế, bỏ file đã có (trang dịch vì file mới tải lên), cập nhật trang và tổng', () => {
    const before = state([item(5), item(4)], 4);
    const s = mediaListReducer(before, {
      type: 'appendPage',
      page: paged([item(4), item(3), item(2)], 2, 5, 2),
    });
    expect(ids(s)).toEqual(['m5', 'm4', 'm3', 'm2']);
    expect(s).toMatchObject({ total: 5, pageSize: 2 });
  });

  it('appendPage bỏ file vừa xoá trên trang này (trang đọc trước lúc xoá còn file đó)', () => {
    const s = state([item(1), item(3)], 4);
    const next = mediaListReducer(s, {
      type: 'appendPage',
      page: paged([item(2), item(4)], 2, 4, 2),
      removed: new Set(['m2']),
    });
    expect(ids(next)).toEqual(['m1', 'm3', 'm4']);
  });

  it("setFilter('audio') reset các trang đã đọc (danh sách rỗng, tổng 0), đổi bộ lọc", () => {
    const before = mediaListReducer(state([item(2), item(1)], 40), {
      type: 'appendPage',
      page: paged([item(0)], 2, 40),
    });
    const s = mediaListReducer(before, { type: 'setFilter', kind: 'audio' });
    expect(s).toEqual({ kind: 'audio', items: [], pageSize: 30, total: 0 });
    expect(nextMediaPage(s)).toBe(1);
  });

  it('addUploaded: file khớp bộ lọc lên đầu (chưa dùng ở đâu), tổng tăng; không khớp thì bỏ qua', () => {
    const uploaded: MediaRecord = { ...item(9, 'audio') };
    delete (uploaded as Partial<MediaListItem>).used_in;
    const all = mediaListReducer(state([item(1)], 1), { type: 'addUploaded', media: uploaded });
    expect(ids(all)).toEqual(['m9', 'm1']);
    expect(all.items[0]?.used_in).toEqual([]);
    expect(all.total).toBe(2);

    const images = state([item(1)], 1, 'image');
    expect(mediaListReducer(images, { type: 'addUploaded', media: uploaded })).toEqual(images);
    // Cùng file hai lần (không xảy ra, nhưng không được nhân đôi).
    expect(ids(mediaListReducer(all, { type: 'addUploaded', media: uploaded }))).toEqual([
      'm9',
      'm1',
    ]);
  });

  it('markInUse: gắn nơi đang dùng (409 IN_USE) cho đúng file', () => {
    const usages: Usage[] = [{ entity_type: 'reader', entity_id: 'jane', label: 'Jane' }];
    const s = mediaListReducer(state([item(2), item(1)], 2), {
      type: 'markInUse',
      id: 'm1',
      usages,
    });
    expect(s.items[1]?.used_in).toEqual(usages);
    expect(s.items[0]?.used_in).toEqual([]);
  });
});

describe('nextMediaPage', () => {
  it('chưa đổi gì: trang kế theo số trang đã tải', () => {
    expect(
      nextMediaPage(
        state(
          Array.from({ length: 30 }, (_, i) => item(i)),
          45,
        ),
      ),
    ).toBe(2);
  });

  it('đã xoá một file của trang 1: đọc lại trang 1 để không sót file vừa dồn lên', () => {
    expect(
      nextMediaPage(
        state(
          Array.from({ length: 29 }, (_, i) => item(i)),
          44,
        ),
      ),
    ).toBe(1);
  });

  it('đã tải lên một file: trang 2 (file trùng bị appendPage bỏ)', () => {
    expect(
      nextMediaPage(
        state(
          Array.from({ length: 31 }, (_, i) => item(i)),
          46,
        ),
      ),
    ).toBe(2);
  });
});

describe('fetchMoreMedia', () => {
  /** Danh sách trên server (mới nhất trước) cắt thành trang `pageSize`. */
  function server(list: MediaListItem[], pageSize = 30) {
    const get = vi.fn(async (page: number) => ({
      ok: true as const,
      data: paged(list.slice((page - 1) * pageSize, page * pageSize), page, list.length, pageSize),
    }));
    return get;
  }

  /** Bấm "Xem thêm" một lần: đọc rồi appendPage từng trang như island. */
  async function more(s: MediaListState, get: ReturnType<typeof server>) {
    const { pages, failure } = await fetchMoreMedia(s, get);
    expect(failure).toBeNull();
    return pages.reduce((acc, page) => mediaListReducer(acc, { type: 'appendPage', page }), s);
  }

  const files = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => item(from + i));

  it('(i) 30 file đang hiện, người khác vừa tải lên một file: không kẹt, các lần bấm đi tới file sau #59', async () => {
    const old = files(1, 100);
    let s = state(old.slice(0, 30), 100);
    const get = server([item(1000), ...old]);
    s = await more(s, get);
    // Trang 2 chỉ có 29 file mới: đọc tiếp trang 3 trong cùng lần bấm.
    expect(get.mock.calls.map((c) => c[0])).toEqual([2, 3]);
    expect(s.items).toHaveLength(89);
    s = await more(s, get);
    // Trang 3 toàn file đã hiện: đọc tiếp trang 4 (11 file mới), rồi trang 5 rỗng thì dừng. File
    // người khác vừa tải lên nằm ở đầu danh sách trên server, chỉ thấy sau khi tải lại trang.
    expect(get.mock.calls.map((c) => c[0])).toEqual([2, 3, 3, 4, 5]);
    expect(ids(s)).toEqual(old.map((m) => m.id));
    expect(s.total).toBe(101);
  });

  it('(ii) đã tự xoá 3 file của trang 1: một lần bấm thêm đủ một đợt, không chỉ 3 file', async () => {
    const all = files(1, 100);
    const shown = all.slice(0, 30).filter((m) => !['m4', 'm9', 'm20'].includes(m.id));
    const get = server(all.filter((m) => !['m4', 'm9', 'm20'].includes(m.id)));
    const s = await more(state(shown, 97), get);
    expect(get.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    expect(s.items.length - shown.length).toBe(33);
    expect(new Set(ids(s)).size).toBe(s.items.length);
  });

  it('(iii) trang rỗng thì dừng (tổng cũ lớn hơn số file còn trên server)', async () => {
    const shown = files(1, 30);
    const get = server(files(1, 30));
    const s = await more(state(shown, 45), get);
    expect(get).toHaveBeenCalledTimes(1);
    expect(s.items).toHaveLength(30);
    expect(s.total).toBe(30);
  });

  it(`dừng sau ${MORE_EXTRA_REQUESTS} request thêm; lỗi giữa chừng trả các trang đã đọc và lỗi`, async () => {
    const shown = files(1, 30);
    // Server luôn trả lại đúng các file đã hiện (không có gì mới) nhưng tổng lớn hơn.
    const stuck = vi.fn(async (page: number) => ({
      ok: true as const,
      data: paged(shown.slice(0, 5), page, 60),
    }));
    await fetchMoreMedia(state(shown, 60), stuck);
    expect(stuck).toHaveBeenCalledTimes(1 + MORE_EXTRA_REQUESTS);

    const failure = { ok: false as const, kind: 'network' as const, error: null, requestId: null };
    const flaky = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: paged(files(31, 40), 2, 100) })
      .mockResolvedValueOnce(failure);
    const result = await fetchMoreMedia(state(shown, 100), flaky);
    expect(result.pages.map((p) => p.items.length)).toEqual([10]);
    expect(result.failure).toBe(failure);
  });

  it('lần "Xem thêm" đã cũ (vừa đổi bộ lọc): dừng sau request đang chờ, không đọc thêm trang', async () => {
    const shown = files(1, 30);
    // Trang nào cũng toàn file đã hiện: bình thường sẽ đọc thêm tới MORE_EXTRA_REQUESTS lần.
    let current = true;
    const get = vi.fn(async (page: number) => {
      current = false;
      return { ok: true as const, data: paged(shown.slice(0, 5), page, 60) };
    });
    await fetchMoreMedia(state(shown, 60), get, () => current);
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe('usageLink, inUseNotice', () => {
  it("draw_guide 'astrology' → link /admin/guides/ban-do-sao", () => {
    const notice = inUseNotice([
      { entity_type: 'draw_guide', entity_id: 'astrology', label: 'Bản đồ sao' },
    ]);
    expect(notice.links).toEqual([
      { label: 'Hướng dẫn Bản đồ sao', href: '/admin/guides/ban-do-sao' },
    ]);
    expect(notice.message).toContain('vừa được gắn vào');
  });

  it('mỗi nơi dùng một link tới trang quản trị của nó (mediaUsageHref), nhãn nêu loại', () => {
    const notice = inUseNotice([
      { entity_type: 'reader', entity_id: 'jane', label: 'Jane' },
      { entity_type: 'tool', entity_id: 'isis-oracle', label: 'Isis Oracle' },
    ]);
    expect(notice.links).toEqual([
      { label: 'Hồ sơ Reader Jane', href: '/admin/readers/jane' },
      { label: 'Công cụ Isis Oracle', href: '/admin/catalog#cong-cu' },
    ]);
    expect(
      usageLink({ entity_type: 'package', entity_id: 'tarot-basic', label: 'Tarot basic' }),
    ).toEqual({ label: 'Gói Tarot basic', href: '/admin/packages/tarot-basic' });
  });
});
