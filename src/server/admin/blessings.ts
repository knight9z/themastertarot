// Dữ liệu trang Thông điệp vũ trụ quản trị (PG-20): loader mỏng trên listBlessingsForAdmin (T4.14),
// không có SQL riêng. Bộ lọc và "Xem thêm" là link (`?filter=…&page=N`), không có API đọc mới: trang
// N lấy một lần N × 30 dòng mới nhất (cộng dồn). Vai trò chỉ chọn lời nhắc Q-A21, không kiểm quyền.
import type { BlessingsPageView } from '../../shared/admin-views';
import type { AdminUser } from '../../shared/api-types';
import { BLESSING_FILTERS, type BlessingFilter } from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import type { Database } from '../db/client';
import { listBlessingsForAdmin } from '../modules/blessings/service';

export type BlessingsQuery = { filter: BlessingFilter; page: number };

const isFilter = (value: string | null): value is BlessingFilter =>
  (BLESSING_FILTERS as readonly (string | null)[]).includes(value);

/**
 * `?filter=all|active|inactive&page=N` của `/admin/blessings`. Bộ lọc lạ → `all`. `page` chỉ nhận số
 * nguyên dương viết bằng chữ số (không dấu, không số mũ); khác đi → 1; lớn hơn
 * LIMITS.blessingMaxPages → trần đó, để một request không bao giờ đòi D1 trả số dòng không giới hạn.
 */
export function parseBlessingsQuery(params: URLSearchParams): BlessingsQuery {
  const filter = params.get('filter');
  const raw = params.get('page') ?? '';
  const page = /^\d+$/.test(raw) ? Number(raw) : 1;
  return {
    filter: isFilter(filter) ? filter : 'all',
    page: Math.min(Math.max(page, 1), LIMITS.blessingMaxPages),
  };
}

/**
 * Trang N: N × 30 thông điệp mới nhất khớp bộ lọc, kèm số đếm không phụ thuộc bộ lọc. Đọc thêm một
 * dòng để biết mục đầu tiên của lần "Xem thêm" kế tiếp (`nextId`); ở trang trần thì không đọc thêm
 * và không có "Xem thêm".
 */
export async function loadBlessingsPage(
  db: Database,
  user: AdminUser,
  query: BlessingsQuery,
): Promise<BlessingsPageView> {
  const pageSize = query.page * LIMITS.blessingPage;
  const canMore = query.page < LIMITS.blessingMaxPages;
  const result = await listBlessingsForAdmin(db, {
    filter: query.filter,
    page: 1,
    pageSize: canMore ? pageSize + 1 : pageSize,
  });
  const next = canMore ? result.items[pageSize] : undefined;
  return {
    initial: { ...result, items: result.items.slice(0, pageSize), page_size: pageSize },
    filter: query.filter,
    nextId: next?.id ?? null,
    agreementNote: user.role === 'reader',
  };
}
