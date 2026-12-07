import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getConfig } from '../../../../config/env';
import { handleDeleteMedia } from '../../../../server/api/media';
import { getDb } from '../../../../server/db/client';
import { createAdminContext } from '../../../../server/lib/admin-context';
import { AuthError, errorResponse } from '../../../../server/lib/errors';

// Middleware đã xác thực và kiểm Origin; `locals.user` thiếu chỉ khi cổng bị cấu hình sai.
export const DELETE: APIRoute = ({ params, locals }) => {
  const { user, requestId } = locals;
  if (!user) return errorResponse(new AuthError(401, 'UNAUTHENTICATED'), requestId);
  const admin = createAdminContext({
    db: getDb(),
    cfg: getConfig(),
    user,
    exec: locals.cfContext,
  });
  return handleDeleteMedia(params.id, { ...admin, user, bucket: env.MEDIA }, requestId);
};
