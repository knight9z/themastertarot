// Giới hạn độ dài và dung lượng dùng chung cho zod schema và giao diện quản trị.
export const LIMITS = {
  displayName: 80,
  name: 120,
  shortText: 600,
  listItem: 120,
  listItems: 20,
  markdown: 20000,
  blessing: 1000,
  /** Số thông điệp mỗi lần "Xem thêm" ở `/admin/blessings` (PG-20, api-specification mục 3.5). */
  blessingPage: 30,
  /**
   * Trần `?page=N` của `/admin/blessings` (trang cộng dồn N × 30 dòng): 50 × 30 = 1.500 thông điệp,
   * hơn bốn năm nếu mỗi ngày thêm một thông điệp. Chặn request đòi D1 trả số dòng không giới hạn.
   */
  blessingMaxPages: 50,
  /** Số dòng mỗi lần "Xem thêm" ở `/admin/history` (PG-23, api-specification mục 3.5). */
  historyPage: 30,
  /**
   * Trần `?page=N` của `/admin/history` (trang cộng dồn N × 30 dòng): 10 × 30 = 300 dòng. Mỗi dòng mang
   * hai ảnh chụp JSON (một trường Markdown tối đa 20.000 ký tự), trang phải đọc, so sánh và render tất
   * cả trong một request (ngân sách CPU, AR-02), nên trần thấp hơn thông điệp vũ trụ. Tới trần thì
   * dòng cũ hơn xem bằng link "Xem các thay đổi cũ hơn" (mốc keyset `?before=<occurred_at>_<id>` của
   * dòng cuối đã hiện, giữ bộ lọc), mở một khung 300 dòng mới.
   */
  historyMaxPages: 10,
  photos: 20,
  /** Link của cài đặt chung (VAL-23). */
  url: 2048,
  /** Email liên hệ của cài đặt chung (RFC 5321). */
  email: 254,
  jsonBodyBytes: 262144,
  uploadBytes: 20971520,
} as const;
