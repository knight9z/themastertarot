import { z } from 'zod';

export const BLESSING_MODES = ['per_visitor', 'global'] as const;
export type BlessingMode = (typeof BLESSING_MODES)[number];

export type AppConfig = {
  siteName: string;
  mediaBaseUrl: string;
  blessingMode: BlessingMode;
  accessTeamDomain: string | null;
  accessAud: string | null;
  devAdminEmail: string | null;
};

const httpsUrl = z
  .string()
  .refine((v) => URL.canParse(v) && new URL(v).protocol === 'https:', 'phải là URL https://');

// Origin https:// không path, không "/" cuối; dùng nguyên văn làm `iss` khi xác minh JWT.
const httpsOrigin = z
  .string()
  .refine(
    (v) => URL.canParse(v) && v.startsWith('https://') && new URL(v).origin === v,
    'phải là origin https:// không có path và không có "/" cuối',
  );

// Chuỗi rỗng (vd. `DEV_ADMIN_EMAIL=` chép từ .dev.vars.example) coi như chưa đặt.
const optionalVar = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

const baseSchema = z.object({
  SITE_NAME: z.string().trim().min(1),
  MEDIA_BASE_URL: httpsUrl,
  BLESSING_MODE: z.enum(BLESSING_MODES).default('per_visitor'),
  ACCESS_TEAM_DOMAIN: optionalVar(httpsOrigin),
  ACCESS_AUD: optionalVar(z.string().trim()),
  DEV_ADMIN_EMAIL: optionalVar(z.string().trim()),
});

/** Đọc và kiểm tra biến môi trường; sai hoặc thiếu thì ném lỗi nêu tên biến. */
export function parseConfig(env: Record<string, unknown>, opts: { isDev: boolean }): AppConfig {
  const result = baseSchema.safeParse(env);
  const issues = result.success ? [] : result.error.issues.map((i) => ({ ...i }));
  const parsed = result.success ? result.data : undefined;

  const problems = issues.map((i) => `${String(i.path[0] ?? '?')}: ${i.message}`);
  if (!opts.isDev && parsed) {
    if (!parsed.ACCESS_TEAM_DOMAIN)
      problems.push('ACCESS_TEAM_DOMAIN: bắt buộc khi không chạy dev');
    if (!parsed.ACCESS_AUD) problems.push('ACCESS_AUD: bắt buộc khi không chạy dev');
  }
  if (problems.length > 0 || !parsed) {
    throw new Error(`Cấu hình môi trường không hợp lệ: ${problems.join('; ')}`);
  }

  return {
    siteName: parsed.SITE_NAME,
    mediaBaseUrl: parsed.MEDIA_BASE_URL,
    blessingMode: parsed.BLESSING_MODE,
    accessTeamDomain: parsed.ACCESS_TEAM_DOMAIN ?? null,
    accessAud: parsed.ACCESS_AUD ?? null,
    devAdminEmail: opts.isDev ? (parsed.DEV_ADMIN_EMAIL ?? null) : null,
  };
}

/** Ghép URL media từ khoá R2, không trùng dấu "/". */
export function mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, r2Key: string): string {
  return `${cfg.mediaBaseUrl.replace(/\/+$/, '')}/${r2Key.replace(/^\/+/, '')}`;
}
