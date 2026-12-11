// Quy ước Markdown D-07 (component-library.md CMP-38, CMP-44): tách dòng số lá của hướng dẫn
// Tarot và các bước đăng ký. Parser chịu được cách viết nguyên văn của dữ liệu khởi tạo (F17),
// không đòi người nhập nội dung viết theo khuôn riêng. Hàm thuần, chạy ở cả trình duyệt.

export type TopicCount = { topic: string; count: number };

// Không dùng `\b`: với cờ `u`, `\b` vẫn chỉ hiểu chữ ASCII nên sai ở "số".
// Sau "số": khoảng trắng, dấu câu hoặc hết dòng ("5 số." vẫn là dòng đếm, "4 sốt" thì không).
const TOPIC_COUNT_LINE = /^\s*(?:[-*]|\d+\.)\s+(.+?):\s*(\d+)\s*số(?=[\s.,;:!?)]|$).*$/u;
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
 * Mỗi dòng mục danh sách (`-`, `*`, `N.`) dạng `{chủ đề}: N số` (cho phép chữ hoặc dấu câu sau `số`)
 * thành một dòng đếm; các dòng khác giữ nguyên để hiện thành chữ thường, theo đúng chỗ admin viết:
 * trước dòng đếm đầu tiên vào `before`, sau đó vào `after` (vd. câu "Lưu ý" dưới danh sách).
 */
export function parseTopicCounts(markdown: string): {
  counts: TopicCount[];
  before: string;
  after: string;
} {
  const counts: TopicCount[] = [];
  const before: string[] = [];
  const after: string[] = [];
  for (const line of lines(markdown)) {
    const match = TOPIC_COUNT_LINE.exec(line);
    if (match) counts.push({ topic: match[1].trim(), count: Number(match[2]) });
    else (counts.length === 0 ? before : after).push(line);
  }
  return { counts, before: joinRest(before), after: joinRest(after) };
}

// Trong một câu: "không", tối đa một từ ("được", "nên"), "chọn", rồi "trùng" (không phải "trùng
// hợp"). So trên chữ đã bỏ dấu và viết thường nên chịu được "Không được chọn", "KHÔNG CHỌN", chữ
// đậm, mục danh sách.
const REPEAT_RULE = /\bkhong\s+(?:[^\s.!?]+\s+)?chon\b[^.!?]*?\btrung\b(?!\s+hop\b)/;

// Ranh giới khối không có dấu câu: hết đoạn, hết mục danh sách, tiêu đề, `<br>` (HTML đã render)
// và mọi lần xuống dòng (Markdown): markdown-it chạy `breaks: true`, nên một lần xuống dòng trong
// đoạn hiện thành dòng riêng trên website. Câu quy tắc bị ngắt dòng giữa chừng thì nhận sót (quy
// tắc hiện hai lần), là hướng an toàn.
const BLOCK_BOUNDARY = /<\/?(?:p|li|ul|ol|h[1-6]|blockquote|div)\b[^>]*>|<br\s*\/?>|\n/gi;

/** Bỏ thẻ HTML, bỏ dấu tiếng Việt, viết thường; ranh giới câu và khối thành dấu chấm. */
function plain(text: string): string {
  return text
    .replace(BLOCK_BOUNDARY, '. ')
    .replace(/<[^>]*>/g, ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

/**
 * Chữ (Markdown hoặc HTML đã render) có câu quy tắc không chọn trùng số hay chưa. TopicCountList
 * chỉ thêm RuleNote khi chữ Cách 2 chưa nói quy tắc này (CMP-44, BR-05): chữ của admin luôn giữ
 * nguyên (D-07). Mẫu nhận hẹp (một câu, "không" cách "chọn" tối đa một từ) để nhận nhầm thật hiếm:
 * nhận sót thì quy tắc hiện hai lần; nhận nhầm thì RuleNote không hiện dù chữ không nói quy tắc.
 */
export function hasRepeatRule(text: string): boolean {
  return REPEAT_RULE.test(plain(text));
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
