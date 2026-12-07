// Dữ liệu trang hướng dẫn quản trị (T5.13; PG-17, PG-18): loader mỏng ghép listGuidesForAdmin,
// getGuideForEdit (T4.12); slug quản trị tra GUIDE_ADMIN_SLUGS (D-04), slug lạ (kể cả method thô của
// API và khoá của Object.prototype) → null để trang hiện 404. Hướng dẫn "đang trống" khi
// `option_reader_draws` NULL: website ẩn mục đó (DS-134), không bao giờ ghi "đang cập nhật".
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadGuideEditPage, loadGuideListPage } from '../../src/server/admin/guides';
import { getGuideForEdit } from '../../src/server/modules/guides/service';
import type { AdminUser } from '../../src/shared/api-types';
import { db, setGuide, snapshotDb, testCfg } from './fixtures';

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

describe('loadGuideListPage (PG-17)', () => {
  it('đúng ba hàng theo thứ tự website, link theo slug quản trị (không dùng method thô)', async () => {
    const { items } = await loadGuideListPage(db(), OWNER);
    expect(items.map((i) => [i.title, i.href])).toEqual([
      ['Hướng dẫn Tarot', '/admin/guides/tarot'],
      ['Hướng dẫn Bản đồ sao', '/admin/guides/ban-do-sao'],
      ['Hướng dẫn Kinh Dịch', '/admin/guides/kinh-dich'],
    ]);
  });

  it('trạng thái theo option_reader_draws: có → "Đang hiện"; NULL → "Đang trống, website ẩn mục này"', async () => {
    const { items } = await loadGuideListPage(db(), OWNER);
    expect(items.map((i) => i.state)).toEqual([
      { on: true, text: 'Đang hiện' },
      { on: false, text: 'Đang trống, website ẩn mục này' },
      { on: false, text: 'Đang trống, website ẩn mục này' },
    ]);
    // Chỉ có Cách 2 hay phần mở đầu thì website vẫn ẩn mục (database-design 5.11).
    await setGuide('astrology', { optionSelfDraw: 'Gửi ngày giờ sinh.', body: 'Mở đầu' });
    await setGuide('tarot', { optionReaderDraws: null });
    const after = await loadGuideListPage(db(), OWNER);
    expect(after.items.map((i) => i.state.on)).toEqual([false, false, false]);
    expect(JSON.stringify(after).toLowerCase()).not.toContain('đang cập nhật');
  });

  it('dòng mô tả: người viết theo phân công (Q-M05): UP cho bản đồ sao, Mèo cho Kinh Dịch', async () => {
    const { items } = await loadGuideListPage(db(), OWNER);
    expect(items.map((i) => i.where)).toEqual([
      'Hai cách bốc bài, số lá theo chủ đề và ảnh infographic.',
      'Người viết theo phân công: UP.',
      'Người viết theo phân công: Mèo.',
    ]);
    expect(JSON.stringify(items)).not.toContain('Hiền Minh');
  });

  it('Q-A21: tài khoản Reader thấy lời nhắc, chủ dự án thì không', async () => {
    expect((await loadGuideListPage(db(), MEO)).agreementNote).toBe(true);
    expect((await loadGuideListPage(db(), OWNER)).agreementNote).toBe(false);
  });
});

describe('loadGuideEditPage (PG-18)', () => {
  it('/admin/guides/ban-do-sao mở hướng dẫn astrology: dữ liệu từ getGuideForEdit', async () => {
    const view = await loadGuideEditPage(db(), testCfg, OWNER, 'ban-do-sao');
    expect(view?.method).toBe('astrology');
    expect(view?.guide).toEqual(await getGuideForEdit(db(), testCfg, 'astrology'));
    expect(view?.lastSaved).toBeNull();
    expect(view?.agreementNote).toBe(false);
  });

  it.each(['i_ching', 'astrology', 'toString', '__proto__', 'constructor', '', 'TAROT'])(
    'slug %o không phải slug quản trị → null (trang hiện 404)',
    async (slug) => {
      expect(await loadGuideEditPage(db(), testCfg, OWNER, slug)).toBeNull();
    },
  );

  it('Q-A21: Reader mở Tarot, Bản đồ sao → lời nhắc; Kinh Dịch (Mèo viết) → không nhắc', async () => {
    expect((await loadGuideEditPage(db(), testCfg, MEO, 'tarot'))?.agreementNote).toBe(true);
    expect((await loadGuideEditPage(db(), testCfg, MEO, 'ban-do-sao'))?.agreementNote).toBe(true);
    expect((await loadGuideEditPage(db(), testCfg, MEO, 'kinh-dich'))?.agreementNote).toBe(false);
  });
});
