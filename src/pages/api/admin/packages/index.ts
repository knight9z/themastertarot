import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handlePackageCreate } from '../../../../server/api/packages';
import { getDb } from '../../../../server/db/client';

export const POST: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handlePackageCreate(request, ctx, locals.requestId),
  );
