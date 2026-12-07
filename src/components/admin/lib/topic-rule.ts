// Lời nhắc "Nhóm không nhận xem về tình cảm" của trang Chủ đề (CMP-74, VAL-15, BR-01). Thuần.
// Một quy tắc duy nhất: `isRomanceTopic` dùng chung với API (src/shared/topics.ts, so khớp chuỗi con
// theo api-specification.md mục 6.5); không có danh sách từ khoá thứ hai ở đây.
// Hai nguồn báo: kiểm khi gõ (trễ RULE_DELAY_MS sau lần gõ cuối) và lỗi `romance_topic` của API hoặc
// của kiểm tra trước khi gửi. Lỗi đó chỉ giữ lời nhắc khi chữ trong ô vẫn là chủ đề tình cảm: sửa
// chữ thì lời nhắc tự ẩn.
import type { FieldError } from '../../../shared/api-types';
import { isRomanceTopic } from '../../../shared/topics';
import type { TextPair } from './loc-text';

export const RULE_DELAY_MS = 250;

/** Ô tên tiếng Việt / tiếng Anh đang có lời nhắc. */
export type RuleFlags = { vi: boolean; en: boolean };

export const NO_RULE: RuleFlags = { vi: false, en: false };

export const isRuleError = (error: FieldError): boolean => error.code === 'romance_topic';

export function romanceFlags(name: TextPair): RuleFlags {
  return { vi: isRomanceTopic(name.vi), en: isRomanceTopic(name.en) };
}

/** Lỗi `romance_topic` tại `name.vi`, `name.en`. */
export function serverRuleFlags(errors: readonly FieldError[]): RuleFlags {
  const has = (lang: 'vi' | 'en') =>
    errors.some((e) => isRuleError(e) && e.path === `name.${lang}`);
  return { vi: has('vi'), en: has('en') };
}

/**
 * Ô nào hiện lời nhắc: lần kiểm khi gõ gần nhất (`checked`) đã báo, hoặc có lỗi `romance_topic` mà
 * chữ trong ô vẫn là chủ đề tình cảm (lỗi vừa về, chưa qua thời gian trễ của lần kiểm khi gõ) hoặc
 * chưa đổi kể từ lần gửi bị báo (`sent`; API bắt tên mà kiểm tra ở trình duyệt không bắt).
 */
export function ruleShown(
  checked: RuleFlags,
  name: TextPair,
  errors: readonly FieldError[],
  sent: TextPair | null = null,
): RuleFlags {
  const server = serverRuleFlags(errors);
  const now = romanceFlags(name);
  const held = (lang: 'vi' | 'en') => server[lang] && (now[lang] || name[lang] === sent?.[lang]);
  return { vi: checked.vi || held('vi'), en: checked.en || held('en') };
}

/** Kiểm khi gõ: chỉ bản cuối, `RULE_DELAY_MS` sau lần gõ cuối. */
export function createRuleCheck(onResult: (flags: RuleFlags) => void): {
  run: (name: TextPair) => void;
  cancel: () => void;
} {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  return {
    run: (name) => {
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        onResult(romanceFlags(name));
      }, RULE_DELAY_MS);
    },
    cancel,
  };
}
