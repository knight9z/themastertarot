// Máy chủ thứ hai của E2E (T6.2): Worker đã build (`npm run build`) chạy bằng `wrangler dev`, để kiểm
// island quản trị hydrate dưới header CSP production (`astro dev` nới `script-src`). Bản build không
// có DEV_ADMIN_EMAIL nên cần đăng nhập Cloudflare Access thật: script giả Access ngay trên máy.
//
// 1. Tạo chứng chỉ TLS tự ký cho `localhost` (openssl) và một khoá RSA ký JWT; chạy máy chủ HTTPS
//    `https://localhost:<cổng>` trả JWKS ở `/cdn-cgi/access/certs` (như team domain của Access).
// 2. Ký một JWT Access (iss = team domain giả, aud = E2E_ACCESS_AUD, email chủ dự án của seed) và ghi
//    ra `.wrangler/e2e-build/access-jwt`; test gửi nó ở header `Cf-Access-Jwt-Assertion`.
// 3. Dựng D1 local riêng (`--persist-to .wrangler/e2e-build/state`, không đụng D1 của `astro dev`),
//    migrate và nạp seed-e2e.sql; build; chạy `wrangler dev -c wrangler.flows.jsonc` với
//    NODE_EXTRA_CA_CERTS trỏ tới chứng chỉ (workerd tin chứng chỉ đó khi gọi JWKS) và `--var` ghi đè
//    team domain, aud, MEDIA_BASE_URL. Chỉ chạy local; không lệnh nào có `--remote`.
import { spawn, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportJWK, SignJWT } from 'jose';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = process.env.E2E_BUILD_PORT ?? '4330';
const jwksPort = process.env.E2E_JWKS_PORT ?? '4331';
const aud = 'e2e-access-aud';
const email = 'e2e-owner@example.test';
const teamDomain = `https://localhost:${jwksPort}`;
const dir = join(root, '.wrangler/e2e-build');
const persist = join(dir, 'state');
const config = 'wrangler.flows.jsonc';

const env = {
  ...process.env,
  WRANGLER_LOG: 'error',
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--disable-warning=DEP0040'].filter(Boolean).join(' '),
};

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...env, ...extraEnv },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  // stderr chỉ in khi lệnh lỗi (openssl in tiến độ tạo khoá ra stderr).
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    console.error(`E2E: lệnh thất bại: ${command} ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
}

rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

// Chứng chỉ TLS tự ký (chỉ dùng cho máy chủ JWKS trên máy, xoá cùng thư mục ở lần chạy sau).
const certPath = join(dir, 'localhost.crt');
const tlsKeyPath = join(dir, 'localhost.key');
run('openssl', [
  'req',
  '-x509',
  '-newkey',
  'rsa:2048',
  '-nodes',
  '-days',
  '1',
  '-subj',
  '/CN=localhost',
  '-addext',
  'subjectAltName=DNS:localhost',
  '-keyout',
  tlsKeyPath,
  '-out',
  certPath,
]);

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const kid = 'e2e-access-key';
const jwk = { ...(await exportJWK(publicKey)), kid, alg: 'RS256', use: 'sig' };
const jwks = JSON.stringify({ keys: [jwk] });
const jwksServer = createServer(
  { cert: readFileSync(certPath), key: readFileSync(tlsKeyPath) },
  (req, res) => {
    if (req.url === '/cdn-cgi/access/certs') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(jwks);
    } else {
      res.writeHead(404).end();
    }
  },
);
await new Promise((resolve) => jwksServer.listen(Number(jwksPort), 'localhost', resolve));

const token = await new SignJWT({ email })
  .setProtectedHeader({ alg: 'RS256', kid })
  .setIssuer(teamDomain)
  .setAudience(aud)
  .setIssuedAt()
  .setExpirationTime('2h')
  .sign(privateKey);
writeFileSync(join(dir, 'access-jwt'), token);

const d1 = ['--local', '-c', config, '--persist-to', persist];
run('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', ...d1]);
run('npx', ['wrangler', 'd1', 'execute', 'DB', ...d1, '--file', 'tests/e2e/fixtures/seed-e2e.sql']);
run('npm', ['run', 'build']);

const server = spawn(
  'npx',
  [
    'wrangler',
    'dev',
    '-c',
    config,
    '--port',
    port,
    '--persist-to',
    persist,
    '--var',
    `ACCESS_TEAM_DOMAIN:${teamDomain}`,
    '--var',
    `ACCESS_AUD:${aud}`,
    '--var',
    'MEDIA_BASE_URL:https://media.test',
  ],
  { cwd: root, env: { ...env, NODE_EXTRA_CA_CERTS: certPath }, stdio: 'inherit' },
);
const stop = (signal) => {
  server.kill(signal);
  jwksServer.close();
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal));
server.on('exit', (code) => {
  jwksServer.close();
  process.exit(code ?? 0);
});
