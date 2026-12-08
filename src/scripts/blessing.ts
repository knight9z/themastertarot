// Thông điệp vũ trụ của ngày (BlessingBlock, CMP-46; api-specification.md mục 5.1). HTML không
// chứa thông điệp: script gọi `GET /api/blessing/today`, lưu thông điệp của hôm nay và seed vào
// localStorage (`tmt.blessing`, `tmt.seed`; mọi lần đọc ghi bọc try/catch) để mở lại trong ngày
// không đổi và không gọi lại API. "Hôm nay" là ngày theo giờ Việt Nam (Q-A22): đồng hồ máy chỉ dùng
// để tra thông điệp đã lưu; ngày hiện ở chân lá và ngày lưu là ngày API trả về.
// Chỉ dùng thao tác thuộc tính và `querySelector` trên phần tử để test được trên HTML đã parse.
import { BLESSING_SEED_PATTERN } from '../shared/blessing';
import { vnDateString } from '../shared/dates';

export type BlessingStorage = {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
};

/** `date`: ngày `YYYY-MM-DD` (giờ Việt Nam) của thông điệp, theo API. */
export type BlessingResult =
  | { status: 'ready'; id: number; text: string; date: string }
  | { status: 'empty'; date: string }
  | { status: 'error' };

export type BlessingView = 'loading' | 'ready' | 'empty' | 'error' | 'hidden';

const BLESSING_KEY = 'tmt.blessing';
const SEED_KEY = 'tmt.seed';
const API_PATH = '/api/blessing/today';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Quá thời hạn thì huỷ request và hiện lỗi kèm nút Thử lại, không đứng mãi ở "Đang mở…". */
const FETCH_TIMEOUT_MS = 10_000;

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
      ? { status: 'ready', ...blessing, date: today }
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
  if (saved !== null && BLESSING_SEED_PATTERN.test(saved)) return saved;
  let seed: string;
  try {
    seed = newSeed();
  } catch {
    return null;
  }
  return BLESSING_SEED_PATTERN.test(seed) && write(storage, SEED_KEY, seed) ? seed : null;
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
  if (!isRecord(body) || typeof body.date !== 'string' || !DATE_PATTERN.test(body.date)) {
    return { status: 'error' };
  }
  const { date } = body;
  if (body.blessing === null) return { status: 'empty', date };
  const blessing = asBlessing(body.blessing);
  if (!blessing) return { status: 'error' };
  // Lưu theo ngày của API; ngày máy khác thì lần sau chỉ gọi lại API.
  write(deps.storage, BLESSING_KEY, JSON.stringify({ date, ...blessing }));
  return { status: 'ready', ...blessing, date };
}

/**
 * Trạng thái hiển thị. Chỉ danh sách trống ở Trang chủ (`hide`) mới ẩn cả khối (EX-13); trang riêng
 * (`show`) giữ lá bài trống (DS-133). Lỗi hiện câu báo lỗi kèm nút Thử lại ở cả hai nơi (PG-01).
 */
export function blessingState(
  result: BlessingResult,
  emptyBehavior: 'hide' | 'show',
): 'ready' | 'empty' | 'error' | 'hidden' {
  if (result.status === 'empty' && emptyBehavior === 'hide') return 'hidden';
  return result.status;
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

function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

/** GET JSON, huỷ sau `timeoutMs`; HTTP lỗi, mất mạng hay quá hạn đều từ chối (→ `error`). */
export async function fetchJson(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: timeoutSignal(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** `data-blessing="hide-empty"`: Trang chủ ẩn cả khối khi danh sách trống (CMP-46, EX-13). */
export function emptyBehaviorOf(section: Element): 'hide' | 'show' {
  return section.getAttribute('data-blessing') === 'hide-empty' ? 'hide' : 'show';
}

export async function initBlessingBlock(section: HTMLElement): Promise<void> {
  if (section.getAttribute('data-ready')) return;
  section.setAttribute('data-ready', '1');
  const emptyBehavior = emptyBehaviorOf(section);

  const load = async () => {
    applyBlessingState(section, 'loading');
    const result = await loadTodayBlessing({
      storage: browserStorage(),
      now: new Date(),
      fetchJson: (url) => fetchJson(url),
      newSeed: () => crypto.randomUUID(),
    });
    // Lỗi: không có ngày của API, không lấy ngày máy (có thể sai múi giờ); chân lá và số La Mã ẩn.
    if (result.status !== 'error') fillBlessingDate(section, result.date);
    const state = blessingState(result, emptyBehavior);
    applyBlessingState(section, state, result.status === 'ready' ? result.text : '');
    return state;
  };

  // Nút Thử lại bị ẩn khi đang tải nên mất focus: lỗi lần nữa thì trả về nút, có kết quả thì đưa
  // tới lá bài (`tabindex="-1"`). Lần tải đầu không lấy focus.
  const retry = section.querySelector<HTMLButtonElement>('.bcard-retry');
  const card = section.querySelector<HTMLElement>('.bcard');
  retry?.addEventListener('click', () => {
    void load().then((state) => {
      if (state === 'error') retry.focus();
      else if (state !== 'hidden') card?.focus();
    });
  });
  await load();
}
