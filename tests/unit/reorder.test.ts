// moveItem (T5.8): đổi thứ tự bằng nút lên/xuống, dùng chung cho mọi danh sách (DS-115).
import { describe, expect, it } from 'vitest';
import { moveItem } from '../../src/components/admin/lib/reorder';

describe('moveItem', () => {
  const ids = ['a', 'b', 'c'];

  it('đưa phần tử đầu lên → không đổi', () => {
    expect(moveItem(ids, 0, -1)).toEqual(['a', 'b', 'c']);
  });

  it('đưa phần tử đầu xuống → đổi chỗ với phần tử kế', () => {
    expect(moveItem(ids, 0, 1)).toEqual(['b', 'a', 'c']);
  });

  it('đưa phần tử cuối xuống → không đổi; đưa lên → đổi chỗ với phần tử trước', () => {
    expect(moveItem(ids, 2, 1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(ids, 2, -1)).toEqual(['a', 'c', 'b']);
  });

  it('không sửa mảng gốc; chỉ số ngoài khoảng → bản sao không đổi', () => {
    const before = [...ids];
    const moved = moveItem(ids, 1, 1);
    expect(ids).toEqual(before);
    expect(moved).not.toBe(ids);
    expect(moveItem(ids, 5, -1)).toEqual(before);
    expect(moveItem(ids, -1, 1)).toEqual(before);
  });

  it('giữ phần tử trùng (danh sách chữ có thể có hai dòng giống nhau)', () => {
    expect(moveItem(['x', 'x', 'y'], 1, 1)).toEqual(['x', 'y', 'x']);
  });
});
