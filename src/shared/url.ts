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
