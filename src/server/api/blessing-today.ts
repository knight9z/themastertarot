// Handler của GET /api/blessing/today (api-specification.md mục 5.1). Route tự đặt
// Cache-Control: có thông điệp thì giữ tới 0 giờ giờ Việt Nam; trống thì `no-store` để thông điệp
// mới thêm trong ngày hiện ngay. Middleware không ghi đè (cachePolicy trả null).
import { z } from 'zod';
import type { BlessingMode } from '../../config/config';
import type { Database } from '../db/client';
import { ApiError, errorResponse, fromZodError } from '../lib/errors';
import { log } from '../lib/logger';
import { getTodayBlessing } from '../modules/blessings/service';
import { BLESSING_SEED_PATTERN } from '../../shared/blessing';
import { secondsUntilVnMidnight } from '../../shared/dates';
import type { Locale } from '../../shared/localized';

const querySchema = z.object({ seed: z.string().regex(BLESSING_SEED_PATTERN).optional() });

export type BlessingTodayDeps = {
  db: Database;
  mode: BlessingMode;
  now: () => Date;
  requestId: string;
};

export async function handleBlessingToday(
  request: Request,
  deps: BlessingTodayDeps,
): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const query = querySchema.safeParse(
      { seed: params.get('seed') ?? undefined },
      { reportInput: true },
    );
    if (!query.success) throw fromZodError(query.error);
    // Chỉ `vi` và `en`; giá trị khác dùng `vi`.
    const locale: Locale = params.get('locale') === 'en' ? 'en' : 'vi';

    const now = deps.now();
    const result = await getTodayBlessing(deps.db, {
      now,
      seed: query.data.seed ?? null,
      mode: deps.mode,
      locale,
    });
    return new Response(JSON.stringify(result), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control':
          result.blessing === null ? 'no-store' : `private, max-age=${secondsUntilVnMidnight(now)}`,
      },
    });
  } catch (err) {
    if (!(err instanceof ApiError)) {
      log('error', 'blessing_today_failed', {
        request_id: deps.requestId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return errorResponse(err, deps.requestId);
  }
}
