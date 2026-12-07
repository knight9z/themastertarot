// So sánh ảnh chụp before/after của một dòng nhật ký thay đổi (CMP-79, TR-18). Hàm thuần: trả các
// trường đổi theo đường dẫn chấm (`short_bio.vi`); object lồng nhau đi vào từng khoá, mảng so theo cả
// giá trị. Giá trị thành chữ đọc được và ổn định; `null` là "trống" (hoặc phía không có: thêm, xoá).
import { ta, type AdminKey } from '../i18n/t';

export type FieldChange = { path: string; before: string | null; after: string | null };

type Plain = Record<string, unknown>;

const isPlain = (value: unknown): value is Plain =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** JSON khoá xếp theo thứ tự chữ cái: cùng giá trị luôn cùng chuỗi, không phụ thuộc thứ tự khoá. */
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (isPlain(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

function scalarText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return ta(value ? 'history.value.yes' : 'history.value.no');
  if (typeof value === 'number') return String(value);
  return stableJson(value);
}

/** Chữ hiển thị của một giá trị lá; trống (`null`, `undefined`, chuỗi rỗng, mảng rỗng) → `null`. */
function display(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = Array.isArray(value) ? value.map(scalarText).join('\n') : scalarText(value);
  return text === '' ? null : text;
}

/** Khoá của hai phía: theo thứ tự của `after`, rồi các khoá chỉ có ở `before`. */
function keysOf(before: Plain | null, after: Plain | null): string[] {
  const keys = Object.keys(after ?? {});
  for (const key of Object.keys(before ?? {})) if (!keys.includes(key)) keys.push(key);
  return keys;
}

function walk(before: unknown, after: unknown, path: string, out: FieldChange[]): void {
  const objectOrEmpty = (v: unknown) => isPlain(v) || v === null || v === undefined;
  if ((isPlain(before) || isPlain(after)) && objectOrEmpty(before) && objectOrEmpty(after)) {
    const b = isPlain(before) ? before : null;
    const a = isPlain(after) ? after : null;
    for (const key of keysOf(b, a)) {
      walk(b?.[key], a?.[key], path === '' ? key : `${path}.${key}`, out);
    }
    return;
  }
  const shownBefore = display(before);
  const shownAfter = display(after);
  if (
    shownBefore === shownAfter &&
    (shownBefore === null || stableJson(before) === stableJson(after))
  )
    return;
  out.push({ path, before: shownBefore, after: shownAfter });
}

/**
 * Các trường khác nhau giữa hai ảnh chụp. `before = null` (thêm) thì mọi trường có giá trị nằm ở
 * `after`; `after = null` (xoá) thì ngược lại. Mảng so theo toàn bộ giá trị, hiện mỗi phần tử một
 * dòng (phần tử object là JSON ổn định).
 */
export function diffFields(before: unknown, after: unknown): FieldChange[] {
  const out: FieldChange[] = [];
  walk(before, after, '', out);
  return out;
}

// Nhãn dễ hiểu của trường cấp đầu trong ảnh chụp (tên cột snake_case của API, mục 3.1).
const FIELD_LABELS: Record<string, AdminKey> = {
  id: 'history.field.id',
  key: 'history.field.key',
  method: 'history.field.method',
  display_name: 'history.field.display_name',
  name: 'history.field.name',
  figure: 'history.field.figure',
  title: 'history.field.title',
  author: 'history.field.author',
  type: 'history.field.type',
  lineage_id: 'history.field.lineage_id',
  category_id: 'history.field.category_id',
  short_bio: 'history.field.short_bio',
  full_bio: 'history.field.full_bio',
  specialties: 'history.field.specialties',
  suited_audience: 'history.field.suited_audience',
  tool_ids: 'history.field.tool_ids',
  thumbnail_id: 'history.field.thumbnail_id',
  intro_audio_id: 'history.field.intro_audio_id',
  connection_audio_id: 'history.field.connection_audio_id',
  deck_photo_ids: 'history.field.deck_photo_ids',
  photo_ids: 'history.field.photo_ids',
  infographic_ids: 'history.field.infographic_ids',
  summary: 'history.field.summary',
  description: 'history.field.description',
  price_vnd: 'history.field.price_vnd',
  max_questions: 'history.field.max_questions',
  deliverables: 'history.field.deliverables',
  turnaround_days_min: 'history.field.turnaround_days_min',
  turnaround_days_max: 'history.field.turnaround_days_max',
  follow_up_scope: 'history.field.follow_up_scope',
  offerings: 'history.field.offerings',
  body: 'history.field.body',
  option_reader_draws: 'history.field.option_reader_draws',
  option_self_draw: 'history.field.option_self_draw',
  value: 'history.field.value',
  text: 'history.field.text',
  is_active: 'history.field.is_active',
  sort_order: 'history.field.sort_order',
  booking_form_url: 'history.field.booking_form_url',
  fanpage_url: 'history.field.fanpage_url',
  messenger_url: 'history.field.messenger_url',
  contact_email: 'history.field.contact_email',
  kind: 'history.field.kind',
  content_type: 'history.field.content_type',
  size_bytes: 'history.field.size_bytes',
  width: 'history.field.width',
  height: 'history.field.height',
  original_filename: 'history.field.original_filename',
  r2_key: 'history.field.r2_key',
  uploaded_by: 'history.field.uploaded_by',
  created_at: 'history.field.created_at',
  updated_at: 'history.field.updated_at',
};

/** "Mô tả ngắn", "Mô tả ngắn (tiếng Anh)"; trường lạ giữ nguyên đường dẫn. */
export function auditFieldLabel(path: string): string {
  const [top = '', ...rest] = path.split('.');
  if (!Object.hasOwn(FIELD_LABELS, top)) return path;
  const label = ta(FIELD_LABELS[top] as AdminKey);
  const last = rest.at(-1);
  if (rest.length === 1 && last === 'vi') return label;
  if (rest.length === 1 && last === 'en') return ta('history.field.enSuffix', { label });
  return rest.length === 0 ? label : `${label} (${rest.join('.')})`;
}
