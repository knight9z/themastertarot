// Test bắt buộc 4 của CLAUDE.md, trọn luồng trên Worker đã build (T6.1; BR-01, VAL-15, F-G11): API
// quản trị không lưu được chủ đề tình cảm; chủ đề tình cảm lọt vào D1 bằng đường khác vẫn không hiện
// trên trang công khai; câu ranh giới luôn có. Không tìm "hẹn hò"/"tình cảm" trên cả trang vì câu
// ranh giới chứa các chữ này: chỉ kiểm từng mục của danh sách chủ đề bằng `isRomanceTopic`.
import { eq } from 'drizzle-orm';
import { parse } from 'node-html-parser';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, topics } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { isRomanceTopic } from '../../src/shared/topics';
import {
  addActivePackage,
  addActiveReader,
  addAdminUser,
  db,
  setContent,
  snapshotDb,
} from '../workers/fixtures';
import { fetchPage } from './helpers';
import { adminRequest } from './helpers/access';

const OWNER = 'owner@example.vn';
const PAGES = ['/', '/dich-vu', '/dich-vu/pkg-flow'];
const SEED_TOPICS = [
  'Phát triển bản thân',
  'Công việc',
  'Kinh doanh',
  'Gia đình',
  'Các mối quan hệ',
  'Tài chính',
];
// `scope_disclaimer` khởi tạo (migrations/0001_initial_content.sql) và câu mặc định khi khoá NULL
// (src/i18n/ui.vi.json, topics.boundaryLead + topics.boundaryDefault).
const SEED_BOUNDARY =
  'Không xem về tình cảm. Chúng mình xem về các mối quan hệ gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò.';
const DEFAULT_LEAD = 'Không xem về tình cảm.';
const DEFAULT_BOUNDARY =
  'Chúng mình xem về quan hệ gia đình, bạn bè, đồng nghiệp. Không xem về người yêu và hẹn hò.';

let restore: () => Promise<void>;

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  restore = await snapshotDb();
});

beforeEach(async () => {
  await restore();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await addActiveReader({ id: 'flow-a', sortOrder: 1 });
  await addActivePackage({ id: 'pkg-flow', readerIds: ['flow-a'] });
});

/** Khối chủ đề (TopicList, CMP-37): các mục của danh sách và chữ của khối ranh giới. */
async function topicBlock(path: string): Promise<{ html: string; items: string[]; note: string }> {
  const res = await fetchPage(path);
  expect(res.status).toBe(200);
  const html = await res.text();
  const blocks = parse(html).querySelectorAll('.topics');
  expect(blocks).toHaveLength(1);
  const block = blocks[0]!;
  const note = block.querySelector('.boundary[role="note"]');
  expect(note).not.toBeNull();
  return {
    html,
    items: block.querySelectorAll('ul.topic-list > li').map((li) => li.text.trim()),
    note: note!.text.replace(/\s+/g, ' ').trim(),
  };
}

describe('test bắt buộc 4: danh sách chủ đề không bao giờ chứa chủ đề tình cảm', () => {
  it('POST /api/admin/topics "Tình cảm" → 400 romance_topic, D1 không có dòng mới', async () => {
    const res = await adminRequest(OWNER, 'POST', '/api/admin/topics', {
      id: 'tinh-cam',
      name: { vi: 'Tình cảm' },
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.code).toBe('VALIDATION_FAILED');
    expect(body.error.fields?.[0]).toMatchObject({ path: 'name.vi', code: 'romance_topic' });
    expect(await db().select().from(topics).where(eq(topics.id, 'tinh-cam'))).toEqual([]);

    // Đổi tên một chủ đề có sẵn thành chủ đề tình cảm cũng bị chặn.
    const renamed = await adminRequest(OWNER, 'PUT', '/api/admin/topics/relationships', {
      name: { vi: 'Hẹn hò' },
    });
    expect(renamed.status).toBe(400);
    await renamed.body?.cancel();
    for (const path of PAGES) {
      const { items } = await topicBlock(path);
      expect(items).toEqual(SEED_TOPICS);
    }
  });

  it.each([
    { vi: 'Tình duyên' },
    { vi: 'Yêu đương' },
    { vi: 'Tình-cảm' },
    { vi: 'Tình \u200bcảm' },
    { vi: 'Các mối quan hệ khác', en: 'Romantic relationships' },
  ])('POST /api/admin/topics %o → 400 romance_topic, D1 không có dòng mới', async (name) => {
    const res = await adminRequest(OWNER, 'POST', '/api/admin/topics', { id: 'chu-de-moi', name });
    expect(res.status).toBe(400);
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.fields?.map((f) => f.code)).toEqual(['romance_topic']);
    expect(await db().select().from(topics).where(eq(topics.id, 'chu-de-moi'))).toEqual([]);
  });

  it('chủ đề "Hẹn hò XYZ", "Tình duyên" chèn thẳng D1 → không hiện ở /, /dich-vu, /dich-vu/pkg-flow; câu ranh giới vẫn có', async () => {
    await db()
      .insert(topics)
      .values([
        { id: 'hen-ho-xyz', name: { vi: 'Hẹn hò XYZ' }, sortOrder: 0 },
        { id: 'tinh-duyen', name: { vi: 'Tình duyên' }, sortOrder: 0 },
      ]);
    for (const path of PAGES) {
      const { html, items, note } = await topicBlock(path);
      expect(html).not.toContain('Hẹn hò XYZ');
      expect(html).not.toContain('Tình duyên');
      expect(items).toEqual(SEED_TOPICS);
      expect(items.filter(isRomanceTopic)).toEqual([]);
      expect(note).toBe(SEED_BOUNDARY);
    }
  });

  it('scope_disclaimer NULL: câu ranh giới mặc định vẫn có trên cả ba trang', async () => {
    await db()
      .insert(topics)
      .values({ id: 'hen-ho-xyz', name: { vi: 'Hẹn hò XYZ' }, sortOrder: 0 });
    await setContent('scope_disclaimer', null);
    for (const path of PAGES) {
      const { html, items, note } = await topicBlock(path);
      expect(html).not.toContain('Hẹn hò XYZ');
      expect(items.filter(isRomanceTopic)).toEqual([]);
      expect(note).toBe(`${DEFAULT_LEAD} ${DEFAULT_BOUNDARY}`);
    }
  });
});
