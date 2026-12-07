// Dữ liệu của form hồ sơ Reader (PG-12): giá trị đang sửa, dựng body gửi API (thuần), kiểm tra phía
// trình duyệt bằng schema dùng chung với server (lỗi mang cùng path với lỗi 400), danh sách kiểm tra
// đủ nội dung để hiện (VAL-13, DS-136) tính bằng `readerMissingFields` như danh sách Reader.
import { z } from 'zod';
import { ta } from '../../../i18n/t';
import type { MediaRef, ReaderRecord, ToolRecord } from '../../../shared/api-types';
import type { LocList, LocText } from '../../../shared/localized';
import {
  READER_MISSING_FIELD_ERRORS,
  readerMissingFields,
  type ReaderMissingField,
} from '../../../shared/readiness';
import { readerPublicHref } from '../../../shared/routes';
import { readerCreateSchema, readerUpdateSchema } from '../../../shared/schemas/reader';
import type { ReadinessItem } from '../ReadinessChecklist';

export type ReaderFormMode = 'create' | 'edit';

/** Audio hướng dẫn kết nối (Q-A14): cùng file giới thiệu, file riêng, chưa có. */
export type ConnectionChoice = 'same' | 'own' | 'none';

/**
 * Giá trị đang sửa. Trường chữ giữ chuỗi (rỗng = chưa có); media giữ `MediaRef` để xem trước, body
 * chỉ gửi id. `connection_audio` là file riêng (chỉ dùng khi `connection = 'own'`).
 */
export type ReaderFormState = {
  /** Đường dẫn hồ sơ; chỉ gửi khi tạo mới. */
  id: string;
  display_name: string;
  lineage_id: string;
  short_bio: { vi: string; en: string };
  full_bio: { vi: string; en: string };
  /** Bản tiếng Anh của danh sách chưa có ô sửa (F-AD11): giữ nguyên để không làm mất. */
  specialties: LocList;
  suited_audience: LocList;
  tool_ids: string[];
  thumbnail: MediaRef | null;
  intro_audio: MediaRef | null;
  connection: ConnectionChoice;
  connection_audio: MediaRef | null;
  deck_photos: MediaRef[];
  is_active: boolean;
  /** `updated_at` lúc mở form; chỉ gửi khi sửa. */
  expected_updated_at: string;
};

/** Body ghi chung của `POST` và `PUT /api/admin/readers` (api-specification.md mục 6.3). */
export type ReaderPayload = {
  display_name: string;
  lineage_id: string;
  short_bio: LocText | null;
  full_bio: LocText | null;
  specialties: LocList | null;
  suited_audience: LocList | null;
  tool_ids: string[];
  thumbnail_id: string | null;
  intro_audio_id: string | null;
  connection_audio_id: string | null;
  deck_photo_ids: string[];
  is_active: boolean;
};

const text = (value: LocText | null) => ({ vi: value?.vi ?? '', en: value?.en ?? '' });

/** Giá trị ban đầu từ bản ghi (sửa) hoặc form trống (thêm mới, mặc định đang ẩn). */
export function readerFormState(record: ReaderRecord | null): ReaderFormState {
  const intro = record?.intro_audio ?? null;
  const connection = record?.connection_audio ?? null;
  const choice: ConnectionChoice =
    connection === null ? 'none' : intro !== null && connection.id === intro.id ? 'same' : 'own';
  return {
    id: record?.id ?? '',
    display_name: record?.display_name ?? '',
    lineage_id: record?.lineage_id ?? '',
    short_bio: text(record?.short_bio ?? null),
    full_bio: text(record?.full_bio ?? null),
    specialties: record?.specialties ?? { vi: [] },
    suited_audience: record?.suited_audience ?? { vi: [] },
    tool_ids: record?.tool_ids ?? [],
    thumbnail: record?.thumbnail ?? null,
    intro_audio: intro,
    connection: choice,
    connection_audio: choice === 'own' ? connection : null,
    deck_photos: record?.deck_photos ?? [],
    is_active: record?.is_active ?? false,
    expected_updated_at: record?.updated_at ?? '',
  };
}

/** Chữ trống ở cả hai bản → `null` (mục 3.1); bản tiếng Anh trống thì bỏ. */
function locText(value: { vi: string; en: string }): LocText | null {
  if (value.vi.trim() === '' && value.en.trim() === '') return null;
  return value.en.trim() === '' ? { vi: value.vi } : { vi: value.vi, en: value.en };
}

function locList(value: LocList): LocList | null {
  const en = value.en ?? [];
  if (value.vi.length === 0 && en.length === 0) return null;
  return en.length > 0 ? { vi: value.vi, en } : { vi: value.vi };
}

/**
 * Body ghi từ giá trị đang sửa. `connectionSameAsIntro` (Q-A14): audio kết nối trỏ cùng file giới
 * thiệu; không thì gửi file riêng (`null` = chưa có). Dòng trống trong danh sách giữ nguyên để schema
 * báo lỗi đúng dòng.
 */
export function buildReaderPayload(
  state: ReaderFormState,
  opts: { connectionSameAsIntro: boolean },
): ReaderPayload {
  const introId = state.intro_audio?.id ?? null;
  return {
    display_name: state.display_name,
    lineage_id: state.lineage_id,
    short_bio: locText(state.short_bio),
    full_bio: locText(state.full_bio),
    specialties: locList(state.specialties),
    suited_audience: locList(state.suited_audience),
    tool_ids: state.tool_ids,
    thumbnail_id: state.thumbnail?.id ?? null,
    intro_audio_id: introId,
    connection_audio_id: opts.connectionSameAsIntro
      ? introId
      : (state.connection_audio?.id ?? null),
    deck_photo_ids: state.deck_photos.map((photo) => photo.id),
    is_active: state.is_active,
  };
}

/** Body của `POST` (kèm `id`) hoặc `PUT` (kèm `expected_updated_at`). */
export function readerRequestBody(state: ReaderFormState, mode: ReaderFormMode) {
  const payload = buildReaderPayload(
    // "Chưa có" bỏ qua file riêng còn giữ trong form (chọn lại "Dùng file riêng" thì có lại).
    state.connection === 'none' ? { ...state, connection_audio: null } : state,
    { connectionSameAsIntro: state.connection === 'same' },
  );
  return mode === 'create'
    ? { id: state.id, ...payload }
    : { ...payload, expected_updated_at: state.expected_updated_at };
}

/**
 * Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server (lỗi cùng path, cùng câu),
 * cộng hai lựa chọn audio kết nối thiếu file (PG-12 "Lỗi dữ liệu"): lỗi đặt ở nhóm lựa chọn
 * (`connection`, chỉ có ở form), câu riêng theo lựa chọn.
 */
export function readerFormSchema(mode: ReaderFormMode) {
  const body = mode === 'create' ? readerCreateSchema : readerUpdateSchema;
  return z.custom<ReaderFormState>().superRefine((state, ctx) => {
    const parsed = body.safeParse(readerRequestBody(state, mode), { reportInput: true });
    if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue({ ...issue });
    const missing =
      state.connection === 'same' && state.intro_audio === null
        ? ta('reader.connection.error.same')
        : state.connection === 'own' && state.connection_audio === null
          ? ta('reader.connection.error.own')
          : null;
    if (missing) {
      ctx.addIssue({
        code: 'custom',
        message: 'required',
        path: ['connection'],
        params: { text: missing },
      });
    }
  });
}

/** "Xem trên website": chỉ khi hồ sơ đã lưu (có id) và đang hiện. */
export function readerViewHref(saved: ReaderFormState): string | null {
  return saved.is_active && saved.id !== '' ? readerPublicHref(saved.id) : null;
}

/** Ảnh của các công cụ đang chọn, theo thứ tự công cụ (chỉ xem; sửa ở Danh mục). */
export function selectedTools(state: ReaderFormState, tools: readonly ToolRecord[]): ToolRecord[] {
  const byId = new Map(tools.map((tool) => [tool.id, tool]));
  return state.tool_ids.flatMap((id) => byId.get(id) ?? []);
}

/** Thứ tự danh sách kiểm tra như PG-12 khối 1. */
const READINESS_ORDER = [
  'thumbnail_id',
  'short_bio',
  'full_bio',
  'specialties',
  'intro_audio_id',
  'tool_ids',
  'deck_photo_ids',
] as const satisfies readonly ReaderMissingField[];

/**
 * Danh sách kiểm tra đủ nội dung (VAL-13): cùng hàm `readerMissingFields` với số "Còn thiếu N mục"
 * ở danh sách Reader; mỗi mục thiếu là link tới ô mang path lỗi 400 tương ứng.
 */
export function readerReadiness(
  state: ReaderFormState,
  tools: readonly ToolRecord[],
): ReadinessItem[] {
  const toolPhotoCount = selectedTools(state, tools).reduce((n, t) => n + t.photos.length, 0);
  const missing = new Set(
    readerMissingFields({
      shortBio: state.short_bio,
      fullBio: state.full_bio,
      specialties: state.specialties,
      thumbnailId: state.thumbnail?.id ?? null,
      introAudioId: state.intro_audio?.id ?? null,
      toolIds: state.tool_ids,
      deckPhotoCount: toolPhotoCount + state.deck_photos.length,
    }),
  );
  return READINESS_ORDER.map((field) => ({
    label: ta(`reader.ready.${field}`),
    ok: !missing.has(field),
    path: READER_MISSING_FIELD_ERRORS[field].path,
  }));
}
