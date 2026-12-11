// Dời focus trong island quản trị, hai trường hợp (dùng lại cho các màn hình sau):
//
// - Sau thao tác người dùng bấm (Huỷ, Gỡ, Đưa lên/xuống, Thử lại…): focus thẳng nút đích, không cần
//   kiểm, vì nút người dùng vừa bấm thường biến mất hoặc đổi chỗ.
// - Sau việc tự xảy ra (tải file xong hoặc lỗi, request trả về): chỉ dời khi `mayRestoreFocus(root)`.
//   Gần với quy tắc của `use-entity-form` (chỉ dời khi không có gì giữ focus), thêm hai trường hợp:
//   phần tử đang giữ focus vừa bị gỡ khỏi trang (trình duyệt có thể chưa trả về `body`) hoặc vừa bị
//   tắt (Chrome giữ `activeElement` ở nút `:disabled`, vd. "Thêm ảnh" khi đủ 20 ảnh), và focus ở chính
//   `root` (khối nhận focus thay khi nút đích tắt). Focus ở một phần tử con còn bấm được của `root`
//   (vd. nút "Đưa xuống" của một hàng) hay ở ô khác trên trang thì để yên: người dùng đang làm việc ở đó.

/** Được dời focus sau một việc tự xảy ra trong khối `root` (xem đầu file). */
export function mayRestoreFocus(root: Element | null): boolean {
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) return true;
  return active === root || active.matches(':disabled');
}
