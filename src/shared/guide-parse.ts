// Quy ước Markdown D-07 (component-library.md CMP-38, CMP-44): tách dòng số lá của hướng dẫn
// Tarot và các bước đăng ký. Parser chịu được cách viết nguyên văn của dữ liệu khởi tạo (F17),
// không đòi người nhập nội dung viết theo khuôn riêng. Hàm thuần, chạy ở cả trình duyệt.

export type TopicCount = { topic: string; count: number };

// Không dùng `\b`: với cờ `u`, `\b` vẫn chỉ hiểu chữ ASCII nên sai ở "số".
const TOPIC_COUNT_LINE = /^\s*(?:[-*]|\d+\.)\s+(.+?):\s*(\d+)\s*số(?=\s|$).*$/u;
// Quy tắc "không chọn trùng số" viết thành một dòng (vd. "Lưu ý: không chọn hai con số trùng nhau…").
const REPEAT_RULE_LINE = /^\s*(?:lưu ý\s*:\s*)?không\s+(?:được\s+)?chọn[^\n]*trùng/iu;
const STEP_ITEM = /^\s*(?:\d+\.|-)\s+(.*)$/u;
const STEP_PREFIX = /^Bước\s*\d+\s*:\s*/iu;

const lines = (markdown: string): string[] => markdown.split(/\r?\n/);

/** Ghép lại các dòng còn lại: bỏ dòng trống thừa ở chỗ đã tách, bỏ khoảng trắng đầu cuối. */
const joinRest = (rest: string[]): string =>
  rest
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * Mỗi dòng mục danh sách (`-`, `*`, `N.`) dạng `{chủ đề}: N số` (cho phép chữ sau `số`) thành
 * một dòng đếm; các dòng khác giữ nguyên trong `rest` để hiện thành chữ thường.
 */
export function parseTopicCounts(markdown: string): { counts: TopicCount[]; rest: string } {
  const counts: TopicCount[] = [];
  const rest: string[] = [];
  for (const line of lines(markdown)) {
    const match = TOPIC_COUNT_LINE.exec(line);
    if (match) counts.push({ topic: match[1].trim(), count: Number(match[2]) });
    else rest.push(line);
  }
  return { counts, rest: joinRest(rest) };
}

/**
 * Bỏ dòng quy tắc không chọn trùng số khỏi Cách 2 của Tarot khi đã tách được dòng số lá: quy tắc
 * này do RuleNote của TopicCountList hiện (CMP-44, BR-05), để trang không nói hai lần. Dòng khác
 * giữ nguyên.
 */
export function dropRepeatRule(markdown: string): string {
  return joinRest(lines(markdown).filter((line) => !REPEAT_RULE_LINE.test(line)));
}

/**
 * Danh sách (`1.` hoặc `-`) ở đầu nội dung thành các bước, bỏ tiền tố `Bước N:`; phần sau danh
 * sách vào `after`. Không mở đầu bằng danh sách thì trả `null`: trang hiện cả khối như văn xuôi,
 * không mất chữ nào.
 */
export function parseSteps(markdown: string): { steps: string[]; after: string } | null {
  const all = lines(markdown);
  let i = 0;
  while (i < all.length && all[i].trim() === '') i++;

  const items: string[][] = [];
  for (; i < all.length; i++) {
    const line = all[i];
    const item = STEP_ITEM.exec(line);
    if (item) {
      items.push([item[1].replace(STEP_PREFIX, '').trim()]);
    } else if (line.trim() === '') {
      // Dòng trống: danh sách còn tiếp nếu dòng có chữ kế tiếp là một mục mới.
      let next = i + 1;
      while (next < all.length && all[next].trim() === '') next++;
      if (next >= all.length || !STEP_ITEM.test(all[next])) break;
    } else if (items.length > 0) {
      items[items.length - 1].push(line.trim()); // dòng nối tiếp của mục
    } else {
      break;
    }
  }

  const steps = items.map((parts) => parts.join('\n').trim()).filter((step) => step !== '');
  if (steps.length === 0) return null;
  return { steps, after: joinRest(all.slice(i)) };
}
