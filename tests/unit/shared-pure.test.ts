import { describe, expect, it } from 'vitest';
import { secondsUntilVnMidnight, vnDateString } from '../../src/shared/dates';
import { formatInteger, formatVnd, metaDescription } from '../../src/shared/format';
import { LIMITS } from '../../src/shared/limits';
import {
  locListSchema,
  localize,
  localizeList,
  locTextSchema,
  type LocText,
} from '../../src/shared/localized';
import { localizedPath } from '../../src/i18n/routes';
import {
  GUIDE_ANCHORS,
  READER_LIST_HREF,
  packageHref,
  readerAnchor,
} from '../../src/shared/routes';
import { suggestSlug } from '../../src/shared/slug';
import { isRomanceName, isRomanceTopic, normalizeVi } from '../../src/shared/topics';

describe('isRomanceTopic', () => {
  it.each([
    'Tình cảm',
    'tình yêu',
    'Người yêu',
    'hẹn hò',
    'Love',
    'tinh cam',
    'HẸN HÒ',
    'Romance',
    'Dating',
    'Self-love',
    // Từ hay dùng cho xem bài tình cảm (WB1 #2) và cách gõ/dán lách chuẩn hoá cũ.
    'Tình duyên',
    'Yêu đương',
    'Romantic relationships',
    'Tình-cảm',
    'tình_yêu',
    'Tình \u200bcảm',
    'Hẹn h\u00adò',
  ])('%s là chủ đề tình cảm', (n) => expect(isRomanceTopic(n)).toBe(true));
  it.each([
    'Phát triển bản thân',
    'Công việc',
    'Kinh doanh',
    'Gia đình',
    'Các mối quan hệ',
    'Tài chính',
  ])('%s không phải chủ đề tình cảm', (n) => expect(isRomanceTopic(n)).toBe(false));
  it('isRomanceName: tên vi hoặc en là chủ đề tình cảm (bản dịch vô hại không che bản kia)', () => {
    expect(isRomanceName({ vi: 'Tình cảm' })).toBe(true);
    expect(isRomanceName({ vi: 'Đời sống', en: 'Love life' })).toBe(true);
    expect(isRomanceName({ vi: 'Hẹn hò', en: 'Family' })).toBe(true);
    expect(isRomanceName({ vi: 'Gia đình' })).toBe(false);
    expect(isRomanceName({ vi: 'Gia đình', en: 'Family' })).toBe(false);
  });
  it('isRomanceName xét mọi bản ngôn ngữ có trong tên, không chỉ vi/en', () => {
    const withFr = { vi: 'Gia đình', fr: 'Rendez-vous dating' } as unknown as LocText;
    expect(isRomanceName(withFr)).toBe(true);
  });
  it('normalizeVi bỏ ký tự định dạng (zero-width, soft hyphen)', () => {
    expect(normalizeVi('Gia\u200b đình\u00ad\u2060')).toBe('gia dinh');
  });
  it('normalizeVi bỏ dấu, đổi đ, gộp khoảng trắng', () => {
    expect(normalizeVi('  Đạo  Trương ')).toBe('dao truong');
  });
});

describe('formatVnd', () => {
  it('nhóm hàng nghìn bằng dấu chấm', () => {
    expect(formatVnd(99000)).toBe('99.000đ');
    expect(formatVnd(1500000)).toBe('1.500.000đ');
    expect(formatVnd(0)).toBe('0đ');
  });
});

describe('formatInteger', () => {
  it('nhóm hàng nghìn bằng dấu chấm, không phụ thuộc ICU', () => {
    expect(formatInteger(1001)).toBe('1.001');
    expect(formatInteger(1500)).toBe('1.500');
    expect(formatInteger(999)).toBe('999');
    expect(formatInteger(0)).toBe('0');
  });

  it('làm tròn trước khi xét dấu: số âm làm tròn thành 0 không in "-0"', () => {
    expect(formatInteger(-0.4)).toBe('0');
    expect(formatInteger(-0)).toBe('0');
    expect(formatVnd(-0.4)).toBe('0đ');
    expect(formatInteger(-1500.4)).toBe('-1.500');
    expect(formatInteger(1499.5)).toBe('1.500');
  });

  it('NaN, Infinity → RangeError, không in "NaNđ"', () => {
    for (const n of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => formatInteger(n)).toThrow(RangeError);
      expect(() => formatVnd(n)).toThrow(RangeError);
    }
  });
});

describe('metaDescription', () => {
  it('chuỗi ngắn giữ nguyên, gộp khoảng trắng và xuống dòng', () => {
    expect(metaDescription('1–3 câu hỏi\n  đơn giản ')).toBe('1–3 câu hỏi đơn giản');
  });

  it('dài hơn 160 ký tự: cắt ở ranh giới từ, thêm "…", không quá 160 ký tự', () => {
    const words = Array.from({ length: 60 }, (_, i) => `từ${i}`).join(' ');
    const out = metaDescription(words);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('…')).toBe(true);
    expect(words.startsWith(out.slice(0, -1))).toBe(true);
    expect(out.slice(0, -1).endsWith(' ')).toBe(false);
    expect(words.charAt(out.length - 1)).toBe(' ');
  });
});

describe('localized', () => {
  it('chọn bản dịch, thiếu en thì dùng vi', () => {
    expect(localize({ vi: 'Xin chào' }, 'en')).toBe('Xin chào');
    expect(localize({ vi: 'a', en: 'b' }, 'en')).toBe('b');
    expect(localize({ vi: 'a', en: 'b' }, 'vi')).toBe('a');
    expect(localize(null, 'vi')).toBeNull();
  });
  it('localizeList', () => {
    expect(localizeList(null, 'vi')).toEqual([]);
    expect(localizeList({ vi: ['a'] }, 'en')).toEqual(['a']);
    expect(localizeList({ vi: ['a'], en: ['b'] }, 'en')).toEqual(['b']);
  });
  it('schema yêu cầu vi khác rỗng', () => {
    expect(locTextSchema.safeParse({ vi: '  ' }).success).toBe(false);
    expect(locTextSchema.safeParse({ vi: 'x' }).success).toBe(true);
    expect(locTextSchema.safeParse({ en: 'x' }).success).toBe(false);
    expect(locListSchema.safeParse({ vi: ['a'] }).success).toBe(true);
    expect(locListSchema.safeParse({}).success).toBe(false);
  });
});

describe('dates (giờ Việt Nam)', () => {
  it('vnDateString đổi ngày lúc 17:00 UTC', () => {
    expect(vnDateString(new Date('2026-12-01T16:59:59Z'))).toBe('2026-12-01');
    expect(vnDateString(new Date('2026-12-01T17:00:00Z'))).toBe('2026-12-02');
  });
  it('secondsUntilVnMidnight', () => {
    expect(secondsUntilVnMidnight(new Date('2026-12-01T16:59:00Z'))).toBe(60);
    expect(secondsUntilVnMidnight(new Date('2026-12-01T17:00:00Z'))).toBe(86400);
  });
});

describe('suggestSlug', () => {
  it('bỏ dấu và ký tự lạ', () => {
    expect(suggestSlug('Lan Uyên')).toBe('lan-uyen');
    expect(suggestSlug('Đạo  Trương Quả Lão!')).toBe('dao-truong-qua-lao');
  });
  it('cắt 64 ký tự, không để - ở cuối', () => {
    expect(suggestSlug('a'.repeat(100))).toHaveLength(64);
    expect(suggestSlug('a'.repeat(63) + ' b')).toBe('a'.repeat(63));
  });
  it('không bao giờ trả "new"', () => {
    expect(suggestSlug('New')).toBe('new-1');
    expect(suggestSlug(' new! ')).toBe('new-1');
  });
});

describe('routes và limits', () => {
  it('READER_LIST_HREF dựng từ ROUTES', () => {
    expect(READER_LIST_HREF.startsWith(localizedPath('about', 'vi'))).toBe(true);
    expect(READER_LIST_HREF.endsWith('#reader')).toBe(true);
  });
  it('packageHref, readerAnchor, GUIDE_ANCHORS', () => {
    expect(packageHref('tarot-basic')).toBe(`${localizedPath('services', 'vi')}/tarot-basic`);
    expect(readerAnchor('meo')).toBe('reader-meo');
    expect(GUIDE_ANCHORS).toEqual({
      tarot: 'tarot',
      astrology: 'ban-do-sao',
      i_ching: 'kinh-dich',
    });
  });
  it('LIMITS', () => {
    expect(LIMITS.uploadBytes).toBe(20971520);
    expect(LIMITS.jsonBodyBytes).toBe(262144);
    expect(LIMITS.displayName).toBe(80);
  });
});
