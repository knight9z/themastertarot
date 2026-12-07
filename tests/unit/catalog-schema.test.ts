// Schema dùng chung của danh mục (api-specification.md mục 6.5, 3.8): dòng chảy, công cụ, nhóm.
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { fromZodError } from '../../src/server/lib/errors';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  lineageCreateSchema,
  lineageUpdateSchema,
  toolCreateSchema,
  toolUpdateSchema,
} from '../../src/shared/schemas/catalog';

const STAMP = '2026-11-30T08:15:00.000Z';

/** Các lỗi trường mà API sẽ trả (path và code), rỗng nếu hợp lệ. */
function fieldsOf(schema: ZodType, input: unknown) {
  const parsed = schema.safeParse(input, { reportInput: true });
  if (parsed.success) return [];
  return (fromZodError(parsed.error).fields ?? []).map(({ path, code }) => ({ path, code }));
}

const lineage = { id: 'hy-lap', name: { vi: 'Hy Lạp' }, figure: { vi: 'Athena' } };
const tool = { id: 'tarot-moi', name: { vi: 'Tarot mới' }, type: 'tarot_deck' };
const photo = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('lineageCreateSchema', () => {
  it("id='hy-lap' hợp lệ; tiếng Anh tuỳ chọn", () => {
    expect(fieldsOf(lineageCreateSchema, lineage)).toEqual([]);
    expect(
      fieldsOf(lineageCreateSchema, { ...lineage, name: { vi: 'Hy Lạp', en: 'Greek' } }),
    ).toEqual([]);
  });

  it("id='Hy Lap' → invalid_format; thiếu id → required", () => {
    expect(fieldsOf(lineageCreateSchema, { ...lineage, id: 'Hy Lap' })).toEqual([
      { path: 'id', code: 'invalid_format' },
    ]);
    expect(fieldsOf(lineageCreateSchema, { ...lineage, id: undefined })).toEqual([
      { path: 'id', code: 'required' },
    ]);
  });

  it('slug 1 ký tự hoặc 65 ký tự → invalid_format', () => {
    expect(fieldsOf(lineageCreateSchema, { ...lineage, id: 'a' })[0]?.code).toBe('invalid_format');
    expect(fieldsOf(lineageCreateSchema, { ...lineage, id: 'a'.repeat(65) })[0]?.code).toBe(
      'invalid_format',
    );
  });

  it('name.vi chỉ có khoảng trắng → required; figure quá 120 ký tự → too_long', () => {
    expect(
      fieldsOf(lineageCreateSchema, {
        ...lineage,
        name: { vi: '   ' },
        figure: { vi: 'x'.repeat(121) },
      }),
    ).toEqual([
      { path: 'name.vi', code: 'required' },
      { path: 'figure.vi', code: 'too_long' },
    ]);
  });

  it('bỏ khoảng trắng hai đầu; bản tiếng Anh rỗng coi như không có', () => {
    const parsed = lineageCreateSchema.parse({
      ...lineage,
      name: { vi: '  Hy Lạp ', en: '  ' },
    });
    expect(parsed.name).toEqual({ vi: 'Hy Lạp' });
  });
});

describe('lineageUpdateSchema', () => {
  it('bắt buộc expected_updated_at; id trong body bị bỏ (lấy từ URL)', () => {
    const body = { name: lineage.name, figure: lineage.figure };
    expect(fieldsOf(lineageUpdateSchema, body)).toEqual([
      { path: 'expected_updated_at', code: 'required' },
    ]);
    const parsed = lineageUpdateSchema.parse({ ...lineage, expected_updated_at: STAMP });
    expect(parsed).not.toHaveProperty('id');
  });
});

describe('toolCreateSchema', () => {
  it('photo_ids mặc định []', () => {
    expect(toolCreateSchema.parse(tool).photo_ids).toEqual([]);
  });

  it("type='crystal' → invalid_format", () => {
    expect(fieldsOf(toolCreateSchema, { ...tool, type: 'crystal' })).toEqual([
      { path: 'type', code: 'invalid_format' },
    ]);
  });

  it('trùng id ảnh → duplicate ở phần tử lặp lại', () => {
    expect(
      fieldsOf(toolCreateSchema, { ...tool, photo_ids: [photo(1), photo(2), photo(1)] }),
    ).toEqual([{ path: 'photo_ids.2', code: 'duplicate' }]);
  });

  it('20 ảnh hợp lệ; 21 ảnh → too_long', () => {
    const ids = Array.from({ length: 21 }, (_, i) => photo(i));
    expect(fieldsOf(toolCreateSchema, { ...tool, photo_ids: ids.slice(0, 20) })).toEqual([]);
    expect(fieldsOf(toolCreateSchema, { ...tool, photo_ids: ids })).toEqual([
      { path: 'photo_ids', code: 'too_long' },
    ]);
  });
});

describe('toolUpdateSchema', () => {
  it('PUT thay toàn bộ: bắt buộc photo_ids và expected_updated_at', () => {
    const body = { name: tool.name, type: tool.type };
    expect(fieldsOf(toolUpdateSchema, body)).toEqual([
      { path: 'photo_ids', code: 'required' },
      { path: 'expected_updated_at', code: 'required' },
    ]);
    expect(
      fieldsOf(toolUpdateSchema, { ...body, photo_ids: [], expected_updated_at: STAMP }),
    ).toEqual([]);
  });
});

describe('categoryCreateSchema / categoryUpdateSchema', () => {
  it('chỉ có id và name', () => {
    expect(fieldsOf(categoryCreateSchema, { id: 'nhom-moi', name: { vi: 'Nhóm mới' } })).toEqual(
      [],
    );
    expect(fieldsOf(categoryCreateSchema, { id: 'nhom-moi' })).toEqual([
      { path: 'name', code: 'required' },
    ]);
    expect(
      fieldsOf(categoryUpdateSchema, { name: { vi: 'x'.repeat(121) }, expected_updated_at: STAMP }),
    ).toEqual([{ path: 'name.vi', code: 'too_long' }]);
  });
});
