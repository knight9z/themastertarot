// UF-09 / CON-14 trọn luồng trên Worker đã build (T6.1): chủ dự án thêm Reader thứ tư chỉ qua trang
// quản trị (API quản trị: tải media lên R2, tạo Reader, bật hiện, thêm vào offering của gói) → Reader
// xuất hiện ở `/ve-chung-toi` (4 thẻ, 4 nút Đặt lịch) và `/dich-vu/pkg-flow` (4 nút), không sửa code.
// Worker không tự cache HTML nên request gọi thẳng Worker luôn nhận HTML mới.
import { env } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import { getPackageForEdit } from '../../src/server/modules/packages/service';
import type { MediaRecord, PackageRecord, ReaderRecord } from '../../src/shared/api-types';
import {
  addActivePackage,
  addActiveReader,
  addAdminUser,
  db,
  readerPutBody,
  setBookingFormUrl,
  snapshotDb,
} from '../workers/fixtures';
import { bookingHrefs, fetchPage } from './helpers';
import { adminRequest } from './helpers/access';

const OWNER = 'owner@example.vn';
const FORM = 'https://forms.gle/t61-them-reader';
const FIRST_THREE = ['flow-a', 'flow-b', 'flow-c'];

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
  for (const [i, id] of FIRST_THREE.entries()) {
    await addActiveReader({ id, sortOrder: i + 1 });
  }
  await addActivePackage({ id: 'pkg-flow', readerIds: FIRST_THREE });
  await setBookingFormUrl(FORM);
});

async function html(path: string): Promise<string> {
  const res = await fetchPage(path);
  expect(res.status).toBe(200);
  return res.text();
}

/** Id của các thẻ Reader trên `/ve-chung-toi` (ReaderCard: `<article id="reader-{id}">`). */
const readerCards = (page: string) =>
  [...page.matchAll(/<article id="reader-([a-z0-9-]+)"/g)].map((m) => m[1]);

/** Tải một file lên qua API quản trị như form chọn file; trả bản ghi media. */
async function upload(kind: 'image' | 'audio'): Promise<MediaRecord> {
  const bytes = new Uint8Array(64);
  if (kind === 'image') bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  else bytes.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0x21]); // "ID3"
  const form = new FormData();
  form.append(
    'file',
    kind === 'image'
      ? new File([bytes], 'reader-moi.jpg', { type: 'image/jpeg' })
      : new File([bytes], 'gioi-thieu.mp3', { type: 'audio/mpeg' }),
  );
  form.append('kind', kind);
  const res = await adminRequest(OWNER, 'POST', '/api/admin/media', form);
  expect(res.status).toBe(201);
  return (await res.json()) as MediaRecord;
}

function packagePutBody(record: PackageRecord, offerings: PackageRecord['offerings']) {
  return {
    category_id: record.category_id,
    name: record.name,
    summary: record.summary,
    description: record.description,
    method: record.method,
    price_vnd: record.price_vnd,
    max_questions: record.max_questions,
    follow_up_scope: record.follow_up_scope,
    deliverables: record.deliverables,
    turnaround_days_min: record.turnaround_days_min,
    turnaround_days_max: record.turnaround_days_max,
    offerings: offerings.map((o) => ({ reader_id: o.reader_id, is_active: o.is_active })),
    is_active: record.is_active,
  };
}

describe('UF-09 / CON-14: thêm Reader thứ tư không cần sửa code', () => {
  it('owner tải media, tạo Reader, bật hiện, thêm vào gói → 4 thẻ, 4 nút trên hai trang', async () => {
    expect(readerCards(await html('/ve-chung-toi'))).toEqual(FIRST_THREE);
    expect(bookingHrefs(await html('/dich-vu/pkg-flow'))).toHaveLength(3);

    const thumbnail = await upload('image');
    const deckPhoto = await upload('image');
    const introAudio = await upload('audio');
    expect(await env.MEDIA.head(`images/${thumbnail.id}.jpg`)).not.toBeNull();
    expect(await env.MEDIA.head(`audio/${introAudio.id}.mp3`)).not.toBeNull();

    const created = await adminRequest(OWNER, 'POST', '/api/admin/readers', {
      id: 'flow-d',
      display_name: 'Reader Thứ Tư',
      lineage_id: 'egyptian',
      short_bio: { vi: 'Reader thứ tư vừa gia nhập nhóm' },
      full_bio: { vi: 'Mô tả **dài** của Reader thứ tư' },
      specialties: { vi: ['Kinh doanh'] },
      suited_audience: { vi: ['Người mới bắt đầu'] },
      tool_ids: ['tarot-rider'],
      thumbnail_id: thumbnail.id,
      intro_audio_id: introAudio.id,
      connection_audio_id: introAudio.id,
      deck_photo_ids: [deckPhoto.id],
    });
    expect(created.status).toBe(201);
    const reader = (await created.json()) as ReaderRecord;
    expect(reader.is_active).toBe(false);
    // Chưa bật hiện: trang công khai chưa có Reader mới.
    expect(readerCards(await html('/ve-chung-toi'))).toEqual(FIRST_THREE);

    const activated = await adminRequest(
      OWNER,
      'PUT',
      '/api/admin/readers/flow-d',
      readerPutBody(reader, { is_active: true }),
    );
    expect(activated.status).toBe(200);

    const about = await html('/ve-chung-toi');
    expect(readerCards(about)).toEqual([...FIRST_THREE, 'flow-d']);
    expect(about).toContain('Reader Thứ Tư');
    expect(about).toContain('Reader thứ tư vừa gia nhập nhóm');
    expect(about).toContain(thumbnail.url);
    expect(about).toContain(introAudio.url);
    expect(bookingHrefs(about)).toEqual(Array(4).fill(FORM));
    // Gói chưa nhận Reader mới.
    expect(bookingHrefs(await html('/dich-vu/pkg-flow'))).toHaveLength(3);

    const pkg = await getPackageForEdit(db(), 'pkg-flow');
    if (!pkg) throw new Error('không có gói pkg-flow');
    const offered = await adminRequest(
      OWNER,
      'PUT',
      '/api/admin/packages/pkg-flow',
      packagePutBody(pkg.record, [
        ...pkg.record.offerings,
        { reader_id: 'flow-d', display_name: 'Reader Thứ Tư', is_active: true },
      ]),
    );
    expect(offered.status).toBe(200);

    const detail = await html('/dich-vu/pkg-flow');
    expect(detail).toContain('id="goi-reader-flow-d"');
    expect(bookingHrefs(detail)).toEqual(Array(4).fill(FORM));
  });
});
