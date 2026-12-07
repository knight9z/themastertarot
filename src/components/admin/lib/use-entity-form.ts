// Hook của mọi form sửa một bản ghi (T5.8, CMP-56): giữ FormState, kiểm tra bằng schema zod trước khi
// gửi, gọi `save`, chặn rời trang khi còn thay đổi chưa lưu, "Tải lại bản mới nhất" (D-19).
// Màn hình truyền `save` (thường là `adminFetch('PUT', …)` rồi đổi bản ghi trả về thành giá trị form).
import { useEffect, useReducer, useRef } from 'preact/hooks';
import type { ZodType } from 'zod';
import { fieldErrorsFromZod } from '../../../shared/field-errors';
import type { ApiResult } from './api';
import {
  actionForFailure,
  blocksUnload,
  fieldErrorFor,
  formReducer,
  initialFormState,
  reloadLatest,
  setAt,
  type FormAction,
  type FormState,
} from './form-state';

export type EntityFormApi<T> = {
  state: FormState<T>;
  /** Đổi một trường theo path dạng chấm (vd. `short_bio.vi`). */
  set: (path: string, value: unknown) => void;
  /** Đổi giá trị bằng hàm (nhiều trường một lúc, danh sách). */
  update: (fn: (value: T) => T) => void;
  /** Lỗi của đúng trường `path`, để truyền vào prop `error` của ô. */
  fieldError: (path: string) => string | undefined;
  /** Bấm Lưu: bỏ qua khi Lưu đang tắt (chưa sửa, đang lưu, sau 409). */
  submit: () => Promise<void>;
  /** "Tải lại bản mới nhất": tắt chặn rời trang rồi tải lại trang. */
  reloadLatest: () => void;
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

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (unloadGuardOff.current || !blocksUnload(current.current)) return;
      e.preventDefault();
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
      const parsed = optsRef.current.schema.safeParse(value);
      if (!parsed.success) {
        dispatch({ type: 'invalid', errors: fieldErrorsFromZod(parsed.error) });
        return;
      }
      inFlight.current = true;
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
  };
}
