// Handler của GET /api/blessing/today (api-specification.md mục 5.1). Route tự đặt
// Cache-Control tới 0 giờ giờ Việt Nam; middleware không ghi đè (cachePolicy trả null).
import { z } from 'zod';
import type { BlessingMode } from '../../config/config';
import type { Database } from '../db/client';
import { ApiError, errorResponse, fromZodError } from '../lib/errors';
import { log } from '../lib/logger';
import { getTodayBlessing } from '../modules/blessings/service';
import { secondsUntilVnMidnight } from '../../shared/dates';
import type { Locale } from '../../shared/localized';

/** Seed do trình duyệt tạo (UUID), tối đa 64 ký tự. */
const SEED_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

const querySchema = z.object({ seed: z.string().regex(SEED_PATTERN).optional() });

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
        'Cache-Control': `private, max-age=${secondsUntilVnMidnight(now)}`,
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
