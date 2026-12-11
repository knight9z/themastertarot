// Test bắt buộc 1 và 2 của CLAUDE.md, trọn luồng trên Worker đã build (T6.1; UF-01, UF-02, VAL-23,
// Q-M22, F-AD10): nút "Đặt lịch" trên thẻ Reader và trang gói mở link Google Form chung lấy từ
// `site_settings.booking_form_url`; chủ dự án đổi link qua API quản trị thì mọi nút đổi theo, Reader
// gọi cùng API thì 403 và không gì đổi; nút ở Trang chủ và `/quy-trinh` dẫn tới danh sách Reader.
// HTML công khai được cache ở biên Cloudflare (Cache-Tag `site-html`, xoá khi ghi); Worker không tự
// cache nên request gọi thẳng Worker luôn nhận HTML mới, như các test flows khác.
import { parse } from 'node-html-parser';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, siteSettings } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import {
  addActivePackage,
  addActiveReader,
  addAdminUser,
  db,
  setBookingFormUrl,
  snapshotDb,
} from '../workers/fixtures';
import { bookingLinks, expectBookingButtons, fetchPage } from './helpers';
import { adminRequest } from './helpers/access';

const OWNER = 'owner@example.vn';
const MEO = 'meo@example.vn';
const OLD_FORM = 'https://forms.gle/t61-form-cu';
const NEW_FORM = 'https://docs.google.com/forms/d/e/t61-form-moi/viewform';
const PAGES = ['/ve-chung-toi', '/dich-vu/pkg-flow'] as const;

let restore: () => Promise<void>;

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({ email: MEO, displayName: 'Mèo', role: 'reader', readerId: 'meo' });
  restore = await snapshotDb();
});

beforeEach(async () => {
  await restore();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  // Ba Reader đang hiện, gói `pkg-flow` có ba offering đang bật; dữ liệu seed vẫn tắt.
  for (const [i, id] of ['flow-a', 'flow-b', 'flow-c'].entries()) {
    await addActiveReader({ id, sortOrder: i + 1 });
  }
  await addActivePackage({ id: 'pkg-flow', readerIds: ['flow-a', 'flow-b', 'flow-c'] });
  await setBookingFormUrl(OLD_FORM);
});

async function html(path: string): Promise<string> {
  const res = await fetchPage(path);
  expect(res.status).toBe(200);
  return res.text();
}

const settingsBody = (bookingFormUrl: string) => ({
  booking_form_url: bookingFormUrl,
  fanpage_url: null,
  messenger_url: null,
  contact_email: null,
});

describe('test bắt buộc 1: nút Đặt lịch mở link form chung từ cài đặt chung', () => {
  it('3 nút trên mỗi trang; owner đổi link qua API → mọi nút có link mới; Reader đổi → 403, không đổi', async () => {
    for (const path of PAGES) {
      expectBookingButtons(await html(path), 3, OLD_FORM);
    }

    const saved = await adminRequest(
      OWNER,
      'PUT',
      '/api/admin/site-settings',
      settingsBody(NEW_FORM),
    );
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ booking_form_url: NEW_FORM });

    const afterOwner: ReturnType<typeof bookingLinks>[] = [];
    for (const path of PAGES) {
      const page = await html(path);
      expectBookingButtons(page, 3, NEW_FORM);
      expect(page).not.toContain(OLD_FORM);
      afterOwner.push(bookingLinks(page));
    }

    const denied = await adminRequest(
      MEO,
      'PUT',
      '/api/admin/site-settings',
      settingsBody('https://forms.gle/t61-reader-doi'),
    );
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as ApiErrorBody).error.code).toBe('FORBIDDEN');
    const row = await db().select().from(siteSettings).get();
    expect(row?.bookingFormUrl).toBe(NEW_FORM);

    const afterReader: ReturnType<typeof bookingLinks>[] = [];
    for (const path of PAGES) {
      const page = await html(path);
      expect(page).not.toContain('t61-reader-doi');
      afterReader.push(bookingLinks(page));
    }
    expect(afterReader).toEqual(afterOwner);
  });
});

describe('test bắt buộc 2: nút đặt lịch ở Trang chủ và Quy trình dẫn tới danh sách Reader', () => {
  /** Mọi `<a>` có chữ "Chọn Reader và đặt lịch" (ReaderListLink, CMP-16). */
  const readerListLinks = (page: string) =>
    parse(page)
      .querySelectorAll('a')
      .filter((a) => a.text.trim() === 'Chọn Reader và đặt lịch');

  it.each(['/', '/quy-trinh'])(
    '%s: đúng 2 nút tới /ve-chung-toi#reader, cùng tab; không nút form, không link form',
    async (path) => {
      const page = await html(path);
      const links = readerListLinks(page);
      expect(links).toHaveLength(2);
      for (const a of links) {
        expect(a.getAttribute('href')).toBe('/ve-chung-toi#reader');
        expect(a.getAttribute('target')).toBeUndefined();
      }
      expectBookingButtons(page, 0);
      expect(page).not.toContain(OLD_FORM);
      expect(page).not.toContain('forms.gle');
    },
  );

  it('sau khi owner đổi link form, Trang chủ và Quy trình vẫn không chứa link form', async () => {
    const saved = await adminRequest(
      OWNER,
      'PUT',
      '/api/admin/site-settings',
      settingsBody(NEW_FORM),
    );
    expect(saved.status).toBe(200);
    for (const path of ['/', '/quy-trinh']) {
      const page = await html(path);
      expect(readerListLinks(page)).toHaveLength(2);
      expect(page).not.toContain(NEW_FORM);
      expect(page).not.toContain('docs.google.com/forms');
    }
  });
});
