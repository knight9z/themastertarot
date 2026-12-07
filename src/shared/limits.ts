// Giới hạn độ dài và dung lượng dùng chung cho zod schema và giao diện quản trị.
export const LIMITS = {
  displayName: 80,
  name: 120,
  shortText: 600,
  listItem: 120,
  listItems: 20,
  markdown: 20000,
  blessing: 1000,
  photos: 20,
  jsonBodyBytes: 262144,
  uploadBytes: 20971520,
} as const;
