import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleBlessingCreate } from '../../../../server/api/blessings';
import { getDb } from '../../../../server/db/client';

export const POST: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleBlessingCreate(request, ctx, locals.requestId),
  );
