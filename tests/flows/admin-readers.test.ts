// Trang Reader quản trị (T5.10; PG-11, PG-12) trên Worker đã build: danh sách, form thêm và sửa,
// 404 trong khung, lời nhắc Q-A21, dòng "Lưu lần cuối". Test cuối là bản tương đương ở mức API của
// tiêu chí "Reader sửa mô tả trên điện thoại, website hiện ngay": PUT qua API quản trị với JWT Access
// hợp lệ (mockAccess) rồi GET /ve-chung-toi thấy chữ mới. Kiểm tra thật trên điện thoại: T6.3.
// Mỗi test bắt đầu từ cùng trạng thái D1 (`snapshotDb`).
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import { getReaderForEdit } from '../../src/server/modules/readers/service';
import type { ReaderRecord } from '../../src/shared/api-types';
import {
  addAdminUser,
  addMedia,
  addToolPhoto,
  db,
  readerPutBody,
  snapshotDb,
  testCfg,
} from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

const SITE = 'https://example.com';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({
    email: 'jane@example.vn',
    displayName: 'Jane',
    role: 'reader',
    readerId: 'jane',
  });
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

async function put(id: string, body: unknown, email: string) {
  return exports.default.fetch(`${SITE}/api/admin/readers/${id}`, {
    method: 'PUT',
    headers: {
      'Cf-Access-Jwt-Assertion': await sign(email),
      Origin: SITE,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function record(id: string): Promise<ReaderRecord> {
  const view = await getReaderForEdit(db(), testCfg, id);
  if (!view) throw new Error(`không có Reader ${id}`);
  return view.record;
}

describe('/admin/readers', () => {
  it('liệt kê Reader theo sort_order, mỗi hàng dẫn tới trang sửa, có nút Thêm Reader', async () => {
    const { status, html } = await page('/admin/readers');
    expect(status).toBe(200);
    const hrefs = [...html.matchAll(/href="\/admin\/readers\/([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(hrefs.filter((h) => h !== 'new')).toEqual(['meo', 'lan-uyen', 'jane']);
    expect(html).toContain('href="/admin/readers/new"');
    expect(html).toContain('<astro-island');
    expect(html).toContain('href="/admin/catalog"');
  });
});

describe('/admin/readers/new và /admin/readers/{id}', () => {
  it('/new có ô "Đường dẫn hồ sơ", không có khối Xoá; /meo không có ô đường dẫn', async () => {
    const created = await page('/admin/readers/new');
    expect(created.status).toBe(200);
    expect(created.html).toContain('Đường dẫn hồ sơ');
    expect(created.html).not.toContain('id="delete-panel"');

    const edit = await page('/admin/readers/meo');
    expect(edit.status).toBe(200);
    expect(edit.html).toContain('Hồ sơ Mèo');
    expect(edit.html).not.toContain('Đường dẫn hồ sơ');
    expect(edit.html).toContain('id="delete-panel"');
  });

  it('id không có → 404 trong khung quản trị', async () => {
    const { status, html } = await page('/admin/readers/khong-co');
    expect(status).toBe(404);
    expect(html).toContain('id="admin-nav"');
    expect(html).toContain('gate-card--inline');
  });

  it('Jane mở hồ sơ Mèo: thấy lời nhắc Q-A21, form vẫn sửa được; mở hồ sơ của mình thì không', async () => {
    const others = await page('/admin/readers/meo', 'jane@example.vn');
    expect(others.status).toBe(200);
    expect(others.html).toContain('Đây là hồ sơ của Mèo.');
    expect(others.html).toContain('id="form-save"');

    const own = await page('/admin/readers/jane', 'jane@example.vn');
    expect(own.html).not.toContain('Đây là hồ sơ của');
  });

  it('sau khi lưu, đầu trang hiện "Lưu lần cuối … bởi {tên hiển thị}"', async () => {
    const res = await put(
      'meo',
      readerPutBody(await record('meo'), { short_bio: { vi: 'Mô tả mới' } }),
      'jane@example.vn',
    );
    expect(res.status).toBe(200);
    const { html } = await page('/admin/readers/meo');
    expect(html).toMatch(/Lưu lần cuối \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} bởi Jane/);
    // Island chỉ nhận bản ghi: email của người lưu không nằm trong props gửi xuống trình duyệt.
    expect(html).not.toContain('jane@example.vn');
  });

  it('form sửa có link sang Danh mục ở dòng chảy, công cụ và ảnh của công cụ', async () => {
    const { html } = await page('/admin/readers/meo');
    expect(html).toContain('href="/admin/catalog#dong-chay"');
    expect(html.match(/href="\/admin\/catalog#cong-cu"/g)).toHaveLength(2);
  });
});

describe('sửa hồ sơ qua API quản trị → trang Về chúng tôi hiện ngay (tương đương AC điện thoại)', () => {
  it('Mèo bật hiện hồ sơ đủ trường rồi sửa mô tả ngắn: GET /ve-chung-toi thấy chữ mới', async () => {
    await addToolPhoto('tarot-kinh-dich');
    const ready = readerPutBody(await record('meo'), {
      short_bio: { vi: 'Mô tả ngắn ban đầu' },
      full_bio: { vi: 'Mô tả **dài** của Mèo' },
      specialties: { vi: ['Công việc'] },
      thumbnail_id: await addMedia('image'),
      intro_audio_id: await addMedia('audio'),
      is_active: true,
    });
    expect((await put('meo', ready, 'meo@example.vn')).status).toBe(200);
    const before = await (await fetchPage('/ve-chung-toi')).text();
    expect(before).toContain('Mô tả ngắn ban đầu');

    const res = await put(
      'meo',
      readerPutBody(await record('meo'), {
        short_bio: { vi: 'Mèo vừa sửa mô tả trên điện thoại' },
      }),
      'meo@example.vn',
    );
    expect(res.status).toBe(200);
    const after = await (await fetchPage('/ve-chung-toi')).text();
    expect(after).toContain('Mèo vừa sửa mô tả trên điện thoại');
    expect(after).not.toContain('Mô tả ngắn ban đầu');
  });
});
