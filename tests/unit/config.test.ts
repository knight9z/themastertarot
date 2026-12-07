import { unstable_readConfig } from 'wrangler';
import { describe, expect, it } from 'vitest';
import { mediaUrl, parseConfig } from '../../src/config/config';

const valid = {
  SITE_NAME: 'The Masters Tarot',
  MEDIA_BASE_URL: 'https://media.example',
  BLESSING_MODE: 'global',
  ACCESS_TEAM_DOMAIN: 'https://team.cloudflareaccess.com',
  ACCESS_AUD: 'abc123',
};
const prod = { isDev: false };
const dev = { isDev: true };

function readVars(file: string): Record<string, unknown> {
  return unstable_readConfig({ config: file }).vars;
}

describe('parseConfig', () => {
  it('đủ biến hợp lệ thì trả AppConfig đúng giá trị', () => {
    expect(parseConfig(valid, prod)).toEqual({
      siteName: 'The Masters Tarot',
      mediaBaseUrl: 'https://media.example',
      blessingMode: 'global',
      accessTeamDomain: 'https://team.cloudflareaccess.com',
      accessAud: 'abc123',
      devAdminEmail: null,
    });
  });

  it('BLESSING_MODE thiếu thì mặc định per_visitor', () => {
    const env = { ...valid, BLESSING_MODE: undefined };
    expect(parseConfig(env, prod).blessingMode).toBe('per_visitor');
  });

  it('BLESSING_MODE sai thì lỗi nêu tên biến', () => {
    expect(() => parseConfig({ ...valid, BLESSING_MODE: 'random' }, prod)).toThrow(/BLESSING_MODE/);
  });

  it('MEDIA_BASE_URL không phải https thì lỗi', () => {
    expect(() => parseConfig({ ...valid, MEDIA_BASE_URL: 'http://m.x' }, prod)).toThrow(
      /MEDIA_BASE_URL/,
    );
    expect(() => parseConfig({ ...valid, MEDIA_BASE_URL: 'ftp://m' }, prod)).toThrow(
      /MEDIA_BASE_URL/,
    );
  });

  it('isDev=false thì bỏ qua DEV_ADMIN_EMAIL', () => {
    const cfg = parseConfig({ ...valid, DEV_ADMIN_EMAIL: 'dev@example.com' }, prod);
    expect(cfg.devAdminEmail).toBeNull();
  });

  it('isDev=true với DEV_ADMIN_EMAIL rỗng thì null', () => {
    expect(parseConfig({ ...valid, DEV_ADMIN_EMAIL: '' }, dev).devAdminEmail).toBeNull();
  });

  it('ACCESS_AUD rỗng: isDev=false lỗi, isDev=true null', () => {
    expect(() => parseConfig({ ...valid, ACCESS_AUD: '' }, prod)).toThrow(/ACCESS_AUD/);
    expect(parseConfig({ ...valid, ACCESS_AUD: '' }, dev).accessAud).toBeNull();
  });

  it('isDev=true thì nhận DEV_ADMIN_EMAIL', () => {
    const cfg = parseConfig({ ...valid, DEV_ADMIN_EMAIL: 'dev@example.com' }, dev);
    expect(cfg.devAdminEmail).toBe('dev@example.com');
  });

  it('isDev=false thiếu ACCESS_AUD thì lỗi; isDev=true thì null', () => {
    const env = { ...valid, ACCESS_AUD: undefined };
    expect(() => parseConfig(env, prod)).toThrow(/ACCESS_AUD/);
    expect(parseConfig(env, dev).accessAud).toBeNull();
  });

  it('isDev=false thiếu ACCESS_TEAM_DOMAIN thì lỗi; isDev=true thì null', () => {
    const env = { ...valid, ACCESS_TEAM_DOMAIN: undefined };
    expect(() => parseConfig(env, prod)).toThrow(/ACCESS_TEAM_DOMAIN/);
    expect(parseConfig(env, dev).accessTeamDomain).toBeNull();
  });

  it('ACCESS_TEAM_DOMAIN thiếu scheme thì lỗi', () => {
    expect(() =>
      parseConfig({ ...valid, ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com' }, prod),
    ).toThrow(/ACCESS_TEAM_DOMAIN/);
  });

  it('ACCESS_TEAM_DOMAIN có / cuối hoặc path thì lỗi', () => {
    for (const v of ['https://team.cloudflareaccess.com/', 'https://team.cloudflareaccess.com/x']) {
      expect(() => parseConfig({ ...valid, ACCESS_TEAM_DOMAIN: v }, prod)).toThrow(
        /ACCESS_TEAM_DOMAIN/,
      );
    }
  });

  it('ACCESS_TEAM_DOMAIN hợp lệ được giữ nguyên', () => {
    expect(parseConfig(valid, prod).accessTeamDomain).toBe('https://team.cloudflareaccess.com');
  });

  it('vars đã commit trong wrangler.jsonc hợp lệ', () => {
    const vars = readVars('wrangler.jsonc');
    expect(() => parseConfig(vars, prod)).not.toThrow();
  });

  it('vars của wrangler.flows.jsonc hợp lệ, không có DEV_ADMIN_EMAIL', () => {
    const vars = readVars('wrangler.flows.jsonc');
    expect(vars).not.toHaveProperty('DEV_ADMIN_EMAIL');
    const cfg = parseConfig(vars, prod);
    expect(cfg.accessTeamDomain).toBe('https://test.cloudflareaccess.com');
  });
});

describe('mediaUrl', () => {
  it('base có hoặc không có / cuối đều ra cùng URL', () => {
    const expected = 'https://media.example/images/a.webp';
    expect(mediaUrl({ mediaBaseUrl: 'https://media.example/' }, 'images/a.webp')).toBe(expected);
    expect(mediaUrl({ mediaBaseUrl: 'https://media.example' }, 'images/a.webp')).toBe(expected);
    expect(mediaUrl({ mediaBaseUrl: 'https://media.example' }, '/images/a.webp')).toBe(expected);
  });
});
