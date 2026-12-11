// Chủ đề được xem (api-specification.md mục 6.5, PG-16): tạo, sửa (có kiểm tra đụng độ), xoá tự do.
// Chặn chủ đề tình cảm nằm ở schema dùng chung (`topicCreateSchema`, `topicUpdateSchema`). Mọi ghi
// đi qua commitWrite.
import type { TopicRecord } from '../../../shared/api-types';
import type { TopicCreateInput, TopicUpdateInput } from '../../../shared/schemas/topic';
import type { Database } from '../../db/client';
import { ApiError } from '../../lib/errors';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import {
  deleteTopicStatement,
  findTopic,
  insertTopicStatement,
  listTopics,
  nextTopicSortOrder,
  updateTopicStatement,
  type TopicRow,
} from './repository';

// Dạng trả về (snake_case, mục 6.5); cũng là ảnh chụp ghi vào audit_log.
function toTopicRecord(row: TopicRow): TopicRecord {
  return {
    id: row.id,
    name: row.name,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

const notFound = () => new ApiError(404, 'NOT_FOUND');

/**
 * Slug đã có → 409 ID_TAKEN. Người khác tạo cùng slug giữa lúc kiểm tra và lúc ghi thì batch hỏng
 * vì khoá chính (không ghi gì) và cũng trả ID_TAKEN.
 */
export async function createTopic(
  ctx: AdminContext,
  input: TopicCreateInput,
): Promise<TopicRecord> {
  if (await findTopic(ctx.db, input.id)) throw new ApiError(409, 'ID_TAKEN');
  const at = nowIso(ctx.now());
  const row: TopicRow = {
    id: input.id,
    name: input.name,
    sortOrder: await nextTopicSortOrder(ctx.db),
    createdAt: at,
    updatedAt: at,
  };
  const record = toTopicRecord(row);
  try {
    await commitWrite(ctx, [insertTopicStatement(ctx.db, row)], {
      action: 'create',
      entityType: 'topic',
      entityId: row.id,
      before: null,
      after: record,
    });
  } catch (err) {
    if (!(err instanceof ApiError) && (await findTopic(ctx.db, row.id))) {
      throw new ApiError(409, 'ID_TAKEN');
    }
    throw err;
  }
  return record;
}

export async function updateTopic(
  ctx: AdminContext,
  id: string,
  input: TopicUpdateInput,
): Promise<TopicRecord> {
  const current = await findTopic(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const next: TopicRow = { ...current, name: input.name, updatedAt: nowIso(ctx.now()) };
  const record = toTopicRecord(next);
  await commitWrite(
    ctx,
    [updateTopicStatement(ctx.db, id, current.updatedAt, next)],
    {
      action: 'update',
      entityType: 'topic',
      entityId: id,
      before: toTopicRecord(current),
      after: record,
    },
    { guard: { index: 0, error: new ApiError(409, 'STALE_WRITE') } },
  );
  return record;
}

/** Xoá tự do: chủ đề chỉ là nội dung hiển thị, không có nơi nào tham chiếu (Q-A16). */
export async function deleteTopic(ctx: AdminContext, id: string): Promise<void> {
  const current = await findTopic(ctx.db, id);
  if (!current) throw notFound();
  await commitWrite(
    ctx,
    [deleteTopicStatement(ctx.db, id)],
    {
      action: 'delete',
      entityType: 'topic',
      entityId: id,
      before: toTopicRecord(current),
      after: null,
    },
    { guard: { index: 0, error: notFound() } },
  );
}

/** Danh sách theo thứ tự hiển thị cho trang Chủ đề (PG-16). Một truy vấn đọc. */
export async function listTopicsForAdmin(db: Database): Promise<TopicRecord[]> {
  return (await listTopics(db)).map(toTopicRecord);
}
