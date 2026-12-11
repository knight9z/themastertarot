// Các loại file media website nhận (api-specification.md mục 6.9, VAL-16, TD-13): một danh sách
// dùng chung cho kiểm tra phía trình duyệt (đuôi, `file.type`, thuộc tính `accept`) và kiểu đuôi
// của server. Server vẫn quyết theo magic bytes (src/server/modules/media/file-type.ts); trình
// duyệt chỉ chặn sớm những file chắc chắn sai để không tải 20 MB rồi mới bị từ chối.
import type { MediaContentType, MediaKind } from './enums';
import { formatDuration, formatFileSize } from './format';

export type MediaExt = 'jpg' | 'png' | 'webp' | 'mp3' | 'm4a';

export type MediaFormat = {
  contentType: MediaContentType;
  kind: MediaKind;
  /** Đuôi server dùng cho khoá R2. */
  ext: MediaExt;
  /** Tên loại hiện cho người dùng ("JPG, 1200 × 1800, 236 KB"). */
  label: string;
  /** Đuôi tên file trình duyệt nhận (chữ thường, không dấu chấm). */
  extensions: readonly string[];
  /** Các `file.type` trình duyệt có thể báo cho loại này (điện thoại báo M4A theo nhiều cách). */
  mimeTypes: readonly string[];
};

export const MEDIA_FORMATS: readonly MediaFormat[] = [
  {
    contentType: 'image/jpeg',
    kind: 'image',
    ext: 'jpg',
    label: 'JPG',
    extensions: ['jpg', 'jpeg', 'jfif'],
    mimeTypes: ['image/jpeg'],
  },
  {
    contentType: 'image/png',
    kind: 'image',
    ext: 'png',
    label: 'PNG',
    extensions: ['png'],
    mimeTypes: ['image/png'],
  },
  {
    contentType: 'image/webp',
    kind: 'image',
    ext: 'webp',
    label: 'WebP',
    extensions: ['webp'],
    mimeTypes: ['image/webp'],
  },
  {
    contentType: 'audio/mpeg',
    kind: 'audio',
    ext: 'mp3',
    label: 'MP3',
    extensions: ['mp3'],
    mimeTypes: ['audio/mpeg', 'audio/mp3'],
  },
  {
    contentType: 'audio/mp4',
    kind: 'audio',
    ext: 'm4a',
    label: 'M4A',
    extensions: ['m4a'],
    mimeTypes: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  },
];

/** Loại của bản ghi media theo `content_type`. */
export function mediaFormatOf(contentType: string): MediaFormat | undefined {
  return MEDIA_FORMATS.find((f) => f.contentType === contentType);
}

function extensionOf(name: string): string | null {
  const match = /\.([^./\\]+)$/.exec(name.trim());
  return match?.[1] ? match[1].toLowerCase() : null;
}

function mimeOf(type: string): string | null {
  const mime = type.split(';')[0]?.trim().toLowerCase();
  return mime ? mime : null;
}

// Loại chắc chắn không nhận (server không nhận theo magic bytes), kèm kind người dùng định tải để
// chọn câu báo. Map (không phải object) để đuôi như `constructor` không khớp thuộc tính prototype.
const REJECTED_EXTENSIONS: ReadonlyMap<string, MediaKind> = new Map(
  Object.entries({
    heic: 'image',
    heif: 'image',
    avif: 'image',
    gif: 'image',
    svg: 'image',
    bmp: 'image',
    tif: 'image',
    tiff: 'image',
    wav: 'audio',
    wave: 'audio',
    aif: 'audio',
    aiff: 'audio',
    flac: 'audio',
    ogg: 'audio',
    oga: 'audio',
    opus: 'audio',
    amr: 'audio',
    caf: 'audio',
    wma: 'audio',
  } satisfies Record<string, MediaKind>),
);

/** `type` chung chung: trình duyệt không biết loại (rỗng cũng vậy, xem `mimeOf`). */
const GENERIC_MIME_TYPES = new Set(['application/octet-stream', 'binary/octet-stream']);

const REJECTED_MIME_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/avif',
  'image/gif',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'audio/aiff',
  'audio/x-aiff',
  'audio/amr',
]);

/**
 * `file.type` nói gì về loại file: loại không nhận (`rejected`), ảnh, audio, video, `other` (rõ là
 * không phải media: PDF, văn bản, zip…), hoặc `null` khi chung chung (`application/octet-stream`).
 * `video/mp4` là vỏ MP4 như M4A.
 */
function mimeKind(mime: string): MediaKind | 'video' | 'other' | 'rejected' | null {
  const format = MEDIA_FORMATS.find((f) => f.mimeTypes.includes(mime));
  if (format) return format.kind;
  if (REJECTED_MIME_TYPES.has(mime)) return 'rejected';
  if (GENERIC_MIME_TYPES.has(mime)) return null;
  if (mime === 'video/mp4') return 'audio';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'other';
}

/**
 * Loại nhận được của file theo đuôi và `file.type`; không nhận thì `null`. Đuôi là chính: điện thoại
 * báo `type` của file ghi âm M4A theo nhiều cách (rỗng, `audio/aac`, `video/mp4`,
 * `application/octet-stream`), nên `type` chỉ làm từ chối khi là loại chắc chắn không nhận (HEIC,
 * WAV), rõ là loại kia (ảnh mang type audio) hoặc rõ không phải media (`application/pdf`); chỉ type
 * rỗng và octet-stream là chung chung. Không có đuôi (hoặc đuôi lạ) thì theo `type`.
 * Server vẫn quyết theo magic bytes.
 */
export function matchMediaFormat(name: string, type: string): MediaFormat | null {
  const ext = extensionOf(name);
  const mime = mimeOf(type);
  if (ext !== null && REJECTED_EXTENSIONS.has(ext)) return null;
  const said = mime === null ? null : mimeKind(mime);
  if (said === 'rejected') return null;
  const byExt =
    ext === null ? null : (MEDIA_FORMATS.find((f) => f.extensions.includes(ext)) ?? null);
  if (byExt) return said === null || said === byExt.kind ? byExt : null;
  return mime === null ? null : (MEDIA_FORMATS.find((f) => f.mimeTypes.includes(mime)) ?? null);
}

/**
 * Người dùng định tải ảnh hay audio (để chọn câu báo khi file bị từ chối ở hàng đợi thư viện):
 * loại nhận được, nếu không thì theo đầu `file.type` (`image/heic` là ảnh, `audio/wav` là audio).
 */
export function guessMediaKind(name: string, type: string): MediaKind | null {
  const format = matchMediaFormat(name, type);
  if (format) return format.kind;
  const mime = mimeOf(type);
  if (mime?.startsWith('image/')) return 'image';
  if (mime?.startsWith('audio/')) return 'audio';
  const ext = extensionOf(name);
  return ext === null ? null : (REJECTED_EXTENSIONS.get(ext) ?? null);
}

/**
 * Thuộc tính `accept` của ô chọn file (`null`: cả ảnh lẫn audio, hàng đợi thư viện). Ảnh chỉ liệt kê
 * MIME: iPhone thấy HEIC không có trong danh sách thì tự đổi ảnh trong thư viện ảnh sang JPEG.
 * Audio thêm đuôi vì file ghi âm M4A trên điện thoại hay mang `type` lạ hoặc rỗng.
 */
export function acceptAttr(kind: MediaKind | null): string {
  return MEDIA_FORMATS.filter((f) => kind === null || f.kind === kind)
    .flatMap((f) => [
      ...f.mimeTypes,
      ...(f.kind === 'audio' ? f.extensions.map((e) => `.${e}`) : []),
    ])
    .join(',');
}

/**
 * Thông số một file cho người dùng: "WebP, 1200 × 1800, 236 KB"; audio "M4A, 1:24, 1,3 MB" (thời
 * lượng đọc ở trình duyệt, D1 không lưu, CMP-54). Phần nào không có thì bỏ.
 */
export function mediaSpec(
  media: { content_type: string; width: number | null; height: number | null; size_bytes: number },
  durationSeconds?: number | null,
): string {
  const parts = [mediaFormatOf(media.content_type)?.label ?? media.content_type];
  if (media.width && media.height) parts.push(`${media.width} × ${media.height}`);
  if (durationSeconds && Number.isFinite(durationSeconds))
    parts.push(formatDuration(durationSeconds));
  parts.push(formatFileSize(media.size_bytes));
  return parts.join(', ');
}
