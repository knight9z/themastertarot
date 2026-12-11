// So sánh ảnh chụp before/after của một dòng nhật ký thay đổi (CMP-79, TR-18). Hàm thuần: trả các
// trường đổi theo đường dẫn chấm (`short_bio.vi`); object lồng nhau đi vào từng khoá, mảng so theo cả
// giá trị. Giá trị thành chữ đọc được và ổn định; `null` là "trống" (hoặc phía không có: thêm, xoá).
// `auditValueText` đổi giá trị thành chữ như trang sửa hiện (tên Reader, tên file, "99.000đ", nhãn
// enum), dùng nhãn của các mục được tham chiếu do server đọc sẵn (`AuditRefs`).
import { t, ta, type AdminKey } from '../i18n/t';
import {
  DELIVERABLES,
  GUIDE_METHODS,
  MEDIA_KINDS,
  PACKAGE_METHODS,
  SITE_CONTENT_KEYS,
  TOOL_TYPES,
  type EntityType,
} from './enums';
import { formatFileSize, formatVnd } from './format';

export type FieldChange = { path: string; before: string | null; after: string | null };

/** Chữ của một giá trị (không trống) tại `path`. */
export type ValueFormat = (path: string, value: unknown) => string;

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

/** Chữ chung của một giá trị lá: mảng mỗi phần tử một dòng, phần tử object là JSON ổn định. */
function genericText(value: unknown): string {
  return Array.isArray(value) ? value.map(scalarText).join('\n') : scalarText(value);
}

/** Trống: `null`, `undefined`, chuỗi rỗng, mảng rỗng. */
const isEmpty = (value: unknown): boolean =>
  value === null || value === undefined || genericText(value) === '';

/** Khoá của hai phía: theo thứ tự của `after`, rồi các khoá chỉ có ở `before`. */
function keysOf(before: Plain | null, after: Plain | null): string[] {
  const keys = Object.keys(after ?? {});
  for (const key of Object.keys(before ?? {})) if (!keys.includes(key)) keys.push(key);
  return keys;
}

function walk(
  before: unknown,
  after: unknown,
  path: string,
  out: FieldChange[],
  format: ValueFormat,
): void {
  const objectOrEmpty = (v: unknown) => isPlain(v) || v === null || v === undefined;
  if ((isPlain(before) || isPlain(after)) && objectOrEmpty(before) && objectOrEmpty(after)) {
    const b = isPlain(before) ? before : null;
    const a = isPlain(after) ? after : null;
    for (const key of keysOf(b, a)) {
      walk(b?.[key], a?.[key], path === '' ? key : `${path}.${key}`, out, format);
    }
    return;
  }
  const emptyBefore = isEmpty(before);
  const emptyAfter = isEmpty(after);
  if (emptyBefore && emptyAfter) return;
  if (!emptyBefore && !emptyAfter && stableJson(before) === stableJson(after)) return;
  out.push({
    path,
    before: emptyBefore ? null : format(path, before),
    after: emptyAfter ? null : format(path, after),
  });
}

/**
 * Các trường khác nhau giữa hai ảnh chụp (so trên giá trị gốc). `before = null` (thêm) thì mọi trường
 * có giá trị nằm ở `after`; `after = null` (xoá) thì ngược lại. Mảng so theo toàn bộ giá trị. `format`
 * đổi giá trị thành chữ; mặc định mỗi phần tử mảng một dòng, phần tử object là JSON ổn định.
 */
export function diffFields(
  before: unknown,
  after: unknown,
  format: ValueFormat = (_path, value) => genericText(value),
): FieldChange[] {
  const out: FieldChange[] = [];
  walk(before, after, '', out, format);
  return out;
}

// --- Mục được tham chiếu trong ảnh chụp (id → tên) ---

export type AuditRefType = 'reader' | 'tool' | 'lineage' | 'category' | 'media';

/** Tên hiện tại của các mục được tham chiếu; id không có trong map là mục đã bị xoá. */
export type AuditRefs = Record<AuditRefType, ReadonlyMap<string, string>>;

export type AuditRefIds = Record<AuditRefType, Set<string>>;

/** Trường chứa id (một id hoặc mảng id) và loại mục được tham chiếu. */
const REF_FIELDS: Record<string, AuditRefType> = {
  lineage_id: 'lineage',
  category_id: 'category',
  tool_ids: 'tool',
  thumbnail_id: 'media',
  intro_audio_id: 'media',
  connection_audio_id: 'media',
  deck_photo_ids: 'media',
  photo_ids: 'media',
  infographic_ids: 'media',
};

const asIds = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter((v): v is string => typeof v === 'string');

const offeringReaderIds = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((o) => asIds(isPlain(o) ? o.reader_id : null)) : [];

export const emptyRefIds = (): AuditRefIds => ({
  reader: new Set(),
  tool: new Set(),
  lineage: new Set(),
  category: new Set(),
  media: new Set(),
});

/** Gom id được tham chiếu trong các ảnh chụp (trường id, mảng id, `offerings[].reader_id`). */
export function auditRefIds(snapshots: unknown[]): AuditRefIds {
  const out = emptyRefIds();
  for (const snapshot of snapshots) {
    if (!isPlain(snapshot)) continue;
    for (const [field, value] of Object.entries(snapshot)) {
      const type = Object.hasOwn(REF_FIELDS, field) ? REF_FIELDS[field] : undefined;
      if (type) for (const id of asIds(value)) out[type].add(id);
    }
    for (const id of offeringReaderIds(snapshot.offerings)) out.reader.add(id);
  }
  return out;
}

const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  (values as readonly unknown[]).includes(value);

/**
 * Chữ đọc được của giá trị trường `path` trong ảnh chụp của `entityType`, như trang sửa hiện: id →
 * tên (mục đã xoá: "id (đã xoá)"), Reader nhận gói (đang tắt có ghi chú), giá "99.000đ", dung lượng,
 * Đang bật/Đang tắt, nhãn enum. Trường khác (gồm LocText) hiện như `diffFields` mặc định.
 */
export function auditValueText(
  entityType: EntityType,
  refs: AuditRefs,
  path: string,
  value: unknown,
): string {
  const refLabel = (type: AuditRefType, id: string) =>
    refs[type].get(id) ?? ta('history.goneRef', { id });
  const lines = (items: string[]) => items.join('\n');
  const field = path.includes('.') ? null : path;
  const refType = field !== null && Object.hasOwn(REF_FIELDS, field) ? REF_FIELDS[field] : null;

  if (refType) return lines(asIds(value).map((id) => refLabel(refType, id)));
  switch (field) {
    case 'offerings':
      if (!Array.isArray(value)) break;
      return lines(
        value.filter(isPlain).map((o) => {
          const name = refLabel('reader', String(o.reader_id));
          return o.is_active === false ? ta('history.value.offeringOff', { name }) : name;
        }),
      );
    case 'package_offerings':
      // Ảnh chụp khi xoá Reader: gói ghi theo id (đường dẫn gói).
      if (!Array.isArray(value)) break;
      return lines(
        value.filter(isPlain).map((o) => {
          const name = String(o.package_id);
          return o.is_active === false ? ta('history.value.offeringOff', { name }) : name;
        }),
      );
    case 'price_vnd':
      if (typeof value === 'number') return formatVnd(value);
      break;
    case 'size_bytes':
      if (typeof value === 'number') return formatFileSize(value);
      break;
    case 'is_active':
      if (typeof value === 'boolean') {
        return ta(value ? 'history.value.active' : 'history.value.inactive');
      }
      break;
    case 'deliverables':
      if (!Array.isArray(value)) break;
      return lines(value.map((d) => (oneOf(DELIVERABLES, d) ? t(`deliverable.${d}`) : String(d))));
    case 'method':
      if (entityType === 'package' && oneOf(PACKAGE_METHODS, value)) {
        return ta(`package.method.${value}`);
      }
      if (entityType === 'draw_guide' && oneOf(GUIDE_METHODS, value)) {
        return ta(`guide.method.${value}`);
      }
      break;
    case 'type':
      if (entityType === 'tool' && oneOf(TOOL_TYPES, value)) return ta(`toolType.${value}`);
      break;
    case 'kind':
      if (entityType === 'media' && oneOf(MEDIA_KINDS, value)) return ta(`library.filter.${value}`);
      break;
    case 'key':
      if (entityType === 'site_content' && oneOf(SITE_CONTENT_KEYS, value)) {
        return ta(`content.label.${value}`);
      }
      break;
  }
  return genericText(value);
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
  package_offerings: 'history.field.package_offerings',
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
