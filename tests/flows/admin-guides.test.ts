// Trang hướng dẫn trải bài quản trị (T5.13; PG-17, PG-18) trên Worker đã build: danh sách đúng ba
// hàng theo slug quản trị (D-04), nhãn "Đang trống, website ẩn mục này" (DS-134, không có "đang cập
// nhật" ở cả trang quản trị lẫn trang công khai), form sửa hydrate (astro-island GuideForm, props
// không có email), slug lạ (method thô của API, khoá của Object.prototype) → 404 trong khung.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, auditLog } from '../../src/server/db/schema';
import { addAdminUser, db, setGuide, snapshotDb } from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({
    email: 'meo@example.vn',
    displayName: 'Mèo',
    role: 'reader',
    readerId: 'meo',
  });
  restore = await snapshotDb();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

beforeEach(async () => {
  await restore();
});

async function page(path: string, email = 'owner@example.vn') {
  const res = await fetchPage(path, {
    headers: { 'Cf-Access-Jwt-Assertion': await sign(email) },
  });
  return { status: res.status, html: await res.text() };
}

const decode = (html: string) =>
  html.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#34;', '"');

describe('/admin/guides', () => {
  it('200, title, đúng ba hàng dẫn tới slug quản trị; hướng dẫn trống có nhãn "Đang trống, website ẩn mục này"', async () => {
    const { status, html } = await page('/admin/guides');
    expect(status).toBe(200);
    expect(html).toContain('<title>Hướng dẫn trải bài | Quản trị The Masters Tarot</title>');
    const rows = [...html.matchAll(/<a class="blk-link" href="([^"]+)"/g)].map((m) => m[1]);
    expect(rows).toEqual([
      '/admin/guides/tarot',
      '/admin/guides/ban-do-sao',
      '/admin/guides/kinh-dich',
    ]);
    const pills = [
      ...html.matchAll(/<span class="state-pill" data-on="(\w+)">\s*([^<]*?)\s*<\/span>/g),
    ].map((m) => [m[1], m[2]]);
    expect(pills).toEqual([
      ['true', 'Đang hiện'],
      ['false', 'Đang trống, website ẩn mục này'],
      ['false', 'Đang trống, website ẩn mục này'],
    ]);
    expect(html.toLowerCase()).not.toContain('đang cập nhật');
    expect(html).not.toContain('Hiền Minh');
    expect(html).not.toContain('Theo thoả thuận của nhóm');
  });

  it('tài khoản Reader: lời nhắc Q-A21 (riêng Kinh Dịch do Mèo viết)', async () => {
    const { html } = await page('/admin/guides', 'meo@example.vn');
    expect(html).toContain('Riêng hướng dẫn Kinh Dịch do Mèo viết.');
  });
});

describe('/admin/guides/[method]', () => {
  it('/tarot: form hydrate (astro-island GuideForm, props chỉ có bản ghi và ảnh), hộp mẹo số lá', async () => {
    // Một dòng nhật ký có email: đầu trang hiện email (render ở server), props của island thì không.
    const email = 'nguyen.thu.trang.1990@gmail.com';
    await db().insert(auditLog).values({
      occurredAt: '2026-12-05T09:30:00.000Z',
      actorEmail: email,
      action: 'update',
      entityType: 'draw_guide',
      entityId: 'tarot',
    });
    const { status, html } = await page('/admin/guides/tarot');
    expect(status).toBe(200);
    expect(html).toContain(`Lưu lần cuối 05/12/2026 16:30 bởi ${email}`);
    expect(html).toContain('<title>Hướng dẫn Tarot | Quản trị The Masters Tarot</title>');
    const island = [...html.matchAll(/<astro-island([^>]*)>/g)]
      .map((m) => decode(m[1] ?? ''))
      .find((attrs) => attrs.includes('GuideForm'));
    expect(island).toBeDefined();
    expect(island).toMatch(/client="load"/);
    expect(island).toContain('"method"');
    expect(island).toContain('"option_reader_draws"');
    expect(island).not.toContain('last_saved');
    expect(island).not.toContain('@');
    expect(island).not.toContain(email);
    expect(html).toContain('class="format-tip"');
    expect(html).toContain('- {chủ đề}: N số');
    expect(html).toContain('href="/huong-dan-trai-bai#tarot"');
  });

  it('/ban-do-sao mở hướng dẫn astrology, đang trống: thông báo website ẩn mục này; không có "đang cập nhật"', async () => {
    const { status, html } = await page('/admin/guides/ban-do-sao');
    expect(status).toBe(200);
    expect(html).toContain('Hướng dẫn Bản đồ sao');
    expect(html).toContain('Theo phân công của nhóm, UP viết hướng dẫn này.');
    expect(html).toContain('Website đang ẩn mục này');
    expect(html).not.toContain('class="format-tip"');
    expect(html.toLowerCase()).not.toContain('đang cập nhật');
  });

  it('/kinh-dich: người viết gợi ý Mèo; không có "Hiền Minh"; Reader không thấy lời nhắc Q-A21', async () => {
    const { status, html } = await page('/admin/guides/kinh-dich', 'meo@example.vn');
    expect(status).toBe(200);
    expect(html).toContain('Theo phân công của nhóm: Mèo.');
    expect(html).not.toContain('Hiền Minh');
    expect(html).not.toContain('Theo thoả thuận của nhóm');
  });

  it.each(['i_ching', 'astrology', 'toString', '__proto__', 'constructor'])(
    '/admin/guides/%s → 404 trong khung quản trị',
    async (slug) => {
      const { status, html } = await page(`/admin/guides/${slug}`);
      expect(status).toBe(404);
      expect(html).toContain('id="admin-nav"');
      expect(html).toContain('gate-card--inline');
    },
  );
});

describe('trang công khai khi hướng dẫn trống (DS-134)', () => {
  it('/huong-dan-trai-bai hiện mục Tarot đã viết, ẩn hai mục trống, không ghi "đang cập nhật"', async () => {
    const res = await fetchPage('/huong-dan-trai-bai');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<h1[^>]*>\s*Hướng dẫn trải bài\s*<\/h1>/);
    expect(html).toContain('id="tarot"');
    expect(html).not.toContain('id="ban-do-sao"');
    expect(html).not.toContain('id="kinh-dich"');
    expect(html.toLowerCase()).not.toContain('đang cập nhật');
  });

  it('Bản đồ sao có Cách 1 → mục hiện; Cách 1 về NULL → mục ẩn lại', async () => {
    await setGuide('astrology', { optionReaderDraws: 'Reader đọc bản đồ sao cho bạn.' });
    const shown = await fetchPage('/huong-dan-trai-bai');
    expect(shown.status).toBe(200);
    expect(await shown.text()).toContain('id="ban-do-sao"');

    await setGuide('astrology', { optionReaderDraws: null });
    const hidden = await fetchPage('/huong-dan-trai-bai');
    expect(hidden.status).toBe(200);
    const html = await hidden.text();
    expect(html).toContain('id="tarot"');
    expect(html).not.toContain('id="ban-do-sao"');
  });
});
