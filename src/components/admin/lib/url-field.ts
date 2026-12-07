// Trạng thái ô link (CMP-61, VAL-23): lỗi hiện dưới ô và nút "Mở thử". Cùng quy tắc với schema ghi
// của cài đặt chung (src/shared/schemas/site-settings.ts): `https://`, không khoảng trắng, parse được.

export type UrlFieldError = 'required' | 'http' | 'not_https' | 'invalid';

export function urlFieldState(
  value: string,
  opts: { required: boolean; saving?: boolean },
): { canTry: boolean; error: UrlFieldError | null } {
  const url = value.trim();
  let error: UrlFieldError | null = null;
  if (url === '') error = opts.required ? 'required' : null;
  else if (/^http:\/\//i.test(url)) error = 'http';
  else if (!/^https:\/\//i.test(url)) error = 'not_https';
  else if (!/^https:\/\/\S+$/i.test(url) || !URL.canParse(url)) error = 'invalid';
  return { canTry: url !== '' && error === null && !opts.saving, error };
}
