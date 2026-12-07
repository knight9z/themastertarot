// Thông điệp vũ trụ của hôm nay (api-specification.md mục 5.1, system-architecture.md mục 5.5).
// Đọc D1 trực tiếp; T4.14 chuyển hai truy vấn đọc sang blessings/repository.ts.
import { and, asc, eq } from 'drizzle-orm';
import type { BlessingMode } from '../../../config/config';
import type { Database } from '../../db/client';
import { blessings } from '../../db/schema';
import { vnDateString } from '../../../shared/dates';
import { localize, type Locale } from '../../../shared/localized';
import { pickBlessing } from './pick';

export type TodayBlessing = {
  date: string;
  blessing: { id: number; text: string } | null;
};

export async function getTodayBlessing(
  db: Database,
  opts: { now: Date; seed: string | null; mode: BlessingMode; locale: Locale },
): Promise<TodayBlessing> {
  const date = vnDateString(opts.now);
  const active = await db
    .select({ id: blessings.id })
    .from(blessings)
    .where(eq(blessings.isActive, true))
    .orderBy(asc(blessings.id));
  const id = await pickBlessing(
    active.map((row) => row.id),
    date,
    opts.seed,
    opts.mode,
  );
  if (id === null) return { date, blessing: null };

  // Vẫn lọc is_active: thông điệp có thể vừa bị tắt giữa hai lần đọc.
  const [row] = await db
    .select({ text: blessings.text })
    .from(blessings)
    .where(and(eq(blessings.id, id), eq(blessings.isActive, true)))
    .limit(1);
  const text = row ? localize(row.text, opts.locale) : null;
  return { date, blessing: text === null ? null : { id, text } };
}
