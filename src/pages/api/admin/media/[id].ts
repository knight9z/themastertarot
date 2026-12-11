import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleDeleteMedia } from '../../../../server/api/media';
import { getDb } from '../../../../server/db/client';

export const DELETE: APIRoute = ({ params, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleDeleteMedia(params.id, { ...ctx, bucket: env.MEDIA }, locals.requestId),
  );
