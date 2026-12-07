// Thêm nhiều thông điệp một lúc (CMP-78, PG-20): không có API riêng, giao diện gọi `POST` lần lượt
// (api-specification.md mục 6.8). Thuần: tách đoạn và chạy tuần tự, không chạm DOM hay mạng.
import { LIMITS } from '../../../shared/limits';

/**
 * Tách ô dán thành các thông điệp: ngăn bằng dòng trống (dòng chỉ có khoảng trắng cũng là dòng
 * trống), bỏ khoảng trắng hai đầu mỗi đoạn, bỏ đoạn rỗng; xuống dòng trong một đoạn được giữ.
 * `tooLong`: số thứ tự (từ 1) các đoạn quá LIMITS.blessing ký tự (VAL-17), đếm như server (sau khi
 * bỏ khoảng trắng hai đầu, theo `length`).
 */
export function splitBlessings(text: string): { items: string[]; tooLong: number[] } {
  const items = text
    .replace(/\r\n?/g, '\n')
    .split(/\n[^\S\n]*\n/)
    .map((part) => part.trim())
    .filter((part) => part !== '');
  const tooLong = items.flatMap((item, i) => (item.length > LIMITS.blessing ? [i + 1] : []));
  return { items, tooLong };
}

/** Ghép các thông điệp lại thành nội dung ô (cách nhau một dòng trống). */
export const joinBlessings = (items: readonly string[]): string => items.join('\n\n');

/**
 * Gửi từng thông điệp theo thứ tự (`post` trả `true` khi đã thêm). Dừng ở lỗi đầu tiên (kể cả `post`
 * ném lỗi) và trả phần chưa thêm, để thử lại không thêm lặp các mục đã thêm. `onProgress(done, total)`
 * chạy sau mỗi mục thêm được.
 */
export async function runBulkAdd(
  items: readonly string[],
  post: (text: string) => Promise<boolean>,
  onProgress: (done: number, total: number) => void,
): Promise<{ added: number; remaining: string[] }> {
  let added = 0;
  for (const text of items) {
    let ok: boolean;
    try {
      ok = await post(text);
    } catch {
      ok = false;
    }
    if (!ok) break;
    added += 1;
    onProgress(added, items.length);
  }
  return { added, remaining: items.slice(added) };
}
