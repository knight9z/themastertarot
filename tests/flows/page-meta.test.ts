// SEO cơ bản (page-specifications.md mục 3 và dòng SEO của từng PG; NFR-12 phần title và mô tả):
// `<title>` Trang chủ là tên site, trang khác "{Tên trang} | The Masters Tarot"; mô tả tiếng Việt
// lấy từ i18n, riêng trang gói là `packages.summary` cắt khoảng 160 ký tự. robots.txt chặn
// `/admin` và `/api/`.
import { env } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { t, type UiKey } from '../../src/i18n/t';
import { metaDescription } from '../../src/shared/format';
import { addActivePackage, snapshotDb } from '../workers/fixtures';
import { fetchPage } from './helpers';

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

async function meta(path: string) {
  const res = await fetchPage(path);
  const html = await res.text();
  return {
    status: res.status,
    title: decode(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? ''),
    description: decode(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? ''),
    robots: /<meta name="robots" content="([^"]*)"/.exec(html)?.[1] ?? null,
  };
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('title và mô tả của trang công khai', () => {
  it('Trang chủ: title là tên site, mô tả i18n', async () => {
    const page = await meta('/');
    expect(page.status).toBe(200);
    expect(page.title).toBe('The Masters Tarot');
    expect(page.description).toBe(t('home.description'));
    expect(page.robots).toBeNull();
  });

  it.each<[string, string, UiKey]>([
    ['/ve-chung-toi', 'Về chúng tôi', 'about.description'],
    ['/dich-vu', 'Gói dịch vụ', 'services.description'],
    ['/quy-trinh', 'Cách đăng ký', 'process.description'],
    ['/huong-dan-trai-bai', 'Hướng dẫn trải bài', 'guide.description'],
    ['/thong-diep-vu-tru', 'Thông điệp vũ trụ', 'blessing.description'],
  ])('%s: "%s | The Masters Tarot", mô tả i18n tiếng Việt', async (path, name, key) => {
    const page = await meta(path);
    expect(page.status).toBe(200);
    expect(page.title).toBe(`${name} | The Masters Tarot`);
    expect(page.description).toBe(t(key));
    expect(page.description.length).toBeGreaterThan(0);
    expect(page.robots).toBeNull();
  });

  it('trang gói: title là tên gói, mô tả là summary cắt khoảng 160 ký tự', async () => {
    await addActivePackage({ id: 'flow-meta' });
    const summary = `${'Trải bài Tarot cho câu hỏi về công việc và tài chính, '.repeat(6)}kết thúc.`;
    await env.DB.prepare(`UPDATE packages SET summary = ? WHERE id = 'flow-meta'`)
      .bind(JSON.stringify({ vi: summary }))
      .run();

    const page = await meta('/dich-vu/flow-meta');
    expect(page.status).toBe(200);
    expect(page.title).toBe('Gói flow-meta | The Masters Tarot');
    expect(summary.length).toBeGreaterThan(160);
    expect(page.description).toBe(metaDescription(summary));
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(page.description.endsWith('…')).toBe(true);
    expect(summary.startsWith(page.description.slice(0, -1))).toBe(true);
  });

  it('trang lỗi: title riêng, mô tả tiếng Việt, noindex', async () => {
    const notFound = await meta('/khong-co');
    expect(notFound.status).toBe(404);
    expect(notFound.title).toBe('Không tìm thấy trang | The Masters Tarot');
    expect(notFound.description).toBe(t('error.notFound.lead'));
    expect(notFound.robots).toBe('noindex');
  });
});

describe('robots.txt', () => {
  it('cho phép trang công khai, chặn /admin và /api/', async () => {
    const res = await fetchPage('/robots.txt');
    expect(res.status).toBe(200);
    const lines = (await res.text()).split('\n').map((line) => line.trim());
    expect(lines).toContain('User-agent: *');
    expect(lines).toContain('Disallow: /admin');
    expect(lines).toContain('Disallow: /api/');
    expect(lines).not.toContain('Disallow: /');
  });
});
