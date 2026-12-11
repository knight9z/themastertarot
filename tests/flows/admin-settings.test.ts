// Trang Cài đặt chung quản trị (T5.17; PG-22, F-AD10) trên Worker đã build: owner thấy form 4 ô với
// giá trị hiện tại và island SettingsForm hydrate (props chỉ có bản ghi); Reader nhận 200 với thẻ
// chặn owner_only trong khung, không có form, island hay bất kỳ giá trị cài đặt nào trong HTML, và
// trang không đọc site_settings; PUT của Reader vẫn 403 (T4.13). Mục Cài đặt chung trong menu vẫn chỉ
// hiện với owner (T5.7).
import { exports } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, auditLog, siteSettings } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser, db, setSettings, snapshotDb } from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

const SITE = 'https://example.com';
// Giá trị riêng biệt để chắc chắn không lọt vào HTML của Reader.
const VALUES = {
  bookingFormUrl: 'https://forms.gle/flows-booking-7f3k',
  fanpageUrl: 'https://www.facebook.com/flows-fanpage-9q2x',
  messengerUrl: 'https://m.me/flows-messenger-4w8z',
  contactEmail: 'flows-contact-5m1p@example.vn',
};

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
  await setSettings(VALUES);
  restore = await snapshotDb();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

beforeEach(async () => {
  await restore();
});

async function page(path: string, email: string) {
  const res = await fetchPage(path, {
    headers: { 'Cf-Access-Jwt-Assertion': await sign(email) },
  });
  return { status: res.status, html: await res.text() };
}

const decode = (html: string) =>
  html.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#34;', '"');

const islands = (html: string) =>
  [...html.matchAll(/<astro-island([^>]*)>/g)].map((m) => decode(m[1] ?? ''));

const inputValue = (html: string, id: string) =>
  decode(new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? '').match(
    /\svalue="([^"]*)"/,
  )?.[1];

describe('/admin/settings', () => {
  it('owner: 200, title, form 4 ô với giá trị hiện tại, island hydrate (props không có email người lưu)', async () => {
    const actor = 'nguoi.luu.cu.2025@gmail.com';
    await db().insert(auditLog).values({
      occurredAt: '2026-12-05T09:30:00.000Z',
      actorEmail: actor,
      action: 'update',
      entityType: 'site_settings',
      entityId: '1',
    });
    const { status, html } = await page('/admin/settings', 'owner@example.vn');
    expect(status).toBe(200);
    expect(html).toContain('<title>Cài đặt chung | Quản trị The Masters Tarot</title>');
    expect(html).toContain(`Lưu lần cuối 05/12/2026 16:30 bởi ${actor}`);
    expect(inputValue(html, 'f-booking_form_url')).toBe(VALUES.bookingFormUrl);
    expect(inputValue(html, 'f-fanpage_url')).toBe(VALUES.fanpageUrl);
    expect(inputValue(html, 'f-messenger_url')).toBe(VALUES.messengerUrl);
    expect(inputValue(html, 'f-contact_email')).toBe(VALUES.contactEmail);
    const attrs = islands(html).find((a) => a.includes('SettingsForm'));
    expect(attrs).toBeDefined();
    expect(attrs).toMatch(/client="load"/);
    expect(attrs).toContain(VALUES.bookingFormUrl);
    expect(attrs).not.toContain('last_saved');
    expect(attrs).not.toContain(actor);
    expect(html).not.toContain('gate-card');
    // Menu của owner vẫn có mục Cài đặt chung, đang mở.
    expect(html).toMatch(/<a[^>]*href="\/admin\/settings"[^>]*aria-current="page"/);
  });

  it('Reader: 200, thẻ chặn owner_only trong khung; không form, không island, không lộ giá trị nào', async () => {
    const { status, html } = await page('/admin/settings', 'meo@example.vn');
    expect(status).toBe(200);
    expect(html).toContain('id="admin-nav"');
    expect(html).toContain('gate-card--inline');
    expect(html).toContain('Chỉ chủ dự án mở được trang này');
    expect(html).toContain('href="/admin"');
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).not.toContain('<form');
    expect(html).not.toContain('SettingsForm');
    expect(islands(html).some((a) => a.includes('SettingsForm'))).toBe(false);
    for (const value of Object.values(VALUES)) expect(html).not.toContain(value);
    for (const marker of ['flows-booking', 'flows-fanpage', 'flows-messenger', 'flows-contact']) {
      expect(html).not.toContain(marker);
    }
    expect(html).not.toContain('booking_form_url');
    // Menu của Reader không có mục Cài đặt chung (T5.7).
    expect(html).not.toContain('href="/admin/settings"');
  });

  it('Reader: trang không đọc site_settings (mất dòng cài đặt vẫn 200); owner thì lỗi 500', async () => {
    await db().delete(siteSettings).where(eq(siteSettings.id, 1));
    expect((await page('/admin/settings', 'meo@example.vn')).status).toBe(200);
    expect((await page('/admin/settings', 'owner@example.vn')).status).toBe(500);
  });

  it('PUT /api/admin/site-settings của Reader → 403 FORBIDDEN, D1 không đổi', async () => {
    const row = await db().select().from(siteSettings).where(eq(siteSettings.id, 1)).get();
    const res = await exports.default.fetch(`${SITE}/api/admin/site-settings`, {
      method: 'PUT',
      headers: {
        'Cf-Access-Jwt-Assertion': await sign('meo@example.vn'),
        Origin: SITE,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        booking_form_url: 'https://forms.gle/reader-doi',
        fanpage_url: null,
        messenger_url: null,
        contact_email: null,
        expected_updated_at: row?.updatedAt,
      }),
    });
    expect(res.status).toBe(403);
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('FORBIDDEN');
    const after = await db().select().from(siteSettings).where(eq(siteSettings.id, 1)).get();
    expect(after?.bookingFormUrl).toBe(VALUES.bookingFormUrl);
  });
});
