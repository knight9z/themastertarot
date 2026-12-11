import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleCatalogDelete, handleCatalogUpdate } from '../../../../server/api/catalog';
import { getDb } from '../../../../server/db/client';

export const PUT: APIRoute = ({ params, request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleCatalogUpdate('categories', params.id, request, ctx, locals.requestId),
  );

export const DELETE: APIRoute = ({ params, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleCatalogDelete('categories', params.id, ctx, locals.requestId),
  );
