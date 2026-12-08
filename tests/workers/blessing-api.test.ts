// GET /api/blessing/today: service và handler trên D1 thật (api-specification.md mục 5.1).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleBlessingToday } from '../../src/server/api/blessing-today';
import { createDb } from '../../src/server/db/client';
import { blessings } from '../../src/server/db/schema';
import { getTodayBlessing } from '../../src/server/modules/blessings/service';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { secondsUntilVnMidnight, vnDateString } from '../../src/shared/dates';
import { addBlessings, countingDb, db } from './fixtures';

const NOW = new Date('2026-11-30T05:00:00Z');
const deps = (overrides: Partial<Parameters<typeof handleBlessingToday>[1]> = {}) => ({
  db: db(),
  mode: 'per_visitor' as const,
  now: () => NOW,
  requestId: 'req-blessing',
  ...overrides,
});
const get = (query = '') => new Request(`https://x/api/blessing/today${query}`);

type Body = { date: string; blessing: { id: number; text: string } | null };

beforeEach(async () => {
  await db().delete(blessings);
});

describe('getTodayBlessing', () => {
  it('trả một thông điệp đang bật, ngày theo giờ Việt Nam', async () => {
    const ids = await addBlessings([{ text: 'A' }, { text: 'B' }, { text: 'C' }]);
    const r = await getTodayBlessing(db(), {
      now: NOW,
      seed: 's1',
      mode: 'per_visitor',
      locale: 'vi',
    });
    expect(ids).toContain(r.blessing?.id);
    expect(r.blessing?.text).toBe(['A', 'B', 'C'][ids.indexOf(r.blessing?.id ?? -1)]);
    expect(r.date).toBe(vnDateString(NOW));
  });

  it('đọc id và chữ bằng một truy vấn: thông điệp bị tắt giữa chừng không làm mất thông điệp hôm nay', async () => {
    await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const { db: counted, counts } = countingDb();
    const r = await getTodayBlessing(counted, {
      now: NOW,
      seed: 's1',
      mode: 'per_visitor',
      locale: 'vi',
    });
    expect(r.blessing).not.toBeNull();
    expect(counts).toEqual({ batch: 0, direct: 1 });
  });

  it('không bao giờ chọn thông điệp đang tắt', async () => {
    const [on] = await addBlessings([
      { text: 'Bật' },
      { text: 'Tắt 1', isActive: false },
      { text: 'Tắt 2', isActive: false },
      { text: 'Tắt 3', isActive: false },
    ]);
    for (let i = 0; i < 30; i++) {
      const r = await getTodayBlessing(db(), {
        now: NOW,
        seed: `seed-${i}`,
        mode: 'per_visitor',
        locale: 'vi',
      });
      expect(r.blessing).toEqual({ id: on, text: 'Bật' });
    }
  });

  it('không có thông điệp nào đang bật thì blessing null', async () => {
    expect(
      await getTodayBlessing(db(), { now: NOW, seed: 's', mode: 'per_visitor', locale: 'vi' }),
    ).toEqual({ date: '2026-11-30', blessing: null });
    await addBlessings([{ text: 'Tắt', isActive: false }]);
    expect(
      (await getTodayBlessing(db(), { now: NOW, seed: 's', mode: 'global', locale: 'vi' }))
        .blessing,
    ).toBeNull();
  });

  it('locale en: có bản en thì trả en, thiếu bản en thì trả vi', async () => {
    await db()
      .insert(blessings)
      .values({ text: { vi: 'Xin chào', en: 'Hello' } });
    const opts = { now: NOW, seed: 's', mode: 'global' as const };
    expect((await getTodayBlessing(db(), { ...opts, locale: 'en' })).blessing?.text).toBe('Hello');
    expect((await getTodayBlessing(db(), { ...opts, locale: 'vi' })).blessing?.text).toBe(
      'Xin chào',
    );
    await db().delete(blessings);
    await addBlessings([{ text: 'Chỉ có tiếng Việt' }]);
    expect((await getTodayBlessing(db(), { ...opts, locale: 'en' })).blessing?.text).toBe(
      'Chỉ có tiếng Việt',
    );
  });
});

describe('handleBlessingToday', () => {
  it('200 { date, blessing }, Cache-Control private tới 0 giờ giờ Việt Nam', async () => {
    const ids = await addBlessings([{ text: 'A' }, { text: 'B' }, { text: 'C' }]);
    const res = await handleBlessingToday(get('?seed=abc'), deps());
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe(
      `private, max-age=${secondsUntilVnMidnight(NOW)}`,
    );
    const body = (await res.json()) as Body;
    expect(body.date).toBe('2026-11-30');
    expect(ids).toContain(body.blessing?.id);
  });

  it('cùng ngày, cùng seed thì cùng thông điệp; now được gọi lúc xử lý request', async () => {
    await addBlessings(Array.from({ length: 10 }, (_, i) => ({ text: `T${i}` })));
    const first = (await (await handleBlessingToday(get('?seed=abc-1'), deps())).json()) as Body;
    const laterSameVnDay = new Date('2026-11-30T16:59:00Z');
    const second = (await (
      await handleBlessingToday(get('?seed=abc-1'), deps({ now: () => laterSameVnDay }))
    ).json()) as Body;
    expect(second).toEqual(first);
  });

  it('seed sai dạng (../x, 65 ký tự, rỗng) → 400 VALIDATION_FAILED kèm X-Request-Id', async () => {
    await addBlessings([{ text: 'A' }]);
    for (const seed of ['../x', 'a'.repeat(65), '', 'abc def', 'ả']) {
      const res = await handleBlessingToday(
        get(`?seed=${encodeURIComponent(seed)}`),
        deps({ requestId: 'req-400' }),
      );
      expect(res.status).toBe(400);
      expect(res.headers.get('X-Request-Id')).toBe('req-400');
      const body = (await res.json()) as ApiErrorBody;
      expect(body.error.code).toBe('VALIDATION_FAILED');
      expect(body.error.fields).toEqual([
        { path: 'seed', code: 'invalid_format', message: expect.any(String) },
      ]);
    }
  });

  it('seed 64 ký tự dạng UUID hợp lệ; thiếu seed cũng hợp lệ', async () => {
    await addBlessings([{ text: 'A' }]);
    expect((await handleBlessingToday(get(`?seed=${'a-1'.repeat(21)}b`), deps())).status).toBe(200);
    expect(
      (await handleBlessingToday(get('?seed=0b6f2a4e-8c1d-4f3a-9e7b-1a2b3c4d5e6f'), deps())).status,
    ).toBe(200);
    expect((await handleBlessingToday(get(), deps())).status).toBe(200);
  });

  it('chế độ global: hai seed khác nhau cùng kết quả', async () => {
    await addBlessings(Array.from({ length: 10 }, (_, i) => ({ text: `T${i}` })));
    const results = new Set<number | undefined>();
    for (let i = 0; i < 10; i++) {
      const res = await handleBlessingToday(get(`?seed=seed-${i}`), deps({ mode: 'global' }));
      results.add(((await res.json()) as Body).blessing?.id);
    }
    expect(results.size).toBe(1);
  });

  it('locale=en thiếu bản en → trả vi; locale lạ → vi', async () => {
    await addBlessings([{ text: 'Thông điệp' }]);
    for (const query of ['?locale=en', '?locale=fr']) {
      const body = (await (await handleBlessingToday(get(query), deps())).json()) as Body;
      expect(body.blessing?.text).toBe('Thông điệp');
    }
  });

  it('không có thông điệp đang bật → 200 blessing null, Cache-Control no-store', async () => {
    await addBlessings([{ text: 'Tắt', isActive: false }]);
    const res = await handleBlessingToday(get('?seed=abc'), deps());
    expect(res.status).toBe(200);
    // Không để trình duyệt giữ kết quả trống tới 0 giờ: thêm thông điệp là hiện ngay trong ngày.
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ date: '2026-11-30', blessing: null });
  });

  it('có thông điệp → private max-age tới 0 giờ; trống → no-store (cùng ngày)', async () => {
    const cacheControl = async () =>
      (await handleBlessingToday(get('?seed=abc'), deps())).headers.get('Cache-Control');
    expect(await cacheControl()).toBe('no-store');
    await addBlessings([{ text: 'A' }]);
    expect(await cacheControl()).toBe(`private, max-age=${secondsUntilVnMidnight(NOW)}`);
  });

  it('D1 lỗi → 500 INTERNAL_ERROR, log blessing_today_failed có request_id và stack', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const brokenD1 = {
      prepare() {
        throw new Error('D1_ERROR: database unavailable');
      },
    } as unknown as D1Database;
    const res = await handleBlessingToday(get('?seed=abc'), deps({ db: createDb(brokenD1) }));
    expect(res.status).toBe(500);
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('INTERNAL_ERROR');
    expect(errorLog).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(errorLog.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({
      level: 'error',
      msg: 'blessing_today_failed',
      request_id: 'req-blessing',
      error: 'D1_ERROR: database unavailable',
    });
    expect(String(line.stack)).toContain('D1_ERROR: database unavailable');
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
