// Dòng "Lưu lần cuối … bởi …" của mọi đầu trang quản trị (CMP-18, PG-12, T5.7).
import { describe, expect, it } from 'vitest';
import { vnDateDisplay, vnDateTimeDisplay } from '../../src/shared/dates';
import { toLastSavedView } from '../../src/shared/last-saved';

describe('toLastSavedView', () => {
  it('giờ Việt Nam dd/mm/yyyy HH:mm; chưa có tên hiển thị thì dùng email', () => {
    expect(
      toLastSavedView({
        at: '2026-12-01T17:30:00.000Z',
        actor_email: 'a@x',
        actor_display_name: null,
      }),
    ).toEqual({ at: '02/12/2026 00:30', by: 'a@x' });
  });

  it('có tên hiển thị thì by là tên', () => {
    expect(
      toLastSavedView({
        at: '2026-12-02T01:05:00.000Z',
        actor_email: 'meo@example.vn',
        actor_display_name: 'Mèo',
      }),
    ).toEqual({ at: '02/12/2026 08:05', by: 'Mèo' });
  });

  it('null → null (bản ghi chưa lưu lần nào)', () => {
    expect(toLastSavedView(null)).toBeNull();
  });
});

describe('vnDateTimeDisplay', () => {
  it('đổi sang giờ Việt Nam, đệm số 0, qua ngày và qua năm', () => {
    expect(vnDateTimeDisplay(new Date('2026-12-31T17:00:00.000Z'))).toBe('01/01/2027 00:00');
    expect(vnDateTimeDisplay(new Date('2026-03-04T02:09:59.999Z'))).toBe('04/03/2026 09:09');
  });
});

describe('vnDateDisplay', () => {
  it('dd/mm/yyyy theo giờ Việt Nam (ngày tải lên của file media)', () => {
    expect(vnDateDisplay(new Date('2026-12-31T17:00:00.000Z'))).toBe('01/01/2027');
    expect(vnDateDisplay(new Date('2026-03-04T02:09:59.999Z'))).toBe('04/03/2026');
  });
});
