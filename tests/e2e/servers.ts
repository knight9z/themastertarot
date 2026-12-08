// Cổng của hai máy chủ E2E (playwright.config.ts, csp.spec.ts). Đổi bằng biến môi trường khi trùng.
/** `astro dev` (tests/e2e/start-server.mjs): mọi test trừ csp.spec.ts. */
export const DEV_PORT = Number(process.env.E2E_PORT ?? 4329);
/** Worker đã build chạy bằng `wrangler dev` (tests/e2e/start-build-server.mjs): csp.spec.ts. */
export const BUILD_PORT = Number(process.env.E2E_BUILD_PORT ?? 4330);
/** Máy chủ JWKS giả của Cloudflare Access (HTTPS, chứng chỉ tự ký) cho bản build. */
export const JWKS_PORT = Number(process.env.E2E_JWKS_PORT ?? 4331);

export const DEV_URL = `http://localhost:${DEV_PORT}`;
export const BUILD_URL = `http://localhost:${BUILD_PORT}`;
