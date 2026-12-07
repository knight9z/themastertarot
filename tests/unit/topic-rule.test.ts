// Lời nhắc chủ đề tình cảm ở trang Chủ đề (T5.12; CMP-74 RuleMessage, VAL-15, BR-01): logic thuần.
// Kiểm khi gõ (trễ 250 ms) bằng đúng `isRomanceTopic` dùng chung với API (không có danh sách thứ hai);
// lỗi `romance_topic` của API (hoặc của kiểm tra trước khi gửi) hiện cùng lời nhắc; sửa chữ thì ẩn.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { actionForFailure } from '../../src/components/admin/lib/form-state';
import { catalogFormSchema, catalogFormState } from '../../src/components/admin/lib/catalog-form';
import {
  createRuleCheck,
  isRuleError,
  NO_RULE,
  romanceFlags,
  RULE_DELAY_MS,
  ruleShown,
  serverRuleFlags,
} from '../../src/components/admin/lib/topic-rule';
import { ta, te } from '../../src/i18n/t';
import type { FieldError } from '../../src/shared/api-types';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';

const romanceError = (lang: 'vi' | 'en'): FieldError => ({
  path: `name.${lang}`,
  code: 'romance_topic',
  message: te('romance_topic'),
});

describe('romanceFlags: dùng isRomanceTopic dùng chung (so khớp chuỗi con, api-specification 6.5)', () => {
  it('"hẹn hò", "Tình cảm", "Love life" → khớp; "Gia đình", "Các mối quan hệ" → không', () => {
    expect(romanceFlags({ vi: 'hẹn hò', en: '' })).toEqual({ vi: true, en: false });
    expect(romanceFlags({ vi: 'Tình cảm, hẹn hò', en: 'Love life' })).toEqual({
      vi: true,
      en: true,
    });
    expect(romanceFlags({ vi: 'Gia đình', en: 'Family' })).toEqual(NO_RULE);
    expect(romanceFlags({ vi: 'Các mối quan hệ', en: '' })).toEqual(NO_RULE);
  });
});

describe('createRuleCheck: kiểm khi gõ, trễ 250 ms', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gõ "hẹn hò" → chưa báo trước 250 ms; đủ 250 ms → cờ vi', () => {
    const results: unknown[] = [];
    const check = createRuleCheck((flags) => results.push(flags));
    check.run({ vi: 'hẹn hò', en: '' });
    vi.advanceTimersByTime(RULE_DELAY_MS - 1);
    expect(results).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(results).toEqual([{ vi: true, en: false }]);
  });

  it('gõ liên tục: chỉ kiểm bản cuối, 250 ms sau lần gõ cuối; cancel thì không báo', () => {
    const results: unknown[] = [];
    const check = createRuleCheck((flags) => results.push(flags));
    check.run({ vi: 'hẹn', en: '' });
    vi.advanceTimersByTime(200);
    check.run({ vi: 'hẹn hò', en: '' });
    vi.advanceTimersByTime(200);
    expect(results).toEqual([]);
    vi.advanceTimersByTime(50);
    expect(results).toEqual([{ vi: true, en: false }]);

    check.run({ vi: 'Gia đình', en: '' });
    check.cancel();
    vi.advanceTimersByTime(RULE_DELAY_MS);
    expect(results).toHaveLength(1);
  });
});

describe('lỗi romance_topic của API hiện cùng lời nhắc', () => {
  it('400 VALIDATION_FAILED có romance_topic → lỗi của form → cờ đúng ô', () => {
    const action = actionForFailure({
      ok: false,
      kind: 'validation',
      requestId: null,
      error: {
        error: {
          code: 'VALIDATION_FAILED',
          message: te('VALIDATION_FAILED'),
          fields: [romanceError('en')],
        },
      },
    });
    expect(action.type).toBe('invalid');
    const errors = action.type === 'invalid' ? action.errors : [];
    expect(serverRuleFlags(errors)).toEqual({ vi: false, en: true });
    expect(errors.every(isRuleError)).toBe(true);
  });

  it('ruleShown: kiểm khi gõ hoặc lỗi API còn đúng với chữ trong ô; sửa chữ thì lời nhắc tự ẩn', () => {
    const name = { vi: 'Hẹn hò', en: '' };
    // Vừa nhận lỗi API, chưa qua 250 ms của lần kiểm khi gõ: vẫn hiện ngay.
    expect(ruleShown(NO_RULE, name, [romanceError('vi')])).toEqual({ vi: true, en: false });
    // Đã sửa thành chủ đề hợp lệ: lỗi API cũ không còn giữ lời nhắc.
    expect(ruleShown(NO_RULE, { vi: 'Gia đình', en: '' }, [romanceError('vi')])).toEqual(NO_RULE);
    // Kiểm khi gõ đã báo: hiện.
    expect(ruleShown({ vi: true, en: false }, name, [])).toEqual({ vi: true, en: false });
    // Lỗi khác không phải lời nhắc.
    expect(ruleShown(NO_RULE, name, [{ path: 'name.vi', code: 'too_long', message: 'x' }])).toEqual(
      NO_RULE,
    );
  });

  it('ruleShown: API báo romance_topic cho tên mà kiểm tra ở trình duyệt không bắt → giữ lời nhắc tới khi sửa chữ', () => {
    const sent = { vi: 'Bạn đời', en: '' };
    expect(ruleShown(NO_RULE, sent, [romanceError('vi')], sent)).toEqual({ vi: true, en: false });
    expect(ruleShown(NO_RULE, { vi: 'Bạn bè', en: '' }, [romanceError('vi')], sent)).toEqual(
      NO_RULE,
    );
    // Không có lỗi API thì chữ đã gửi không giữ gì.
    expect(ruleShown(NO_RULE, sent, [], sent)).toEqual(NO_RULE);
  });

  it('kiểm tra trước khi gửi bằng schema dùng chung: "hẹn hò" chặn Lưu với romance_topic', () => {
    const state = { ...catalogFormState(null), name: { vi: 'Tình cảm, hẹn hò', en: '' } };
    const parsed = catalogFormSchema('topics', 'create', []).safeParse(state, {
      reportInput: true,
    });
    expect(parsed.success).toBe(false);
    const errors = parsed.success ? [] : fieldErrorsFromZod(parsed.error);
    expect(errors).toEqual([romanceError('vi')]);

    const en = { ...catalogFormState(null), name: { vi: 'Gia đình', en: 'Dating' } };
    const enParsed = catalogFormSchema('topics', 'create', []).safeParse(en, {
      reportInput: true,
    });
    expect(enParsed.success ? [] : fieldErrorsFromZod(enParsed.error)).toEqual([
      romanceError('en'),
    ]);
  });

  it('câu của lời nhắc', () => {
    expect(ta('rule.title')).toBe('Nhóm không nhận xem về tình cảm');
    expect(ta('rule.body')).toContain('Gia đình');
    expect(ta('rule.body')).toContain('Các mối quan hệ');
  });
});
