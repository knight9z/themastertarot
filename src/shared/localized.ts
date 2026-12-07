// Giá trị đa ngôn ngữ (database-design.md mục 2.1). `Locale` khai báo một lần ở src/i18n/routes.ts.
import { z } from 'zod';
import type { Locale } from '../i18n/routes';

export type { Locale };

export type LocText = { vi: string; en?: string };
export type LocList = { vi: string[]; en?: string[] };

export const locTextSchema = z.object({
  vi: z.string().refine((s) => s.trim().length > 0),
  en: z.string().optional(),
});
export const locListSchema = z.object({
  vi: z.array(z.string()),
  en: z.array(z.string()).optional(),
});

/** Lấy bản theo locale; thiếu hoặc rỗng thì dùng `vi`. */
export function localize(value: LocText | null, locale: Locale): string | null {
  if (!value) return null;
  if (locale === 'en' && value.en !== undefined && value.en.trim() !== '') return value.en;
  return value.vi;
}

export function localizeList(value: LocList | null, locale: Locale): string[] {
  if (!value) return [];
  if (locale === 'en' && value.en !== undefined && value.en.length > 0) return value.en;
  return value.vi;
}
