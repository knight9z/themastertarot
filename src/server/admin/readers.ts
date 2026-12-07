// Dữ liệu trang Reader quản trị (PG-11, PG-12): loader mỏng ghép listReadersForAdmin,
// getReaderForEdit (T4.9) với dòng chảy, công cụ của listCatalogForAdmin (T4.7); không có SQL riêng.
// Vai trò ở đây chỉ chọn nội dung hiển thị (lời nhắc Q-A21, "Hồ sơ của tôi"), không kiểm quyền:
// mọi tài khoản sửa được mọi hồ sơ (Q-A21), quyền luôn qua `can()`.
import type { AppConfig } from '../../config/config';
import { ta } from '../../i18n/t';
import type { ReaderEditPageView, ReaderListPageView } from '../../shared/admin-views';
import type { AdminUser, LineageRecord, ReaderEditView, ToolRecord } from '../../shared/api-types';
import { toLastSavedView } from '../../shared/last-saved';
import { localize } from '../../shared/localized';
import { adminReaderHref } from '../../shared/routes';
import type { Database } from '../db/client';
import { listCatalogForAdmin } from '../modules/catalog/service';
import { getReaderForEdit, listReadersForAdmin } from '../modules/readers/service';

export async function loadReaderListPage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
): Promise<ReaderListPageView> {
  const items = await listReadersForAdmin(db, cfg);
  return {
    items: items.map((item) => ({
      id: item.id,
      name: item.displayName,
      href: adminReaderHref(item.id),
      sub: ta('readers.lineage', {
        name: localize(item.lineageName, 'vi') ?? '',
        figure: localize(item.lineageFigure, 'vi') ?? '',
      }),
      thumbnailUrl: item.thumbnail?.url ?? null,
      isActive: item.isActive,
      missingCount: item.missingCount,
      mine: item.id === user.readerId,
    })),
  };
}

/** Dòng chảy và công cụ để chọn trong form (bỏ `usages` của trang Danh mục). */
async function catalogChoices(
  db: Database,
  cfg: AppConfig,
): Promise<{ lineages: LineageRecord[]; tools: ToolRecord[] }> {
  const catalog = await listCatalogForAdmin(db, cfg);
  return {
    lineages: catalog.lineages.map(({ id, name, figure, sort_order, created_at, updated_at }) => ({
      id,
      name,
      figure,
      sort_order,
      created_at,
      updated_at,
    })),
    tools: catalog.tools.map(({ id, name, type, photos, sort_order, created_at, updated_at }) => ({
      id,
      name,
      type,
      photos,
      sort_order,
      created_at,
      updated_at,
    })),
  };
}

function pageView(
  user: AdminUser,
  reader: ReaderEditView | null,
  choices: { lineages: LineageRecord[]; tools: ToolRecord[] },
): ReaderEditPageView {
  const mine = reader !== null && reader.record.id === user.readerId;
  return {
    reader,
    ...choices,
    lastSaved: toLastSavedView(reader?.last_saved ?? null),
    mine,
    agreementNote: reader !== null && user.role === 'reader' && !mine,
  };
}

/** `/admin/readers/[id]`; Reader không có → `null` (trang hiện 404 trong khung). */
export async function loadReaderEditPage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
  id: string,
): Promise<ReaderEditPageView | null> {
  const [reader, choices] = await Promise.all([
    getReaderForEdit(db, cfg, id),
    catalogChoices(db, cfg),
  ]);
  return reader && pageView(user, reader, choices);
}

/** `/admin/readers/new`: form trống. */
export async function loadReaderCreatePage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
): Promise<ReaderEditPageView> {
  return pageView(user, null, await catalogChoices(db, cfg));
}
