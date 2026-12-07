// Dữ liệu trang Danh mục và Chủ đề quản trị (T5.12; PG-15, PG-16): loader mỏng ghép
// listCatalogForAdmin (T4.7) và listTopicsForAdmin (T4.8). Mỗi dòng chảy, công cụ, nhóm kèm nơi đang
// dùng để dòng hiện "Dùng trong hồ sơ: …", "N gói: …" và để hộp "Chưa xoá được" mở trước khi gọi
// DELETE (D-17). Danh sách chủ đề không bao giờ có chủ đề tình cảm (BR-01, VAL-15).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadCatalogPage, loadTopicsPage } from '../../src/server/admin/catalog';
import { topics } from '../../src/server/db/schema';
import { listCatalogForAdmin } from '../../src/server/modules/catalog/service';
import type { AdminUser } from '../../src/shared/api-types';
import { isRomanceTopic } from '../../src/shared/topics';
import { addToolPhoto, db, snapshotDb, testCfg } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const MEO: AdminUser = { ...OWNER, id: 2, role: 'reader', readerId: 'meo' };

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('loadCatalogPage (PG-15)', () => {
  it('ba danh sách của listCatalogForAdmin, nguyên dạng CatalogAdminView', async () => {
    const view = await loadCatalogPage(db(), testCfg, OWNER);
    expect(view.catalog).toEqual(await listCatalogForAdmin(db(), testCfg));
  });

  it('mỗi dòng chảy có nơi đang dùng (Reader) để hiện "Dùng trong hồ sơ: …"', async () => {
    const { catalog } = await loadCatalogPage(db(), testCfg, OWNER);
    expect(catalog.lineages.map((l) => [l.id, l.usages.map((u) => u.label)])).toEqual([
      ['greek', ['Lan Uyên']],
      ['egyptian', ['Jane']],
      ['chinese', ['Mèo']],
    ]);
    for (const lineage of catalog.lineages) {
      expect(lineage.usages.every((u) => u.entity_type === 'reader')).toBe(true);
    }
  });

  it('công cụ đang dùng có `usages` (mở "Chưa xoá được" không cần gọi DELETE); ảnh theo thứ tự', async () => {
    const first = await addToolPhoto('tarot-rider');
    const second = await addToolPhoto('tarot-rider');
    const { catalog } = await loadCatalogPage(db(), testCfg, OWNER);
    const rider = catalog.tools.find((t) => t.id === 'tarot-rider');
    expect(rider?.usages).toEqual([{ entity_type: 'reader', entity_id: 'jane', label: 'Jane' }]);
    expect(rider?.photos.map((p) => p.id)).toEqual([first, second]);
    // Ảnh không mang email người tải lên xuống trình duyệt.
    expect(JSON.stringify(catalog)).not.toContain('@');
  });

  it('nhóm dịch vụ có các gói đang thuộc nhóm (`entity_type: package`)', async () => {
    const { catalog } = await loadCatalogPage(db(), testCfg, OWNER);
    const first = catalog.categories[0];
    expect(first?.id).toBe('cau-hoi-hien-tai-tuong-lai');
    expect(first?.usages.map((u) => [u.entity_type, u.entity_id])).toEqual([
      ['package', 'tarot-basic'],
      ['package', 'ban-do-sao-co-ban'],
      ['package', 'tarot-chuyen-sau'],
    ]);
  });

  it('Q-A21: tài khoản Reader thấy lời nhắc ở nhóm dịch vụ, chủ dự án thì không', async () => {
    expect((await loadCatalogPage(db(), testCfg, MEO)).agreementNote).toBe(true);
    expect((await loadCatalogPage(db(), testCfg, OWNER)).agreementNote).toBe(false);
  });
});

describe('loadTopicsPage (PG-16)', () => {
  it('sáu chủ đề theo sort_order', async () => {
    const view = await loadTopicsPage(db(), OWNER);
    expect(view.topics.map((t) => t.name.vi)).toEqual([
      'Phát triển bản thân',
      'Công việc',
      'Kinh doanh',
      'Gia đình',
      'Các mối quan hệ',
      'Tài chính',
    ]);
    expect(view.agreementNote).toBe(false);
    expect((await loadTopicsPage(db(), MEO)).agreementNote).toBe(true);
  });

  it('không bao giờ chứa chủ đề tình cảm, kể cả dòng lọt vào D1 không qua API (vi hoặc en)', async () => {
    await db()
      .insert(topics)
      .values([
        { id: 'hen-ho', name: { vi: 'Tình cảm, hẹn hò' }, sortOrder: 7 },
        { id: 'love', name: { vi: 'Đời sống', en: 'Love life' }, sortOrder: 8 },
      ]);
    const view = await loadTopicsPage(db(), OWNER);
    expect(view.topics).toHaveLength(6);
    for (const topic of view.topics) {
      expect(isRomanceTopic(topic.name.vi)).toBe(false);
      expect(isRomanceTopic(topic.name.en ?? '')).toBe(false);
    }
  });
});
