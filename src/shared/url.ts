// Kiểm tra chuỗi parse được thành URL, chạy được ở mọi trình duyệt cần hỗ trợ (NFR-03).
// Không dùng `URL.canParse`: WebKit trước Safari 17 (iOS 16, trình duyệt trong app Zalo, Facebook) chưa
// có, gọi sẽ ném lỗi. Schema trong src/shared/ chạy cả ở island quản trị nên phải dùng hàm này.
export function canParseUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Link `https://` của cài đặt chung (VAL-23): `https://` chữ thường (khớp `CHECK ... LIKE 'https://_%'`
 * của D1), không khoảng trắng, không ký tự điều khiển hay ký tự ẩn (`\p{C}`, vd. ký tự rộng 0), parse
 * được và không có tên đăng nhập, mật khẩu. Dùng chung cho schema ghi và ô link của trang quản trị.
 */
export function isSettingsUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value) || /\p{C}/u.test(value)) return false;
  try {
    const url = new URL(value);
    return url.username === '' && url.password === '';
  } catch {
    return false;
  }
}
