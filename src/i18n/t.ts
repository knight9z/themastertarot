import admin from './admin.vi.json';
import errors from './errors.vi.json';
import ui from './ui.vi.json';

// Giai đoạn 1 chỉ có tiếng Việt; thêm `en` là thêm bộ JSON và chọn theo locale ở đây.
export type UiKey = keyof typeof ui;
export type AdminKey = keyof typeof admin;
// Mã lỗi, mã lỗi trường và các mẫu phụ của chúng (vd. out_of_range_min).
export type ErrorKey = keyof typeof errors;
type Params = Record<string, string | number>;

function format(template: string, key: string, params?: Params): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    if (params && name in params) return String(params[name]);
    if (import.meta.env?.DEV) {
      console.warn(`[i18n] Thiếu tham số "${name}" cho khoá "${key}"`);
    }
    return placeholder;
  });
}

export function t(key: UiKey, params?: Params): string {
  return format(ui[key], key, params);
}

export function ta(key: AdminKey, params?: Params): string {
  return format(admin[key], key, params);
}

export function te(code: ErrorKey, params?: Params): string {
  // Mã lạ (vd. mã mới của server chưa có bản dịch) thì dùng thông báo chung, không ném lỗi.
  const template = (errors as Record<string, string>)[code] ?? errors.INTERNAL_ERROR;
  return format(template, code, params);
}
