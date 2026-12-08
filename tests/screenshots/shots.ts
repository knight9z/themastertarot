// Ảnh của hướng dẫn sử dụng (docs/operations/admin-guide.md), chụp bằng `npm run docs:screenshots`
// vào docs/operations/images/. tests/unit/operations-docs.test.ts kiểm hướng dẫn dùng đúng bộ ảnh này.
export const SHOTS = {
  home: 'trang-dau.png',
  menu: 'menu.png',
  visible: 'hien-tren-website.png',
  thumbnail: 'anh-dai-dien.png',
  uploaded: 'anh-moi-chua-luu.png',
  saved: 'da-luu.png',
  audio: 'audio.png',
  hide: 'an-ho-so.png',
  notAllowed: 'chua-cap-quyen.png',
  settings: 'cai-dat-chung.png',
} as const;
