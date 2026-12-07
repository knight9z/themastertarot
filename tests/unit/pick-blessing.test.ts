// Test bắt buộc 3 của CLAUDE.md: thông điệp luôn hợp lệ, cùng ngày cùng seed thì cùng thông điệp.
import { describe, expect, it } from 'vitest';
import { pickBlessing } from '../../src/server/modules/blessings/pick';
import { vnDateString } from '../../src/shared/dates';

const ids = [3, 7, 12, 20, 41];
const tenIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const dates = ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01', '2028-02-29'];

describe('pickBlessing', () => {
  it('luôn trả về một id có trong danh sách, nhiều seed và nhiều ngày', async () => {
    for (const date of dates)
      for (let i = 0; i < 50; i++)
        expect(ids).toContain(await pickBlessing(ids, date, `seed-${i}`, 'per_visitor'));
  });

  it('danh sách một phần tử luôn trả phần tử đó', async () => {
    for (const date of dates)
      for (let i = 0; i < 20; i++) {
        expect(await pickBlessing([42], date, `seed-${i}`, 'per_visitor')).toBe(42);
        expect(await pickBlessing([42], date, `seed-${i}`, 'global')).toBe(42);
      }
  });

  it('danh sách rỗng trả null', async () => {
    expect(await pickBlessing([], '2026-11-30', 's', 'per_visitor')).toBeNull();
    expect(await pickBlessing([], '2026-11-30', null, 'global')).toBeNull();
  });

  it('cùng ngày, cùng seed, gọi 100 lần thì cùng id', async () => {
    const first = await pickBlessing(tenIds, '2026-12-02', 'abc-123', 'per_visitor');
    for (let i = 0; i < 100; i++)
      expect(await pickBlessing(tenIds, '2026-12-02', 'abc-123', 'per_visitor')).toBe(first);
  });

  it('thứ tự đầu vào không ảnh hưởng kết quả', async () => {
    for (let i = 0; i < 20; i++)
      expect(await pickBlessing([41, 3, 20, 7, 12], '2026-12-02', `seed-${i}`, 'per_visitor')).toBe(
        await pickBlessing(ids, '2026-12-02', `seed-${i}`, 'per_visitor'),
      );
  });

  it('chế độ global: mọi seed cùng id', async () => {
    const results = new Set<number | null>();
    for (let i = 0; i < 20; i++)
      results.add(await pickBlessing(tenIds, '2026-12-02', `seed-${i}`, 'global'));
    results.add(await pickBlessing(tenIds, '2026-12-02', null, 'global'));
    expect(results.size).toBe(1);
  });

  it('chế độ per_visitor: các seed khác nhau cho ít nhất 2 kết quả', async () => {
    const results = new Set<number | null>();
    for (let i = 0; i < 50; i++)
      results.add(await pickBlessing(tenIds, '2026-12-02', `seed-${i}`, 'per_visitor'));
    expect(results.size).toBeGreaterThanOrEqual(2);
  });

  it('seed null ở chế độ per_visitor cho kết quả như global', async () => {
    for (const date of dates)
      expect(await pickBlessing(tenIds, date, null, 'per_visitor')).toBe(
        await pickBlessing(tenIds, date, 'any-seed', 'global'),
      );
  });

  it('2026-12-01T17:30:00Z và 2026-12-02T16:59:00Z (cùng ngày VN 02/12) cho cùng id', async () => {
    const d1 = vnDateString(new Date('2026-12-01T17:30:00Z'));
    const d2 = vnDateString(new Date('2026-12-02T16:59:00Z'));
    expect(d1).toBe('2026-12-02');
    expect(d2).toBe('2026-12-02');
    for (let i = 0; i < 20; i++)
      expect(await pickBlessing(tenIds, d1, `seed-${i}`, 'per_visitor')).toBe(
        await pickBlessing(tenIds, d2, `seed-${i}`, 'per_visitor'),
      );
  });

  it('1.000 seed cố định seed-0 … seed-999 trên 10 id: mỗi id được chọn 50–150 lần', async () => {
    const counts = new Map<number, number>();
    for (let i = 0; i < 1000; i++) {
      const id = await pickBlessing(tenIds, '2026-12-02', `seed-${i}`, 'per_visitor');
      if (id === null) throw new Error('pickBlessing trả null với danh sách không rỗng');
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    expect([...counts.keys()].sort((a, b) => a - b)).toEqual(tenIds);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThanOrEqual(50);
      expect(count).toBeLessThanOrEqual(150);
    }
  });
});
