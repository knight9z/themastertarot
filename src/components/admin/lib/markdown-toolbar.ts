// Thanh công cụ của ô Markdown (CMP-64): chèn cú pháp quanh vùng chọn để người không biết Markdown
// vẫn in đậm, làm danh sách, chèn link được. Thuần: nhận chữ và vùng chọn, trả chữ mới và vùng chọn
// mới; MarkdownEditor đặt lại vùng chọn trong ô sau khi render.
import { ta } from '../../../i18n/t';

export type ToolbarCommand = 'bold' | 'italic' | 'list' | 'link' | 'heading';

export type TextEdit = { text: string; selStart: number; selEnd: number };

const HEADING = '## ';
const BULLET = '- ';
const LINK_URL = 'https://';

function lineStart(text: string, pos: number): number {
  // `lastIndexOf` với vị trí âm vẫn xét ký tự 0: chữ bắt đầu bằng xuống dòng sẽ nhảy sai dòng.
  return pos <= 0 ? 0 : text.lastIndexOf('\n', pos - 1) + 1;
}

function replace(text: string, from: number, to: number, insert: string): string {
  return text.slice(0, from) + insert + text.slice(to);
}

/**
 * Áp lệnh `cmd` lên vùng chọn `[selStart, selEnd)` của `text`.
 * - `bold`, `italic`: bọc vùng chọn (bỏ khoảng trắng hai đầu ra ngoài) bằng `**`, `*`; không chọn chữ
 *   thì chèn chữ mẫu và chọn nó để gõ đè.
 * - `link`: `[chữ](https://)`; đã chọn chữ thì chọn `https://` để dán link, chưa thì chọn chữ mẫu.
 * - `heading`: thêm `## ` ở đầu dòng có con trỏ; dòng đã là tiêu đề thì bỏ (bấm lần nữa để bỏ).
 * - `list`: thêm `- ` ở đầu mỗi dòng trong vùng chọn.
 */
export function applyToolbar(
  text: string,
  selStart: number,
  selEnd: number,
  cmd: ToolbarCommand,
): TextEdit {
  const clamp = (n: number) => Math.min(Math.max(n, 0), text.length);
  const start = clamp(Math.min(selStart, selEnd));
  const end = clamp(Math.max(selStart, selEnd));
  const selected = text.slice(start, end);

  switch (cmd) {
    case 'bold':
    case 'italic': {
      // Khoảng trắng đầu, cuối vùng chọn để ngoài dấu: `**abc **` không in đậm trong Markdown.
      const mark = cmd === 'bold' ? '**' : '*';
      const lead = /^\s*/.exec(selected)?.[0] ?? '';
      const core = selected.slice(lead.length).trimEnd();
      const trail = selected.slice(lead.length + core.length);
      const inner = core || ta('md.sample');
      const from = start + lead.length + mark.length;
      return {
        text: replace(text, start, end, `${lead}${mark}${inner}${mark}${trail}`),
        selStart: from,
        selEnd: from + inner.length,
      };
    }
    case 'link': {
      const label = selected || ta('md.sample');
      const next = replace(text, start, end, `[${label}](${LINK_URL})`);
      if (!selected) return { text: next, selStart: start + 1, selEnd: start + 1 + label.length };
      const urlAt = start + label.length + 3;
      return { text: next, selStart: urlAt, selEnd: urlAt + LINK_URL.length };
    }
    case 'heading': {
      const at = lineStart(text, start);
      if (text.startsWith(HEADING, at)) {
        const shift = (pos: number) => Math.max(at, pos - HEADING.length);
        return {
          text: replace(text, at, at + HEADING.length, ''),
          selStart: shift(start),
          selEnd: shift(end),
        };
      }
      return {
        text: replace(text, at, at, HEADING),
        selStart: start + HEADING.length,
        selEnd: end + HEADING.length,
      };
    }
    case 'list': {
      const from = lineStart(text, start);
      // Vùng chọn kết thúc ngay sau dấu xuống dòng thì không tính dòng kế.
      const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
      const newline = text.indexOf('\n', last);
      const to = newline === -1 ? text.length : newline;
      const block = text
        .slice(from, to)
        .split('\n')
        .map((line) => BULLET + line)
        .join('\n');
      const next = replace(text, from, to, block);
      if (start === end) {
        const caret = start + BULLET.length;
        return { text: next, selStart: caret, selEnd: caret };
      }
      return { text: next, selStart: from, selEnd: from + block.length };
    }
  }
}
