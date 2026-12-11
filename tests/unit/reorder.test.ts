// moveItem (T5.8): đổi thứ tự bằng nút lên/xuống, dùng chung cho mọi danh sách (DS-115).
import { describe, expect, it } from 'vitest';
import { moveItem, reorderInGroup } from '../../src/components/admin/lib/reorder';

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

// reorderInGroup (T5.11, PG-13): gói chỉ đổi chỗ trong cùng nhóm; request gửi đủ mọi id, nối theo
// thứ tự nhóm (api-specification.md mục 6.7).
describe('reorderInGroup', () => {
  const groups = [
    { categoryId: 'hien-tai', ids: ['tarot-basic', 'ban-do-sao', 'tarot-chuyen-sau'] },
    { categoryId: 'trong', ids: [] },
    { categoryId: 'vong-lap', ids: ['vong-lap-a', 'vong-lap-b'] },
  ];
  const flat = ['tarot-basic', 'ban-do-sao', 'tarot-chuyen-sau', 'vong-lap-a', 'vong-lap-b'];

  it('đổi thứ tự trong một nhóm → trả đủ mọi id, nhóm khác giữ nguyên, nối theo thứ tự nhóm', () => {
    expect(reorderInGroup(groups, 'vong-lap', 0, 1)).toEqual([
      'tarot-basic',
      'ban-do-sao',
      'tarot-chuyen-sau',
      'vong-lap-b',
      'vong-lap-a',
    ]);
    expect(reorderInGroup(groups, 'hien-tai', 2, -1)).toEqual([
      'tarot-basic',
      'tarot-chuyen-sau',
      'ban-do-sao',
      'vong-lap-a',
      'vong-lap-b',
    ]);
  });

  it('không vượt ra ngoài nhóm: đầu nhóm lên, cuối nhóm xuống, nhóm lạ → thứ tự không đổi', () => {
    expect(reorderInGroup(groups, 'vong-lap', 0, -1)).toEqual(flat);
    expect(reorderInGroup(groups, 'hien-tai', 2, 1)).toEqual(flat);
    expect(reorderInGroup(groups, 'khong-co', 0, 1)).toEqual(flat);
  });

  it('không sửa dữ liệu gốc', () => {
    const before = JSON.stringify(groups);
    reorderInGroup(groups, 'hien-tai', 0, 1);
    expect(JSON.stringify(groups)).toBe(before);
  });
});
