// Link tới nơi đang dùng một media (D-08, D-17): dùng cho thư viện media và hộp "Chưa xoá được".
import { describe, expect, it } from 'vitest';
import type { Usage } from '../../src/shared/api-types';
import { mediaUsageHref } from '../../src/shared/routes';

const usage = (entity_type: Usage['entity_type'], entity_id: string): Usage => ({
  entity_type,
  entity_id,
  label: 'nhãn',
});

describe('mediaUsageHref', () => {
  it.each([
    [usage('reader', 'meo'), '/admin/readers/meo'],
    [usage('package', 'tarot-basic'), '/admin/packages/tarot-basic'],
    [usage('tool', 'tarot-rider'), '/admin/catalog#cong-cu'],
    [usage('draw_guide', 'tarot'), '/admin/guides/tarot'],
    [usage('draw_guide', 'astrology'), '/admin/guides/ban-do-sao'],
    [usage('draw_guide', 'i_ching'), '/admin/guides/kinh-dich'],
  ])('%o → %s', (u, href) => {
    expect(mediaUsageHref(u)).toBe(href);
  });

  it('method lạ của hướng dẫn → danh sách hướng dẫn, không dùng method thô', () => {
    expect(mediaUsageHref(usage('draw_guide', 'i_ching/../x'))).toBe('/admin/guides');
  });
});
