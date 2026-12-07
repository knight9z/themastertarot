import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleListMedia, handleUploadMedia } from '../../../../server/api/media';
import { getDb } from '../../../../server/db/client';

export const GET: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleListMedia(request, ctx, locals.requestId),
  );

export const POST: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleUploadMedia(request, { ...ctx, bucket: env.MEDIA }, locals.requestId),
  );
