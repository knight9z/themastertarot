// Quy tắc dời focus sau một việc không do người dùng bấm (vd. tải file xong): như `use-entity-form`,
// chỉ dời khi focus sắp mất hoặc vẫn ở trong chính khối đó; người dùng đang gõ ở ô khác thì để yên.

/**
 * `true` khi được dời focus: không có gì giữ focus (`body` hoặc `null`), phần tử đang giữ focus vừa
 * bị gỡ khỏi trang (vd. nút Huỷ của lần tải vừa xong), hoặc focus đang ở trong `root`.
 */
export function mayMoveFocus(root: Element | null): boolean {
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) return true;
  return root?.contains(active) ?? false;
}
