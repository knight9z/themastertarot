// BR-01: không có chủ đề tình cảm. Nguồn: api-specification.md mục 6.5.
import type { LocText } from './localized';

/** Chữ thường, bỏ dấu, `đ` -> `d`, gộp khoảng trắng. */
export function normalizeVi(s: string): string {
  return s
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
  'love',
  'romance',
  'dating',
];

/** So khớp chuỗi con trên chuỗi đã chuẩn hoá (chặn thừa được chấp nhận). */
export function isRomanceTopic(name: string): boolean {
  const n = normalizeVi(name);
  return ROMANCE_TERMS.some((term) => n.includes(term));
}

/** Tên chủ đề (mọi bản ngôn ngữ) là chủ đề tình cảm: bản dịch vô hại không che bản kia. */
export function isRomanceName(name: LocText): boolean {
  return [name.vi, name.en].some((n) => n !== undefined && isRomanceTopic(n));
}
