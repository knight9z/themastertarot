// Trang Nhật ký thay đổi (T5.18; PG-23, CMP-79) trên Worker đã build: dòng nhóm theo ngày giờ Việt Nam,
// bộ lọc là form GET đọc phía server (giá trị lạ → không lọc), "Xem thêm" giữ bộ lọc, ở trần số trang
// "Xem các thay đổi cũ hơn" mở khung mới, tên đọc được của summary và ô Trước/Sau có tên mục và giờ,
// Reader không thấy giá trị trước/sau của Cài đặt chung (không có trong HTML), không có nút khôi phục,
// script của trang được CSP cho phép.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, auditLog } from '../../src/server/db/schema';
import { addAdminUser, db, snapshotDb } from '../workers/fixtures';
import { directive, expectScriptsAllowed, fetchPage, mockAccess } from './helpers';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

const OWNER = 'owner@example.vn';
const MEO = 'meo@example.vn';

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({ email: MEO, displayName: 'Mèo', role: 'reader', readerId: 'meo' });
  restore = await snapshotDb();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

beforeEach(async () => {
  await restore();
  await db().delete(auditLog);
});

async function page(path: string, email = OWNER) {
  const res = await fetchPage(path, {
    headers: { 'Cf-Access-Jwt-Assertion': await sign(email) },
  });
  return { res, status: res.status, html: await res.text() };
}

type Seed = {
  at: string;
  actor?: string;
  action?: 'create' | 'update' | 'delete';
  type?: (typeof auditLog.$inferInsert)['entityType'];
  id?: string;
  before?: unknown;
  after?: unknown;
};

async function seed(rows: Seed[]): Promise<void> {
  for (let i = 0; i < rows.length; i += 10) {
    await db()
      .insert(auditLog)
      .values(
        rows.slice(i, i + 10).map((r) => ({
          occurredAt: r.at,
          actorEmail: r.actor ?? OWNER,
          action: r.action ?? 'update',
          entityType: r.type ?? 'reader',
          entityId: r.id ?? 'meo',
          beforeJson: r.before === undefined ? null : JSON.stringify(r.before),
          afterJson: r.after === undefined ? null : JSON.stringify(r.after),
        })),
      );
  }
}

const decode = (html: string) =>
  html
    .replaceAll('&quot;', '"')
    .replaceAll('&#34;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');

const dayTitles = (html: string) =>
  [...html.matchAll(/<h2 class="day-title"[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1]?.trim());

const rowIds = (html: string) =>
  [...html.matchAll(/<li class="log" id="(log-\d+)"/g)].map((m) => m[1]);

describe('/admin/history', () => {
  it('200, title, các dòng nhóm theo ngày giờ VN (17:30Z → ngày hôm sau), giờ VN, thao tác có chữ, link mục, người làm, Trước/Sau', async () => {
    await seed([
      {
        at: '2026-12-01T17:30:00.000Z',
        before: { display_name: 'Mèo', short_bio: { vi: 'Mô tả cũ' } },
        after: { display_name: 'Mèo', short_bio: { vi: 'Mô tả mới' } },
      },
      {
        at: '2026-11-30T09:02:00.000Z',
        actor: 'da-xoa@example.vn',
        action: 'delete',
        type: 'topic',
        id: 'da-xoa',
        before: { name: { vi: 'Chủ đề cũ' } },
      },
    ]);
    const { res, status, html } = await page('/admin/history');
    expect(status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(html).toContain('<title>Nhật ký thay đổi | Quản trị The Masters Tarot</title>');
    expect(html).toContain('Giờ hiển thị theo giờ Việt Nam.');

    const titles = dayTitles(html);
    expect(titles).toHaveLength(2);
    expect(titles[0]).toMatch(/02\/12\/2026$/);
    expect(titles[1]).toMatch(/30\/11\/2026$/);
    expect(html).toContain('<time datetime="2026-12-01T17:30:00.000Z">00:30</time>');
    expect(html).toContain('<time datetime="2026-11-30T09:02:00.000Z">16:02</time>');

    expect(html).toMatch(/data-action="update"[^>]*>\s*Sửa\s*</);
    expect(html).toMatch(/data-action="delete"[^>]*>\s*Xoá\s*</);
    expect(html).toMatch(/<a class="link" href="\/admin\/readers\/meo">\s*Mèo\s*<\/a>/);
    expect(html).toContain('Chủ đề cũ<span class="log-gone">(đã xoá)</span>');
    expect(html).toContain(`bởi Chủ dự án, ${OWNER}`);
    expect(html).toContain('bởi da-xoa@example.vn');

    expect(html).toContain('Xem thay đổi (1 mục)');
    // Tên mục và ngày giờ trong tên đọc được của summary, ô Trước/Sau và nút chép: hai lần sửa cùng một
    // mục không trùng tên nhau.
    expect(html).toContain('<span class="sr-only">, Mèo, 02/12/2026 00:30</span>');
    // Ô Trước/Sau cuộn được bằng bàn phím, có tên vùng.
    expect(html).toMatch(
      /<div class="diff-val diff-val--before" role="region" tabindex="0" aria-label="Mô tả ngắn của Mèo \(02\/12\/2026 00:30\), nội dung trước">/,
    );
    expect(html).toMatch(
      /<div class="diff-val diff-val--after" role="region" tabindex="0" aria-label="Mô tả ngắn của Mèo \(02\/12\/2026 00:30\), nội dung sau">/,
    );
    expect(html).toContain(
      'aria-label="Chép lại nội dung cũ của Mô tả ngắn (Mèo, 02/12/2026 00:30)"',
    );
    expect(html).toContain('<dt>Mô tả ngắn</dt>');
    expect(html).toContain('<span class="diff-text">Mô tả cũ</span>');
    expect(html).toContain('<span class="diff-text">Mô tả mới</span>');
    expect(html).toContain('Xem nội dung trước khi xoá');
    expect(html).toContain('data-copy-before');
    expect(html).toContain(
      'data-copy-failed="Không chép được, hãy chọn chữ trong ô Trước rồi chép tay."',
    );
    // Bộ lọc chỉ áp dụng khi bấm Lọc (WCAG 3.2.2): nút luôn có, không nằm trong noscript.
    expect(html).toMatch(
      /<button type="submit" class="btn btn-outline btn-sm">\s*Lọc\s*<\/button>/,
    );
    expect(html).not.toContain('<noscript>');
    expect(html).toContain('Chép lại nội dung cũ');
    // Không có nút khôi phục (ĐX).
    expect(html).not.toMatch(/khôi phục|Khôi phục|restore/);

    const policy = res.headers.get('Content-Security-Policy') ?? '';
    await expectScriptsAllowed(html, directive(policy, 'script-src') ?? []);
  });

  it('bộ lọc từ query string: chọn sẵn, đếm khớp bộ lọc, Bỏ lọc; "Xem thêm" giữ entity_type, actor_email, action', async () => {
    await seed(
      Array.from({ length: 33 }, (_, i) => ({
        at: `2026-12-01T00:${String(i).padStart(2, '0')}:00.000Z`,
        actor: MEO,
      })),
    );
    await seed([{ at: '2026-12-01T02:00:00.000Z', type: 'topic', id: 't1', actor: MEO }]);
    const { html } = await page(
      '/admin/history?entity_type=reader&actor_email=meo%40example.vn&action=update',
    );
    expect(html).toMatch(/<option value="reader" selected[^>]*>/);
    expect(html).toMatch(/<option value="meo@example.vn" selected[^>]*>\s*Mèo/);
    expect(html).toMatch(/<option value="update" selected[^>]*>/);
    expect(html).toContain('33 thay đổi khớp bộ lọc');
    expect(html).toMatch(/<a class="btn btn-ghost btn-sm" href="\/admin\/history">\s*Bỏ lọc/);
    expect(rowIds(html)).toHaveLength(30);
    expect(html).toContain('Đang hiện 30/33 thay đổi');

    const more = /<a class="btn btn-outline btn-sm"[^>]*href="([^"]+)"/.exec(decode(html))?.[1];
    expect(more).toMatch(
      /^\/admin\/history\?entity_type=reader&actor_email=meo%40example\.vn&action=update&page=2#log-\d+$/,
    );
    const anchor = more!.split('#')[1]!;

    const next = await page(more!.split('#')[0]!);
    const ids = rowIds(next.html);
    expect(ids).toHaveLength(33);
    // Mục đích của neo có trong trang kế, focus được.
    expect(ids[30]).toBe(anchor);
    expect(next.html).toContain(`<li class="log" id="${anchor}" tabindex="-1">`);
    expect(next.html).not.toContain('Xem thêm');
  });

  it('tham số lạ → không lọc; bộ lọc người làm có người đã bị xoá', async () => {
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'da-xoa@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', type: 'topic', id: 't1' },
    ]);
    const { status, html } = await page(
      '/admin/history?entity_type=admin_users&action=restore&actor_email=la%40x.vn&page=-3',
    );
    expect(status).toBe(200);
    expect(html).toContain('2 thay đổi');
    expect(html).not.toContain('khớp bộ lọc');
    expect(html).not.toMatch(/<option value="[^"]+" selected/);
    expect(html).toMatch(/<option value="da-xoa@example.vn"[^>]*>\s*da-xoa@example.vn/);
    expect(rowIds(html)).toHaveLength(2);
  });

  it('Reader: dòng Cài đặt chung không có link và không có giá trị trước/sau trong HTML; chủ dự án thì có', async () => {
    const secret = 'https://forms.gle/gia-tri-chi-chu-du-an-thay';
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'site_settings',
        id: '1',
        before: { booking_form_url: 'https://forms.gle/cu-chi-chu-du-an', messenger_url: null },
        after: { booking_form_url: secret, messenger_url: 'https://m.me/rieng-tu' },
      },
    ]);
    const reader = await page('/admin/history', MEO);
    expect(reader.status).toBe(200);
    expect(reader.html).toContain('Cài đặt chung');
    expect(reader.html).toContain('Nội dung của Cài đặt chung chỉ chủ dự án xem được.');
    expect(reader.html).not.toContain('forms.gle');
    expect(reader.html).not.toContain('m.me/rieng-tu');
    expect(reader.html).not.toContain('href="/admin/settings"');
    expect(reader.html).not.toContain('Link form đặt lịch');

    const owner = await page('/admin/history');
    expect(owner.html).toContain(secret);
    expect(owner.html).toMatch(/<a class="link" href="\/admin\/settings">\s*Cài đặt chung/);
  });

  it('giá trị đọc được: Reader nhận gói theo tên, giá "99.000đ", bật/tắt; ô Trước chép được chữ đó', async () => {
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'package',
        id: 'tarot-basic',
        before: {
          price_vnd: 99000,
          is_active: false,
          offerings: [{ reader_id: 'meo', is_active: true }],
        },
        after: {
          price_vnd: 120000,
          is_active: true,
          offerings: [
            { reader_id: 'meo', is_active: true },
            { reader_id: 'jane', is_active: false },
          ],
        },
      },
    ]);
    const { html } = await page('/admin/history');
    expect(html).toContain('<span class="diff-text">99.000đ</span>');
    expect(html).toContain('<span class="diff-text">120.000đ</span>');
    expect(html).toContain('<span class="diff-text">Đang tắt</span>');
    expect(html).toContain('<span class="diff-text">Mèo\nJane (đang tắt)</span>');
    expect(html).not.toContain('reader_id');
  });

  it('dòng 301 trở đi: "Xem các thay đổi cũ hơn" mở khung mới giữ bộ lọc, có link về mới nhất', async () => {
    await seed(
      Array.from({ length: 305 }, (_, i) => ({
        at: `2026-12-01T${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00.000Z`,
        actor: MEO,
      })),
    );
    const first = await page('/admin/history?action=update&page=10');
    expect(rowIds(first.html)).toHaveLength(300);
    expect(first.html).toContain('Mỗi lần trang hiện tối đa 300 thay đổi.');
    const older =
      /<a class="btn btn-outline btn-sm" href="([^"]+)">\s*Xem các thay đổi cũ hơn/.exec(
        decode(first.html),
      )?.[1];
    expect(older).toMatch(/^\/admin\/history\?action=update&before=[^&#]+_\d+$/);

    const next = await page(older!);
    const ids = rowIds(next.html);
    expect(ids).toHaveLength(5);
    expect(new Set([...rowIds(first.html), ...ids]).size).toBe(305);
    // Khung cũ hơn gồm cả các dòng cùng phút với mốc (mốc là dòng cuối đã hiện, giờ hiện tới phút).
    expect(next.html).toMatch(
      /Đang xem các thay đổi từ \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} trở về trước\./,
    );
    expect(next.html).toMatch(/\d+ thay đổi từ \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} trở về trước/);
    expect(next.html).toMatch(
      /<a class="link" href="\/admin\/history\?action=update">\s*Về các thay đổi mới nhất/,
    );
    expect(next.html).toMatch(/<option value="update" selected[^>]*>/);
  });

  it('nhật ký trống: không có bộ lọc, chỗ trống "Chưa có thay đổi nào"; bộ lọc không khớp: Bỏ lọc', async () => {
    const empty = await page('/admin/history');
    expect(empty.html).toContain('Chưa có thay đổi nào');
    expect(empty.html).not.toContain('role="search"');

    await seed([{ at: '2026-12-01T00:00:01.000Z' }]);
    const none = await page('/admin/history?action=delete');
    expect(none.html).toContain('Không có thay đổi nào khớp bộ lọc');
    expect(none.html).toContain('0 thay đổi khớp bộ lọc');
  });
});
