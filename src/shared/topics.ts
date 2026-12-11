// BR-01: không có chủ đề tình cảm. Nguồn: api-specification.md mục 6.5. Dùng cho tên chủ đề và
// "Sở trường" của Reader (VAL-15).
import type { LocText } from './localized';

/**
 * Chữ thường, bỏ ký tự định dạng (`\p{Cf}`: zero-width, soft hyphen… hay lẫn khi dán chữ), bỏ dấu,
 * `đ` -> `d`, gộp khoảng trắng.
 */
export function normalizeVi(s: string): string {
  return s
    .replace(/\p{Cf}/gu, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export const ROMANCE_TERMS: readonly string[] = [
  'tinh cam',
  'tinh yeu',
  'nguoi yeu',
  'hen ho',
  'tinh duyen',
  'yeu duong',
  'love',
  'romance',
  'romantic',
  'dating',
];

/**
 * So khớp chuỗi con trên chuỗi đã chuẩn hoá (chặn thừa được chấp nhận). Dấu câu và ký hiệu (`-`,
 * `_`, `/`, `.`…) coi như khoảng trắng, để "Tình-cảm" cũng khớp "tinh cam".
 */
export function isRomanceTopic(name: string): boolean {
  const n = normalizeVi(name.replace(/[\p{P}\p{S}]+/gu, ' '));
  return ROMANCE_TERMS.some((term) => n.includes(term));
}

/** Tên chủ đề (mọi bản ngôn ngữ) là chủ đề tình cảm: bản dịch vô hại không che bản kia. */
export function isRomanceName(name: LocText): boolean {
  return Object.values(name).some((n) => typeof n === 'string' && isRomanceTopic(n));
}
