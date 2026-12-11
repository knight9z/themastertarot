// Handler của GET /api/health (api-specification.md mục 5.2): chạy `SELECT 1` trên D1.
// Không trả phiên bản, cấu hình hay chi tiết lỗi.
import { sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { json } from '../lib/http';
import { errorText, log } from '../lib/logger';

export async function handleHealth(db: Database, requestId: string): Promise<Response> {
  try {
    await db.run(sql`select 1`);
    return json({ status: 'ok' });
  } catch (err) {
    log('error', 'health_degraded', {
      request_id: requestId,
      error: errorText(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    return json({ status: 'degraded' }, 503);
  }
}
