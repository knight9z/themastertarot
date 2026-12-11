import type { APIRoute } from 'astro';
import { getConfig } from '../../../config/env';
import { withAdmin } from '../../../server/api/admin-route';
import { handleSiteSettingsUpdate } from '../../../server/api/site-settings';
import { getDb } from '../../../server/db/client';

// Chỉ PUT, chỉ owner: dòng duy nhất của site_settings (api-specification.md mục 6.6).
export const PUT: APIRoute = ({ request, locals }) =>
  withAdmin(locals, { db: getDb(), cfg: getConfig() }, (ctx) =>
    handleSiteSettingsUpdate(request, ctx, locals.requestId),
  );
