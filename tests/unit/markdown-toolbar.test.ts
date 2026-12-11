// Thanh công cụ của MarkdownEditor (CMP-64): chèn cú pháp Markdown quanh vùng chọn, thuần.
import { describe, expect, it } from 'vitest';
import { ta } from '../../src/i18n/t';
import { applyToolbar } from '../../src/components/admin/lib/markdown-toolbar';

const selected = (r: { text: string; selStart: number; selEnd: number }) =>
  r.text.slice(r.selStart, r.selEnd);

describe('applyToolbar', () => {
  it("bold 'abc' (chọn cả) → **abc**, vùng chọn giữ chữ abc", () => {
    const r = applyToolbar('abc', 0, 3, 'bold');
    expect(r).toEqual({ text: '**abc**', selStart: 2, selEnd: 5 });
    expect(selected(r)).toBe('abc');
  });

  it('italic giữa câu → *chữ*, phần còn lại giữ nguyên', () => {
    const r = applyToolbar('một hai ba', 4, 7, 'italic');
    expect(r.text).toBe('một *hai* ba');
    expect(selected(r)).toBe('hai');
  });

  it('bold khi không chọn chữ → chèn chữ mẫu và chọn chữ mẫu để gõ đè', () => {
    const sample = ta('md.sample');
    const r = applyToolbar('ab', 1, 1, 'bold');
    expect(r.text).toBe(`a**${sample}**b`);
    expect(selected(r)).toBe(sample);
  });

  it('link khi không chọn chữ → chèn [chữ](https://), chọn chữ mẫu', () => {
    const r = applyToolbar('', 0, 0, 'link');
    expect(r.text).toBe('[chữ](https://)');
    expect(selected(r)).toBe('chữ');
  });

  it('link khi đã chọn chữ → [abc](https://), chọn https:// để dán link', () => {
    const r = applyToolbar('xem abc nhé', 4, 7, 'link');
    expect(r.text).toBe('xem [abc](https://) nhé');
    expect(selected(r)).toBe('https://');
  });

  it('heading thêm "## " ở đầu dòng chứa con trỏ, vùng chọn dời theo', () => {
    const r = applyToolbar('dòng một\ndòng hai', 12, 12, 'heading');
    expect(r.text).toBe('dòng một\n## dòng hai');
    expect(r).toMatchObject({ selStart: 15, selEnd: 15 });
  });

  it('heading trên dòng đã là tiêu đề → bỏ "## " (bấm lần nữa để bỏ)', () => {
    const r = applyToolbar('## Tiêu đề', 5, 5, 'heading');
    expect(r.text).toBe('Tiêu đề');
    expect(r).toMatchObject({ selStart: 2, selEnd: 2 });
  });

  it('list: mỗi dòng trong vùng chọn thêm "- ", chọn cả khối', () => {
    const r = applyToolbar('mở đầu\na\nb', 7, 10, 'list');
    expect(r.text).toBe('mở đầu\n- a\n- b');
    expect(selected(r)).toBe('- a\n- b');
  });

  it('list trên dòng trống → "- " và con trỏ sau dấu gạch', () => {
    const r = applyToolbar('abc\n', 4, 4, 'list');
    expect(r.text).toBe('abc\n- ');
    expect(r).toMatchObject({ selStart: 6, selEnd: 6 });
  });

  it('vùng chọn ngược (selStart > selEnd) được đổi lại cho đúng', () => {
    expect(applyToolbar('abc', 3, 0, 'bold').text).toBe('**abc**');
  });

  it('bold quanh khoảng trắng: bọc phần chữ, khoảng trắng để ngoài (Markdown mới in đậm được)', () => {
    const r = applyToolbar('abc ', 0, 4, 'bold');
    expect(r.text).toBe('**abc** ');
    expect(selected(r)).toBe('abc');
    const line = applyToolbar('line\n', 0, 5, 'italic');
    expect(line.text).toBe('*line*\n');
    expect(selected(line)).toBe('line');
  });

  it('heading ở vị trí 0 khi chữ bắt đầu bằng xuống dòng → thêm vào dòng đầu (trống)', () => {
    const r = applyToolbar('\nabc', 0, 0, 'heading');
    expect(r.text).toBe('## \nabc');
    expect(r).toMatchObject({ selStart: 3, selEnd: 3 });
  });
});
