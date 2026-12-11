// Thêm nhiều thông điệp một lúc (T5.15; CMP-78, PG-20, VAL-17): tách đoạn ngăn bằng dòng trống, chỉ
// rõ đoạn nào quá 1.000 ký tự, gửi POST lần lượt, dừng ở lỗi đầu tiên và trả phần chưa thêm (thử lại
// không thêm lặp các đoạn đã thêm).
import { describe, expect, it, vi } from 'vitest';
import {
  joinBlessings,
  runBulkAdd,
  splitBlessings,
} from '../../src/components/admin/lib/bulk-blessing';
import { LIMITS } from '../../src/shared/limits';

describe('splitBlessings', () => {
  it('ngăn bằng dòng trống, bỏ khoảng trắng thừa và đoạn rỗng', () => {
    expect(splitBlessings('A\n\nB\n\n\n C ')).toEqual({ items: ['A', 'B', 'C'], tooLong: [] });
  });

  it('dòng trống chỉ có dấu cách, xuống dòng kiểu Windows; xuống dòng trong một đoạn được giữ', () => {
    expect(splitBlessings('  A1\nA2  \r\n \t \r\nB\r\n\r\n')).toEqual({
      items: ['A1\nA2', 'B'],
      tooLong: [],
    });
  });

  it('ô trống hoặc chỉ có khoảng trắng: không có thông điệp nào', () => {
    expect(splitBlessings('')).toEqual({ items: [], tooLong: [] });
    expect(splitBlessings(' \n\n \n')).toEqual({ items: [], tooLong: [] });
  });

  it('đoạn thứ 2 dài 1.001 ký tự → tooLong = [2] (đếm từ 1); đúng 1.000 ký tự thì được', () => {
    const long = 'x'.repeat(LIMITS.blessing + 1);
    const max = 'y'.repeat(LIMITS.blessing);
    expect(splitBlessings(`A\n\n${long}\n\n${max}`)).toEqual({
      items: ['A', long, max],
      tooLong: [2],
    });
    expect(splitBlessings(`${long}\n\nB\n\n${long}`).tooLong).toEqual([1, 3]);
  });

  it('khoảng trắng hai đầu không tính vào độ dài (như server bỏ trước khi kiểm)', () => {
    expect(splitBlessings(`   ${'z'.repeat(LIMITS.blessing)}   `).tooLong).toEqual([]);
  });
});

describe('joinBlessings', () => {
  it('ghép lại thành các đoạn cách nhau một dòng trống (tách lại ra đúng các đoạn đó)', () => {
    const items = ['A1\nA2', 'B', 'C'];
    expect(joinBlessings(items)).toBe('A1\nA2\n\nB\n\nC');
    expect(splitBlessings(joinBlessings(items)).items).toEqual(items);
  });
});

describe('runBulkAdd', () => {
  it('gửi lần lượt từng đoạn; xong hết → added = n, remaining rỗng, báo tiến độ sau mỗi đoạn', async () => {
    const sent: string[] = [];
    const progress: [number, number][] = [];
    const result = await runBulkAdd(
      ['A', 'B', 'C'],
      async (text) => {
        sent.push(text);
        return true;
      },
      (done, total) => progress.push([done, total]),
    );
    expect(result).toEqual({ added: 3, remaining: [] });
    expect(sent).toEqual(['A', 'B', 'C']);
    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('lỗi ở mục 3/5 → added = 2, remaining là mục 3–5, không gửi mục 4–5', async () => {
    const items = ['m1', 'm2', 'm3', 'm4', 'm5'];
    const post = vi.fn(async (text: string) => text !== 'm3');
    const result = await runBulkAdd(items, post, () => {});
    expect(result).toEqual({ added: 2, remaining: ['m3', 'm4', 'm5'] });
    expect(post.mock.calls.map(([text]) => text)).toEqual(['m1', 'm2', 'm3']);
  });

  it('thử lại với phần còn lại: không gửi lặp mục 1–2', async () => {
    const items = ['m1', 'm2', 'm3', 'm4', 'm5'];
    let failOnce = true;
    const sent: string[] = [];
    const post = async (text: string) => {
      sent.push(text);
      if (text === 'm3' && failOnce) {
        failOnce = false;
        return false;
      }
      return true;
    };
    const first = await runBulkAdd(items, post, () => {});
    const second = await runBulkAdd(first.remaining, post, () => {});
    expect(second).toEqual({ added: 3, remaining: [] });
    expect(sent).toEqual(['m1', 'm2', 'm3', 'm3', 'm4', 'm5']);
  });

  it('post ném lỗi (bất ngờ) cũng là lỗi: dừng, giữ phần chưa thêm', async () => {
    const result = await runBulkAdd(
      ['A', 'B'],
      async (text) => {
        if (text === 'A') throw new Error('bất ngờ');
        return true;
      },
      () => {},
    );
    expect(result).toEqual({ added: 0, remaining: ['A', 'B'] });
  });
});
