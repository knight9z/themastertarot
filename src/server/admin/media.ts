// Dữ liệu trang Thư viện ảnh và audio quản trị (PG-21): loader mỏng trên listMedia (T4.6), không có
// SQL riêng. Trang render trang 1 của bộ lọc `?kind=`; bộ lọc khác và "Xem thêm" island đọc qua
// `GET /api/admin/media` với page_size mặc định của API, nên trang 1 dùng đúng cỡ đó. Mỗi file kèm
// nơi đang dùng (`used_in`) và email người tải lên (`uploaded_by`, D-08); không có email nào khác.
import type { AppConfig } from '../../config/config';
import type { MediaPageView } from '../../shared/admin-views';
import { MEDIA_KINDS, type MediaKind } from '../../shared/enums';
import type { Database } from '../db/client';
import { DEFAULT_PAGE_SIZE } from '../lib/http';
import { listMedia } from '../modules/media/service';

export type MediaQuery = { kind: MediaKind | null };

const isKind = (value: string | null): value is MediaKind =>
  (MEDIA_KINDS as readonly (string | null)[]).includes(value);

/** `?kind=image|audio` của `/admin/media`; giá trị khác (kể cả viết hoa, rỗng) → tất cả. */
export function parseMediaQuery(params: URLSearchParams): MediaQuery {
  const kind = params.get('kind');
  return { kind: isKind(kind) ? kind : null };
}

/** Trang 1 (mới nhất trước) của bộ lọc, kèm nơi đang dùng của từng file. */
export async function loadMediaPage(
  db: Database,
  cfg: AppConfig,
  query: MediaQuery,
): Promise<MediaPageView> {
  const initial = await listMedia(db, cfg, {
    ...(query.kind ? { kind: query.kind } : {}),
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  return { initial, kind: query.kind };
}
