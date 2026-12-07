// Dữ liệu trang gói quản trị (PG-13, PG-14): loader mỏng ghép listPackagesForAdmin,
// getPackageForEdit (T4.10) với nhóm dịch vụ của listCatalogForAdmin (T4.7) và Reader của
// listReadersForAdmin (T4.9); không có SQL riêng. Chữ của danh sách ("99.000đ", "Chưa có giá",
// "Website hiện Sắp ra mắt") dựng sẵn ở đây để island chỉ hiển thị. Vai trò chỉ chọn lời nhắc Q-A21,
// không kiểm quyền: mọi tài khoản sửa được gói (Q-A21).
import type { AppConfig } from '../../config/config';
import { ta } from '../../i18n/t';
import type {
  EntityListItemView,
  PackageCategoryChoice,
  PackageEditPageView,
  PackageListPageView,
  PackageReaderChoice,
} from '../../shared/admin-views';
import type { AdminUser, PackageEditView } from '../../shared/api-types';
import { formatVnd } from '../../shared/format';
import { toLastSavedView } from '../../shared/last-saved';
import { localize } from '../../shared/localized';
import { adminPackageHref, adminPackageNewInCategoryHref } from '../../shared/routes';
import type { Database } from '../db/client';
import { listCatalogForAdmin } from '../modules/catalog/service';
import {
  getPackageForEdit,
  listPackagesForAdmin,
  type PackageAdminItem,
} from '../modules/packages/service';
import { listReadersForAdmin } from '../modules/readers/service';

/** Lời nhắc Q-A21 cho tài khoản Reader: gói và giá do chủ dự án sửa (chỉ nhắc, không chặn). */
const agreementNoteFor = (user: AdminUser) => user.role === 'reader';

function packageRow(item: PackageAdminItem): EntityListItemView {
  return {
    id: item.id,
    name: localize(item.name, 'vi') ?? item.id,
    href: adminPackageHref(item.id),
    sub: item.readers.length
      ? ta('packages.readers', { names: item.readers.map((r) => r.displayName).join(', ') })
      : ta('packages.noReaders'),
    thumbnailUrl: null,
    isActive: item.isActive,
    missingCount: item.missingCount,
    mine: false,
    price:
      item.priceVnd === null
        ? { text: ta('packages.noPrice'), srText: ta('packages.noPrice.sr'), empty: true }
        : { text: formatVnd(item.priceVnd), empty: false },
    // EX-10: chỉ gói đang hiện mới hiện "Sắp ra mắt" trên website.
    warnTags: item.isActive && item.hasNoReaders ? [ta('packages.comingSoon')] : [],
  };
}

/** `/admin/packages`: mọi nhóm theo `sort_order`, cả nhóm chưa có gói. */
export async function loadPackageListPage(
  db: Database,
  user: AdminUser,
): Promise<PackageListPageView> {
  const groups = await listPackagesForAdmin(db);
  return {
    groups: groups.map((group) => ({
      id: group.id,
      name: localize(group.name, 'vi') ?? group.id,
      addHref: adminPackageNewInCategoryHref(group.id),
      items: group.packages.map(packageRow),
    })),
    agreementNote: agreementNoteFor(user),
  };
}

/** Nhóm dịch vụ và Reader để chọn trong form (theo `sort_order`). */
async function formChoices(
  db: Database,
  cfg: AppConfig,
): Promise<{ categories: PackageCategoryChoice[]; readers: PackageReaderChoice[] }> {
  const [catalog, readers] = await Promise.all([
    listCatalogForAdmin(db, cfg),
    listReadersForAdmin(db, cfg),
  ]);
  return {
    categories: catalog.categories.map((c) => ({ id: c.id, name: localize(c.name, 'vi') ?? c.id })),
    readers: readers.map((r) => ({
      id: r.id,
      name: r.displayName,
      sub: ta('readers.lineage', {
        name: localize(r.lineageName, 'vi') ?? '',
        figure: localize(r.lineageFigure, 'vi') ?? '',
      }),
      isActive: r.isActive,
    })),
  };
}

function pageView(
  user: AdminUser,
  pkg: PackageEditView | null,
  choices: { categories: PackageCategoryChoice[]; readers: PackageReaderChoice[] },
  defaultCategoryId: string | null,
): PackageEditPageView {
  return {
    pkg,
    ...choices,
    lastSaved: toLastSavedView(pkg?.last_saved ?? null),
    agreementNote: agreementNoteFor(user),
    defaultCategoryId,
  };
}

/** `/admin/packages/[id]`; gói không có → `null` (trang hiện 404 trong khung). */
export async function loadPackageEditPage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
  id: string,
): Promise<PackageEditPageView | null> {
  const [pkg, choices] = await Promise.all([getPackageForEdit(db, id), formChoices(db, cfg)]);
  return pkg && pageView(user, pkg, choices, null);
}

/**
 * `/admin/packages/new`: form trống. `category` (từ `?category=`, "Thêm gói vào nhóm này") chỉ
 * được chọn sẵn khi là một nhóm có thật; giá trị lạ bị bỏ qua.
 */
export async function loadPackageCreatePage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
  category: string | null,
): Promise<PackageEditPageView> {
  const choices = await formChoices(db, cfg);
  const known = choices.categories.some((c) => c.id === category) ? category : null;
  return pageView(user, null, choices, known);
}
