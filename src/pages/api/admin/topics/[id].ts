import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleTopicDelete, handleTopicUpdate } from '../../../../server/api/topics';
import { getDb } from '../../../../server/db/client';

export const PUT: APIRoute = ({ params, request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleTopicUpdate(params.id, request, ctx, locals.requestId),
  );

export const DELETE: APIRoute = ({ params, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleTopicDelete(params.id, ctx, locals.requestId),
  );
