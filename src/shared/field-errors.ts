// Lỗi zod → `FieldError[]` (api-specification.md mục 3.4, 7): dùng chung cho API (`fromZodError`)
// và form quản trị (kiểm tra phía trình duyệt trước khi gửi), để hai bên báo cùng mã, cùng câu.
// Thuần: chạy được ở trình duyệt lẫn server.
import type { ZodError } from 'zod';
import { te, type ErrorKey } from '../i18n/t';
import { FIELD_ERROR_CODES, type FieldError, type FieldErrorCode } from './api-types';

function isFieldErrorCode(value: string): value is FieldErrorCode {
  return (FIELD_ERROR_CODES as readonly string[]).includes(value);
}

type Mapped = {
  code: FieldErrorCode;
  key?: ErrorKey;
  params?: Record<string, number>;
  /** Câu đã dịch sẵn (refine của form quản trị, `params: { text }`), thay cho câu theo mã. */
  text?: string;
};

// Thông báo cho out_of_range chỉ nêu những cận đã biết, không bao giờ in cận thiếu.
function outOfRange(min?: number, max?: number): Mapped {
  const code = 'out_of_range';
  if (min !== undefined && max !== undefined) return { code, params: { min, max } };
  if (min !== undefined) return { code, key: 'out_of_range_min', params: { min } };
  if (max !== undefined) return { code, key: 'out_of_range_max', params: { max } };
  return { code, key: 'out_of_range_any' };
}

function numberParam(params: unknown, name: string): number | undefined {
  const value = (params as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'number' ? value : undefined;
}

function mapIssue(issue: ZodError['issues'][number]): Mapped {
  switch (issue.code) {
    // Thiếu giá trị (kể cả enum như `method`) là "Không được để trống."; giá trị lạ là sai định dạng.
    // Cần parse với `reportInput` (máy chủ và form đều bật) để issue mang `input`.
    case 'invalid_type':
    case 'invalid_value':
      return { code: issue.input === undefined ? 'required' : 'invalid_format' };
    case 'too_big':
      // Cùng mã `too_long`; thông báo đếm ký tự với chuỗi, đếm mục với danh sách.
      if (issue.origin === 'string') {
        return { code: 'too_long', params: { max: Number(issue.maximum) } };
      }
      if (issue.origin === 'array') {
        return { code: 'too_long', key: 'too_long_items', params: { max: Number(issue.maximum) } };
      }
      return outOfRange(undefined, Number(issue.maximum));
    case 'too_small':
      // Cùng mã `min_items` (như `too_long` ở trên); thông báo đếm ký tự với chuỗi, đếm mục với danh sách.
      if (issue.origin === 'string' && Number(issue.minimum) <= 1) return { code: 'required' };
      if (issue.origin === 'string') {
        return { code: 'min_items', key: 'too_short', params: { min: Number(issue.minimum) } };
      }
      if (issue.origin === 'array') {
        return { code: 'min_items', params: { min: Number(issue.minimum) } };
      }
      return outOfRange(Number(issue.minimum), undefined);
    case 'custom': {
      // Schema chủ động đặt `message` là một mã trường (vd. 'romance_topic', 'duplicate').
      if (!isFieldErrorCode(issue.message)) return { code: 'invalid_format' };
      if (issue.message === 'out_of_range') {
        // Refine có thể đưa cận qua `params: { min, max }`.
        return outOfRange(numberParam(issue.params, 'min'), numberParam(issue.params, 'max'));
      }
      // `params.text` chỉ do schema của form quản trị (src/components/admin/lib) đặt; schema của máy
      // chủ không bao giờ đặt (tests/unit/errors.test.ts kiểm), nên câu trả về từ API luôn theo mã.
      const text = (issue.params as { text?: unknown } | undefined)?.text;
      return typeof text === 'string' ? { code: issue.message, text } : { code: issue.message };
    }
    default:
      return { code: 'invalid_format' };
  }
}

/** Mỗi issue của zod thành một lỗi trường: `path` dạng chấm, `code` theo mục 7, câu theo errors.vi.json. */
export function fieldErrorsFromZod(error: ZodError): FieldError[] {
  return error.issues.map((issue) => {
    const { code, key, params, text } = mapIssue(issue);
    return {
      path: issue.path.map(String).join('.'),
      code,
      message: text ?? te(key ?? code, params),
    };
  });
}
