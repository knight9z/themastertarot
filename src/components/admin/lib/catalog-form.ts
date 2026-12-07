// Dữ liệu của danh sách sửa tại chỗ (CatalogList, CMP-72): dòng chảy, công cụ, nhóm dịch vụ (PG-15)
// và chủ đề (PG-16). Thuần: chuẩn hoá bản ghi thành một dòng, giá trị đang sửa, body gửi API, kiểm tra
// trước khi gửi bằng schema dùng chung với server (lỗi cùng path, cùng câu), chữ của dòng.
// Mục mới không có ô đường dẫn: "Mã nội bộ" tự tạo từ tên (`suggestSlug`), nên lỗi của `id` (trùng,
// sai dạng) báo ở ô tên ("báo là trùng tên", CMP-72).
import { z } from 'zod';
import { ta } from '../../../i18n/t';
import type {
  CategoryRecord,
  FieldError,
  LineageRecord,
  MediaRef,
  ToolRecord,
  TopicRecord,
  Usage,
} from '../../../shared/api-types';
import type { ToolType } from '../../../shared/enums';
import type { LocText } from '../../../shared/localized';
import { PACKAGE_LIST_HREF, READER_LIST_HREF, readerPublicHref } from '../../../shared/routes';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  lineageCreateSchema,
  lineageUpdateSchema,
  toolCreateSchema,
  toolUpdateSchema,
} from '../../../shared/schemas/catalog';
import { topicCreateSchema, topicUpdateSchema } from '../../../shared/schemas/topic';
import { suggestSlug } from '../../../shared/slug';
import type { ApiFailure } from './api';
import type { FieldMeta } from './form-state';
import { locTextOf, textPair, type TextPair } from './loc-text';

/** Collection của API (`/api/admin/<kind>`, `sort-order/<kind>`) và cũng là loại danh sách. */
export type CatalogKind = 'lineages' | 'tools' | 'categories' | 'topics';

export type CatalogFormMode = 'create' | 'edit';

export type CatalogRecord = LineageRecord | ToolRecord | CategoryRecord | TopicRecord;

/** Một dòng của danh sách: các trường của mọi loại (không dùng thì `null`, rỗng) và nơi đang dùng. */
export type CatalogItem = {
  id: string;
  name: LocText;
  figure: LocText | null;
  type: ToolType | null;
  photos: MediaRef[];
  usages: Usage[];
  updated_at: string;
};

export const catalogApi = (kind: CatalogKind): string => `/api/admin/${kind}`;

export function catalogItem(record: CatalogRecord, usages: readonly Usage[] = []): CatalogItem {
  return {
    id: record.id,
    name: record.name,
    figure: 'figure' in record ? record.figure : null,
    type: 'type' in record ? record.type : null,
    photos: 'photos' in record ? record.photos : [],
    usages: [...usages],
    updated_at: record.updated_at,
  };
}

/** Giá trị đang sửa của một dòng (mọi loại dùng chung một dạng; loại nào dùng trường nào thì gửi đó). */
export type CatalogFormState = {
  name: TextPair;
  figure: TextPair;
  type: ToolType;
  photos: MediaRef[];
  /** `updated_at` lúc mở form; chỉ gửi khi sửa. */
  expected_updated_at: string;
};

/** Mục mới: loại công cụ mặc định là Bộ bài Tarot (bản mẫu PG-15). */
export function catalogFormState(_kind: CatalogKind, item: CatalogItem | null): CatalogFormState {
  return {
    name: textPair(item?.name ?? null),
    figure: textPair(item?.figure ?? null),
    type: item?.type ?? 'tarot_deck',
    photos: item?.photos ?? [],
    expected_updated_at: item?.updated_at ?? '',
  };
}

/** "Mã nội bộ" của mục mới, tự tạo từ tên tiếng Việt. */
export const catalogSlug = (name: string): string => suggestSlug(name);

/** Body của `POST` (kèm `id` tạo từ tên) hoặc `PUT` (kèm `expected_updated_at`), mục 6.5. */
export function catalogRequestBody(
  kind: CatalogKind,
  mode: CatalogFormMode,
  state: CatalogFormState,
) {
  const name = locTextOf(state.name);
  const fields =
    kind === 'lineages'
      ? { name, figure: locTextOf(state.figure) }
      : kind === 'tools'
        ? { name, type: state.type, photo_ids: state.photos.map((p) => p.id) }
        : { name };
  return mode === 'create'
    ? { id: catalogSlug(state.name.vi), ...fields }
    : { ...fields, expected_updated_at: state.expected_updated_at };
}

const SCHEMAS = {
  lineages: { create: lineageCreateSchema, edit: lineageUpdateSchema },
  tools: { create: toolCreateSchema, edit: toolUpdateSchema },
  categories: { create: categoryCreateSchema, edit: categoryUpdateSchema },
  topics: { create: topicCreateSchema, edit: topicUpdateSchema },
} as const;

const idTakenText = (kind: CatalogKind, name: string) =>
  ta('catalog.idTaken', { what: ta(`catalog.${kind}.what`), name: name.trim() });

/**
 * Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server. Lỗi của `id` (mã tạo từ tên
 * quá ngắn) và tên trùng một mục đã có (`takenIds`) đặt ở ô tên. Chủ đề tình cảm bị chặn ở đây bằng
 * `romance_topic` của schema chủ đề (VAL-15).
 */
export function catalogFormSchema(
  kind: CatalogKind,
  mode: CatalogFormMode,
  takenIds: readonly string[],
) {
  const body = SCHEMAS[kind][mode];
  return z.custom<CatalogFormState>().superRefine((state, ctx) => {
    const parsed = body.safeParse(catalogRequestBody(kind, mode, state), { reportInput: true });
    const nameEmpty = state.name.vi.trim() === '';
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] !== 'id') {
          ctx.addIssue({ ...issue });
        } else if (!nameEmpty) {
          ctx.addIssue({
            code: 'custom',
            message: 'invalid_format',
            path: ['name', 'vi'],
            params: { text: ta('catalog.idInvalid') },
          });
        }
      }
    }
    if (mode === 'create' && !nameEmpty && takenIds.includes(catalogSlug(state.name.vi))) {
      ctx.addIssue({
        code: 'custom',
        message: 'duplicate',
        path: ['name', 'vi'],
        params: { text: idTakenText(kind, state.name.vi) },
      });
    }
  });
}

/**
 * 409 `ID_TAKEN` (adminFetch gắn lỗi vào `id`): mục mới không có ô mã, nên báo ở ô tên là trùng tên.
 * Lỗi khác giữ nguyên.
 */
export function withNameForId(kind: CatalogKind, result: ApiFailure, name: string): ApiFailure {
  const body = result.error?.error;
  if (!body?.fields?.some((f) => f.path === 'id')) return result;
  const fields: FieldError[] = body.fields.map((f) =>
    f.path === 'id'
      ? {
          path: 'name.vi',
          code: f.code,
          message: f.code === 'duplicate' ? idTakenText(kind, name) : ta('catalog.idInvalid'),
        }
      : f,
  );
  return { ...result, error: { error: { ...body, fields } } };
}

/** Nhãn các trường cho tóm tắt lỗi (từ hai lỗi) và ô sao chép khi 409 (`copy`). */
export function catalogFieldMeta(kind: CatalogKind): FieldMeta[] {
  const nameLabel = ta(`catalog.${kind}.nameLabel`);
  const fields: FieldMeta[] = [
    { path: 'name.vi', label: nameLabel, copy: true },
    { path: 'name.en', label: ta('catalog.field.en', { label: nameLabel }), copy: true },
  ];
  if (kind === 'lineages') {
    const figure = ta('catalog.lineages.figureLabel');
    fields.push(
      { path: 'figure.vi', label: figure, copy: true },
      { path: 'figure.en', label: ta('catalog.field.en', { label: figure }), copy: true },
    );
  }
  if (kind === 'tools') {
    fields.push(
      { path: 'type', label: ta('catalog.tools.typeLabel') },
      { path: 'photo_ids', label: ta('catalog.tools.photos') },
    );
  }
  return fields;
}

const names = (usages: readonly Usage[]) => usages.map((u) => u.label).join(', ');

/** Dòng "Dùng trong hồ sơ: …" / "N gói: …"; chủ đề không có nơi dùng → `null`. */
export function usageLine(kind: CatalogKind, item: CatalogItem): string | null {
  switch (kind) {
    case 'lineages':
    case 'tools':
      return item.usages.length
        ? ta('catalog.usedReaders', { names: names(item.usages) })
        : ta('catalog.unusedReaders');
    case 'categories':
      return item.usages.length
        ? ta('catalog.usedPackages', { n: item.usages.length, names: names(item.usages) })
        : ta('catalog.unusedPackages');
    case 'topics':
      return null;
  }
}

/** Dòng phụ: nhân vật của dòng chảy; loại và số ảnh của công cụ. */
export function subLine(kind: CatalogKind, item: CatalogItem): string | null {
  if (kind === 'lineages') return item.figure?.vi ?? null;
  if (kind !== 'tools' || item.type === null) return null;
  const type = ta(`toolType.${item.type}`);
  return item.photos.length
    ? ta('catalog.tools.sub', { type, n: item.photos.length })
    : ta('catalog.tools.subNoPhoto', { type });
}

/** Câu "Hiện trong phần chi tiết của …" của ảnh bộ bài. */
export function toolPhotosHint(item: CatalogItem | null): string {
  const lead = item?.usages.length
    ? ta('catalog.tools.photosHintUsed', { names: names(item.usages) })
    : ta('catalog.tools.photosHint');
  return `${lead} ${ta('catalog.tools.photosOrder')}`;
}

/** "Xem trên website" sau khi lưu một dòng. */
export function catalogViewHref(kind: CatalogKind, item: CatalogItem): string {
  if (kind === 'categories' || kind === 'topics') return PACKAGE_LIST_HREF;
  const reader = kind === 'tools' ? item.usages.find((u) => u.entity_type === 'reader') : undefined;
  return reader ? readerPublicHref(reader.entity_id) : READER_LIST_HREF;
}
