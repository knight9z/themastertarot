// UF-08 trọn luồng trên Worker đã build (T6.1; NFR-07, Q-A21): Reader Mèo sửa hồ sơ của mình qua API
// quản trị → `audit_log` có thêm đúng một dòng mang email của Mèo và giá trị trước/sau; trang
// `/ve-chung-toi` hiện mô tả mới ngay ở request kế tiếp. Việc gọi purge cache tag `site-html` đã kiểm
// ở mức service (T2.5, AC chung M4); purge thật kiểm ở T7.4. Worker không tự cache HTML nên request
// gọi thẳng Worker luôn nhận HTML mới.
import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, auditLog } from '../../src/server/db/schema';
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
import { fetchPage } from './helpers';
import { adminRequest } from './helpers/access';

const MEO = 'meo@example.vn';

let restore: () => Promise<void>;

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({ email: MEO, displayName: 'Mèo', role: 'reader', readerId: 'meo' });
  restore = await snapshotDb();
});

beforeEach(async () => {
  await restore();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

async function record(): Promise<ReaderRecord> {
  const view = await getReaderForEdit(db(), testCfg, 'meo');
  if (!view) throw new Error('không có Reader meo');
  return view.record;
}

const meoAudit = () =>
  db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'reader'), eq(auditLog.entityId, 'meo')))
    .orderBy(auditLog.id);

async function aboutHtml(): Promise<string> {
  const res = await fetchPage('/ve-chung-toi');
  expect(res.status).toBe(200);
  return res.text();
}

describe('UF-08: Reader sửa hồ sơ → audit_log và trang công khai cập nhật ngay', () => {
  it('Mèo bật hiện hồ sơ rồi sửa mô tả ngắn: thêm một dòng audit_log; /ve-chung-toi hiện chữ mới', async () => {
    // Hồ sơ seed của Mèo đang tắt: Mèo tự điền đủ VAL-13 và bật hiện (ảnh bộ bài lấy từ công cụ).
    await addToolPhoto('tarot-kinh-dich');
    const activated = await adminRequest(
      MEO,
      'PUT',
      '/api/admin/readers/meo',
      readerPutBody(await record(), {
        short_bio: { vi: 'Mô tả ngắn ban đầu của Mèo' },
        full_bio: { vi: 'Mô tả **dài** của Mèo' },
        specialties: { vi: ['Công việc'] },
        thumbnail_id: await addMedia('image'),
        intro_audio_id: await addMedia('audio'),
        is_active: true,
      }),
    );
    expect(activated.status).toBe(200);
    const before = await aboutHtml();
    expect(before).toContain('id="reader-meo"');
    expect(before).toContain('Mô tả ngắn ban đầu của Mèo');
    const auditBefore = await meoAudit();

    const res = await adminRequest(
      MEO,
      'PUT',
      '/api/admin/readers/meo',
      readerPutBody(await record(), { short_bio: { vi: 'Mèo vừa sửa mô tả trên điện thoại' } }),
    );
    expect(res.status).toBe(200);

    const auditAfter = await meoAudit();
    expect(auditAfter).toHaveLength(auditBefore.length + 1);
    const row = auditAfter.at(-1);
    expect(row).toMatchObject({ action: 'update', actorEmail: MEO });
    expect(row?.beforeJson).toContain('Mô tả ngắn ban đầu của Mèo');
    expect(row?.afterJson).toContain('Mèo vừa sửa mô tả trên điện thoại');

    const after = await aboutHtml();
    expect(after).toContain('Mèo vừa sửa mô tả trên điện thoại');
    expect(after).not.toContain('Mô tả ngắn ban đầu của Mèo');
  });
});
