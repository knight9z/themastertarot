import type { APIRoute } from 'astro';
import { getConfig } from '../../../../config/env';
import { withAdmin } from '../../../../server/api/admin-route';
import { handleSiteContentUpdate } from '../../../../server/api/site-content';
import { getDb } from '../../../../server/db/client';

// Chỉ PUT: không có API tạo hay xoá khoá nội dung (api-specification.md mục 6.6).
export const PUT: APIRoute = ({ params, request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleSiteContentUpdate(params.key, request, ctx, locals.requestId),
  );
