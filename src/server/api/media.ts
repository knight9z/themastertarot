// Handler của /api/admin/media và /api/admin/media/{id} (api-specification.md mục 6.9). Route chỉ
// dựng ngữ cảnh; handler đọc request, kiểm quyền, gọi service và đổi lỗi thành JSON (mục 3.4).
import { z } from 'zod';
import type { AppConfig } from '../../config/config';
import type { AdminUser } from '../../shared/api-types';
import { MEDIA_KINDS } from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import type { Database } from '../db/client';
import { ApiError, errorResponse, fromZodError } from '../lib/errors';
import { json, noContent, parsePaging } from '../lib/http';
import { log } from '../lib/logger';
import { assertCan } from '../modules/auth/can';
import {
  deleteMedia,
  listMedia,
  uploadMedia,
  type MediaContext,
  type UploadInput,
} from '../modules/media/service';

export type MediaApiContext = MediaContext & { user: AdminUser };

// Phần ngoài file của body multipart (boundary, header từng phần, các trường chữ).
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const uploadFormSchema = z.object({
  file: z.instanceof(File, { message: 'required' }),
  kind: z.enum(MEDIA_KINDS),
  width: z.string().optional(),
  height: z.string().optional(),
});

const listQuerySchema = z.object({ kind: z.enum(MEDIA_KINDS).optional() });

async function respond(requestId: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    if (!(err instanceof ApiError)) {
      log('error', 'admin_media_failed', {
        request_id: requestId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return errorResponse(err, requestId);
  }
}

/**
 * Đọc form upload mà không giữ quá trần trong bộ nhớ: chặn theo `Content-Length` trước khi đọc,
 * rồi đếm byte khi đọc luồng (Content-Length có thể vắng hoặc sai).
 */
async function readUploadForm(request: Request): Promise<UploadInput> {
  const mime = (request.headers.get('Content-Type') ?? '').split(';')[0]?.trim().toLowerCase();
  if (mime !== 'multipart/form-data' || !request.body) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }
  const maxBytes = LIMITS.uploadBytes + MULTIPART_OVERHEAD_BYTES;
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new ApiError(413, 'FILE_TOO_LARGE');

  let total = 0;
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      total += chunk.byteLength;
      if (total > maxBytes) controller.error(new ApiError(413, 'FILE_TOO_LARGE'));
      else controller.enqueue(chunk);
    },
  });
  const limited = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: request.body.pipeThrough(limiter),
  });

  let form: FormData;
  try {
    form = await limited.formData();
  } catch {
    if (total > maxBytes) throw new ApiError(413, 'FILE_TOO_LARGE');
    throw new ApiError(400, 'VALIDATION_FAILED');
  }
  const field = (name: string) => form.get(name) ?? undefined;
  const parsed = uploadFormSchema.safeParse(
    { file: field('file'), kind: field('kind'), width: field('width'), height: field('height') },
    { reportInput: true },
  );
  if (!parsed.success) throw fromZodError(parsed.error);
  return parsed.data;
}

/** `POST /api/admin/media` (multipart: file, kind, width, height) → 201 bản ghi media. */
export function handleUploadMedia(
  request: Request,
  ctx: MediaApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'media');
    const input = await readUploadForm(request);
    return json(await uploadMedia(ctx, input), 201);
  });
}

/** `GET /api/admin/media?kind=&page=&page_size=` → danh sách phân trang, mới nhất trước. */
export function handleListMedia(
  request: Request,
  ctx: { db: Database; cfg: AppConfig; user: AdminUser },
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'read', 'media');
    const url = new URL(request.url);
    const query = listQuerySchema.safeParse(
      { kind: url.searchParams.get('kind') ?? undefined },
      { reportInput: true },
    );
    if (!query.success) throw fromZodError(query.error);
    const paging = parsePaging(url);
    return json(await listMedia(ctx.db, ctx.cfg, { ...query.data, ...paging }));
  });
}

/** `DELETE /api/admin/media/{id}` → 204; còn dùng thì 409 IN_USE kèm `usages`. */
export function handleDeleteMedia(
  id: string | undefined,
  ctx: MediaApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'media');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    await deleteMedia(ctx, id);
    return noContent();
  });
}
