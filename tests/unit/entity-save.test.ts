// Ghi và xoá một bản ghi qua API quản trị (T5.12): một chỗ cho ReaderForm, PackageForm và
// CatalogList. Thêm mới POST `<api>`, sửa PUT `<api>/<id>`, xoá DELETE `<api>/<id>` (id mã hoá);
// khối Xoá cuối form: xong thì rời về danh sách, lỗi thì báo ở form.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deleteAndLeave,
  deleteEntity,
  saveEntity,
  saveSingleton,
} from '../../src/components/admin/lib/entity-save';

const ok = (status = 200) =>
  new Response(status === 204 ? null : JSON.stringify({ id: 'x' }), { status });

describe('saveEntity, deleteEntity', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('id null → POST <api>; có id → PUT <api>/<id> mã hoá; xoá → DELETE', async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);

    await saveEntity('/api/admin/tools', null, { id: 'a' });
    await saveEntity('/api/admin/tools', 'a b', { name: { vi: 'A' } });
    fetchMock.mockResolvedValueOnce(ok(204));
    const removed = await deleteEntity('/api/admin/tools', 'a/b');

    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url, init]) => [init.method, url])).toEqual([
      ['POST', '/api/admin/tools'],
      ['PUT', '/api/admin/tools/a%20b'],
      ['DELETE', '/api/admin/tools/a%2Fb'],
    ]);
    expect(JSON.parse(String(calls[0]?.[1].body))).toEqual({ id: 'a' });
    expect(removed.ok).toBe(true);
  });

  it('saveSingleton: bản ghi duy nhất (cài đặt chung) → PUT <api>, không có id', async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    const result = await saveSingleton('/api/admin/site-settings', { booking_form_url: 'x' });
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url, init]) => [init.method, url])).toEqual([
      ['PUT', '/api/admin/site-settings'],
    ]);
    expect(JSON.parse(String(calls[0]?.[1].body))).toEqual({ booking_form_url: 'x' });
    expect(result.ok).toBe(true);
  });
});

describe('deleteAndLeave (khối Xoá cuối form, CMP-69)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const opts = {
    api: '/api/admin/packages',
    id: 'tarot-basic',
    listHref: '/admin/packages',
    failTitle: 'Chưa xoá được',
  };

  it('204 → rời về danh sách', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ok(204)),
    );
    const form = { fail: vi.fn(), leave: vi.fn() };
    await deleteAndLeave(form, opts);
    expect(form.leave).toHaveBeenCalledWith('/admin/packages');
    expect(form.fail).not.toHaveBeenCalled();
  });

  it('409 → báo ở form với tiêu đề, không rời trang', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: { code: 'ACTIVE_CANNOT_DELETE', message: 'x' } }), {
            status: 409,
          }),
      ),
    );
    const form = { fail: vi.fn(), leave: vi.fn() };
    await deleteAndLeave(form, opts);
    expect(form.leave).not.toHaveBeenCalled();
    expect(form.fail).toHaveBeenCalledWith(
      'Chưa xoá được',
      expect.objectContaining({ ok: false, kind: 'conflict' }),
    );
  });
});
