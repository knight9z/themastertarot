// Snackbar (CMP-83): AdminLayout gắn đúng một lần. Nghe `admin:snackbar` (showSnackbar), hiện tin
// 4,2 giây, tin mới thay tin cũ. `role="status"` để trình đọc màn hình đọc tin; không chứa link.
// Mỗi lần hiện là một phần tử mới (`key = seq`) nên cùng một chữ vẫn được đọc lại. Vùng status luôn
// nằm trong cây trợ năng; khi ẩn, CSS chỉ đặt `visibility: hidden` cho span con (sau hiệu ứng mờ)
// nên chữ cũ ra khỏi cây trợ năng.
import { useEffect, useReducer } from 'preact/hooks';
import {
  HIDDEN_SNACKBAR,
  SNACKBAR_EVENT,
  SNACKBAR_MS,
  snackbarReducer,
  type SnackbarDetail,
} from './lib/snackbar';

export default function Snackbar() {
  const [state, dispatch] = useReducer(snackbarReducer, HIDDEN_SNACKBAR);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onShow = (e: Event) => {
      const { message } = (e as CustomEvent<SnackbarDetail>).detail;
      const shownAt = Date.now();
      dispatch({ type: 'show', message, now: shownAt });
      // Mốc của hẹn giờ là mốc logic (lúc hiện + 4,2 giây), không đọc lại đồng hồ: hẹn giờ chạy
      // sớm vài ms cũng không để tin treo mãi.
      const timer = setTimeout(() => {
        timers.delete(timer);
        dispatch({ type: 'tick', now: shownAt + SNACKBAR_MS });
      }, SNACKBAR_MS);
      timers.add(timer);
    };
    document.addEventListener(SNACKBAR_EVENT, onShow);
    return () => {
      document.removeEventListener(SNACKBAR_EVENT, onShow);
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  return (
    <div class={state.visible ? 'toast is-on' : 'toast'} role="status" aria-live="polite">
      {state.seq > 0 && <span key={state.seq}>{state.message}</span>}
    </div>
  );
}
