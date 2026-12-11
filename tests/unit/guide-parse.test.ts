// Parser theo quy ước Markdown D-07 (T4.4): dòng số lá của Tarot và các bước đăng ký.
// Dữ liệu khởi tạo thật (migration 0001) được kiểm thêm ở tests/workers/content-loaders.test.ts.
import { describe, expect, it } from 'vitest';
import { hasRepeatRule, parseSteps, parseTopicCounts } from '../../src/shared/guide-parse';

describe('parseTopicCounts', () => {
  it('dòng "{chủ đề}: N số" thành dòng đếm; chữ sau dòng đếm đầu tiên vào after', () => {
    expect(parseTopicCounts('- Công việc – tài chính: 4 số\n- Mối quan hệ: 5 số\nGhi chú')).toEqual(
      {
        counts: [
          { topic: 'Công việc – tài chính', count: 4 },
          { topic: 'Mối quan hệ', count: 5 },
        ],
        before: '',
        after: 'Ghi chú',
      },
    );
  });

  it('dòng chưa có số nằm trong after (giữ chỗ sau danh sách)', () => {
    const r = parseTopicCounts('- Mối quan hệ: 5 số\n- Kinh doanh: chưa có');
    expect(r.counts).toEqual([{ topic: 'Mối quan hệ', count: 5 }]);
    expect(r.after).toBe('- Kinh doanh: chưa có');
    expect(r.before).toBe('');
  });

  it('chấp nhận danh sách đánh số và chữ sau "số" (dạng nguyên văn brief)', () => {
    expect(parseTopicCounts('1. Công việc – tài chính: 4 số tương ứng với 4 lá').counts).toEqual([
      { topic: 'Công việc – tài chính', count: 4 },
    ]);
  });

  it('chấp nhận gạch đầu dòng "*", bỏ khoảng trắng thừa quanh chủ đề', () => {
    expect(parseTopicCounts('  *   Phát triển bản thân :  7 số').counts).toEqual([
      { topic: 'Phát triển bản thân', count: 7 },
    ]);
  });

  it('"số" phải đứng riêng: "4 sốt" hay "4 lá" không phải dòng đếm', () => {
    const r = parseTopicCounts('- Sức khoẻ: 4 sốt\n- Công việc: 4 lá');
    expect(r.counts).toEqual([]);
    expect(r.before).toBe('- Sức khoẻ: 4 sốt\n- Công việc: 4 lá');
    expect(r.after).toBe('');
  });

  it('chấp nhận dấu câu ngay sau "số": "5 số." và "5 số,"', () => {
    expect(
      parseTopicCounts('- Mối quan hệ: 5 số.\n- Công việc: 4 số, mỗi số một lá').counts,
    ).toEqual([
      { topic: 'Mối quan hệ', count: 5 },
      { topic: 'Công việc', count: 4 },
    ]);
  });

  it('dòng không phải mục danh sách không thành dòng đếm', () => {
    expect(parseTopicCounts('Công việc: 4 số').counts).toEqual([]);
  });

  it('chữ trước danh sách vào before, chữ sau danh sách vào after (giữ thứ tự của admin)', () => {
    const r = parseTopicCounts('Mở đầu.\n\n1. A: 4 số\n2. B: 5 số\n\nLưu ý.');
    expect(r.before).toBe('Mở đầu.');
    expect(r.after).toBe('Lưu ý.');
  });

  it('chuỗi rỗng: không có dòng đếm, before và after rỗng', () => {
    expect(parseTopicCounts('')).toEqual({ counts: [], before: '', after: '' });
  });
});

describe('parseSteps', () => {
  it('bỏ tiền tố "Bước N:", đoạn sau danh sách vào after', () => {
    expect(parseSteps('- Bước 1: A\n- Bước 2: B\n\nSau đó')).toEqual({
      steps: ['A', 'B'],
      after: 'Sau đó',
    });
  });

  it('danh sách đánh số, không có đoạn sau', () => {
    expect(parseSteps('1. A\n2. B')).toEqual({ steps: ['A', 'B'], after: '' });
  });

  it('văn xuôi trả null', () => {
    expect(parseSteps('Chọn gói, rồi điền form.\nSau đó chờ email.')).toBeNull();
    expect(parseSteps('')).toBeNull();
  });

  it('có đoạn trước danh sách thì trả null (hiện văn xuôi, không mất chữ)', () => {
    expect(parseSteps('Mở đầu\n\n- A\n- B')).toBeNull();
  });

  it('chỉ bỏ "Bước N:" ở đầu mục, giữ chữ "bước" ở giữa câu', () => {
    expect(parseSteps('- Bước 3: Làm theo bước trước\n- bước 4 :D')?.steps).toEqual([
      'Làm theo bước trước',
      'D',
    ]);
  });

  it('dòng nối tiếp mục và danh sách thưa (có dòng trống giữa các mục)', () => {
    expect(parseSteps('- A\n  tiếp A\n\n- B\n\nSau đó\n\nĐoạn cuối')).toEqual({
      steps: ['A\ntiếp A', 'B'],
      after: 'Sau đó\n\nĐoạn cuối',
    });
  });

  it('mục rỗng sau khi bỏ tiền tố bị bỏ; không còn mục nào thì null', () => {
    expect(parseSteps('- Bước 1:\n- B')?.steps).toEqual(['B']);
    expect(parseSteps('- Bước 1:')).toBeNull();
  });
});

describe('hasRepeatRule', () => {
  it('nhận ra câu quy tắc của dữ liệu khởi tạo (dòng thường)', () => {
    expect(hasRepeatRule('Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.')).toBe(
      true,
    );
  });

  it('chữ đậm, mục danh sách, HTML đã render, không phân biệt hoa thường và dấu', () => {
    expect(hasRepeatRule('**Lưu ý:** Không chọn trùng số.')).toBe(true);
    expect(hasRepeatRule('- Không được chọn số trùng nhau')).toBe(true);
    expect(hasRepeatRule('<p><strong>Lưu ý:</strong> không <em>chọn</em> số trùng.</p>')).toBe(
      true,
    );
    expect(hasRepeatRule('KHONG CHON TRUNG SO')).toBe(true);
  });

  it('quy tắc nằm giữa một đoạn dài', () => {
    expect(
      hasRepeatRule(
        'Bộ bài có 78 lá. Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề. Sau đó gửi số cho Reader.',
      ),
    ).toBe(true);
  });

  it('xuống dòng đơn và <br> là ranh giới (markdown-it chạy breaks: true, website hiện hai dòng)', () => {
    expect(hasRepeatRule('<p>Không vội<br>\nChọn số trùng với cảm nhận.</p>')).toBe(false);
    expect(hasRepeatRule('<p>Không vội<br/>Chọn số trùng với cảm nhận.</p>')).toBe(false);
    expect(hasRepeatRule('Không vội\nChọn số trùng với cảm nhận.')).toBe(false);
    // Câu quy tắc bị ngắt dòng giữa chừng thì nhận sót: RuleNote hiện thêm, quy tắc nói hai lần
    // (hướng an toàn).
    expect(hasRepeatRule('Lưu ý: không chọn hai con số\ntrùng nhau.')).toBe(false);
    // Câu quy tắc trọn trên một dòng vẫn nhận ra dù đoạn có nhiều dòng.
    expect(hasRepeatRule('<p>Bộ bài có 78 lá.<br>\nKhông chọn trùng số.</p>')).toBe(true);
  });

  it('chữ "trùng" không thuộc quy tắc chọn số thì không tính', () => {
    expect(hasRepeatRule('Bạn chọn số bất kỳ, trùng ngày sinh cũng được.')).toBe(false);
    expect(hasRepeatRule('Không phải trùng hợp khi bạn chọn con số đó.')).toBe(false);
    // "trùng hợp" không phải quy tắc không trùng số, kể cả đứng sau "không … chọn".
    expect(hasRepeatRule('Không ai chọn được trùng hợp này.')).toBe(false);
    // "không" và "trùng" ở hai câu khác nhau.
    expect(hasRepeatRule('Không cần vội. Hãy chọn số trùng với cảm nhận.')).toBe(false);
    expect(hasRepeatRule('')).toBe(false);
  });

  it('"không" cách "chọn" quá một từ thì không phải quy tắc', () => {
    expect(hasRepeatRule('Không quan trọng bạn chọn số nào, trùng ngày sinh cũng được.')).toBe(
      false,
    );
  });

  it('không ghép chữ của hai đoạn hay hai mục danh sách không có dấu chấm', () => {
    expect(hasRepeatRule('<p>Không vội</p>\n<p>Chọn số trùng với cảm nhận</p>')).toBe(false);
    expect(hasRepeatRule('<ul>\n<li>Không vội</li>\n<li>Chọn số trùng ý</li>\n</ul>')).toBe(false);
    expect(hasRepeatRule('Không vội\n\nChọn số trùng với cảm nhận')).toBe(false);
    expect(hasRepeatRule('- Không vội\n- Chọn số trùng ý')).toBe(false);
  });
});
