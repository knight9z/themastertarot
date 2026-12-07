// Handler của /api/admin/topics và /{id} (api-specification.md mục 6.5). Cùng khuôn với
// `catalog.ts`: đọc body theo schema dùng chung, kiểm quyền, gọi service, lỗi qua `respond`.
import { topicCreateSchema, topicUpdateSchema } from '../../shared/schemas/topic';
import { ApiError } from '../lib/errors';
import { json, noContent, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { createTopic, deleteTopic, updateTopic } from '../modules/topics/service';
import { respond, type AdminApiContext } from './admin-route';

/** `POST /api/admin/topics` → 201 bản ghi đầy đủ; chủ đề tình cảm → 400 `romance_topic`. */
export function handleTopicCreate(
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'topic');
    const input = await readJson(request, topicCreateSchema);
    return json(await createTopic(ctx, input), 201);
  });
}

/** `PUT /api/admin/topics/{id}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleTopicUpdate(
  id: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'topic');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    const input = await readJson(request, topicUpdateSchema);
    return json(await updateTopic(ctx, id, input));
  });
}

/** `DELETE /api/admin/topics/{id}` → 204. */
export function handleTopicDelete(
  id: string | undefined,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'topic');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    await deleteTopic(ctx, id);
    return noContent();
  });
}
