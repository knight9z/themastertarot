// Slug quản trị của hướng dẫn (D-04): `/admin/guides/[method]` dùng anchor công khai, ánh xạ ngược
// sang `method` của API bằng cách đảo GUIDE_ANCHORS (F12), không khai báo bảng thứ hai.
import { describe, expect, it } from 'vitest';
import { GUIDE_METHODS } from '../../src/shared/enums';
import {
  adminGuideHref,
  GUIDE_ADMIN_SLUGS,
  GUIDE_ANCHORS,
  guideMethodFromSlug,
  guidePublicHref,
  isGuideMethod,
} from '../../src/shared/routes';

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

describe('guideMethodFromSlug: slug của /admin/guides/[method] (T5.13)', () => {
  it.each(GUIDE_METHODS)('slug của %s → chính method; adminGuideHref dùng slug đó', (m) => {
    expect(guideMethodFromSlug(GUIDE_ANCHORS[m])).toBe(m);
    expect(adminGuideHref(m)).toBe(`/admin/guides/${GUIDE_ANCHORS[m]}`);
  });

  it.each([undefined, '', 'i_ching', 'astrology', 'toString', '__proto__', 'constructor'])(
    '%o → null (method thô của API và khoá của Object.prototype không phải slug)',
    (slug) => {
      expect(guideMethodFromSlug(slug)).toBeNull();
    },
  );
});

describe('guidePublicHref', () => {
  it('mục của hướng dẫn trên trang công khai, theo anchor', () => {
    expect(GUIDE_METHODS.map(guidePublicHref)).toEqual([
      '/huong-dan-trai-bai#tarot',
      '/huong-dan-trai-bai#ban-do-sao',
      '/huong-dan-trai-bai#kinh-dich',
    ]);
  });
});
