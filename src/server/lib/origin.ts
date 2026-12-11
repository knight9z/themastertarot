// Chống CSRF cho API quản trị (api-specification.md mục 3.6): request ghi phải cùng origin.
// API không bật CORS nên không có ngoại lệ.
import { ApiError } from './errors';

const WRITE_METHODS = new Set(['POST', 'PUT', 'DELETE']);

export function assertSameOrigin(request: Request): void {
  if (!WRITE_METHODS.has(request.method)) return;
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    throw new ApiError(403, 'ORIGIN_MISMATCH');
  }
}
