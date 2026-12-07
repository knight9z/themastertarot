import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleCatalogCreate } from '../../../../server/api/catalog';
import { getDb } from '../../../../server/db/client';

export const POST: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleCatalogCreate('categories', request, ctx, locals.requestId),
  );
