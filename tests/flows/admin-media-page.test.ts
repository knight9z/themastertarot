// Trang Thư viện ảnh và audio quản trị (T5.16; PG-21) trên Worker đã build: render trang 1 phía server
// (file đang dùng: nút Xoá aria-disabled nối dòng giải thích, link nơi dùng theo mediaUsageHref; người
// tải lên của từng file; file không dùng xoá được), `?kind=` lọc (giá trị lạ → tất cả), island
// MediaLibrary hydrate với dữ liệu file (email duy nhất là người tải lên).
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, drawGuideInfographics, media, readers } from '../../src/server/db/schema';
import { addAdminUser, addMedia, addToolPhoto, db, snapshotDb } from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  restore = await snapshotDb();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

beforeEach(async () => {
  await restore();
  await db().delete(media);
});

async function page(path: string) {
  const res = await fetchPage(path, {
    headers: { 'Cf-Access-Jwt-Assertion': await sign('owner@example.vn') },
  });
  return { status: res.status, html: await res.text() };
}

const decode = (html: string) =>
  html.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#34;', '"');

const island = (html: string) =>
  [...html.matchAll(/<astro-island([^>]*)>/g)]
    .map((m) => decode(m[1] ?? ''))
    .find((attrs) => attrs.includes('MediaLibrary'));

/** Thẻ `<li id="mf-<id>" …>…</li>` của một file (thẻ không lồng `li` ngoài danh sách nơi dùng). */
function card(html: string, id: string): string {
  const start = html.indexOf(`<li id="mf-${id}"`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = html.indexOf('</button></div></li>', start);
  return html.slice(start, end);
}

const attrsOf = (html: string, id: string) => {
  const tag = new RegExp(`<[a-z]+ [^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? '';
  return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
};

describe('/admin/media', () => {
  it('200, title; file đang dùng: Xoá aria-disabled + lý do, link nơi dùng đúng trang sửa; người tải lên; island hydrate', async () => {
    const free = await addMedia('image');
    const thumb = await addMedia('image');
    await db().update(readers).set({ thumbnailId: thumb }).where(eq(readers.id, 'meo'));
    await db().insert(drawGuideInfographics).values({ method: 'astrology', mediaId: thumb });
    const toolPhoto = await addToolPhoto('tarot-rider');

    const { status, html } = await page('/admin/media');
    expect(status).toBe(200);
    expect(html).toContain('<title>Thư viện ảnh và audio | Quản trị The Masters Tarot</title>');
    expect(html).toContain('class="page page--wide"');

    const used = card(html, thumb);
    expect(attrsOf(used, `mf-${thumb}-del`)).toMatchObject({
      'aria-disabled': 'true',
      'aria-describedby': `mf-${thumb}-lock`,
    });
    expect(used).toMatch(
      new RegExp(
        `id="mf-${thumb}-lock"><svg[^>]*>.*?</svg><span>Gỡ file khỏi nơi đang dùng thì mới xoá được.</span>`,
      ),
    );
    expect(used).toContain('Đang dùng ở 2 chỗ');
    expect(used).toContain('<a class="link" href="/admin/readers/meo">Hồ sơ Reader Mèo</a>');
    expect(used).toContain(
      '<a class="link" href="/admin/guides/ban-do-sao">Hướng dẫn Bản đồ sao</a>',
    );
    expect(card(html, toolPhoto)).toContain(
      '<a class="link" href="/admin/catalog#cong-cu">Công cụ Tarot Rider</a>',
    );

    const unused = card(html, free);
    expect(attrsOf(unused, `mf-${free}-del`)['aria-disabled']).toBeUndefined();
    expect(unused).toContain('Chưa dùng ở đâu');
    for (const id of [free, thumb, toolPhoto]) {
      expect(card(html, id)).toContain('bởi fixture@example.vn');
      expect(attrsOf(card(html, id), `mf-${id}-open`)).toMatchObject({
        href: `https://media.example.invalid/images/${id}.webp`,
        target: '_blank',
      });
    }

    const attrs = island(html);
    expect(attrs).toBeDefined();
    expect(attrs).toMatch(/client="load"/);
    expect(attrs).toMatch(/component-url="\/_astro\/[^"]+\.js"/);
    expect(attrs).toContain('"used_in"');
    expect(new Set(attrs?.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g))).toEqual(
      new Set(['fixture@example.vn']),
    );
  });

  it('?kind=audio chỉ có audio, radio Audio được chọn; ?kind lạ → tất cả', async () => {
    const image = await addMedia('image');
    const audio = await addMedia('audio');

    const audioOnly = (await page('/admin/media?kind=audio')).html;
    expect(audioOnly).toContain(`id="mf-${audio}"`);
    expect(audioOnly).not.toContain(`id="mf-${image}"`);
    expect(audioOnly).toMatch(/<input type="radio" name="mf-kind" value="audio" checked/);

    const all = (await page('/admin/media?kind=video')).html;
    expect(all).toContain(`id="mf-${audio}"`);
    expect(all).toContain(`id="mf-${image}"`);
    expect(all).toMatch(/<input type="radio" name="mf-kind" value="all" checked/);
  });

  it('thư viện trống: chỗ trống, panel tải lên có dòng giới hạn 20 MB tạm', async () => {
    const { status, html } = await page('/admin/media');
    expect(status).toBe(200);
    expect(html).toContain('Chưa có ảnh hay audio nào');
    expect(html).toContain('Hiện mỗi file tối đa 20 MB.');
    expect(html).toContain('Chọn ảnh hoặc audio');
  });
});
