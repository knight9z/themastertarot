// Script của BlessingBlock (CMP-46, T5.5): đọc ghi localStorage, gọi /api/blessing/today, quyết
// định trạng thái hiển thị. Phần server (luôn một thông điệp hợp lệ, cùng ngày cùng thông điệp:
// test bắt buộc 3) đã có ở tests/workers/blessing-api.test.ts (T4.1).
import { describe, expect, it, vi } from 'vitest';
import {
  blessingLength,
  blessingState,
  loadTodayBlessing,
  type BlessingStorage,
} from '../../src/scripts/blessing';

// 12:00 giờ Việt Nam ngày 30/11/2026.
const NOW = new Date('2026-11-30T05:00:00Z');
const TODAY = '2026-11-30';
const SEED = '0b7c6d1e-1111-4222-8333-944455556666';

function memoryStorage(initial: Record<string, string> = {}): BlessingStorage & {
  map: Map<string, string>;
} {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
  };
}

const throwingStorage: BlessingStorage = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

const apiOk = (id = 7, text = 'Hôm nay, hãy tin vào dòng chảy của chính mình.') =>
  vi.fn<(url: string) => Promise<unknown>>(async () => ({ date: TODAY, blessing: { id, text } }));

describe('loadTodayBlessing', () => {
  it('đã có thông điệp hôm nay (ngày giờ Việt Nam) trong storage thì không gọi API', async () => {
    const storage = memoryStorage({
      'tmt.blessing': JSON.stringify({ date: TODAY, id: 3, text: 'Đã lưu' }),
      'tmt.seed': SEED,
    });
    const fetchJson = apiOk();
    const result = await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed: () => 'x' });
    expect(result).toEqual({ status: 'ready', id: 3, text: 'Đã lưu' });
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('ngày lưu tính theo giờ Việt Nam: 23:30 UTC ngày 29 đã là ngày 30 ở Việt Nam', async () => {
    const storage = memoryStorage({
      'tmt.blessing': JSON.stringify({ date: TODAY, id: 3, text: 'Đã lưu' }),
    });
    const fetchJson = apiOk();
    const now = new Date('2026-11-29T23:30:00Z');
    const result = await loadTodayBlessing({ storage, now, fetchJson, newSeed: () => SEED });
    expect(result.status).toBe('ready');
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('thông điệp của hôm trước thì gọi API kèm seed đã lưu, lưu thông điệp mới', async () => {
    const storage = memoryStorage({
      'tmt.blessing': JSON.stringify({ date: '2026-11-29', id: 3, text: 'Hôm qua' }),
      'tmt.seed': SEED,
    });
    const fetchJson = apiOk(7, 'Hôm nay');
    const newSeed = vi.fn(() => 'khong-dung');
    const result = await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed });
    expect(fetchJson).toHaveBeenCalledExactlyOnceWith(`/api/blessing/today?seed=${SEED}`);
    expect(newSeed).not.toHaveBeenCalled();
    expect(result).toEqual({ status: 'ready', id: 7, text: 'Hôm nay' });
    expect(JSON.parse(storage.map.get('tmt.blessing')!)).toEqual({
      date: TODAY,
      id: 7,
      text: 'Hôm nay',
    });
  });

  it('chưa có seed thì tạo bằng newSeed, lưu lại và gửi kèm', async () => {
    const storage = memoryStorage();
    const fetchJson = apiOk();
    await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed: () => SEED });
    expect(storage.map.get('tmt.seed')).toBe(SEED);
    expect(fetchJson).toHaveBeenCalledExactlyOnceWith(`/api/blessing/today?seed=${SEED}`);
  });

  it('seed đã lưu sai dạng (API sẽ trả 400) thì tạo seed mới', async () => {
    const storage = memoryStorage({ 'tmt.seed': '../x' });
    const fetchJson = apiOk();
    await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed: () => SEED });
    expect(storage.map.get('tmt.seed')).toBe(SEED);
    expect(fetchJson).toHaveBeenCalledExactlyOnceWith(`/api/blessing/today?seed=${SEED}`);
  });

  it('storage ném lỗi ở cả getItem lẫn setItem: gọi API không kèm seed, vẫn trả thông điệp', async () => {
    const fetchJson = apiOk(7, 'Vẫn có');
    const result = await loadTodayBlessing({
      storage: throwingStorage,
      now: NOW,
      fetchJson,
      newSeed: () => SEED,
    });
    expect(fetchJson).toHaveBeenCalledExactlyOnceWith('/api/blessing/today');
    expect(result).toEqual({ status: 'ready', id: 7, text: 'Vẫn có' });
  });

  it('không có storage (null) hay newSeed ném lỗi: không gửi tham số seed rỗng', async () => {
    const fetchJson = apiOk();
    await loadTodayBlessing({ storage: null, now: NOW, fetchJson, newSeed: () => SEED });
    const throwsSeed = () => {
      throw new Error('randomUUID không có');
    };
    await loadTodayBlessing({ storage: memoryStorage(), now: NOW, fetchJson, newSeed: throwsSeed });
    expect(fetchJson.mock.calls.map(([url]) => url)).toEqual([
      '/api/blessing/today',
      '/api/blessing/today',
    ]);
  });

  it('API trả blessing null thì trả { status: "empty" }, không lưu thông điệp', async () => {
    const storage = memoryStorage({ 'tmt.seed': SEED });
    const fetchJson = vi.fn(async () => ({ date: TODAY, blessing: null }));
    const result = await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed: () => SEED });
    expect(result).toEqual({ status: 'empty' });
    expect(storage.map.has('tmt.blessing')).toBe(false);
  });

  it('fetch lỗi mạng thì trả { status: "error" }', async () => {
    const fetchJson = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const result = await loadTodayBlessing({
      storage: memoryStorage(),
      now: NOW,
      fetchJson,
      newSeed: () => SEED,
    });
    expect(result).toEqual({ status: 'error' });
  });

  it.each([
    ['không phải object', 'html'],
    ['thiếu blessing', { date: TODAY }],
    ['id không phải số', { date: TODAY, blessing: { id: '7', text: 'A' } }],
    ['text rỗng', { date: TODAY, blessing: { id: 7, text: '' } }],
  ])('response sai dạng (%s) thì trả { status: "error" }', async (_name, body) => {
    const result = await loadTodayBlessing({
      storage: memoryStorage(),
      now: NOW,
      fetchJson: async () => body,
      newSeed: () => SEED,
    });
    expect(result).toEqual({ status: 'error' });
  });

  it('thông điệp lưu bị hỏng (không phải JSON) thì gọi API như chưa lưu', async () => {
    const storage = memoryStorage({ 'tmt.blessing': '{hỏng', 'tmt.seed': SEED });
    const fetchJson = apiOk();
    const result = await loadTodayBlessing({ storage, now: NOW, fetchJson, newSeed: () => SEED });
    expect(fetchJson).toHaveBeenCalledOnce();
    expect(result.status).toBe('ready');
  });
});

describe('blessingState', () => {
  it('Trang chủ ẩn khối khi trống hoặc lỗi, trang riêng hiện lá bài trống hoặc lỗi', () => {
    expect(blessingState({ status: 'empty' }, 'hide')).toBe('hidden'); // EX-13
    expect(blessingState({ status: 'error' }, 'hide')).toBe('hidden');
    expect(blessingState({ status: 'empty' }, 'show')).toBe('empty'); // DS-133
    expect(blessingState({ status: 'error' }, 'show')).toBe('error');
    expect(blessingState({ status: 'ready', id: 1, text: 'A' }, 'hide')).toBe('ready');
    expect(blessingState({ status: 'ready', id: 1, text: 'A' }, 'show')).toBe('ready');
  });
});

describe('blessingLength', () => {
  it('ngưỡng 160 và 420 ký tự', () => {
    expect(blessingLength('a'.repeat(160))).toBe('short');
    expect(blessingLength('a'.repeat(161))).toBe('medium');
    expect(blessingLength('a'.repeat(420))).toBe('medium');
    expect(blessingLength('a'.repeat(421))).toBe('long');
  });

  it('đếm theo code point: emoji ngoài BMP là một ký tự', () => {
    expect(blessingLength('🌙'.repeat(160))).toBe('short');
    expect(blessingLength('🌙'.repeat(161))).toBe('medium');
  });
});
