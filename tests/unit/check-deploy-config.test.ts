// Job `deploy` dừng trước build khi wrangler.jsonc còn giá trị giữ chỗ (WB3 #19).
import { unstable_readConfig } from 'wrangler';
import { describe, expect, it } from 'vitest';
import { placeholderProblems } from '../../scripts/check-deploy-config.mjs';

const real = {
  d1_databases: [{ binding: 'DB', database_id: '3f1c2a9e-5b7d-4e21-9a0c-7d6e5f4b3a21' }],
  vars: {
    MEDIA_BASE_URL: 'https://media.themasterstarot.vn',
    ACCESS_TEAM_DOMAIN: 'https://tmt.cloudflareaccess.com',
    ACCESS_AUD: '4b0e6c1f2a3d5e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7',
  },
};

describe('placeholderProblems', () => {
  it('cấu hình thật thì không có lỗi', () => {
    expect(placeholderProblems(real)).toEqual([]);
  });

  it('wrangler.jsonc đang commit (giá trị giữ chỗ) thì báo đủ 4 biến', () => {
    const problems = placeholderProblems(unstable_readConfig({ config: 'wrangler.jsonc' }));
    expect(problems).toHaveLength(4);
    for (const name of ['database_id', 'MEDIA_BASE_URL', 'ACCESS_TEAM_DOMAIN', 'ACCESS_AUD']) {
      expect(
        problems.some((p: string) => p.includes(name)),
        name,
      ).toBe(true);
    }
  });

  it('chỉ còn một giá trị giữ chỗ thì báo đúng giá trị đó', () => {
    const one = (patch: Partial<typeof real.vars>) =>
      placeholderProblems({ ...real, vars: { ...real.vars, ...patch } });
    expect(one({ MEDIA_BASE_URL: 'https://media.example.invalid' })).toEqual([
      expect.stringContaining('MEDIA_BASE_URL'),
    ]);
    expect(one({ ACCESS_TEAM_DOMAIN: 'https://placeholder.cloudflareaccess.com' })).toEqual([
      expect.stringContaining('ACCESS_TEAM_DOMAIN'),
    ]);
    expect(one({ ACCESS_AUD: '0'.repeat(64) })).toEqual([expect.stringContaining('ACCESS_AUD')]);
    expect(
      placeholderProblems({
        ...real,
        d1_databases: [{ binding: 'DB', database_id: '00000000-0000-0000-0000-000000000000' }],
      }),
    ).toEqual([expect.stringContaining('database_id')]);
  });

  it('thiếu biến hoặc thiếu database cũng là lỗi', () => {
    expect(placeholderProblems({ d1_databases: [], vars: {} })).toHaveLength(4);
  });
});
