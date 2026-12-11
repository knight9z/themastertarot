// Test bắt buộc 3 của CLAUDE.md trên Worker đã build (T6.1; UF-06, Q-A22, BLESSING_MODE per_visitor
// của wrangler.flows.jsonc): GET /api/blessing/today luôn trả một thông điệp hợp lệ đang bật; cùng
// seed trong cùng một ngày (giờ Việt Nam) trả cùng `id`; chủ dự án tắt mọi thông điệp trừ một qua
// API quản trị thì mọi seed ra đúng thông điệp đó. Ngày do test đặt bằng giờ giả của Vitest (Worker
// chạy cùng isolate với test nên `new Date()` của route dùng giờ này), không phụ thuộc giờ thật.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, blessings } from '../../src/server/db/schema';
import { addAdminUser, addBlessings, db, snapshotDb } from '../workers/fixtures';
import { fetchPage } from './helpers';
import { adminRequest } from './helpers/access';

const OWNER = 'owner@example.vn';
const TEXTS = ['Thông điệp A', 'Thông điệp B', 'Thông điệp C', 'Thông điệp D', 'Thông điệp E'];

type Body = { date: string; blessing: { id: number; text: string } | null };

let restore: () => Promise<void>;
let ids: number[];

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  restore = await snapshotDb();
});

beforeEach(async () => {
  await restore();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await db().delete(blessings);
  ids = await addBlessings(TEXTS.map((text) => ({ text })));
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

/** Đặt giờ hiện tại rồi gọi API như trình duyệt (seed của khách lưu ở localStorage). */
async function today(at: string, seed: string): Promise<Body> {
  vi.setSystemTime(new Date(at));
  const res = await fetchPage(`/api/blessing/today?seed=${seed}`);
  expect(res.status).toBe(200);
  return (await res.json()) as Body;
}

function expectValid(body: Body): void {
  expect(body.blessing).not.toBeNull();
  expect(ids).toContain(body.blessing?.id);
  expect(body.blessing?.text).toBe(TEXTS[ids.indexOf(body.blessing?.id ?? -1)]);
}

describe('test bắt buộc 3: thông điệp vũ trụ trong ngày', () => {
  it('cùng seed hai lần trong một ngày VN nằm trên hai ngày UTC → cùng id; sang ngày VN sau thì date đổi', async () => {
    // 06:00 VN ngày 08/12 là 23:00Z ngày 07/12; 23:30 VN là 16:30Z ngày 08/12: nếu route lấy ngày
    // theo UTC thì hai lần gọi rơi vào hai ngày khác nhau.
    for (const seed of ['s1', 's2', 'khach-3', 'khach-4', 'khach-5']) {
      const morning = await today('2026-12-07T23:00:00Z', seed);
      const night = await today('2026-12-08T16:30:00Z', seed);
      expect(morning.date).toBe('2026-12-08');
      expect(night.date).toBe('2026-12-08');
      expectValid(morning);
      expect(night.blessing).toEqual(morning.blessing);
    }
    // 00:30 VN ngày 09/12 (17:30Z ngày 08/12) đã là ngày VN sau.
    expect((await today('2026-12-08T17:30:00Z', 's1')).date).toBe('2026-12-09');
  });

  it('nhiều seed, nhiều ngày: luôn ra một thông điệp hợp lệ đang bật', async () => {
    for (const day of ['2026-12-08', '2026-12-09', '2027-01-01']) {
      for (const seed of ['s1', 's2', 'khach-3', 'khach-4']) {
        const body = await today(`${day}T05:00:00Z`, seed);
        expect(body.date).toBe(day);
        expectValid(body);
      }
    }
  });

  it('owner tắt mọi thông điệp trừ một qua API → mọi seed, mọi ngày ra đúng id đó', async () => {
    const [kept, ...others] = ids as [number, ...number[]];
    for (const id of others) {
      const res = await adminRequest(OWNER, 'PUT', `/api/admin/blessings/${id}`, {
        text: { vi: TEXTS[ids.indexOf(id)] },
        is_active: false,
      });
      expect(res.status).toBe(200);
    }
    for (const day of ['2026-12-08', '2026-12-09']) {
      for (const seed of ['s1', 's2', 'khach-3', 'khach-4', 'khach-5']) {
        const body = await today(`${day}T05:00:00Z`, seed);
        expect(body.blessing).toEqual({ id: kept, text: TEXTS[0] });
      }
    }
  });
});
