import type { ZodType } from 'zod';
import { LIMITS } from '../../shared/limits';
import { ApiError, fromZodError } from './errors';

// Đọc theo luồng và dừng ngay khi vượt giới hạn, vì Content-Length có thể vắng hoặc sai.
async function readLimited(request: Request): Promise<Uint8Array> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITS.jsonBodyBytes) {
      await reader.cancel();
      throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const mime = (request.headers.get('Content-Type') ?? '').split(';')[0]?.trim().toLowerCase();
  if (mime !== 'application/json') throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');

  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > LIMITS.jsonBodyBytes) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
  }
  const bytes = await readLimited(request);

  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, 'INVALID_JSON');
  }
  const parsed = schema.safeParse(data, { reportInput: true });
  if (!parsed.success) throw fromZodError(parsed.error);
  return parsed.data;
}

/** Response JSON, mặc định `no-store`; `headers` thêm hoặc ghi đè header mặc định. */
export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function noContent(): Response {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

/** `page_size` khi request không gửi (mục 3.5); trang render phía server dùng cùng cỡ (PG-21). */
export const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;
// Trần của `page`: đủ xa cho mọi danh sách thật, chặn OFFSET khổng lồ từ URL gõ tay.
const MAX_PAGE = 10_000;

function intParam(value: string | null, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export function parsePaging(url: URL): { page: number; pageSize: number } {
  const page = Math.min(MAX_PAGE, Math.max(1, intParam(url.searchParams.get('page'), 1)));
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, intParam(url.searchParams.get('page_size'), DEFAULT_PAGE_SIZE)),
  );
  return { page, pageSize };
}
