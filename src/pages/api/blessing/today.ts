import type { APIRoute } from 'astro';
import { getConfig } from '../../../config/env';
import { handleBlessingToday } from '../../../server/api/blessing-today';
import { getDb } from '../../../server/db/client';

// Đổi BLESSING_MODE trong wrangler.jsonc là đổi chế độ, không sửa code (Q-A22).
export const GET: APIRoute = ({ request, locals }) =>
  handleBlessingToday(request, {
    db: getDb(),
    mode: getConfig().blessingMode,
    now: () => new Date(),
    requestId: locals.requestId,
  });
