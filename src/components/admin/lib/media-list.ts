// Danh sách của thư viện ảnh và audio (T5.16; PG-21, CMP-54): hàm thuần cho island MediaLibrary.
//
// Trang 1 do trang render phía server (loadMediaPage); các trang sau island đọc từ
// `GET /api/admin/media?kind=&page=` (api-specification.md mục 6.9; page_size mặc định của API).
// Danh sách giữ một đoạn đầu của danh sách trên server (mới nhất trước): file vừa tải lên khớp bộ lọc
// lên đầu, file vừa xoá bị bỏ. Vì vậy trang kế tính theo số file đang có (`nextMediaPage`), không
// theo số trang đã đọc, và `appendPage` bỏ file đã có: không sót file dồn lên sau khi xoá, không
// nhân đôi file bị đẩy xuống sau khi tải lên.
import { ta } from '../../../i18n/t';
import type { MediaListItem, MediaRecord, Paged, Usage } from '../../../shared/api-types';
import type { MediaKind } from '../../../shared/enums';
import { mediaUsageHref } from '../../../shared/routes';
import { MEDIA_API_PATH } from './upload';

export type MediaListState = {
  /** Bộ lọc loại file; `null`: tất cả. */
  kind: MediaKind | null;
  items: MediaListItem[];
  /** Trang đọc gần nhất (0: chưa đọc trang nào của bộ lọc này). */
  page: number;
  pageSize: number;
  /** Số file khớp bộ lọc trên server (`total` của API, cộng trừ theo thao tác trên trang này). */
  total: number;
};

export type MediaListAction =
  | { type: 'removeItem'; id: string }
  | { type: 'appendPage'; page: Paged<MediaListItem> }
  | { type: 'setFilter'; kind: MediaKind | null }
  | { type: 'addUploaded'; media: MediaRecord }
  | { type: 'markInUse'; id: string; usages: Usage[] };

/** Trạng thái đầu từ trang 1 do server render. */
export function initialMediaList(
  page: Paged<MediaListItem>,
  kind: MediaKind | null,
): MediaListState {
  return { kind, items: page.items, page: page.page, pageSize: page.page_size, total: page.total };
}

/** `GET /api/admin/media` của một bộ lọc, trang `page` (page_size mặc định của API). */
export function mediaListUrl(kind: MediaKind | null, page: number): string {
  const params = new URLSearchParams();
  if (kind !== null) params.set('kind', kind);
  params.set('page', String(page));
  return `${MEDIA_API_PATH}?${params.toString()}`;
}

/** Trang chứa file đầu tiên chưa hiện (vị trí `items.length` trên danh sách hiện tại của server). */
export function nextMediaPage(state: MediaListState): number {
  return Math.floor(state.items.length / state.pageSize) + 1;
}

const matches = (kind: MediaKind | null, media: { kind: MediaKind }) =>
  kind === null || media.kind === kind;

export function mediaListReducer(state: MediaListState, action: MediaListAction): MediaListState {
  switch (action.type) {
    case 'removeItem': {
      if (!state.items.some((m) => m.id === action.id)) return state;
      return {
        ...state,
        items: state.items.filter((m) => m.id !== action.id),
        total: Math.max(0, state.total - 1),
      };
    }
    case 'appendPage': {
      const seen = new Set(state.items.map((m) => m.id));
      return {
        ...state,
        items: [...state.items, ...action.page.items.filter((m) => !seen.has(m.id))],
        page: action.page.page,
        pageSize: action.page.page_size,
        total: action.page.total,
      };
    }
    case 'setFilter':
      return { ...state, kind: action.kind, items: [], page: 0, total: 0 };
    case 'addUploaded': {
      const { media } = action;
      if (!matches(state.kind, media) || state.items.some((m) => m.id === media.id)) return state;
      return {
        ...state,
        items: [{ ...media, used_in: [] }, ...state.items],
        total: state.total + 1,
      };
    }
    case 'markInUse':
      return {
        ...state,
        items: state.items.map((m) => (m.id === action.id ? { ...m, used_in: action.usages } : m)),
      };
  }
}

export type UsageLink = { label: string; href: string };

/** Một nơi đang dùng file: nhãn nêu loại ("Hồ sơ Reader Jane"), link tới trang quản trị của nó. */
export function usageLink(u: Usage): UsageLink {
  return {
    label: ta(`library.usage.${u.entity_type}`, { label: u.label }),
    href: mediaUsageHref(u),
  };
}

/**
 * Thông báo vàng khi xoá gặp 409 `IN_USE` (file vừa được gắn ở nơi khác sau khi trang tải): câu
 * giải thích và một link cho mỗi nơi trong `usages` của lỗi (D-17).
 */
export function inUseNotice(usages: readonly Usage[]): { message: string; links: UsageLink[] } {
  return { message: ta('library.inUse.body'), links: usages.map(usageLink) };
}
