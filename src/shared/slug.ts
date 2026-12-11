import { normalizeVi } from './topics';

const MAX_SLUG = 64;

/** Gợi ý slug từ tên; không bao giờ trả `new` (D-20: trùng đường dẫn tạo mới). */
export function suggestSlug(name: string): string {
  const slug = normalizeVi(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .replace(/-+$/, '');
  return slug === 'new' ? 'new-1' : slug;
}
