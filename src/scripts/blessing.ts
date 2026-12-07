// Thông điệp vũ trụ của ngày (BlessingBlock, CMP-46; api-specification.md mục 5.1). HTML không
// chứa thông điệp: script gọi `GET /api/blessing/today`, lưu thông điệp của hôm nay và seed vào
// localStorage (`tmt.blessing`, `tmt.seed`; mọi lần đọc ghi bọc try/catch) để mở lại trong ngày
// không đổi và không gọi lại API. "Hôm nay" là ngày theo giờ Việt Nam (Q-A22).
// Chỉ dùng thao tác thuộc tính và `querySelector` trên phần tử để test được trên HTML đã parse.
import { vnDateString } from '../shared/dates';

export type BlessingStorage = {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
};

export type BlessingResult =
  { status: 'ready'; id: number; text: string } | { status: 'empty' } | { status: 'error' };

export type BlessingView = 'loading' | 'ready' | 'empty' | 'error' | 'hidden';

const BLESSING_KEY = 'tmt.blessing';
const SEED_KEY = 'tmt.seed';
const API_PATH = '/api/blessing/today';
/** Cùng dạng seed mà API nhận (`src/server/api/blessing-today.ts`); sai dạng thì API trả 400. */
const SEED_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

function read(storage: BlessingStorage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(storage: BlessingStorage | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function asBlessing(v: unknown): { id: number; text: string } | null {
  if (!isRecord(v) || !Number.isInteger(v.id) || typeof v.text !== 'string' || v.text === '') {
    return null;
  }
  return { id: v.id as number, text: v.text };
}

function storedToday(storage: BlessingStorage | null, today: string): BlessingResult | null {
  const raw = read(storage, BLESSING_KEY);
  if (raw === null) return null;
  try {
    const saved: unknown = JSON.parse(raw);
    const blessing = asBlessing(saved);
    return blessing && isRecord(saved) && saved.date === today
      ? { status: 'ready', ...blessing }
      : null;
  } catch {
    return null;
  }
}

/**
 * Seed của trình duyệt này, hoặc `null` khi không lưu được (storage lỗi, không có, hay không tạo
 * được seed). `null` thì gọi API không kèm `seed`: không bao giờ gửi `seed=` rỗng (API trả 400).
 */
function visitorSeed(storage: BlessingStorage | null, newSeed: () => string): string | null {
  const saved = read(storage, SEED_KEY);
  if (saved !== null && SEED_PATTERN.test(saved)) return saved;
  let seed: string;
  try {
    seed = newSeed();
  } catch {
    return null;
  }
  return SEED_PATTERN.test(seed) && write(storage, SEED_KEY, seed) ? seed : null;
}

export async function loadTodayBlessing(deps: {
  storage: BlessingStorage | null;
  now: Date;
  fetchJson: (url: string) => Promise<unknown>;
  newSeed: () => string;
}): Promise<BlessingResult> {
  const today = vnDateString(deps.now);
  const saved = storedToday(deps.storage, today);
  if (saved) return saved;

  const seed = visitorSeed(deps.storage, deps.newSeed);
  const url = seed === null ? API_PATH : `${API_PATH}?seed=${encodeURIComponent(seed)}`;
  let body: unknown;
  try {
    body = await deps.fetchJson(url);
  } catch {
    return { status: 'error' };
  }
  if (!isRecord(body) || !('blessing' in body)) return { status: 'error' };
  if (body.blessing === null) return { status: 'empty' };
  const blessing = asBlessing(body.blessing);
  if (!blessing) return { status: 'error' };
  write(deps.storage, BLESSING_KEY, JSON.stringify({ date: today, ...blessing }));
  return { status: 'ready', ...blessing };
}

/**
 * Trạng thái hiển thị. `hide` (Trang chủ): trống hay lỗi đều ẩn cả khối (EX-13). `show` (trang
 * riêng): giữ lá bài trống hoặc lỗi kèm nút Thử lại (DS-133).
 */
export function blessingState(
  result: BlessingResult,
  emptyBehavior: 'hide' | 'show',
): 'ready' | 'empty' | 'error' | 'hidden' {
  if (result.status === 'ready') return 'ready';
  return emptyBehavior === 'hide' ? 'hidden' : result.status;
}

/** Cỡ chữ theo độ dài, đếm theo code point: ≤ 160 `short`, ≤ 420 `medium`, còn lại `long`. */
export function blessingLength(text: string): 'short' | 'medium' | 'long' {
  const length = [...text].length;
  if (length <= 160) return 'short';
  return length <= 420 ? 'medium' : 'long';
}

const ROMAN: [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

function toRoman(n: number): string {
  let rest = n;
  let out = '';
  for (const [value, numeral] of ROMAN) {
    while (rest >= value) {
      out += numeral;
      rest -= value;
    }
  }
  return out;
}

/** Chân lá "dd/mm/yyyy" và số La Mã của ngày trong tháng (chỉ trang riêng có `.bcard-no`). */
export function fillBlessingDate(section: Element, date: string): void {
  const [year, month, day] = date.split('-');
  const dateEl = section.querySelector('.bcard-date');
  if (dateEl) dateEl.textContent = `${day}/${month}/${year}`;
  const no = section.querySelector('.bcard-no');
  if (no) no.textContent = toRoman(Number(day));
}

/** Áp trạng thái lên khối do BlessingBlock render; `text` chỉ dùng khi `ready`. */
export function applyBlessingState(section: Element, state: BlessingView, text = ''): void {
  if (state === 'hidden') {
    section.setAttribute('hidden', '');
    return;
  }
  const card = section.querySelector('.bcard');
  if (!card) return;
  if (state === 'ready') {
    const quote = card.querySelector('.bcard-text');
    if (quote) quote.textContent = text;
    card.setAttribute('data-length', blessingLength(text));
    section.removeAttribute('hidden');
  }
  card.setAttribute('data-state', state);
  if (state === 'loading') card.setAttribute('aria-busy', 'true');
  else card.removeAttribute('aria-busy');
}

function browserStorage(): BlessingStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function initBlessingBlock(section: HTMLElement): Promise<void> {
  if (section.dataset.ready) return;
  section.dataset.ready = '1';
  const emptyBehavior = section.dataset.empty === 'show' ? 'show' : 'hide';

  const load = async () => {
    const now = new Date();
    fillBlessingDate(section, vnDateString(now));
    applyBlessingState(section, 'loading');
    const result = await loadTodayBlessing({
      storage: browserStorage(),
      now,
      fetchJson,
      newSeed: () => crypto.randomUUID(),
    });
    const state = blessingState(result, emptyBehavior);
    applyBlessingState(section, state, result.status === 'ready' ? result.text : '');
    return state;
  };

  // Nút Thử lại bị ẩn khi đang tải nên mất focus; lỗi lần nữa thì trả focus về nút.
  const retry = section.querySelector<HTMLButtonElement>('.bcard-retry');
  retry?.addEventListener('click', () => {
    void load().then((state) => {
      if (state === 'error') retry.focus();
    });
  });
  await load();
}
