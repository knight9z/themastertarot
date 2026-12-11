// Chặn deploy khi wrangler.jsonc còn giá trị giữ chỗ (WB3 #19). Job `deploy` của CI chạy
// `node scripts/check-deploy-config.mjs` trước `npm run build`: id D1 giả làm bước migration lỗi,
// nhưng MEDIA_BASE_URL hay ACCESS_* mẫu thì deploy vẫn qua, smoke test vẫn 200 mà mọi ảnh hỏng hoặc
// không ai đăng nhập được trang quản trị. Thay giá trị thật khi dựng môi trường (runbook mục 2.3,
// T7.1a). Công cụ chạy bằng Node, không phải code của Worker.
import { pathToFileURL } from 'node:url';

const ZERO_UUID = /^0{8}-0{4}-0{4}-0{4}-0{12}$/;

/** Tên miền giữ chỗ: đuôi `.invalid`, nhãn `example` hay `placeholder` (vd. media.example.invalid). */
function isPlaceholderHost(value) {
  if (typeof value !== 'string' || value.trim() === '') return true;
  let host;
  try {
    host = new URL(value).hostname;
  } catch {
    return true;
  }
  const labels = host.split('.');
  return (
    labels.at(-1) === 'invalid' || labels.includes('example') || labels.includes('placeholder')
  );
}

/**
 * Các giá trị giữ chỗ còn lại trong cấu hình wrangler đã đọc; rỗng là deploy được.
 * @param {{ d1_databases?: { binding?: string, database_id?: string }[], vars?: Record<string, unknown> }} config
 * @returns {string[]}
 */
export function placeholderProblems(config) {
  const problems = [];
  const db = (config.d1_databases ?? []).find((d) => d.binding === 'DB');
  if (!db?.database_id || ZERO_UUID.test(db.database_id)) {
    problems.push('d1_databases (DB).database_id: còn id giả 00000000-…');
  }
  const vars = config.vars ?? {};
  for (const name of ['MEDIA_BASE_URL', 'ACCESS_TEAM_DOMAIN']) {
    if (isPlaceholderHost(vars[name]))
      problems.push(`vars.${name}: còn giá trị mẫu (${vars[name]})`);
  }
  const aud = vars.ACCESS_AUD;
  if (typeof aud !== 'string' || /^0*$/.test(aud.trim())) {
    problems.push('vars.ACCESS_AUD: còn giá trị mẫu 000…');
  }
  return problems;
}

async function main() {
  const { unstable_readConfig } = await import('wrangler');
  const problems = placeholderProblems(unstable_readConfig({ config: 'wrangler.jsonc' }));
  if (problems.length > 0) {
    console.error(
      `wrangler.jsonc còn giá trị giữ chỗ, không deploy:\n- ${problems.join('\n- ')}\n` +
        'Thay bằng giá trị thật theo docs/operations/runbook.md mục 2.3.',
    );
    process.exitCode = 1;
  } else {
    console.log('wrangler.jsonc: không còn giá trị giữ chỗ.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`check-deploy-config: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  });
}
