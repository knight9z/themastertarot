// CONTENT_EMPTY (src/shared/site-content-blocks.ts) là điều trang quản trị báo cho người sửa khi để
// trống một khoá Nội dung chung ("website ẩn phần này", "dùng câu mặc định", PG-19). Test này kiểm
// điều đó trên trang công khai thật của Worker đã build, không so với chính CONTENT_EMPTY: với mỗi
// khoá và mỗi trang trong CONTENT_WHERE, có nội dung thì chữ hiện; để trống thì
// - `default`: trang hiện câu mặc định (contentDefaultText);
// - `hide`: khối Markdown của khoá biến mất (số khối `.prose`, `.intuition` giảm), không có câu
//   thay thế; phần chỉ chứa khối đó mất cả tiêu đề (OWN_HEADING), phần dùng chung giữ tiêu đề;
// - `mixed` (energy_connection): trang riêng của gói hiện câu mặc định, các trang khác ẩn.
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { localizedPath } from '../../src/i18n/routes';
import { t, type UiKey } from '../../src/i18n/t';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../../src/shared/enums';
import {
  CONTENT_EMPTY,
  CONTENT_WHERE,
  contentDefaultText,
  type ContentPage,
} from '../../src/shared/site-content-blocks';
import { addActivePackage, addActiveReader, setContent, snapshotDb } from '../workers/fixtures';

const PACKAGE_ID = 'flow-content-empty';

const PATHS: Record<ContentPage, string> = {
  home: localizedPath('home', 'vi'),
  about: localizedPath('about', 'vi'),
  process: localizedPath('process', 'vi'),
  services: localizedPath('services', 'vi'),
  package: `${localizedPath('services', 'vi')}/${PACKAGE_ID}`,
};

async function html(page: ContentPage): Promise<string> {
  const res = await exports.default.fetch(`https://example.com${PATHS[page]}`);
  expect(res.status, page).toBe(200);
  return res.text();
}

/** Khối chữ Markdown do admin nhập: Prose (CMP-21) và đoạn trực giác (Intuition, CMP-39). */
const blockCount = (page: string) =>
  page.match(/<(?:div|figure) class="(?:prose|intuition)\b/g)?.length ?? 0;

/** Chữ hiện ra trên trang: bỏ thẻ, gộp khoảng trắng (câu mặc định có thể nằm qua nhiều thẻ). */
const visibleText = (page: string) =>
  page
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

/** Tiêu đề `h1`–`h6` của trang (chữ đã bỏ thẻ, gộp khoảng trắng). */
const headings = (page: string) =>
  [...page.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) =>
    m[2]
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );

/**
 * Phần trang chỉ chứa khối của khoá: khoá trống thì mất cả tiêu đề (không để tiêu đề mồ côi). Khoá
 * và trang không có ở đây nằm trong phần dùng chung với khối khác (vd. `#cac-buoc` của Quy trình,
 * các khối tóm tắt ở Trang chủ): tiêu đề phần giữ nguyên.
 */
const OWN_HEADING: Partial<Record<SiteContentKey, Partial<Record<ContentPage, UiKey>>>> = {
  mission: { about: 'about.mission' },
  philosophy: { about: 'about.philosophy' },
  reading_principles: { home: 'home.principlesTitle' },
  result_delivery: { process: 'process.resultTitle' },
  energy_connection: { process: 'process.connectTitle' },
  payment_summary: { process: 'process.paymentTitle' },
};

let restore: () => Promise<void>;
beforeAll(async () => {
  // Trang gói chỉ có phần đi tiếp (câu năng lượng kết nối) khi có Reader nhận gói.
  await addActiveReader({ id: 'flow-content-reader' });
  await addActivePackage({ id: PACKAGE_ID, readerIds: ['flow-content-reader'] });
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('khoá Nội dung chung để trống: trang công khai làm đúng điều trang quản trị báo', () => {
  it.each(SITE_CONTENT_KEYS.map((key) => [key] as [SiteContentKey]))('%s', async (key) => {
    const marker = `Đánh dấu ${key.replace(/_/g, ' ')} dành cho test`;
    for (const page of CONTENT_WHERE[key]) {
      await setContent(key, marker);
      const filled = await html(page);
      expect(visibleText(filled), `${key} có nội dung, trang ${page}`).toContain(marker);

      await setContent(key, null);
      const empty = await html(page);
      const text = visibleText(empty);
      expect(text, `${key} trống, trang ${page}`).not.toContain(marker);

      const fallback = contentDefaultText(key);
      const behaviour = CONTENT_EMPTY[key];
      const usesDefault = behaviour === 'default' || (behaviour === 'mixed' && page === 'package');
      if (usesDefault) {
        expect(fallback, key).not.toBeNull();
        expect(text, `${key} trống, trang ${page}: câu mặc định`).toContain(fallback);
      } else {
        // Ẩn: khối Markdown của khoá không còn, không có câu thay thế.
        if (fallback !== null) expect(text, `${key} trống, trang ${page}`).not.toContain(fallback);
        expect(blockCount(empty), `${key} trống, trang ${page}: khối ẩn`).toBeLessThan(
          blockCount(filled),
        );
        // Tiêu đề mất đúng tiêu đề riêng của phần (nếu có), không thêm, không mất tiêu đề khác.
        const own = OWN_HEADING[key]?.[page];
        const lost = headings(filled).filter((h) => !headings(empty).includes(h));
        expect(lost, `${key} trống, trang ${page}: tiêu đề phần ẩn theo`).toEqual(
          own ? [t(own)] : [],
        );
        expect(headings(empty).length, `${key} trống, trang ${page}`).toBe(
          headings(filled).length - (own ? 1 : 0),
        );
      }
    }
  });
});
