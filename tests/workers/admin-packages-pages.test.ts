// Dữ liệu trang gói quản trị (T5.11; PG-13, PG-14): loader mỏng ghép listPackagesForAdmin,
// getPackageForEdit (T4.10) với nhóm dịch vụ (listCatalogForAdmin, T4.7) và Reader
// (listReadersForAdmin, T4.9); lần lưu cuối qua toLastSavedView. Chuỗi "Chưa có giá", "Website hiện
// Sắp ra mắt" dựng sẵn ở server để danh sách chỉ hiển thị.
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  loadPackageCreatePage,
  loadPackageEditPage,
  loadPackageListPage,
} from '../../src/server/admin/packages';
import { packages } from '../../src/server/db/schema';
import { getPackageForEdit } from '../../src/server/modules/packages/service';
import type { AdminUser } from '../../src/shared/api-types';
import { addActivePackage, addActiveReader, db, snapshotDb, testCfg } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const JANE: AdminUser = { ...OWNER, id: 2, role: 'reader', readerId: 'jane' };

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('loadPackageListPage (PG-13)', () => {
  it('mỗi nhóm dịch vụ theo sort_order (cả nhóm trống), gói trong nhóm theo sort_order', async () => {
    await db().delete(packages).where(eq(packages.id, 'giai-ma-su-menh-linh-hon'));

    const { groups } = await loadPackageListPage(db(), OWNER);

    expect(groups.map((g) => [g.id, g.items.map((i) => i.id)])).toEqual([
      ['cau-hoi-hien-tai-tuong-lai', ['tarot-basic', 'ban-do-sao-co-ban', 'tarot-chuyen-sau']],
      ['vong-lap-tam-thuc', ['goi-ten-vong-lap-tam-thuc']],
      ['su-menh-linh-hon', []],
    ]);
    expect(groups[0]?.name).toBe(
      'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai',
    );
    expect(groups[2]?.addHref).toBe('/admin/packages/new?category=su-menh-linh-hon');
  });

  it('hàng gói: link sửa, giá "99.000đ" hoặc "Chưa có giá" + chữ ẩn "website hiện Liên hệ", dòng Reader', async () => {
    const { groups } = await loadPackageListPage(db(), OWNER);
    const [basic, astro] = groups[0]?.items ?? [];

    expect(basic).toMatchObject({
      name: 'Tarot basic',
      href: '/admin/packages/tarot-basic',
      sub: 'Reader: Mèo, Lan Uyên, Jane',
      thumbnailUrl: null,
      isActive: false,
      price: { text: '99.000đ', empty: false },
      warnTags: [],
    });
    expect(astro).toMatchObject({
      name: 'Bản đồ sao cơ bản',
      sub: 'Reader: Lan Uyên',
      price: { text: 'Chưa có giá', srText: ', website hiện Liên hệ', empty: true },
    });
    // Bản đồ sao cơ bản thiếu mô tả ngắn, giới thiệu chi tiết và kết quả nhận được.
    expect(astro?.missingCount).toBe(3);
  });

  it('gói đang hiện mà không có Reader đang hiện nhận → thẻ "Website hiện Sắp ra mắt" (EX-10)', async () => {
    await addActiveReader({ id: 'dang-hien' });
    await addActivePackage({ id: 'khong-reader', inactiveReaderIds: ['dang-hien'] });
    await addActivePackage({ id: 'reader-an', readerIds: ['meo'] });
    await addActivePackage({ id: 'co-reader', readerIds: ['dang-hien'] });

    const { groups } = await loadPackageListPage(db(), OWNER);
    const items = groups.flatMap((g) => g.items);
    const tagsOf = (id: string) => items.find((i) => i.id === id)?.warnTags;

    expect(tagsOf('khong-reader')).toEqual(['Website hiện Sắp ra mắt']);
    expect(items.find((i) => i.id === 'khong-reader')?.sub).toBe('Chưa có Reader nhận gói');
    // Reader nhận gói nhưng hồ sơ đang ẩn: trang gói vẫn ghi Sắp ra mắt.
    expect(tagsOf('reader-an')).toEqual(['Website hiện Sắp ra mắt']);
    expect(tagsOf('co-reader')).toEqual([]);
    // Gói đang ẩn không có thẻ dù chưa có Reader đang hiện.
    expect(tagsOf('tarot-basic')).toEqual([]);
  });

  it('Q-A21: tài khoản Reader thấy lời nhắc, chủ dự án thì không', async () => {
    expect((await loadPackageListPage(db(), JANE)).agreementNote).toBe(true);
    expect((await loadPackageListPage(db(), OWNER)).agreementNote).toBe(false);
  });
});

describe('loadPackageEditPage, loadPackageCreatePage (PG-14)', () => {
  it('id không có → null (trang hiện AccessGate 404 trong khung)', async () => {
    expect(await loadPackageEditPage(db(), testCfg, OWNER, 'khong-co')).toBeNull();
  });

  it('dữ liệu ban đầu: bản ghi từ getPackageForEdit, nhóm và Reader theo thứ tự để chọn', async () => {
    const view = await loadPackageEditPage(db(), testCfg, OWNER, 'tarot-basic');
    expect(view?.pkg).toEqual(await getPackageForEdit(db(), 'tarot-basic'));
    expect(view?.categories).toEqual([
      {
        id: 'cau-hoi-hien-tai-tuong-lai',
        name: 'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai',
      },
      {
        id: 'vong-lap-tam-thuc',
        name: 'Gọi tên vòng lặp tâm thức & hỗ trợ tháo gỡ bẻ khoá vòng lặp',
      },
      { id: 'su-menh-linh-hon', name: 'Giải mã sứ mệnh và bài học linh hồn' },
    ]);
    expect(view?.readers.map((r) => r.id)).toEqual(['meo', 'lan-uyen', 'jane']);
    expect(view?.readers[0]).toEqual({
      id: 'meo',
      name: 'Mèo',
      sub: 'Trung Hoa, Trương Quả Lão',
      isActive: false,
    });
    expect(view?.lastSaved).toBeNull();
    expect(view?.defaultCategoryId).toBeNull();
    expect(view?.agreementNote).toBe(false);
  });

  it('thêm mới: ?category= là nhóm có thật thì chọn sẵn; nhóm lạ hoặc không có → bỏ qua', async () => {
    const chosen = await loadPackageCreatePage(db(), testCfg, OWNER, 'vong-lap-tam-thuc');
    expect(chosen.pkg).toBeNull();
    expect(chosen.lastSaved).toBeNull();
    expect(chosen.defaultCategoryId).toBe('vong-lap-tam-thuc');
    expect(chosen.categories).toHaveLength(3);
    expect(chosen.readers).toHaveLength(3);

    expect(
      (await loadPackageCreatePage(db(), testCfg, OWNER, 'khong-co')).defaultCategoryId,
    ).toBeNull();
    expect((await loadPackageCreatePage(db(), testCfg, OWNER, null)).defaultCategoryId).toBeNull();
  });

  it('Q-A21: tài khoản Reader mở form gói → lời nhắc, vẫn có dữ liệu để sửa', async () => {
    const view = await loadPackageEditPage(db(), testCfg, JANE, 'tarot-basic');
    expect(view?.agreementNote).toBe(true);
    expect(view?.pkg?.record.id).toBe('tarot-basic');
  });
});
