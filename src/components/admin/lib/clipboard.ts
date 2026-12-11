/**
 * Chép chữ vào clipboard. Không có Clipboard API (trang không an toàn, vài trình duyệt trong app)
 * hoặc trình duyệt từ chối thì trả `false`, không ném lỗi: người gọi báo để người dùng chép tay.
 */
export async function copyText(text: string): Promise<boolean> {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
  if (typeof clipboard?.writeText !== 'function') return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
