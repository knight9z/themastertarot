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
  photos: 20,
  jsonBodyBytes: 262144,
  uploadBytes: 20971520,
} as const;
