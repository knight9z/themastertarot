// Slug quản trị của hướng dẫn (D-04): `/admin/guides/[method]` dùng anchor công khai, ánh xạ ngược
// sang `method` của API bằng cách đảo GUIDE_ANCHORS (F12), không khai báo bảng thứ hai.
import { describe, expect, it } from 'vitest';
import { GUIDE_METHODS } from '../../src/shared/enums';
import { GUIDE_ADMIN_SLUGS, GUIDE_ANCHORS, isGuideMethod } from '../../src/shared/routes';

describe('GUIDE_ADMIN_SLUGS', () => {
  it.each(GUIDE_METHODS)('GUIDE_ADMIN_SLUGS[GUIDE_ANCHORS[%s]] trả lại chính method', (m) => {
    expect(GUIDE_ADMIN_SLUGS[GUIDE_ANCHORS[m]]).toBe(m);
  });

  it("'ban-do-sao' → astrology; đúng ba slug", () => {
    expect(GUIDE_ADMIN_SLUGS['ban-do-sao']).toBe('astrology');
    expect(GUIDE_ADMIN_SLUGS).toEqual({
      tarot: 'tarot',
      'ban-do-sao': 'astrology',
      'kinh-dich': 'i_ching',
    });
  });
});

describe('isGuideMethod', () => {
  it.each(GUIDE_METHODS)('%s → true', (m) => {
    expect(isGuideMethod(m)).toBe(true);
  });

  it.each([undefined, '', 'kinh_dich', 'ban-do-sao', 'toString', 'constructor'])(
    '%o → false',
    (value) => {
      expect(isGuideMethod(value)).toBe(false);
    },
  );
});
