import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getConfig } from '../../../../config/env';
import { handleListMedia, handleUploadMedia } from '../../../../server/api/media';
import { getDb } from '../../../../server/db/client';
import { createAdminContext } from '../../../../server/lib/admin-context';
import { AuthError, errorResponse } from '../../../../server/lib/errors';

// Middleware đã xác thực và kiểm Origin; `locals.user` thiếu chỉ khi cổng bị cấu hình sai.
const unauthenticated = (requestId: string) =>
  errorResponse(new AuthError(401, 'UNAUTHENTICATED'), requestId);

export const GET: APIRoute = ({ request, locals }) => {
  const { user, requestId } = locals;
  if (!user) return unauthenticated(requestId);
  return handleListMedia(request, { db: getDb(), cfg: getConfig(), user }, requestId);
};

export const POST: APIRoute = ({ request, locals }) => {
  const { user, requestId } = locals;
  if (!user) return unauthenticated(requestId);
  const admin = createAdminContext({
    db: getDb(),
    cfg: getConfig(),
    user,
    exec: locals.cfContext,
  });
  return handleUploadMedia(request, { ...admin, user, bucket: env.MEDIA }, requestId);
};
