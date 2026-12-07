// Trạng thái lưu dùng chung của mọi form quản trị (T5.8; CMP-56, CMP-67, CMP-84; page-specifications
// mục "Các mục chung cho mọi trang quản trị"). Thuần: reducer và các hàm đọc, không chạm DOM.
//
// idle (chưa sửa) → dirty → saving → saved | invalid | stale | failed. Nội dung đang sửa không bao
// giờ mất vì lỗi (DS-84): `value` giữ nguyên ở mọi trạng thái lỗi; 409 STALE_WRITE chụp lại bản đang
// sửa vào `draftSnapshot` và khoá Lưu tới khi tải lại trang (DS-137, D-19).
import { te, ta } from '../../../i18n/t';
import type { FieldError } from '../../../shared/api-types';
import { vnTimeDisplay } from '../../../shared/dates';
import type { ApiFailure } from './api';

export type FormStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'invalid' | 'stale' | 'failed';

/** Lý do không lưu được; `FormNotice` chọn biến thể theo đây (CMP-84). */
export type FailReason = 'network' | 'server' | 'session' | 'not_found';

/**
 * Lỗi của một thao tác khác trên cùng form (vd. Xoá, CMP-69): một thông báo riêng ở đầu vùng thông báo
 * của form, nhận focus; không đổi trạng thái lưu (bản đang sửa vẫn lưu được) và không thay thông báo
 * của lần lưu (vd. ConflictNotice sau 409 vẫn giữ Tải lại, Sao chép).
 */
export type ActionError = {
  /** Tiêu đề do màn hình đặt, vd. "Chưa xoá được". */
  title: string;
  message: string;
  requestId: string | null;
  /** Hết phiên: kèm link đăng nhập lại ở tab mới. */
  session: boolean;
  /** Tăng sau mỗi lỗi thao tác: thông báo mới gắn lại và lấy focus (tách khỏi `seq` của lần lưu). */
  seq: number;
};

export type FormState<T = unknown> = {
  status: FormStatus;
  /** Giá trị đang sửa. */
  value: T;
  /** Giá trị đã lưu gần nhất (từ props server hoặc kết quả POST/PUT); so với `value` để biết đã sửa. */
  baseline: T;
  /** Lỗi theo trường (server hoặc kiểm tra phía trình duyệt); giữ tới lần lưu sau. */
  errors: FieldError[];
  /** Lỗi không gắn trường (vd. 413, 415, 409 LAST_ACTIVE_BLESSING): một thông báo chung. */
  message: string | null;
  failure: { reason: FailReason; requestId: string | null } | null;
  actionError: ActionError | null;
  /** Bản đang sửa lúc nhận 409 STALE_WRITE, hiện ở ô chỉ đọc để sao chép. */
  draftSnapshot: T | null;
  canSave: boolean;
  /** Mốc (ms) lưu thành công gần nhất, cho "Đã lưu lúc HH:MM". */
  savedAt: number | null;
  /** Tăng sau mỗi kết quả lưu: thông báo mới (kể cả cùng loại) được gắn lại và lấy lại focus. */
  seq: number;
};

export type FormAction<T = unknown> =
  /** Nạp giá trị từ props server (`savedAt` không có) hoặc từ kết quả POST/PUT (`savedAt` = lúc lưu). */
  | { type: 'hydrate'; value: T; savedAt?: number }
  | { type: 'edit'; value: T }
  | { type: 'save' }
  | { type: 'invalid'; errors: FieldError[]; message?: string | null }
  | { type: 'stale' }
  | { type: 'failed'; reason: FailReason; requestId: string | null }
  | { type: 'actionFailed'; title: string; result: ApiFailure };

export function initialFormState<T>(value: T): FormState<T> {
  return {
    status: 'idle',
    value,
    baseline: value,
    errors: [],
    message: null,
    failure: null,
    actionError: null,
    draftSnapshot: null,
    canSave: false,
    savedAt: null,
    seq: 0,
  };
}

/** So sánh sâu cho dữ liệu JSON (object, mảng, giá trị đơn); thứ tự khoá không quan trọng. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k) =>
      Object.hasOwn(b, k) &&
      sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
  );
}

export function formReducer<T>(state: FormState<T>, action: FormAction<T>): FormState<T> {
  switch (action.type) {
    case 'hydrate':
      return {
        ...initialFormState(action.value),
        status: action.savedAt === undefined ? 'idle' : 'saved',
        savedAt: action.savedAt ?? state.savedAt,
        seq: state.seq + (action.savedAt === undefined ? 0 : 1),
      };
    case 'edit': {
      // Đang lưu: fieldset khoá. Sau 409 hoặc 404: chỉ tải lại trang mới lưu được.
      if (state.status === 'saving') return state;
      if (state.status === 'stale' || state.failure?.reason === 'not_found') {
        return { ...state, value: action.value };
      }
      // Lỗi cũ giữ tới lần lưu sau (DS-84); sửa trở về đúng bản đã lưu thì không còn gì để báo.
      if (sameValue(action.value, state.baseline)) {
        return {
          ...state,
          value: action.value,
          status: 'idle',
          canSave: false,
          errors: [],
          message: null,
          failure: null,
          actionError: null,
        };
      }
      return { ...state, value: action.value, status: 'dirty', canSave: true };
    }
    case 'save': {
      const retry = state.status === 'failed' && state.canSave;
      if (state.status !== 'dirty' && !retry) return state;
      return {
        ...state,
        status: 'saving',
        errors: [],
        message: null,
        failure: null,
        actionError: null,
        canSave: false,
      };
    }
    case 'invalid':
      return {
        ...state,
        status: 'invalid',
        errors: action.errors,
        message: action.message ?? null,
        failure: null,
        actionError: null,
        canSave: false,
        seq: state.seq + 1,
      };
    case 'stale':
      return {
        ...state,
        status: 'stale',
        draftSnapshot: state.value,
        failure: null,
        actionError: null,
        canSave: false,
        seq: state.seq + 1,
      };
    case 'failed':
      return {
        ...state,
        status: 'failed',
        failure: { reason: action.reason, requestId: action.requestId },
        actionError: null,
        canSave: action.reason !== 'not_found',
        seq: state.seq + 1,
      };
    case 'actionFailed':
      // Không tăng `seq`: thông báo của lần lưu (vd. ConflictNotice) giữ nguyên, không lấy lại focus.
      return {
        ...state,
        actionError: {
          ...actionErrorOf(action.title, action.result),
          seq: (state.actionError?.seq ?? 0) + 1,
        },
      };
  }
}

/** Câu lỗi của thao tác khác (xoá…): mất mạng, máy chủ, hết phiên có câu riêng; còn lại theo mã. */
export function actionErrorOf(title: string, result: ApiFailure): Omit<ActionError, 'seq'> {
  const body = result.error?.error;
  const base = { title, requestId: result.requestId, session: false };
  switch (result.kind) {
    case 'network':
      return { ...base, message: ta('form.action.network') };
    case 'server':
      return { ...base, message: ta('form.action.server') };
    case 'auth':
      return { ...base, message: ta('form.action.session'), session: true };
    default:
      return { ...base, message: body ? te(body.code) : te('INTERNAL_ERROR') };
  }
}

/** Kết quả lỗi của `adminFetch` khi lưu → action của form. */
export function actionForFailure(result: ApiFailure): FormAction<never> {
  const body = result.error?.error;
  const general = () => (body ? te(body.code) : te('INTERNAL_ERROR'));
  switch (result.kind) {
    case 'validation':
      return body?.fields?.length
        ? { type: 'invalid', errors: body.fields, message: null }
        : { type: 'invalid', errors: [], message: general() };
    case 'stale':
      return { type: 'stale' };
    // 409 khác (vd. LAST_ACTIVE_BLESSING) và 403 khi lưu: một thông báo chung theo mã.
    case 'conflict':
    case 'forbidden':
      return { type: 'invalid', errors: [], message: general() };
    case 'auth':
      return { type: 'failed', reason: 'session', requestId: result.requestId };
    case 'not_found':
    case 'network':
    case 'server':
      return { type: 'failed', reason: result.kind, requestId: result.requestId };
  }
}

/** Câu lỗi của đúng trường `path` (dạng chấm, vd. `short_bio.vi`, `specialties.vi.2`). */
export function fieldErrorFor(errors: readonly FieldError[], path: string): string | undefined {
  return errors.find((e) => e.path === path)?.message;
}

/** Id nút Lưu của EntityForm (mỗi trang một form): đích trả focus sau khi lưu. */
export const SAVE_BUTTON_ID = 'form-save';

/** Id phần tử của trường `path`: ô nhập và link trong tóm tắt lỗi dùng chung. */
export function fieldId(path: string): string {
  return `f-${path.replace(/\./g, '-')}`;
}

/**
 * `path` rồi các path cha, gần nhất trước: `specialties.vi.2` → `specialties.vi.2`, `specialties.vi`,
 * `specialties`. Lỗi của một dòng tìm được nhãn và ô của trường cha đã khai báo.
 */
export function pathAncestors(path: string): string[] {
  const parts = path.split('.');
  return parts.map((_, i) => parts.slice(0, parts.length - i).join('.'));
}

type Depth = [never, 0, 1, 2, 3, 4, 5];

/**
 * Mọi path dạng chấm của `T` (vd. `name.vi`, `specialties.vi.2`); phần tử mảng là số. Đủ cho dữ liệu
 * form (object, mảng, giá trị đơn, `null`); sâu tối đa 6 bậc.
 */
export type Path<T, D extends number = 6> = [D] extends [never]
  ? never
  : NonNullable<T> extends readonly (infer U)[]
    ? `${number}` | `${number}.${Path<U, Depth[D]>}`
    : NonNullable<T> extends object
      ? {
          [K in keyof NonNullable<T> & string]:
            | K
            | (Path<NonNullable<T>[K], Depth[D]> extends infer R extends string
                ? [R] extends [never]
                  ? never
                  : `${K}.${R}`
                : never);
        }[keyof NonNullable<T> & string]
      : never;

/** Kiểu giá trị ở `path` của `T`. */
export type PathValue<T, P extends string> = P extends `${infer K}.${infer Rest}`
  ? PathValue<Step<T, K>, Rest>
  : Step<T, P>;

type Step<T, K extends string> =
  NonNullable<T> extends readonly (infer U)[]
    ? K extends `${number}`
      ? U
      : never
    : K extends keyof NonNullable<T>
      ? NonNullable<T>[K]
      : never;

/** Đọc giá trị theo path dạng chấm; thiếu ở bước nào thì `undefined`. */
export function getAt(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      source,
    );
}

/** Bản mới của `source` với giá trị ở `path` thay bằng `value`; nhánh khác giữ nguyên tham chiếu. */
export function setAt<T>(source: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  if (head === undefined) return source;
  const node = (typeof source === 'object' && source !== null ? source : {}) as Record<
    string,
    unknown
  >;
  const next = rest.length === 0 ? value : setAt(node[head], rest.join('.'), value);
  if (Array.isArray(node)) {
    const copy = [...node];
    copy[Number(head)] = next;
    return copy as T;
  }
  return { ...node, [head]: next } as T;
}

/**
 * Một trường của form: nhãn cho tóm tắt lỗi; `copy` = trường chữ được sao chép khi 409; `format`:
 * cách hiện giá trị trong danh sách sao chép (vd. giá "120.000đ" như ô giá).
 */
export type FieldMeta = {
  path: string;
  label: string;
  copy?: boolean;
  format?: (value: unknown) => string;
};

function asText(value: unknown): string | null {
  if (typeof value === 'string') return value;
  // Ô số (giá, số câu hỏi): `NaN` là chữ chưa hợp lệ trong ô, không có gì để sao chép.
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null;
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value.join('\n');
  return null;
}

/** Trường chữ (`copy`) đã đổi so với bản đã lưu: nội dung ô chỉ đọc "Phần bạn đã sửa" (DS-137). */
export function changedTexts<T>(
  draft: T,
  baseline: T,
  fields: readonly FieldMeta[],
): { label: string; text: string }[] {
  return fields.flatMap((field) => {
    if (!field.copy) return [];
    const value = getAt(draft, field.path);
    const text = asText(value);
    if (text === null || text.trim() === '') return [];
    return sameValue(value, getAt(baseline, field.path))
      ? []
      : [{ label: field.label, text: field.format ? field.format(value) : text }];
  });
}

export type SaveTone = '' | 'dirty' | 'ok' | 'error';

const FAILED_STATUS = {
  network: 'form.status.network',
  server: 'form.status.server',
  session: 'form.status.session',
  not_found: 'form.status.notFound',
} as const;

/** Chữ và màu của dòng trạng thái trên thanh lưu (CMP-67). */
export function saveBarView(state: FormState<unknown>): { tone: SaveTone; text: string } {
  switch (state.status) {
    case 'idle':
      return { tone: '', text: ta('form.status.idle') };
    case 'dirty':
      return { tone: 'dirty', text: ta('form.status.dirty') };
    case 'saving':
      return { tone: '', text: ta('form.status.saving') };
    case 'saved':
      return {
        tone: 'ok',
        text: ta('form.status.saved', { time: vnTimeDisplay(new Date(state.savedAt ?? 0)) }),
      };
    case 'invalid':
      return {
        tone: 'error',
        text: state.errors.length
          ? ta('form.status.invalid', { n: state.errors.length })
          : ta('form.status.invalidGeneral'),
      };
    case 'stale':
      return { tone: 'error', text: ta('form.status.stale') };
    case 'failed':
      return { tone: 'error', text: ta(FAILED_STATUS[state.failure?.reason ?? 'server']) };
  }
}

/** Còn thay đổi chưa lưu (kể cả đang lưu, lỗi, đụng độ): trình duyệt cảnh báo khi rời trang. */
export function blocksUnload(state: FormState<unknown>): boolean {
  if (state.status === 'stale' || state.status === 'saving') return true;
  return !sameValue(state.value, state.baseline);
}

/**
 * "Tải lại bản mới nhất" / "Tải lại danh sách" (D-19): không có API GET từng bản ghi, nên tắt chặn
 * `beforeunload` rồi tải lại trang; trang render phía server với bản mới nhất.
 */
export function reloadLatest(deps: { disableUnloadGuard: () => void; reload: () => void }): void {
  deps.disableUnloadGuard();
  deps.reload();
}
