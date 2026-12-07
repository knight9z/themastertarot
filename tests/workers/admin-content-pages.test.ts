// Dữ liệu trang Nội dung chung quản trị (T5.14; PG-19): loader mỏng ghép listSiteContentForAdmin và
// getSiteContentForEdit (T4.12). Danh sách 4 nhóm, 10 dòng theo bảng PG-19, mỗi dòng "Hiện ở: …" và
// trạng thái; khoá lạ (kể cả khoá của Object.prototype) → null để trang hiện 404.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadContentEditPage, loadContentListPage } from '../../src/server/admin/content';
import type { AdminContext } from '../../src/server/lib/write';
import {
  getSiteContentForEdit,
  updateSiteContent,
} from '../../src/server/modules/site-content/service';
import type { AdminUser } from '../../src/shared/api-types';
import { SITE_CONTENT_KEYS } from '../../src/shared/enums';
import { CONTENT_EMPTY } from '../../src/shared/site-content-blocks';
import { addAdminUser, db, setContent, snapshotDb, testCfg } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const MEO: AdminUser = { ...OWNER, id: 2, role: 'reader', readerId: 'meo' };

const ctx = (): AdminContext => ({
  db: db(),
  cfg: testCfg,
  user: { email: OWNER.email },
  now: () => new Date('2026-12-05T09:30:00.000Z'),
  waitUntil: () => {},
  purge: async () => {},
});

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('loadContentListPage (PG-19)', () => {
  it('4 nhóm theo trang hiện chính, 10 dòng theo thứ tự PG-19, link theo khoá', async () => {
    const { groups } = await loadContentListPage(db(), OWNER);
    expect(groups.map((g) => g.title)).toEqual([
      'Trang chủ',
      'Về chúng tôi',
      'Quy trình',
      'Gói dịch vụ',
    ]);
    expect(groups.map((g) => g.items.map((i) => [i.title, i.href]))).toEqual([
      [
        ['Câu mở đầu', '/admin/content/tagline'],
        ['Nguyên tắc trải bài', '/admin/content/reading_principles'],
      ],
      [
        ['Mục đích phục vụ', '/admin/content/mission'],
        ['Triết lý trải bài', '/admin/content/philosophy'],
      ],
      [
        ['Các bước đăng ký', '/admin/content/process_steps'],
        ['Chọn Reader bằng trực giác', '/admin/content/reader_choice_guidance'],
        ['Nhận kết quả', '/admin/content/result_delivery'],
        ['Kết nối năng lượng', '/admin/content/energy_connection'],
        ['Thanh toán và quy định', '/admin/content/payment_summary'],
      ],
      [['Ranh giới chủ đề', '/admin/content/scope_disclaimer']],
    ]);
    // Mỗi khoá đúng một dòng: thêm khoá mà quên xếp nhóm thì hỏng.
    const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
    expect([...hrefs].sort()).toEqual(SITE_CONTENT_KEYS.map((k) => `/admin/content/${k}`).sort());
    // Id nhóm riêng để mỗi h2 có id khác nhau.
    expect(new Set(groups.map((g) => g.id)).size).toBe(4);
  });

  it('"Hiện ở: …" đúng bảng PG-19 (vd. payment_summary → Quy trình, Trang chủ, Gói dịch vụ)', async () => {
    const { groups } = await loadContentListPage(db(), OWNER);
    expect(groups.flatMap((g) => g.items.map((i) => i.where))).toEqual([
      'Hiện ở: Trang chủ',
      'Hiện ở: Trang chủ',
      'Hiện ở: Về chúng tôi, Trang chủ',
      'Hiện ở: Về chúng tôi',
      'Hiện ở: Quy trình, Trang chủ',
      'Hiện ở: Quy trình, Trang chủ',
      'Hiện ở: Quy trình, Trang chủ, Gói dịch vụ',
      'Hiện ở: Quy trình, Trang chủ, trang riêng của từng gói',
      'Hiện ở: Quy trình, Trang chủ, Gói dịch vụ',
      'Hiện ở: Gói dịch vụ, Trang chủ, trang riêng của từng gói',
    ]);
  });

  it('thẻ "Nguyên văn" chỉ ở process_steps và reader_choice_guidance', async () => {
    const { groups } = await loadContentListPage(db(), OWNER);
    const tagged = groups.flatMap((g) => g.items.filter((i) => i.tag).map((i) => [i.href, i.tag]));
    expect(tagged).toEqual([
      ['/admin/content/process_steps', 'Nguyên văn'],
      ['/admin/content/reader_choice_guidance', 'Nguyên văn'],
    ]);
  });

  it('trạng thái theo value: NULL → "website ẩn phần này", riêng scope_disclaimer → "website dùng câu mặc định"', async () => {
    await setContent('scope_disclaimer', null);
    await setContent('mission', 'Sứ mệnh của nhóm.');
    const { groups } = await loadContentListPage(db(), OWNER);
    const states = Object.fromEntries(
      groups.flatMap((g) => g.items.map((i) => [i.href.split('/').pop(), i.state])),
    );
    expect(states.scope_disclaimer).toEqual({
      on: false,
      text: 'Đang trống, website dùng câu mặc định',
    });
    expect(states.reading_principles).toEqual({
      on: false,
      text: 'Đang trống, website ẩn phần này',
    });
    expect(states.mission).toEqual({ on: true, text: 'Đang hiện' });
    expect(states.tagline).toEqual({ on: true, text: 'Đang hiện' });
  });

  it('tagline NULL → "website dùng câu mặc định" (Trang chủ có câu mặc định); energy_connection NULL → Trang chủ, Quy trình ẩn, trang gói dùng câu mặc định', async () => {
    await setContent('tagline', null);
    await setContent('energy_connection', null);
    const { groups } = await loadContentListPage(db(), OWNER);
    const states = Object.fromEntries(
      groups.flatMap((g) => g.items.map((i) => [i.href.split('/').pop(), i.state])),
    );
    expect(states.tagline).toEqual({ on: false, text: 'Đang trống, website dùng câu mặc định' });
    expect(states.energy_connection).toEqual({
      on: false,
      text: 'Đang trống: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định',
    });
    // Không khoá nào có câu mặc định lại bị báo là "website ẩn phần này".
    for (const key of ['tagline', 'energy_connection', 'scope_disclaimer']) {
      expect(states[key]?.text).not.toBe('Đang trống, website ẩn phần này');
    }
  });

  it('mọi khoá trống: khoá có câu mặc định (CONTENT_EMPTY khác hide) không bao giờ báo "website ẩn phần này"', async () => {
    for (const key of SITE_CONTENT_KEYS) await setContent(key, null);
    const { groups } = await loadContentListPage(db(), OWNER);
    const states = new Map(
      groups.flatMap((g) => g.items.map((i) => [i.href.split('/').pop() ?? '', i.state])),
    );
    for (const key of SITE_CONTENT_KEYS) {
      const state = states.get(key);
      expect(state?.on, key).toBe(false);
      if (CONTENT_EMPTY[key] === 'hide') {
        expect(state?.text, key).toBe('Đang trống, website ẩn phần này');
      } else {
        expect(state?.text, key).not.toBe('Đang trống, website ẩn phần này');
        expect(state?.text, key).toContain('dùng câu mặc định');
      }
    }
  });

  it('Q-A21: tài khoản Reader thấy lời nhắc, chủ dự án thì không', async () => {
    expect((await loadContentListPage(db(), MEO)).agreementNote).toBe(true);
    expect((await loadContentListPage(db(), OWNER)).agreementNote).toBe(false);
  });
});

describe('loadContentEditPage (PG-19)', () => {
  it('khoá hợp lệ: dữ liệu từ getSiteContentForEdit, tên mục, chưa lưu lần nào thì không có "Lưu lần cuối"', async () => {
    const view = await loadContentEditPage(db(), OWNER, 'payment_summary');
    expect(view?.key).toBe('payment_summary');
    expect(view?.title).toBe('Thanh toán và quy định');
    expect(view?.content).toEqual(await getSiteContentForEdit(db(), 'payment_summary'));
    expect(view?.lastSaved).toBeNull();
    expect(view?.agreementNote).toBe(false);
  });

  it('đã lưu qua service → "Lưu lần cuối" có giờ Việt Nam và tên người lưu (toLastSavedView)', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    const current = await getSiteContentForEdit(db(), 'mission');
    await updateSiteContent(ctx(), 'mission', {
      value: { vi: 'Sứ mệnh' },
      expected_updated_at: current?.record.updated_at ?? '',
    });
    const view = await loadContentEditPage(db(), OWNER, 'mission');
    expect(view?.lastSaved).toEqual({ at: '05/12/2026 16:30', by: 'Chủ dự án' });
  });

  it.each(['khong-co', 'toString', '__proto__', 'constructor', 'hasOwnProperty', '', 'MISSION'])(
    'khoá %o không phải khoá nội dung chung → null (trang hiện 404)',
    async (key) => {
      expect(await loadContentEditPage(db(), OWNER, key)).toBeNull();
    },
  );

  it('Q-A21: tài khoản Reader thấy lời nhắc', async () => {
    expect((await loadContentEditPage(db(), MEO, 'mission'))?.agreementNote).toBe(true);
  });
});
