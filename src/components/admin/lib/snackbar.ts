// Snackbar quản trị (CMP-83): thông báo ngắn cho thao tác phụ (đã gỡ ảnh, đã sao chép, đã lưu thứ
// tự…). Mọi island gọi `showSnackbar`; Snackbar do AdminLayout gắn một lần nghe sự kiện và hiện
// 4,2 giây, tin mới thay tin cũ. Lỗi cần người dùng làm gì (sửa trường, đăng nhập lại, tải lại) không
// đi qua đây mà qua FormNotice hoặc dòng lỗi tại chỗ. Ngoại lệ duy nhất (T5.9): lỗi tạm thời khi tải
// file (mất mạng, lỗi máy chủ kèm mã `X-Request-Id`) báo bằng Snackbar, dòng của file vẫn giữ nút
// Thử lại hoặc file cũ (`lib/upload.ts`, `uploadNotice`).

export const SNACKBAR_EVENT = 'admin:snackbar';
export const SNACKBAR_MS = 4200;

export type SnackbarDetail = { message: string };

/** Hiện một tin trên Snackbar của trang. */
export function showSnackbar(message: string): void {
  document.dispatchEvent(new CustomEvent<SnackbarDetail>(SNACKBAR_EVENT, { detail: { message } }));
}

/**
 * `hideAt`: mốc (ms) tin đang hiện hết hạn; tin mới đẩy mốc này đi. `seq` tăng mỗi lần hiện, kể cả
 * cùng một chữ: Snackbar dùng làm `key` để vùng status đọc lại tin.
 */
export type SnackbarState = { message: string; visible: boolean; hideAt: number; seq: number };

export type SnackbarAction =
  { type: 'show'; message: string; now: number } | { type: 'tick'; now: number };

export const HIDDEN_SNACKBAR: SnackbarState = { message: '', visible: false, hideAt: 0, seq: 0 };

export function snackbarReducer(state: SnackbarState, action: SnackbarAction): SnackbarState {
  switch (action.type) {
    case 'show':
      return {
        message: action.message,
        visible: true,
        hideAt: action.now + SNACKBAR_MS,
        seq: state.seq + 1,
      };
    case 'tick':
      // Hẹn giờ của tin cũ hết trước mốc của tin mới thì không ẩn tin mới.
      return state.visible && action.now >= state.hideAt ? { ...state, visible: false } : state;
  }
}
