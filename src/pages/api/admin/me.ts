import type { APIRoute } from 'astro';
import { AuthError, errorResponse } from '../../../server/lib/errors';
import { handleMe } from '../../../server/modules/auth/authenticate';

// Middleware đã xác thực; `locals.user` thiếu chỉ khi cổng bị cấu hình sai, khi đó từ chối.
export const GET: APIRoute = ({ locals }) =>
  locals.user
    ? handleMe(locals.user)
    : errorResponse(new AuthError(401, 'UNAUTHENTICATED'), locals.requestId);
