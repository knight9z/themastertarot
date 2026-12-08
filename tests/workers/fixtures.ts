// Fixture dùng chung cho test trong workerd. Task sau bổ sung vào file này.
import { env } from 'cloudflare:workers';
import type { AppConfig } from '../../src/config/config';
import { eq } from 'drizzle-orm';
import { createDb, type Database } from '../../src/server/db/client';
import {
  adminUsers,
  blessings,
  drawGuides,
  media,
  offerings,
  packages,
  readerDeckPhotos,
  readers,
  readerTools,
  siteContent,
  siteSettings,
  toolPhotos,
} from '../../src/server/db/schema';
import type { SiteLinks } from '../../src/server/modules/settings/repository';
import type { AdminUser, ReaderRecord } from '../../src/shared/api-types';
import type {
  AdminRole,
  Deliverable,
  GuideMethod,
  MediaKind,
  SiteContentKey,
} from '../../src/shared/enums';

export const testCfg: AppConfig = {
  siteName: 'The Masters Tarot',
  mediaBaseUrl: 'https://media.example.test',
  blessingMode: 'per_visitor',
  accessTeamDomain: null,
  accessAud: null,
  devAdminEmail: null,
};

/** Drizzle trên binding D1 của project test. */
export function db(): Database {
  return createDb(env.DB);
}

/**
 * D1 giả bọc binding thật: đếm số lượt gọi `batch` và số câu lệnh chạy riêng ngoài batch.
 * `bind` trả câu lệnh mới nên cũng được bọc, để lệnh chạy riêng sau `bind` vẫn bị đếm.
 */
export function countingDb(): { db: Database; counts: { batch: number; direct: number } } {
  const real = env.DB;
  const counts = { batch: 0, direct: 0 };
  const instrument = (stmt: D1PreparedStatement): D1PreparedStatement => {
    for (const method of ['all', 'raw', 'first', 'run'] as const) {
      const original = stmt[method].bind(stmt) as (...args: unknown[]) => unknown;
      Object.assign(stmt, {
        [method]: (...args: unknown[]) => {
          counts.direct++;
          return original(...args);
        },
      });
    }
    const bind = stmt.bind.bind(stmt);
    stmt.bind = (...values: unknown[]) => instrument(bind(...values));
    return stmt;
  };
  const d1 = {
    prepare: (query: string) => instrument(real.prepare(query)),
    batch: (stmts: D1PreparedStatement[]) => {
      counts.batch++;
      return real.batch(stmts);
    },
  };
  return { db: createDb(d1 as unknown as D1Database), counts };
}

/**
 * D1 bọc binding thật: trước lượt `batch` đầu tiên chạy `between` (vd. một thao tác của người khác),
 * tức là sau khi service đã đọc và kiểm tra, trước khi nó ghi.
 */
export function interleavedDb(between: () => Promise<unknown>): Database {
  const real = env.DB;
  let pending = true;
  const d1 = {
    prepare: (query: string) => real.prepare(query),
    batch: async (stmts: D1PreparedStatement[]) => {
      if (pending) {
        pending = false;
        await between();
      }
      return real.batch(stmts);
    },
  };
  return createDb(d1 as unknown as D1Database);
}

/**
 * Chụp mọi bảng dữ liệu của D1 (trừ bảng hệ thống và bảng migration); trả hàm khôi phục đúng
 * trạng thái đó trong một batch (xoá hết rồi chèn lại, khoá ngoại kiểm ở cuối transaction).
 * Test dùng chung D1 trong một file gọi hàm khôi phục ở `beforeEach` để không phụ thuộc thứ tự.
 */
export async function snapshotDb(): Promise<() => Promise<void>> {
  const { results: tables } = await env.DB.prepare(
    `SELECT name FROM sqlite_master WHERE type = 'table'
       AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'
       AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name <> 'd1_migrations'`,
  ).all<{ name: string }>();
  const snapshot = await Promise.all(
    tables.map(async ({ name }) => ({
      name,
      rows: (await env.DB.prepare(`SELECT * FROM "${name}"`).all<Record<string, unknown>>())
        .results,
    })),
  );
  return async () => {
    const statements = [env.DB.prepare('PRAGMA defer_foreign_keys = ON')];
    for (const { name } of snapshot) statements.push(env.DB.prepare(`DELETE FROM "${name}"`));
    for (const { name, rows } of snapshot) {
      for (const row of rows) {
        const columns = Object.keys(row);
        statements.push(
          env.DB.prepare(
            `INSERT INTO "${name}" (${columns.map((c) => `"${c}"`).join(', ')})
             VALUES (${columns.map(() => '?').join(', ')})`,
          ).bind(...Object.values(row)),
        );
      }
    }
    await env.DB.batch(statements);
  };
}

/**
 * Ghi đè các trường cài đặt chung của dòng duy nhất (id = 1) và đặt `updated_at` là lúc gọi, như
 * một lần sửa thật (test đụng độ không phải tự đổi `updated_at`; patch rỗng vẫn chạy được).
 */
export async function setSettings(patch: Partial<SiteLinks>): Promise<void> {
  await db()
    .update(siteSettings)
    .set({ ...patch, updatedAt: new Date().toISOString() })
    .where(eq(siteSettings.id, 1));
}

export function setBookingFormUrl(url: string): Promise<void> {
  return setSettings({ bookingFormUrl: url });
}

/** Thêm một người dùng quản trị; mọi test cần `admin_users` dùng fixture này. */
export async function addAdminUser(input: {
  email: string;
  displayName?: string;
  role: AdminRole;
  readerId?: string | null;
  isActive?: boolean;
}): Promise<AdminUser> {
  const [row] = await db()
    .insert(adminUsers)
    .values({
      email: input.email,
      displayName: input.displayName ?? input.email.split('@')[0] ?? input.email,
      role: input.role,
      readerId: input.readerId ?? null,
      isActive: input.isActive ?? true,
    })
    .returning();
  if (!row) throw new Error('Không thêm được admin_users');
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    readerId: row.readerId,
  };
}

/** Thêm thông điệp vũ trụ (mặc định đang bật, chỉ có bản `vi`); trả id theo thứ tự đầu vào. */
export async function addBlessings(
  items: { text: string; isActive?: boolean }[],
): Promise<number[]> {
  // Thêm lần lượt: thứ tự dòng của RETURNING nhiều dòng không được SQLite bảo đảm.
  const ids: number[] = [];
  for (const item of items) {
    const [row] = await db()
      .insert(blessings)
      .values({ text: { vi: item.text }, isActive: item.isActive ?? true })
      .returning({ id: blessings.id });
    if (!row) throw new Error('Không thêm được blessings');
    ids.push(row.id);
  }
  return ids;
}

/** Thêm một dòng `media`; khoá R2 là `images/<id>.webp` hoặc `audio/<id>.mp3`. Trả id. */
export async function addMedia(kind: MediaKind): Promise<string> {
  const id = crypto.randomUUID();
  const isImage = kind === 'image';
  await db()
    .insert(media)
    .values({
      id,
      r2Key: isImage ? `images/${id}.webp` : `audio/${id}.mp3`,
      kind,
      contentType: isImage ? 'image/webp' : 'audio/mpeg',
      sizeBytes: 1024,
      width: isImage ? 800 : null,
      height: isImage ? 1200 : null,
      uploadedBy: 'fixture@example.vn',
    });
  return id;
}

/** Thêm một ảnh cho công cụ (xếp sau các ảnh đã có); trả id media. */
export async function addToolPhoto(toolId: string): Promise<string> {
  const mediaId = await addMedia('image');
  const existing = await db().select().from(toolPhotos).where(eq(toolPhotos.toolId, toolId));
  await db()
    .insert(toolPhotos)
    .values({ toolId, mediaId, sortOrder: existing.length + 1 });
  return mediaId;
}

/**
 * Thêm một Reader đang hiện, đủ trường VAL-13 (Reader seed đều đang tắt).
 * `toolIds` xếp theo thứ tự đầu vào; `connectionAudio`: chưa có file, trùng file giới thiệu
 * hoặc file riêng.
 */
export async function addActiveReader(opts: {
  id: string;
  sortOrder?: number;
  lineageId?: string;
  toolIds?: string[];
  deckPhotoCount?: number;
  connectionAudio?: 'none' | 'same' | 'distinct';
}): Promise<void> {
  const thumbnailId = await addMedia('image');
  const introAudioId = await addMedia('audio');
  const connection = opts.connectionAudio ?? 'none';
  const connectionAudioId =
    connection === 'same'
      ? introAudioId
      : connection === 'distinct'
        ? await addMedia('audio')
        : null;
  await db()
    .insert(readers)
    .values({
      id: opts.id,
      displayName: `Reader ${opts.id}`,
      lineageId: opts.lineageId ?? 'chinese',
      shortBio: { vi: `Mô tả ngắn của ${opts.id}` },
      fullBio: { vi: `Mô tả **dài** của ${opts.id}` },
      specialties: { vi: ['Công việc', 'Phát triển bản thân'] },
      suitedAudience: { vi: ['Dân công sở'] },
      thumbnailId,
      introAudioId,
      connectionAudioId,
      isActive: true,
      sortOrder: opts.sortOrder ?? 0,
    });
  const toolIds = opts.toolIds ?? ['tarot-kinh-dich'];
  for (const [i, toolId] of toolIds.entries()) {
    await db()
      .insert(readerTools)
      .values({ readerId: opts.id, toolId, sortOrder: i + 1 });
  }
  for (let i = 0; i < (opts.deckPhotoCount ?? 1); i++) {
    const mediaId = await addMedia('image');
    await db()
      .insert(readerDeckPhotos)
      .values({ readerId: opts.id, mediaId, sortOrder: i + 1 });
  }
}

/** Ghi bản `vi` của một khoá `site_content` (`null` = chưa có nội dung). */
export async function setContent(key: SiteContentKey, vi: string | null): Promise<void> {
  await db()
    .update(siteContent)
    .set({ value: vi === null ? null : { vi } })
    .where(eq(siteContent.key, key));
}

/** Ghi bản `vi` các trường nội dung của một hướng dẫn trải bài; trường không truyền giữ nguyên. */
export async function setGuide(
  method: GuideMethod,
  patch: {
    optionReaderDraws?: string | null;
    optionSelfDraw?: string | null;
    body?: string | null;
  },
): Promise<void> {
  const loc = (v: string | null | undefined) =>
    v === undefined ? undefined : v === null ? null : { vi: v };
  await db()
    .update(drawGuides)
    .set({
      optionReaderDraws: loc(patch.optionReaderDraws),
      optionSelfDraw: loc(patch.optionSelfDraw),
      body: loc(patch.body),
    })
    .where(eq(drawGuides.method, method));
}

/**
 * Thêm một gói đang bật, đủ trường `packages_active_complete` (gói seed đều đang tắt).
 * `readerIds`: offering đang bật; `inactiveReaderIds`: offering đang tắt. Reader phải có sẵn.
 */
export async function addActivePackage(opts: {
  id: string;
  categoryId?: string;
  priceVnd?: number | null;
  maxQuestions?: number | null;
  deliverables?: Deliverable[];
  readerIds?: string[];
  inactiveReaderIds?: string[];
  sortOrder?: number;
}): Promise<void> {
  await db()
    .insert(packages)
    .values({
      id: opts.id,
      categoryId: opts.categoryId ?? 'cau-hoi-hien-tai-tuong-lai',
      name: { vi: `Gói ${opts.id}` },
      summary: { vi: `Tóm tắt của ${opts.id}` },
      description: { vi: `Mô tả **gói** ${opts.id}` },
      method: 'tarot',
      priceVnd: opts.priceVnd === undefined ? 99000 : opts.priceVnd,
      maxQuestions: opts.maxQuestions === undefined ? 3 : opts.maxQuestions,
      deliverables: opts.deliverables ?? ['audio', 'spread_photo'],
      isActive: true,
      sortOrder: opts.sortOrder ?? 0,
    });
  const rows = [
    ...(opts.readerIds ?? []).map((readerId) => ({ readerId, isActive: true })),
    ...(opts.inactiveReaderIds ?? []).map((readerId) => ({ readerId, isActive: false })),
  ];
  if (rows.length > 0) {
    await db()
      .insert(offerings)
      .values(rows.map((row) => ({ ...row, packageId: opts.id })));
  }
}

/** Body PUT đầy đủ dựng từ bản ghi hiện tại (như form gửi lên), ghi đè bằng `patch`. */
export function readerPutBody(record: ReaderRecord, patch: Record<string, unknown> = {}) {
  return {
    display_name: record.display_name,
    lineage_id: record.lineage_id,
    short_bio: record.short_bio,
    full_bio: record.full_bio,
    specialties: record.specialties,
    suited_audience: record.suited_audience,
    tool_ids: record.tool_ids,
    thumbnail_id: record.thumbnail?.id ?? null,
    intro_audio_id: record.intro_audio?.id ?? null,
    connection_audio_id: record.connection_audio?.id ?? null,
    deck_photo_ids: record.deck_photos.map((p) => p.id),
    is_active: record.is_active,
    expected_updated_at: record.updated_at,
    ...patch,
  };
}
