// Nhãn đọc được của một mục trong nhật ký, lấy từ ảnh chụp before/after (hàm thuần).
import { ta } from '../i18n/t';
import type { EntityType } from './enums';

const MAX_LABEL = 60;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function vi(value: unknown): string | null {
  return str(asRecord(value)?.vi);
}

function truncate(text: string): string {
  const chars = [...text];
  return chars.length > MAX_LABEL ? `${chars.slice(0, MAX_LABEL).join('')}…` : text;
}

/** Trả chuỗi rỗng khi ảnh chụp không có trường nào dùng làm nhãn; nơi gọi tự thay bằng mã. */
export function auditEntityLabel(type: EntityType, before: unknown, after: unknown): string {
  if (type === 'site_settings') return ta('audit.entity.site_settings');
  const row = asRecord(after ?? before);
  if (!row) return '';
  const label =
    vi(row.name) ?? str(row.display_name) ?? vi(row.text) ?? str(row.key) ?? str(row.method);
  return label ? truncate(label) : '';
}
