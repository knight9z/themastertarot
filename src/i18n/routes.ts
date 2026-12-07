// File thuần: không đọc JSON, không import src/shared/ hay src/server/.
// Giai đoạn 1 chỉ phục vụ `vi`; đường dẫn `en` là chỗ giữ cho Giai đoạn 2 (chưa có trang /en/).
export type Locale = 'vi' | 'en';

export const ROUTES = {
  home: { vi: '/', en: '/en/' },
  about: { vi: '/ve-chung-toi', en: '/en/about-us' },
  services: { vi: '/dich-vu', en: '/en/services' },
  process: { vi: '/quy-trinh', en: '/en/process' },
  drawGuide: { vi: '/huong-dan-trai-bai', en: '/en/draw-guide' },
  blessing: { vi: '/thong-diep-vu-tru', en: '/en/cosmic-message' },
} as const satisfies Record<string, Record<Locale, string>>;

export type RouteName = keyof typeof ROUTES;

export function localizedPath(name: RouteName, locale: Locale): string {
  return ROUTES[name][locale];
}
