import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleSortOrderUpdate } from '../../../../server/api/sort-order';
import { getDb } from '../../../../server/db/client';

export const PUT: APIRoute = ({ params, request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleSortOrderUpdate(params.collection, request, ctx, locals.requestId),
  );
