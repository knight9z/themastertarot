// Thư viện ảnh và audio (T5.16; PG-21, CMP-54): hàm thuần của danh sách (reducer, đường dẫn API,
// trang kế khi đã xoá hoặc tải lên, thông báo 409 IN_USE với link nơi đang dùng).
import { describe, expect, it } from 'vitest';
import {
  initialMediaList,
  inUseNotice,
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
    expect(s).toMatchObject({ page: 2, total: 5, pageSize: 2 });
  });

  it("setFilter('audio') reset trang và danh sách, đổi bộ lọc", () => {
    const before = mediaListReducer(state([item(2), item(1)], 40), {
      type: 'appendPage',
      page: paged([item(0)], 2, 40),
    });
    const s = mediaListReducer(before, { type: 'setFilter', kind: 'audio' });
    expect(s).toMatchObject({ kind: 'audio', items: [], page: 0, total: 0 });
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
