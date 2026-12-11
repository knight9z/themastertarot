// Tải một file ảnh hoặc audio lên thư viện (`POST /api/admin/media`, api-specification.md mục 6.9)
// từ island: MediaPicker, PhotoRows, UploadQueue (T5.9; CMP-52, CMP-53, CMP-55). Dùng XHR thay vì
// fetch vì cần tiến độ gửi (thanh `progressbar`) và nút Huỷ.
//
// Kiểm tra trước khi gửi (VAL-16, TD-14): đuôi và `file.type` thuộc loại nhận (`MEDIA_FORMATS`, cùng
// danh sách với server), dung lượng ≤ `LIMITS.uploadBytes`; sai thì `rejected`, không gửi request.
// Server vẫn kiểm theo magic bytes (vd. ảnh HEIC đổi đuôi `.jpg` qua được bước này nhưng nhận 415).
// Response lỗi ánh xạ bằng `failureFrom` như `adminFetch` (một chỗ ánh xạ status → kind).
// `uploadRejectMessage` là nguồn duy nhất của câu báo sai loại, quá dung lượng (K10, D-15): file bị
// chặn ở trình duyệt hay bị server trả 415/413 đều hiện cùng một câu, tại dòng của file.
import { ta, te } from '../../../i18n/t';
import type { MediaRecord, MediaRef } from '../../../shared/api-types';
import type { MediaKind } from '../../../shared/enums';
import { formatFileSize } from '../../../shared/format';
import { LIMITS } from '../../../shared/limits';
import { matchMediaFormat } from '../../../shared/media-formats';
import { adminFetch, failureFrom, type ApiResult } from './api';
import { showSnackbar } from './snackbar';

export const MEDIA_API_PATH = '/api/admin/media';

export type UploadResult =
  | ApiResult<MediaRecord>
  | { ok: false; kind: 'cancelled' }
  | { ok: false; kind: 'rejected'; message: string };

export type UploadRejectCode = 'UNSUPPORTED_FILE_TYPE' | 'FILE_TOO_LARGE';

/**
 * Ngữ cảnh của câu báo: trường nhận loại nào (`null`: hàng đợi thư viện không đoán được người dùng
 * định tải ảnh hay audio) và dung lượng thật của file.
 */
export type UploadContext = { kind: MediaKind | null; sizeBytes: number };

/** Phần của `XMLHttpRequest` mà upload dùng; test truyền bản giả. */
export interface UploadXhr {
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  send(body: FormData): void;
  abort(): void;
  getResponseHeader(name: string): string | null;
  readonly status: number;
  readonly responseText: string;
  readonly upload: { onprogress: ((ev: ProgressEvent) => void) | null };
  onload: ((ev: ProgressEvent) => void) | null;
  onerror: ((ev: ProgressEvent) => void) | null;
  onabort: ((ev: ProgressEvent) => void) | null;
}

export type Dimensions = { width: number; height: number };

export type UploadDeps = {
  xhr?: () => UploadXhr;
  /** Đọc kích thước ảnh trước khi gửi; mặc định giải mã ảnh trong trình duyệt. */
  dimensions?: (file: File) => Promise<Dimensions | null>;
  /** Tiến độ 0–100; 100 chỉ khi server đã nhận và lưu file. */
  onProgress(percent: number): void;
  /** Phiên đăng nhập đã hết chưa (sau lỗi "mạng" của XHR); mặc định hỏi `GET /api/admin/me`. */
  sessionExpired?: () => Promise<boolean>;
};

export const ME_API_PATH = '/api/admin/me';

/** `GET /api/admin/me` qua adminFetch (redirect manual): phiên Access hết hạn thì kind `auth`. */
async function probeSessionExpired(): Promise<boolean> {
  const result = await adminFetch('GET', ME_API_PATH);
  return !result.ok && result.kind === 'auth';
}

export type UploadHandle = { promise: Promise<UploadResult>; cancel(): void };

/** Media vừa tải lên hoặc chọn từ thư viện, dạng form giữ (payload chỉ gửi `id`). */
export function toMediaRef(media: MediaRecord): MediaRef {
  const { id, url, kind, original_filename, content_type, size_bytes, width, height } = media;
  return { id, url, kind, original_filename, content_type, size_bytes, width, height };
}

/** Câu báo file sai loại hoặc quá dung lượng (chữ trong `errors.vi.json`). */
export function uploadRejectMessage(code: UploadRejectCode, ctx: UploadContext): string {
  if (code === 'FILE_TOO_LARGE') {
    const max = formatFileSize(LIMITS.uploadBytes);
    let size = formatFileSize(ctx.sizeBytes);
    // Vượt giới hạn một chút mà làm tròn ra bằng giới hạn ("20 MB, quá giới hạn 20 MB"): làm tròn lên.
    if (ctx.sizeBytes > LIMITS.uploadBytes && size === max) {
      size = formatFileSize(ctx.sizeBytes, 'up');
    }
    return te('upload_too_large', { size, max });
  }
  if (ctx.kind === 'image') return te('upload_type_image');
  if (ctx.kind === 'audio') return te('upload_type_audio');
  return te('UNSUPPORTED_FILE_TYPE');
}

/**
 * Câu báo lỗi của một lần tải. `snackbar`: lỗi tạm thời, báo bằng Snackbar; `inline`: lỗi máy chủ
 * báo bằng Snackbar và vẫn giữ câu (kèm mã `X-Request-Id`) tại dòng của file để chép mã; `session`:
 * hết phiên, cần đăng nhập lại (kèm link), nên báo lâu dài tại chỗ, không chỉ Snackbar.
 */
export type UploadNotice = { message: string; snackbar: boolean; inline?: true; session?: true };

/**
 * Cách báo kết quả lỗi: lỗi của chính file (sai loại, quá dung lượng, dữ liệu sai) và hết phiên hiện
 * tại dòng của file (`snackbar: false`); mất mạng báo bằng Snackbar; lỗi máy chủ báo bằng Snackbar
 * và tại dòng, kèm mã `X-Request-Id`. Huỷ và thành công không cần báo lỗi (`null`).
 */
export function uploadNotice(result: UploadResult, ctx: UploadContext): UploadNotice | null {
  if (result.ok) return null;
  switch (result.kind) {
    case 'cancelled':
      return null;
    case 'rejected':
      return { message: result.message, snackbar: false };
    case 'validation': {
      const code = result.error?.error.code;
      if (code === 'UNSUPPORTED_FILE_TYPE') {
        return { message: uploadRejectMessage(code, ctx), snackbar: false };
      }
      // 413 không có body (nền tảng chặn trước Worker) suy ra `PAYLOAD_TOO_LARGE`: với upload cũng là
      // file quá lớn.
      if (code === 'FILE_TOO_LARGE' || code === 'PAYLOAD_TOO_LARGE') {
        return { message: uploadRejectMessage('FILE_TOO_LARGE', ctx), snackbar: false };
      }
      return { message: result.error?.error.message ?? te('VALIDATION_FAILED'), snackbar: false };
    }
    case 'network':
      return { message: ta('form.action.network'), snackbar: true };
    case 'auth':
      return { message: ta('form.action.session'), snackbar: false, session: true };
    case 'forbidden':
      return { message: result.error?.error.message ?? te('FORBIDDEN'), snackbar: true };
    default: {
      const id = result.requestId ? ` ${ta('notice.load.serverId')} ${result.requestId}` : '';
      return { message: `${ta('form.action.server')}${id}`, snackbar: true, inline: true };
    }
  }
}

/**
 * Báo kết quả theo `uploadNotice`: lỗi tạm thời đi qua Snackbar; trả thông báo cần hiện tại dòng của
 * file (lỗi của file, hết phiên, lỗi máy chủ), hoặc `null`. `snack` chỉ để test thay.
 */
export function reportUpload(
  result: UploadResult,
  ctx: UploadContext,
  snack: (message: string) => void = showSnackbar,
): UploadNotice | null {
  const notice = uploadNotice(result, ctx);
  if (!notice) return null;
  if (notice.snackbar) snack(notice.message);
  return !notice.snackbar || notice.inline ? notice : null;
}

/** Kích thước ảnh do trình duyệt giải mã; không đọc được (hoặc không có DOM) thì `null`. */
export function readImageDimensions(file: File): Promise<Dimensions | null> {
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (value: Dimensions | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    img.onload = () =>
      done(
        img.naturalWidth && img.naturalHeight
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : null,
      );
    img.onerror = () => done(null);
    img.src = url;
  });
}

function browserXhr(): UploadXhr {
  return new XMLHttpRequest();
}

function responseResult(xhr: UploadXhr): ApiResult<MediaRecord> {
  const requestId = xhr.getResponseHeader('X-Request-Id');
  let body: unknown = null;
  try {
    body = JSON.parse(xhr.responseText);
  } catch {
    // Body không phải JSON: lỗi thì suy theo status, thành công thì coi là lỗi máy chủ.
  }
  if (xhr.status >= 200 && xhr.status < 300) {
    return body !== null && typeof body === 'object'
      ? { ok: true, data: body as MediaRecord }
      : { ok: false, kind: 'server', error: null, requestId };
  }
  return failureFrom(xhr.status, body, requestId);
}

/**
 * Kiểm ở trình duyệt trước khi gửi: file sai loại so với `kind` (hoặc `kind` không đoán được) hay quá
 * `LIMITS.uploadBytes` thì trả mã lỗi; `null` là file sẽ được gửi.
 */
export function uploadRejectCode(file: File, kind: MediaKind | null): UploadRejectCode | null {
  const format = matchMediaFormat(file.name, file.type);
  if (kind === null || !format || format.kind !== kind) return 'UNSUPPORTED_FILE_TYPE';
  return file.size > LIMITS.uploadBytes ? 'FILE_TOO_LARGE' : null;
}

/** Tải `file` lên làm media loại `kind`; `cancel()` huỷ (kể cả khi đang gửi). */
export function uploadFile(file: File, kind: MediaKind, deps: UploadDeps): UploadHandle {
  const ctx: UploadContext = { kind, sizeBytes: file.size };
  const rejectCode = uploadRejectCode(file, kind);
  if (rejectCode) {
    const message = uploadRejectMessage(rejectCode, ctx);
    return { promise: Promise.resolve({ ok: false, kind: 'rejected', message }), cancel() {} };
  }

  let settle: (result: UploadResult) => void = () => {};
  let finished = false;
  let xhr: UploadXhr | null = null;
  const promise = new Promise<UploadResult>((resolve) => {
    settle = (result) => {
      if (finished) return;
      finished = true;
      resolve(result);
    };
  });

  const send = async () => {
    deps.onProgress(0);
    const read = deps.dimensions ?? readImageDimensions;
    const size = kind === 'image' ? await read(file).catch(() => null) : null;
    if (finished) return;

    const body = new FormData();
    body.append('file', file);
    body.append('kind', kind);
    if (size) {
      body.append('width', String(size.width));
      body.append('height', String(size.height));
    }
    const req = (deps.xhr ?? browserXhr)();
    xhr = req;
    req.open('POST', MEDIA_API_PATH);
    req.setRequestHeader('Accept', 'application/json');
    req.upload.onprogress = (e) => {
      // Gửi xong nhưng server chưa lưu: dừng ở 99%.
      if (e.lengthComputable && e.total > 0) {
        deps.onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      }
    };
    req.onload = () => {
      const result = responseResult(req);
      if (result.ok) deps.onProgress(100);
      settle(result);
    };
    // Phiên Access hết hạn: Access redirect POST sang origin khác, XHR không thấy redirect mà chỉ
    // báo lỗi (status 0) như mất mạng. Hỏi lại phiên để báo đăng nhập lại thay vì "mất mạng".
    req.onerror = () => {
      const probe = deps.sessionExpired ?? probeSessionExpired;
      void probe()
        .catch(() => false)
        .then((expired) =>
          settle({ ok: false, kind: expired ? 'auth' : 'network', error: null, requestId: null }),
        );
    };
    req.onabort = () => settle({ ok: false, kind: 'cancelled' });
    req.send(body);
  };
  // Dựng request lỗi (trình duyệt chặn, XHR ném lỗi): coi như lỗi mạng, promise không treo.
  void send().catch(() => settle({ ok: false, kind: 'network', error: null, requestId: null }));

  return {
    promise,
    cancel() {
      if (finished) return;
      settle({ ok: false, kind: 'cancelled' });
      xhr?.abort();
    },
  };
}
