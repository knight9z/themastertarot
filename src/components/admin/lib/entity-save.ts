// Ghi và xoá một bản ghi qua API quản trị, dùng chung cho form sửa (ReaderForm, PackageForm) và danh
// sách sửa tại chỗ (CatalogList): thêm mới là `POST <api>`, sửa là `PUT <api>/<id>`, xoá là
// `DELETE <api>/<id>` (id luôn mã hoá); bản ghi duy nhất (cài đặt chung) là `PUT <api>`. Kết quả là
// ApiResult của `adminFetch` (không ném lỗi).
import { adminFetch, type ApiResult } from './api';
import type { EntityFormApi } from './use-entity-form';

const entityPath = (api: string, id: string) => `${api}/${encodeURIComponent(id)}`;

/** `id = null`: thêm mới (`POST`); có `id`: sửa (`PUT`). */
export function saveEntity<R>(
  api: string,
  id: string | null,
  body: unknown,
): Promise<ApiResult<R>> {
  return id === null
    ? adminFetch<R>('POST', api, body)
    : adminFetch<R>('PUT', entityPath(api, id), body);
}

/** Bản ghi duy nhất không có id (cài đặt chung, PG-22): luôn `PUT <api>`. */
export function saveSingleton<R>(api: string, body: unknown): Promise<ApiResult<R>> {
  return adminFetch<R>('PUT', api, body);
}

export function deleteEntity(api: string, id: string): Promise<ApiResult<void>> {
  return adminFetch<void>('DELETE', entityPath(api, id));
}

/**
 * Khối Xoá cuối form (CMP-69): xoá xong rời về danh sách (`form.leave`, tắt chặn rời trang); lỗi
 * thì báo ở vùng thông báo của form (`form.fail`), bản đang sửa giữ nguyên.
 */
export async function deleteAndLeave<T>(
  form: Pick<EntityFormApi<T>, 'fail' | 'leave'>,
  opts: { api: string; id: string; listHref: string; failTitle: string },
): Promise<void> {
  const result = await deleteEntity(opts.api, opts.id);
  if (result.ok) form.leave(opts.listHref);
  else form.fail(opts.failTitle, result);
}
