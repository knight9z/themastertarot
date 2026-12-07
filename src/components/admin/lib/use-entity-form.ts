// Hook của mọi form sửa một bản ghi (T5.8, CMP-56): giữ FormState, kiểm tra bằng schema zod trước khi
// gửi, gọi `save`, chặn rời trang khi còn thay đổi chưa lưu, "Tải lại bản mới nhất" (D-19). Thao tác
// khác trên form (Xoá, CMP-69) báo lỗi qua `fail` và rời trang qua `leave`.
// Màn hình truyền `save` (thường là `adminFetch('PUT', …)` rồi đổi bản ghi trả về thành giá trị form).
import { useEffect, useReducer, useRef } from 'preact/hooks';
import type { ZodType } from 'zod';
import { fieldErrorsFromZod } from '../../../shared/field-errors';
import type { ApiFailure, ApiResult } from './api';
import {
  actionForFailure,
  blocksUnload,
  fieldErrorFor,
  formReducer,
  initialFormState,
  reloadLatest,
  SAVE_BUTTON_ID,
  setAt,
  type FormAction,
  type FormState,
  type Path,
  type PathValue,
} from './form-state';

export type EntityFormApi<T> = {
  state: FormState<T>;
  /** Đổi một trường theo path dạng chấm (vd. `short_bio.vi`); kiểu giá trị theo path. */
  set: <P extends Path<T>>(path: P, value: PathValue<T, P>) => void;
  /** Đổi giá trị bằng hàm (nhiều trường một lúc, danh sách). */
  update: (fn: (value: T) => T) => void;
  /** Lỗi của đúng trường `path`, để truyền vào prop `error` của ô. */
  fieldError: (path: string) => string | undefined;
  /** Bấm Lưu: bỏ qua khi Lưu đang tắt (chưa sửa, đang lưu, sau 409). */
  submit: () => Promise<void>;
  /** "Tải lại bản mới nhất": tắt chặn rời trang rồi tải lại trang. */
  reloadLatest: () => void;
  /**
   * Thao tác khác (vd. DELETE) lỗi: thông báo `title` + câu theo lỗi ở vùng thông báo của form, nhận
   * focus; trạng thái lưu và bản đang sửa giữ nguyên.
   */
  fail: (title: string, result: ApiFailure) => void;
  /** Rời trang sau thao tác thành công (vd. xoá xong → danh sách): tắt chặn rời trang rồi chuyển. */
  leave: (href: string) => void;
};

export function useEntityForm<T>(opts: {
  initial: T;
  schema: ZodType;
  save: (value: T) => Promise<ApiResult<T>>;
}): EntityFormApi<T> {
  const [state, dispatch] = useReducer<FormState<T>, FormAction<T>, T>(
    formReducer,
    opts.initial,
    initialFormState,
  );
  // Giá trị mới nhất kể cả khi chưa render lại (hai lần sửa liên tiếp trong một lượt).
  const latest = useRef(state.value);
  latest.current = state.value;
  const current = useRef(state);
  current.current = state;
  const inFlight = useRef(false);
  const unloadGuardOff = useRef(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  // Phần tử giữ focus lúc bấm Lưu; `pending` = chờ lưu xong để trả focus.
  const focusBack = useRef<{ el: Element | null; pending: boolean }>({ el: null, pending: false });

  // Lưu xong (thông báo thành công không lấy focus, DS-114): nếu focus đã rơi về `<body>` (ô nằm
  // trong `fieldset#form-body` bị tắt lúc lưu, hoặc trình duyệt không focus nút khi bấm như iOS) thì
  // trả về phần tử cũ nếu còn trong trang, không thì về nút Lưu. Chạy sau khi render (fieldset đã bật).
  useEffect(() => {
    const back = focusBack.current;
    if (!back.pending || state.status === 'saving') return;
    back.pending = false;
    if (state.status !== 'saved') return;
    // Không có gì giữ focus: trình duyệt cho activeElement là body (đôi khi null).
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const target =
      back.el && back.el !== document.body && back.el.isConnected
        ? back.el
        : document.getElementById(SAVE_BUTTON_ID);
    (target as HTMLElement | null)?.focus({ preventScroll: true });
  }, [state]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (unloadGuardOff.current || !blocksUnload(current.current)) return;
      e.preventDefault();
      // Trình duyệt cũ (Safari trước 17, Chrome trước 119) chỉ hỏi khi có returnValue.
      // (Thuộc tính đã cũ trong kiểu DOM nên gán qua kiểu rộng hơn.)
      (e as unknown as { returnValue: string }).returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const edit = (value: T) => {
    latest.current = value;
    dispatch({ type: 'edit', value });
  };

  return {
    state,
    set: (path, value) => edit(setAt(latest.current, path, value)),
    update: (fn) => edit(fn(latest.current)),
    fieldError: (path) => fieldErrorFor(state.errors, path),
    submit: async () => {
      const s = current.current;
      if (!s.canSave || inFlight.current) return;
      const value = latest.current;
      // `reportInput`: issue giữ giá trị đã nhập nên `NaN` ("99k") báo "Định dạng chưa đúng" như
      // server (src/server/lib/http.ts), không phải "Không được để trống".
      const parsed = optsRef.current.schema.safeParse(value, { reportInput: true });
      if (!parsed.success) {
        dispatch({ type: 'invalid', errors: fieldErrorsFromZod(parsed.error) });
        return;
      }
      inFlight.current = true;
      // body (Safari không focus nút khi bấm, iOS chạm) và null đều là "không có phần tử để trả về".
      const active = document.activeElement;
      focusBack.current = { el: active && active !== document.body ? active : null, pending: true };
      dispatch({ type: 'save' });
      let result: ApiResult<T>;
      try {
        result = await optsRef.current.save(value);
      } catch {
        // `adminFetch` không ném lỗi; lỗi bất ngờ của màn hình vẫn không được để form treo ở "Đang lưu".
        result = { ok: false, kind: 'server', error: null, requestId: null };
      } finally {
        inFlight.current = false;
      }
      dispatch(
        result.ok
          ? { type: 'hydrate', value: result.data, savedAt: Date.now() }
          : actionForFailure(result),
      );
    },
    reloadLatest: () =>
      reloadLatest({
        disableUnloadGuard: () => {
          unloadGuardOff.current = true;
        },
        reload: () => location.reload(),
      }),
    fail: (title, result) => dispatch({ type: 'actionFailed', title, result }),
    leave: (href) => {
      unloadGuardOff.current = true;
      location.assign(href);
    },
  };
}
