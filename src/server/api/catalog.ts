// Handler của /api/admin/{lineages,tools,categories} và /{id} (api-specification.md mục 6.5).
// Route dựng ngữ cảnh (`withAdmin`); handler đọc body theo schema dùng chung, kiểm quyền, gọi
// service, lỗi qua `respond` (mục 3.4).
import type { ZodType } from 'zod';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  lineageCreateSchema,
  lineageUpdateSchema,
  toolCreateSchema,
  toolUpdateSchema,
} from '../../shared/schemas/catalog';
import { ApiError } from '../lib/errors';
import { json, noContent, readJson } from '../lib/http';
import type { AdminContext } from '../lib/write';
import { assertCan } from '../modules/auth/can';
import {
  createCategory,
  createLineage,
  createTool,
  deleteCategory,
  deleteLineage,
  deleteTool,
  updateCategory,
  updateLineage,
  updateTool,
} from '../modules/catalog/service';
import { respond, type AdminApiContext } from './admin-route';

export type CatalogCollection = 'lineages' | 'tools' | 'categories';

type Operations<C, U> = {
  createSchema: ZodType<C>;
  updateSchema: ZodType<U>;
  create: (ctx: AdminContext, input: C) => Promise<unknown>;
  update: (ctx: AdminContext, id: string, input: U) => Promise<unknown>;
  remove: (ctx: AdminContext, id: string) => Promise<void>;
};

const ops = <C, U>(o: Operations<C, U>) => o as Operations<unknown, unknown>;

const COLLECTIONS: Record<CatalogCollection, Operations<unknown, unknown>> = {
  lineages: ops({
    createSchema: lineageCreateSchema,
    updateSchema: lineageUpdateSchema,
    create: createLineage,
    update: updateLineage,
    remove: deleteLineage,
  }),
  tools: ops({
    createSchema: toolCreateSchema,
    updateSchema: toolUpdateSchema,
    create: createTool,
    update: updateTool,
    remove: deleteTool,
  }),
  categories: ops({
    createSchema: categoryCreateSchema,
    updateSchema: categoryUpdateSchema,
    create: createCategory,
    update: updateCategory,
    remove: deleteCategory,
  }),
};

/** `POST /api/admin/{collection}` → 201 bản ghi đầy đủ. */
export function handleCatalogCreate(
  collection: CatalogCollection,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'catalog');
    const { createSchema, create } = COLLECTIONS[collection];
    const input = await readJson(request, createSchema);
    return json(await create(ctx, input), 201);
  });
}

/** `PUT /api/admin/{collection}/{id}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleCatalogUpdate(
  collection: CatalogCollection,
  id: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'catalog');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    const { updateSchema, update } = COLLECTIONS[collection];
    const input = await readJson(request, updateSchema);
    return json(await update(ctx, id, input));
  });
}

/** `DELETE /api/admin/{collection}/{id}` → 204; còn dùng thì 409 IN_USE kèm `usages`. */
export function handleCatalogDelete(
  collection: CatalogCollection,
  id: string | undefined,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'catalog');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    await COLLECTIONS[collection].remove(ctx, id);
    return noContent();
  });
}
