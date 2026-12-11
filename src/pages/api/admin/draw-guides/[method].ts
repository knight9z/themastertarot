import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleDrawGuideUpdate } from '../../../../server/api/guides';
import { getDb } from '../../../../server/db/client';

// Chỉ PUT: không có API tạo hay xoá hướng dẫn (api-specification.md mục 6.6).
export const PUT: APIRoute = ({ params, request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleDrawGuideUpdate(params.method, request, ctx, locals.requestId),
  );
