# Kế hoạch 1/3: Nền tảng và trang công khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng ứng dụng Astro trên Cloudflare Workers với schema D1, dữ liệu khởi tạo, toàn bộ trang công khai và API thông điệp vũ trụ. Kết quả: website chạy được ở máy local với dữ liệu seed, có đủ các test bắt buộc trong CLAUDE.md.

**Architecture:** Một Worker Astro 6 render phía server. Mỗi trang gọi một hàm *loader* (`src/server/pages/*`), loader gom truy vấn vào một `db.batch` D1 và trả *view model* đã bản địa hoá. Trang đưa view model vào các component Astro thuần (không đọc env, không đọc D1), nhờ vậy component test được bằng Astro Container API. Hai bộ test: `unit` (Node, render component và hàm thuần) và `workers` (workerd, D1 thật có migration).

**Tech Stack:** Astro 6, `@astrojs/cloudflare` 13, TypeScript strict, Cloudflare Workers (D1, R2), Drizzle ORM + drizzle-kit, zod 4, markdown-it, Vitest 4, `@cloudflare/vitest-plugin`, `node-html-parser` (chỉ dùng trong test), ESLint, Prettier.

> **Kế hoạch tổng:** kế hoạch triển khai là [docs/implementation/implementation-plan.md](../../implementation/implementation-plan.md); chỗ nào khác nhau thì theo kế hoạch tổng. Các ghi chú "Khác kế hoạch tổng" ở từng Task bên dưới do T0.1 thêm (theo quyết định của người bảo trì kỹ thuật, 02/12/2026); phần còn lại của Task giữ nguyên.

**Spec:** [docs/architecture/](../../architecture/) (system-architecture.md, database-design.md, api-specification.md, technical-decisions.md) và [docs/requirements/](../../requirements/) v0.5. Đọc cả hai khi thực hiện.

**Thiết kế giao diện (UI spec):** [docs/design/](../../design/) v1.0, duyệt nội bộ 02/12/2026, chờ khách góp ý (Q-M15): [design-system.md](../../design/design-system.md) (token, font, quy tắc chữ, mã DS-), [component-library.md](../../design/component-library.md) (cấu tạo, dữ liệu, trạng thái từng component, mã CMP-), [page-specifications.md](../../design/page-specifications.md) (khối nội dung từng trang, mã PG-) và bản mẫu HTML trong `docs/design/prototype/` (token ở `prototype/assets/public.css`). Cấu tạo HTML, lớp CSS, câu chữ giao diện và trạng thái của component lấy theo các tài liệu này; phần nào kế hoạch ghi cụ thể hơn (props, test) thì theo kế hoạch. Các phần chỉ thuộc bản mẫu (design-system.md mục 16.4) không mang sang.

**Cập nhật 02/12/2026** theo quyết định thiết kế của người bảo trì kỹ thuật (GĐ · đã duyệt nội bộ 02/12/2026, khách còn góp ý được, Q-M15): nhãn "Chọn Reader và đặt lịch" cho nút dẫn tới danh sách Reader (DS-122); Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ Reader (DS-127); cờ `introIsConnection` và trình phát gộp (DS-128); "Chi tiết" / "Thu gọn" (DS-125); không có dòng phụ dưới nút Đặt lịch (DS-126 đã bỏ); Trang chủ đọc thêm Reader, chủ đề, hướng dẫn, `result_delivery`, `payment_summary` (DS-120, DS-121); `/dich-vu` đọc thêm `result_delivery`, `payment_summary`; `scope_disclaimer` NULL dùng câu mặc định; trang thông điệp riêng hiện lá bài trống (DS-133); hai họ font tự host (DS-22).

**Phạm vi:** Kế hoạch này **không** gồm trang quản trị, xác thực Access, upload, nhật ký, xoá cache (kế hoạch 2), và deploy, tên miền, sao lưu (kế hoạch 3). Hai bảng `admin_users`, `audit_log` thêm ở kế hoạch 2.

## Global Constraints

- Node.js ≥ 22 chỉ để chạy công cụ. Code trong `src/` chạy trên workerd: không dùng `fs`, không dùng module native, không dùng API chỉ có ở Node.
- Chỉ các file sau được import `cloudflare:workers`: `src/server/db/client.ts`, `src/config/env.ts`, và các file route trong `src/pages/` (`.astro`, `.ts`). Mọi module khác nhận `db`, `cfg` qua tham số. Test `unit` chạy trong Node nên không bao giờ import hai file `client.ts`, `env.ts`.
- Component trong `src/components/` chỉ nhận dữ liệu qua props; không đọc D1, không đọc env.
- Mọi chuỗi hiển thị nằm trong `src/i18n/ui.vi.json` hoặc `src/i18n/errors.vi.json`, gọi qua `t()`. Không viết cứng chuỗi tiếng Việt trong component hay route.
- Bảng và cột D1: snake_case tiếng Anh, đúng tên trong database-design.md. Thuộc tính TypeScript: camelCase.
- Mỗi loader trang dùng đúng một `db.batch(...)`.
- Trang công khai chỉ hiện bản ghi `is_active = 1`. Nội dung `NULL` thì ẩn cả phần đó, kể cả tiêu đề. Hai ngoại lệ: `scope_disclaimer` NULL thì hiện câu ranh giới mặc định trong i18n, ranh giới không xem tình cảm không bao giờ mất (F-G11); trang `/thong-diep-vu-tru` không có thông điệp nào thì hiện lá bài trống kèm lời nhắn, còn Trang chủ vẫn ẩn khối (EX-13, DS-133).
- Hướng dẫn trải bài chưa có nội dung (`option_reader_draws` NULL) thì ẩn mục đó ở cả `/huong-dan-trai-bai` và bản gọn ở Trang chủ (database-design.md mục 5.11). Không hiện "Đang cập nhật" (DS-134 đã bỏ).
- Website không đặt cookie, không thu dữ liệu Querent (CON-13).
- "Ngày" luôn tính theo `Asia/Ho_Chi_Minh`.
- Giá hiển thị dạng `99.000đ`.
- Nút "Đặt lịch" trên thẻ Reader và trang gói = `site_settings.booking_form_url`, mở tab mới với `rel="noopener"`; chỉ có nút, không có dòng chữ phụ bên dưới (DS-126 đã bỏ). Nút ở Trang chủ và trang Quy trình mang nhãn "Chọn Reader và đặt lịch" (DS-122) và dẫn tới `/ve-chung-toi#reader`. Trang chủ không có nút "Đặt lịch" mở form (DS-121).
- Không thêm dependency ngoài danh sách ở Task 1.
- Không dùng path alias; import bằng đường dẫn tương đối.
- Mỗi task kết thúc bằng một commit; message tiếng Việt, tiền tố `feat:`, `test:`, `chore:`.

## Review Focus

Năm tình huống tài liệu kiến trúc ngụ ý nhưng dễ bị bỏ sót. Test cho từng tình huống nằm ở task sở hữu code:

1. **Gói chưa có giá và chưa có link Messenger:** hiện "Liên hệ" dạng chữ thường, không sinh `<a href="null">` (test ở Task 11, `PriceTag`).
2. **Nội dung chung còn trống (Q-M06: sứ mệnh, triết lý, nguyên tắc trải bài chưa có):** trang ẩn cả tiêu đề của phần đó, không in chữ "null" (test ở Task 10 và Task 14).
3. **Đường dẫn gói không tồn tại hoặc gói đang tắt:** trả 404, không phải 500 (loader trả `null` ở Task 9; route kiểm tra thủ công ở Task 13).
4. **Reader tải cùng một file cho audio giới thiệu và audio hướng dẫn kết nối (Q-A14):** chỉ hiện một trình phát, nhãn "Nghe giới thiệu và hướng dẫn kết nối" (DS-128). Loader giữ thông tin này bằng cờ `introIsConnection` (test ở Task 8, Task 12 và Task 13).
5. **Markdown có HTML thô hoặc link `javascript:`:** bị escape hoặc bỏ, không thành script (test ở Task 7).

---

## Cấu trúc file

```
astro.config.mjs, wrangler.jsonc, wrangler.test.jsonc, drizzle.config.ts
vitest.config.ts, vitest.unit.config.ts, vitest.workers.config.ts
eslint.config.js, .prettierrc, .prettierignore, .gitignore, .nvmrc
.github/workflows/ci.yml
migrations/                          # 0000 schema (drizzle-kit), 0001 dữ liệu khởi tạo (viết tay)
public/robots.txt
src/
  config/config.ts                   # AppConfig, parseConfig, mediaUrl (thuần)
  config/env.ts                      # getConfig (đọc cloudflare:workers)
  i18n/ui.vi.json, errors.vi.json, t.ts
  shared/
    enums.ts                         # hằng số enum dùng chung
    localized.ts                     # LocText, LocList, schema zod, localize()
    format.ts                        # formatVnd()
    topics.ts                        # normalizeVi(), isRomanceTopic()
    dates.ts                         # vnDateString(), secondsUntilVnMidnight()
    routes.ts                        # READER_LIST_HREF, packageHref(), GUIDE_ANCHORS
    views.ts                         # kiểu view model
    markdown.ts                      # renderMarkdown() dùng chung cho Worker và tab Xem trước của admin (system-architecture mục 4.3, 7.3)
  server/
    db/schema.ts, db/client.ts
    lib/errors.ts, lib/http-headers.ts, lib/logger.ts
    modules/settings/repository.ts
    modules/blessings/pick.ts, modules/blessings/service.ts
    pages/about.ts, packages.ts, home.ts, process.ts, guides.ts   # loader
    api/blessing-today.ts, api/health.ts
  scripts/blessing.ts                # script trình duyệt cho khối thông điệp
  middleware.ts
  layouts/PublicLayout.astro
  components/public/*.astro
  pages/index.astro, ve-chung-toi.astro, dich-vu/index.astro, dich-vu/[id].astro,
        quy-trinh.astro, huong-dan-trai-bai.astro, thong-diep-vu-tru.astro,
        404.astro, 500.astro, api/blessing/today.ts, api/health.ts
  styles/tokens.css, global.css      # tokens.css chép từ docs/design/prototype/assets/public.css
  assets/fonts/*.woff2, OFL.txt      # Fraunces, Be Vietnam Pro tự host (Latin + Vietnamese)
tests/
  unit/…                             # Node: hàm thuần, component
  unit/helpers/render.ts
  workers/…                          # workerd + D1
  workers/apply-migrations.ts, workers/fixtures.ts
```

---

### Task 1: Khung dự án, công cụ và CI

**Files:**
- Create: `package.json`, `tsconfig.json`, `astro.config.mjs`, `wrangler.jsonc`, `wrangler.test.jsonc`, `drizzle.config.ts`, `vitest.config.ts`, `vitest.unit.config.ts`, `vitest.workers.config.ts`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.gitignore`, `.nvmrc`, `migrations/.gitkeep`, `src/pages/index.astro`, `tests/unit/fixtures/Hello.astro`, `tests/unit/helpers/render.ts`, `tests/unit/smoke.test.ts`, `tests/workers/apply-migrations.ts`, `tests/workers/smoke.test.ts`, `.github/workflows/ci.yml`
- Modify: `CLAUDE.md` (mục "Kiến trúc", dòng "Lệnh build, lint, test")

**Interfaces:**
- Produces:
  - `renderComponent(component, props): Promise<HTMLElement>` trong `tests/unit/helpers/render.ts`, trả root của `node-html-parser`.
  - Binding `DB` (D1) và `MEDIA` (R2).
  - Script npm: `dev`, `build`, `check`, `lint`, `format`, `format:check`, `test`, `test:unit`, `test:workers`, `db:generate`, `db:migrate:local`, `cf-typegen`.

- [ ] **Step 1: Khởi tạo package và cài dependency**

`package.json` có `"type": "module"`, `"private": true`, `"engines": { "node": ">=22" }`. `.nvmrc` ghi `22`.

```bash
npm install astro@^6 @astrojs/cloudflare@^13 drizzle-orm zod@^4 markdown-it
npm install -D wrangler drizzle-kit typescript @astrojs/check vitest@^4 @cloudflare/vitest-plugin node-html-parser @types/markdown-it eslint typescript-eslint eslint-plugin-astro prettier prettier-plugin-astro
```

Expected: cài xong không lỗi peer dependency.

- [ ] **Step 2: Viết file cấu hình**

| File | Giá trị bắt buộc |
|---|---|
| `astro.config.mjs` | `output: 'server'`, `adapter: cloudflare()`, `i18n: { defaultLocale: 'vi', locales: ['vi'], routing: { prefixDefaultLocale: false } }`, `security: { checkOrigin: true }` |
| `wrangler.jsonc` | `name: "tmt-web"`; `compatibility_flags: ["nodejs_compat"]`; `compatibility_date` lấy theo hướng dẫn của adapter; `d1_databases: [{ binding: "DB", database_name: "tmt-content", database_id: "00000000-0000-0000-0000-000000000000", migrations_dir: "migrations" }]` (kế hoạch 3 thay id thật); `r2_buckets: [{ binding: "MEDIA", bucket_name: "tmt-media" }]`; `vars: { SITE_NAME: "The Masters Tarot", MEDIA_BASE_URL: "https://media.example.invalid", BLESSING_MODE: "per_visitor" }`; `main` và `assets` theo hướng dẫn của adapter Astro 6 |
| `wrangler.test.jsonc` | Như `wrangler.jsonc` nhưng **không có** `main`, `assets`; `name: "tmt-test"` |
| `drizzle.config.ts` | `dialect: 'sqlite'`, `schema: './src/server/db/schema.ts'`, `out: './migrations'` |
| `tsconfig.json` | Kế thừa `astro/tsconfigs/strict`; `types` gồm file sinh bởi `wrangler types` |
| `vitest.config.ts` | `test.projects: ['./vitest.unit.config.ts', './vitest.workers.config.ts']` |
| `vitest.unit.config.ts` | `getViteConfig({ test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' } }, { configFile: false })`. `configFile: false` để không nạp adapter Cloudflare khi render component trong Node |
| `vitest.workers.config.ts` | Plugin `cloudflareTest` với `wrangler.configPath: './wrangler.test.jsonc'` và binding `TEST_MIGRATIONS: await readD1Migrations('./migrations')`; `test.name: 'workers'`, `include: ['tests/workers/**/*.test.ts']`, `setupFiles: ['./tests/workers/apply-migrations.ts']` |
| `.gitignore` | `node_modules/`, `dist/`, `.astro/`, `.wrangler/`, `.dev.vars`, `.env*` trừ `.env.example` |

Script npm:

| Script | Lệnh |
|---|---|
| `dev` | `astro dev` |
| `build` | `astro build` |
| `check` | `astro check` |
| `lint` | `eslint .` |
| `format`, `format:check` | `prettier --write .`, `prettier --check .` |
| `test`, `test:unit`, `test:workers` | `vitest run`, `vitest run --project unit`, `vitest run --project workers` |
| `db:generate` | `drizzle-kit generate` |
| `db:migrate:local` | `wrangler d1 migrations apply DB --local` |
| `cf-typegen` | `wrangler types` |

`cloudflareTest` import từ `@cloudflare/vitest-plugin`; `readD1Migrations` từ `@cloudflare/vitest-plugin/config`. Nếu chữ ký của bản đã cài khác, làm theo trang [Vitest integration: Configuration](https://developers.cloudflare.com/workers/testing/vitest-integration/configuration/), giữ nguyên ý: dùng `wrangler.test.jsonc`, binding `TEST_MIGRATIONS`, file setup.

`tests/workers/apply-migrations.ts` gọi `applyD1Migrations(env.DB, env.TEST_MIGRATIONS)`. `applyD1Migrations` import từ `cloudflare:test`, `env` import từ `cloudflare:workers`. Mỗi test chạy trên bộ nhớ cô lập (mặc định của plugin), nên không cần dọn dữ liệu giữa các test.

`src/pages/index.astro` tạm thời chỉ in `The Masters Tarot`.

- [ ] **Step 3: Viết hai smoke test**

```ts
// tests/unit/smoke.test.ts
it('render được component Astro trong Node', async () => {
  const root = await renderComponent(Hello, { name: 'Mèo' });
  expect(root.querySelector('p')?.text).toBe('Xin chào Mèo');
});

// tests/workers/smoke.test.ts
it('truy vấn được D1 trong workerd', async () => {
  const row = await env.DB.prepare('select 1 as x').first<{ x: number }>();
  expect(row).toEqual({ x: 1 });
});
```

`tests/unit/fixtures/Hello.astro` render `<p>Xin chào {Astro.props.name}</p>`. `renderComponent` dùng `experimental_AstroContainer` từ `astro/container` (`create()` rồi `renderToString`), sau đó parse bằng `node-html-parser`. Nếu Astro 6 đã đổi tên API container, dùng tên mới.

- [ ] **Step 4: Chạy toàn bộ kiểm tra**

Run: `npm run cf-typegen && npm test && npm run check && npm run lint && npm run format:check && npm run build`
Expected: 2 test pass; `astro check` 0 lỗi; build ra thư mục `dist/`. Nếu smoke test `unit` không render được vì cấu hình Vite của Astro, **dừng lại và báo**, không đổi sang cách test khác.

- [ ] **Step 5: Viết CI**

`.github/workflows/ci.yml` chạy khi có pull request và khi push vào mọi nhánh: `actions/setup-node` với `node-version-file: .nvmrc`, `npm ci`, `npm run cf-typegen`, `npm run check`, `npm run lint`, `npm run format:check`, `npm test`. Không deploy (kế hoạch 3).

- [ ] **Step 6: Ghi lệnh vào CLAUDE.md**

Thay dòng "Lệnh build, lint, test, chạy một test đơn lẻ: bổ sung vào đây khi dựng khung dự án." bằng bảng lệnh ở Step 2, cộng cách chạy một test: `npx vitest run --project unit tests/unit/topics.test.ts -t "tên test"`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: dựng khung Astro trên Cloudflare Workers, công cụ test và CI"
```

---

### Task 2: Schema D1

**Files:**
- Create: `src/shared/enums.ts`, `src/server/db/schema.ts`, `src/server/db/client.ts`, `migrations/0000_*.sql` (sinh tự động), `tests/workers/schema.test.ts`

**Interfaces:**
- Produces:
  - `src/shared/enums.ts`:
    - `DELIVERABLES = ['audio','pdf','spread_photo','summary','meditation'] as const`
    - `PACKAGE_METHODS = ['tarot','astrology','mixed','other'] as const`
    - `TOOL_TYPES = ['tarot_deck','oracle_deck','i_ching','astrology','other'] as const`
    - `GUIDE_METHODS = ['tarot','astrology','i_ching'] as const`
    - `SITE_CONTENT_KEYS = ['tagline','mission','philosophy','reading_principles','process_steps','reader_choice_guidance','result_delivery','energy_connection','payment_summary','scope_disclaimer'] as const`
    - Kiểu tương ứng: `Deliverable`, `PackageMethod`, `ToolType`, `GuideMethod`, `SiteContentKey`.
  - `src/server/db/schema.ts`: các bảng Drizzle `lineages`, `tools`, `toolPhotos`, `readers`, `readerTools`, `readerDeckPhotos`, `categories`, `packages`, `offerings`, `topics`, `drawGuides`, `drawGuideInfographics`, `blessings`, `siteContent`, `siteSettings`, `media`.
  - `src/server/db/client.ts`:
    - `type Database = DrizzleD1Database<typeof schema>`
    - `createDb(d1: D1Database): Database`
    - `getDb(): Database` (đọc `env.DB` từ `cloudflare:workers`)

- [ ] **Step 1: Viết test ràng buộc (sẽ fail vì chưa có bảng)**

Mỗi test chạy câu SQL thô qua `env.DB.prepare(...).run()`.

```ts
it('slug sai dạng bị từ chối', async () => {
  await expect(insertLineage('Meo')).rejects.toThrow(/CHECK/);
  await expect(insertLineage('a')).rejects.toThrow(/CHECK/);
  await expect(insertLineage('meo-2')).resolves.toBeDefined();
});
it('LocText thiếu khoá vi bị từ chối', …);                 // readers.short_bio = '{"en":"x"}'
it('Reader bật hiển thị khi thiếu thumbnail bị từ chối', …); // readers_active_complete
it('Gói có min > max ngày trả kết quả bị từ chối', …);      // packages_turnaround: 5 / 3
it('Giá 0 bị từ chối, giá NULL được nhận', …);               // VAL-14
it('site_settings chỉ có một dòng và link form phải https', …); // id = 2 → CHECK; 'http://x' → CHECK
it('media audio/mp4 được nhận, image + audio/mpeg bị từ chối', …); // media_kind_type
it('không xoá được dòng chảy còn Reader dùng', …);           // FOREIGN KEY
```

Hàm phụ trợ như `insertLineage(id)` viết ngay trong file test.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project workers tests/workers/schema.test.ts`
Expected: FAIL với `no such table`.

- [ ] **Step 3: Viết `schema.ts` và `enums.ts`**

- Mỗi bảng theo database-design.md mục 5.1–5.15 và 5.18, đủ cột, kiểu, mặc định, khoá chính, khoá ngoại (kèm `onDelete`), index (kể cả index một phần `WHERE is_active = 1`).
- Mọi ràng buộc `CHECK` khai báo bằng `check(name, sql\`…\`)` của `drizzle-orm/sqlite-core`, đặt tên đúng như tài liệu (`readers_active_complete`, `packages_turnaround`, `packages_active_complete`, `media_kind_type`...). Viết tắt `loc_text(c)`, `loc_list(c)`, `slug(c)`, `bool(c)` ở mục 2.1–2.2 là hàm TypeScript trả về đoạn `sql`.
- Danh sách `IN (...)` dựng từ các hằng trong `enums.ts`.
- Cột JSON khai báo `text(..., { mode: 'json' }).$type<LocText>()` (hoặc `LocList`, `Deliverable[]`). `LocText` và `LocList` tạm khai báo trong `enums.ts`; Task 3 chuyển sang `localized.ts`.
- **Không** tạo `admin_users` và `audit_log` (kế hoạch 2).

- [ ] **Step 4: Sinh migration**

Run: `npm run db:generate`
Expected: có `migrations/0000_<tên>.sql` chứa đủ 16 bảng và các `CHECK`. Nếu drizzle-kit sinh dạng thư mục con thay vì file `.sql` phẳng, thêm `migrations_pattern` cho khớp vào cả hai file wrangler.

- [ ] **Step 5: Chạy test, xác nhận pass**

Run: `npx vitest run --project workers tests/workers/schema.test.ts`
Expected: 8 test PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: schema D1 cho nội dung website"
```

---

### Task 3: Hàm thuần dùng chung

> **Khác kế hoạch tổng (T0.1):** `isRomanceTopic` so khớp chuỗi con (F16): bỏ câu so khớp theo ranh giới từ và hai ca âm "Glove", "Updating skills" (thêm ca "Self-love" → `true` là chặn thừa, chấp nhận được). `Locale` khai báo một lần ở `src/i18n/routes.ts`, `src/shared/localized.ts` re-export. `READER_LIST_HREF` dựng từ `localizedPath('about', 'vi') + '#reader'` (F12). `src/shared/enums.ts`, `src/server/db/schema.ts` là "Sửa", không "Tạo" (F15).

**Files:**
- Create: `src/shared/localized.ts`, `src/shared/format.ts`, `src/shared/topics.ts`, `src/shared/dates.ts`, `src/shared/routes.ts`, `tests/unit/localized.test.ts`, `tests/unit/format.test.ts`, `tests/unit/topics.test.ts`, `tests/unit/dates.test.ts`
- Modify: `src/shared/enums.ts`, `src/server/db/schema.ts` (import `LocText`, `LocList` từ `localized.ts`)

**Interfaces:**
- Produces:
  - `localized.ts`:
    - `type Locale = 'vi' | 'en'`
    - `type LocText = { vi: string; en?: string }`, `type LocList = { vi: string[]; en?: string[] }`
    - `locTextSchema`, `locListSchema` (zod)
    - `localize(value: LocText | null, locale: Locale): string | null`
    - `localizeList(value: LocList | null, locale: Locale): string[]`
  - `format.ts`: `formatVnd(amount: number): string`
  - `topics.ts`: `normalizeVi(s: string): string`, `ROMANCE_TERMS: readonly string[]`, `isRomanceTopic(name: string): boolean`
  - `dates.ts`: `VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'`, `vnDateString(now: Date): string` (`YYYY-MM-DD`), `secondsUntilVnMidnight(now: Date): number`
  - `routes.ts`:
    - `READER_LIST_HREF = '/ve-chung-toi#reader'`
    - `readerAnchor(id: string): string` (`reader-${id}`)
    - `packageHref(id: string): string` (`/dich-vu/${id}`)
    - `GUIDE_ANCHORS: Record<GuideMethod, string> = { tarot: 'tarot', astrology: 'ban-do-sao', i_ching: 'kinh-dich' }`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
// topics.test.ts
it.each(['Tình cảm', 'TÌNH YÊU', 'Người yêu cũ', 'hẹn hò', 'Love', 'tinh cam', 'Romance', 'Dating'])
  ('%s là chủ đề tình cảm', (n) => expect(isRomanceTopic(n)).toBe(true));
it.each(['Phát triển bản thân', 'Công việc', 'Kinh doanh', 'Gia đình', 'Các mối quan hệ', 'Tài chính', 'Glove', 'Updating skills'])
  ('%s không phải chủ đề tình cảm', (n) => expect(isRomanceTopic(n)).toBe(false));

// format.test.ts
expect(formatVnd(99000)).toBe('99.000đ');
expect(formatVnd(1500000)).toBe('1.500.000đ');

// localized.test.ts
expect(localize({ vi: 'Xin chào' }, 'en')).toBe('Xin chào');      // thiếu en thì dùng vi
expect(localize({ vi: 'a', en: 'b' }, 'en')).toBe('b');
expect(localize(null, 'vi')).toBeNull();
expect(localizeList(null, 'vi')).toEqual([]);
expect(locTextSchema.safeParse({ vi: '  ' }).success).toBe(false);

// dates.test.ts
expect(vnDateString(new Date('2026-11-30T16:59:59Z'))).toBe('2026-11-30');
expect(vnDateString(new Date('2026-11-30T17:00:00Z'))).toBe('2026-12-01');
expect(secondsUntilVnMidnight(new Date('2026-11-30T16:59:00Z'))).toBe(60);
expect(secondsUntilVnMidnight(new Date('2026-11-30T17:00:00Z'))).toBe(86400);
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/topics.test.ts tests/unit/format.test.ts tests/unit/localized.test.ts tests/unit/dates.test.ts`
Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết các module**

- `normalizeVi`: chữ thường, `normalize('NFD')`, bỏ dấu kết hợp, `đ` → `d`, gộp khoảng trắng.
- `ROMANCE_TERMS = ['tinh cam', 'tinh yeu', 'nguoi yeu', 'hen ho', 'love', 'romance', 'dating']`.
- `isRomanceTopic` so khớp từng cụm **theo ranh giới từ** trên chuỗi đã chuẩn hoá, nên "Glove" và "Updating" không bị nhận nhầm.
- `formatVnd` dùng `new Intl.NumberFormat('vi-VN').format(amount) + 'đ'`.
- `vnDateString` dùng `Intl.DateTimeFormat('en-CA', { timeZone: VN_TIME_ZONE })`.
- `locTextSchema`: `vi` sau khi `trim` khác rỗng; `en` tuỳ chọn.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: hàm dùng chung cho đa ngôn ngữ, giá, chủ đề, ngày giờ Việt Nam"
```

---

### Task 4: Dữ liệu khởi tạo

> **Khác kế hoạch tổng (T0.1):** Slug gói theo D-12: `giai-ma-su-menh-linh-hon`. Dữ liệu khởi tạo nằm ở migration `migrations/0001_initial_content.sql` (D-13), không có thư mục `seed/` chứa dữ liệu.

Dữ liệu khởi tạo là migration viết tay `0001`, để CI, test và production áp dụng cùng một cách. (system-architecture.md mục 7.4 ghi thư mục `seed/`; kế hoạch này đổi thành migration để chỉ có một đường áp dụng.)

**Files:**
- Create: `migrations/0001_initial_content.sql` (tạo bằng `npx drizzle-kit generate --custom --name=initial_content`), `tests/workers/seed.test.ts`

**Interfaces:**
- Produces: dữ liệu mà các test sau dùng:
  - lineage `greek`, `egyptian`, `chinese`
  - tool `tarot-kinh-dich`, `buddha`, `tarot`, `chiem-tinh`, `tarot-rider`, `isis-oracle`
  - category `cau-hoi-hien-tai-tuong-lai`, `vong-lap-tam-thuc`, `su-menh-linh-hon`
  - package `tarot-basic`, `ban-do-sao-co-ban`, `tarot-chuyen-sau`, `goi-ten-vong-lap-tam-thuc`, `giai-ma-su-menh-linh-hon`
  - topic `self-development`, `work`, `business`, `family`, `relationships`, `finance`
  - 3 dòng `draw_guides`, đủ 10 khoá `site_content`, 1 dòng `site_settings`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('không có chủ đề tình cảm trong dữ liệu khởi tạo', async () => {
  const rows = await env.DB.prepare('select name from topics').all<{ name: string }>();
  expect(rows.results).toHaveLength(6);
  for (const r of rows.results) expect(isRomanceTopic(JSON.parse(r.name).vi)).toBe(false);
});
it('Reader và gói trong dữ liệu khởi tạo đều đang tắt', …);    // count(*) where is_active = 1 → 0
it('offering đúng Q-M03', …);  // ban-do-sao-co-ban chỉ có lan-uyen; 4 gói còn lại có đủ meo, lan-uyen, jane
it('bước 1 dùng câu khách đã sửa, không còn "trên website"', …); // process_steps.vi chứa 'Chọn gói trải nghiệm, reader và điền form đăng ký.' và không chứa 'trên website'
it('có đủ 10 khoá nội dung chung và 1 dòng cài đặt', …);
it('Tarot basic giá 99000, tối đa 3 câu, nhận audio + spread_photo', …);
```

`isRomanceTopic` có từ Task 3.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project workers tests/workers/seed.test.ts`
Expected: FAIL (bảng rỗng).

- [ ] **Step 3: Viết `0001_initial_content.sql`**

Dựng mọi giá trị JSON bằng `json_object('vi', '...')`, không ghép chuỗi JSON tay. Mọi Reader và gói `is_active = 0`.

| Bảng | Nội dung (theo data-model.md mục 7) |
|---|---|
| `lineages` | `greek` Hy Lạp / Athena; `egyptian` Ai Cập / Isis; `chinese` Trung Hoa / Trương Quả Lão |
| `tools` | `tarot-kinh-dich` "Tarot Kinh Dịch" (tarot_deck); `buddha` "Bộ bài Buddha" (tarot_deck); `tarot` "Tarot" (tarot_deck); `chiem-tinh` "Chiêm tinh, bản đồ sao" (astrology); `tarot-rider` "Tarot Rider" (tarot_deck); `isis-oracle` "Isis Oracle" (oracle_deck) |
| `readers` | `meo` Mèo (chinese, sort 1, tools tarot-kinh-dich + buddha, suited_audience `["Leader, dân công sở"]`); `lan-uyen` Lan Uyên (greek, sort 2, tools tarot + chiem-tinh, `["Querent trẻ"]`); `jane` Jane (egyptian, sort 3, tools tarot-rider + isis-oracle, `["Leader, dân công sở"]`). Các trường khác NULL |
| `categories` | 3 nhóm, tên theo website-spec.md §II mục 1–3 |
| `packages` | `tarot-basic` (nhóm 1, tarot, giá 99000, tối đa 3, deliverables `["audio","spread_photo"]`, summary "1–3 câu hỏi đơn giản và ngắn"); `ban-do-sao-co-ban` (nhóm 1, astrology); `tarot-chuyen-sau` (nhóm 1, tarot); `goi-ten-vong-lap-tam-thuc` (nhóm 2, other); `giai-ma-su-menh-linh-hon` (nhóm 3, other). Gói khác: giá, số câu, summary, description NULL, deliverables `[]` |
| `offerings` | Theo Q-M03 |
| `topics` | Thứ tự: Phát triển bản thân, Công việc, Kinh doanh, Gia đình, Các mối quan hệ, Tài chính |
| `draw_guides` | `tarot` (title "Tarot", option_reader_draws và option_self_draw như dưới); `astrology` (title "Bản đồ sao", author "UP", nội dung NULL); `i_ching` (title "Kinh Dịch", author "Mèo", nội dung NULL) |
| `site_settings` | `booking_form_url = 'https://forms.gle/placeholder'` (thay link thật trước khi ra mắt); các link khác NULL |
| `site_content` | Như dưới; `mission`, `philosophy`, `reading_principles` NULL (Q-M06) |

Nội dung cố định, chép đúng từng chữ (Markdown):

`tagline` (viết hoa đầu câu, ba dòng theo ba vế, DS-123; brief viết in hoa, chữ giữ nguyên; xuống dòng thành `<br>` nhờ `breaks: true` ở Task 7):
```
Bạn đang ở đúng nơi,
làm đúng việc bạn cần làm,
và gặp đúng người mà bạn cần gặp.
```

`process_steps` (BR-17, bước 1 theo câu khách sửa):
```
- Bước 1: Chọn gói trải nghiệm, reader và điền form đăng ký.
- Bước 2: Chúng mình sẽ liên hệ với bạn qua email để trao đổi và xác nhận nội dung.
- Bước 3: Hoàn tất thanh toán theo hướng dẫn.
- Bước 4: Reader chuẩn bị nội dung và ghi âm phần luận giải riêng cho bạn.
- Bước 5: Nhận file ghi âm và tài liệu qua email.

Bạn có thể nghe lại bất cứ lúc nào và dành thời gian để thực hành những điều đã nhận ra.
```

`reader_choice_guidance` (F-P02, nguyên văn):
```
Chọn Reader mà bạn được chạm vì bất cứ điều gì:

*Bí quyết là chú ý vào cảm nhận của trực giác và trái tim ngay lập tức thay vì dùng lý trí để cân nhắc lựa chọn. Bởi vì đôi khi điều bạn nghĩ mình cần ban đầu lại chưa thực sự là điều mà bạn tìm kiếm. Vì thế hãy để vũ trụ dẫn dắt bạn từng bước và tin rằng mọi thứ đều chính xác và ích lợi*
```

`result_delivery` (F-P03, Q-A09):
```
Nhóm thực hiện trải bài online từ xa và gửi trả kết quả là file audio hoặc PDF (tuỳ từng gói) kèm ảnh trải bài qua email, để bạn có thể nghe lại bất kỳ lúc nào. Thời gian gửi trả kết quả là 3–5 ngày kể từ ngày bạn hoàn thành thanh toán.
```

`energy_connection` (F-P04):
```
Sau khi chọn được Reader, bạn hãy kết nối năng lượng với Reader bằng cách nghe file hướng dẫn của Reader đó, suy nghĩ về vấn đề mà bạn muốn xem, rồi bốc bài theo hướng dẫn trải bài online.
```

`payment_summary` (F-P05, Q-M08):
```
Thanh toán bằng chuyển khoản ngân hàng theo hướng dẫn gửi qua email.

Đăng ký sẽ bị huỷ nếu sau 3 ngày chưa thanh toán. Không hoàn tiền khi Reader đã bắt đầu trải bài.
```

`scope_disclaimer` (F-G11, Q-A01):
```
Không xem về tình cảm. Chúng mình xem về các mối quan hệ gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò.
```

`draw_guides.tarot.option_reader_draws`:
```
Reader rút bài cho bạn.
```

`draw_guides.tarot.option_self_draw` (F-D03; sửa lỗi chính tả "chủ để" của brief):
```
Bộ bài có 78 lá tương ứng với các con số từ 0–77. Bạn chọn con số bất kỳ nào xuất hiện trong đầu, lá bài bạn chọn sẽ tương ứng với con số đó.

1. Công việc – tài chính: 4 số tương ứng với 4 lá
2. Mối quan hệ: 5 số tương ứng với 5 lá
3. Phát triển bản thân: 7 số tương ứng với 7 lá

Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `npx vitest run --project workers tests/workers/seed.test.ts tests/workers/schema.test.ts`
Expected: PASS. Test schema vẫn pass dù đã có dữ liệu seed.

- [ ] **Step 5: Áp dụng ở local**

Run: `npm run db:migrate:local`
Expected: `0000` và `0001` báo applied.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: dữ liệu khởi tạo từ brief và các quyết định của khách"
```

---

### Task 5: Chọn thông điệp vũ trụ

> **Khác kế hoạch tổng (T0.1):** `BLESSING_MODES` và `BlessingMode` xuất từ `src/config/config.ts`; `pick.ts` import từ đó. Test `parseConfig` dùng chữ ký `(env, { isDev })`. `mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, key)` (F9).

**Files:**
- Create: `src/server/modules/blessings/pick.ts`, `tests/unit/pick-blessing.test.ts`

**Interfaces:**
- Consumes: `vnDateString` (Task 3)
- Produces:
  - `type BlessingMode = 'per_visitor' | 'global'`
  - `pickBlessing(activeIds: readonly number[], date: string, seed: string | null, mode: BlessingMode): Promise<number | null>`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
const ids = [3, 7, 12, 20, 41];
it('luôn trả về một id có trong danh sách', async () => {
  for (const date of ['2026-11-30', '2026-12-01', '2027-02-29'])
    for (let i = 0; i < 50; i++)
      expect(ids).toContain(await pickBlessing(ids, date, `seed-${i}`, 'per_visitor'));
});
it('danh sách rỗng trả null', async () => expect(await pickBlessing([], '2026-11-30', 's', 'per_visitor')).toBeNull());
it('danh sách một phần tử luôn trả phần tử đó', …);
it('cùng ngày, cùng seed thì cùng kết quả', …);                       // gọi 5 lần
it('thứ tự đầu vào không ảnh hưởng kết quả', …);                      // [41,3,20,7,12] cho cùng kết quả với ids
it('chế độ global bỏ qua seed', …);                                   // 20 seed khác nhau → 1 kết quả duy nhất
it('chế độ per_visitor: các seed khác nhau cho ít nhất 2 kết quả', …); // 50 seed, ids 10 phần tử
it('hai thời điểm cùng một ngày giờ Việt Nam cho cùng kết quả', async () => {
  const d1 = vnDateString(new Date('2026-11-29T17:00:00Z'));  // 00:00 ngày 30/11 giờ VN
  const d2 = vnDateString(new Date('2026-11-30T16:59:59Z'));  // 23:59:59 ngày 30/11 giờ VN
  expect(await pickBlessing(ids, d1, 's', 'per_visitor')).toBe(await pickBlessing(ids, d2, 's', 'per_visitor'));
});
it('seed null ở chế độ per_visitor cho kết quả như global', …);
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/pick-blessing.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết `pickBlessing`**

Thuật toán:

```
ids đã sắp tăng dần; rỗng thì trả null
key = (mode === 'global' || seed === null) ? date : `${date}:${seed}`
digest = SHA-256(UTF-8(key))                     // crypto.subtle.digest
n = 4 byte đầu của digest, big-endian, số nguyên không dấu
return ids[n % ids.length]
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: chọn thông điệp vũ trụ trong ngày bằng hàm tất định"
```

---

### Task 6: Cấu hình, kết nối D1, cài đặt chung, lỗi API

> **Khác kế hoạch tổng (T0.1):** `BLESSING_MODES` / `BlessingMode` và test `parseConfig` `(env, { isDev })`, `mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, key)` như Task 5 (F9). `errorResponse(err, requestId)` thay cho `(status, code, fields?)`; test lỗi viết lại thành `errorResponse(new ApiError(400, 'VALIDATION_FAILED', [...]), 'req-1')` (F19). Đổi tên theo T2.7: `settingsQuery` → `siteSettingsQuery`, `toSiteLinks` → `toSiteSettings`; `SiteLinks` = `Omit<SiteSettings, 'updatedAt'>`; fixture `testCfg`, `db()` do T2.5 tạo ở `tests/workers/fixtures.ts`, Task này chỉ thêm `setSettings` (T2.7; F25, K18).

**Files:**
- Create: `src/config/config.ts`, `src/config/env.ts`, `src/server/modules/settings/repository.ts`, `src/server/lib/errors.ts`, `src/i18n/errors.vi.json`, `tests/unit/config.test.ts`, `tests/unit/errors.test.ts`, `tests/workers/settings.test.ts`, `tests/workers/fixtures.ts`

**Interfaces:**
- Consumes: `BlessingMode` (Task 5), `Database` (Task 2)
- Produces:
  - `config.ts` (thuần, test được trong Node):
    - `type AppConfig = { siteName: string; mediaBaseUrl: string; blessingMode: BlessingMode }`
    - `parseConfig(raw: Record<string, unknown>): AppConfig` (ném lỗi nếu sai)
    - `mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, r2Key: string): string`
  - `env.ts`: `getConfig(): AppConfig`, gọi `parseConfig(env)` với `env` từ `cloudflare:workers` và nhớ kết quả
  - `settings/repository.ts`:
    - `type SiteLinks = { bookingFormUrl: string; fanpageUrl: string | null; messengerUrl: string | null; contactEmail: string | null }`
    - `settingsQuery(db: Database)`: query builder để đưa vào `db.batch`
    - `toSiteLinks(rows: SiteSettingsRow[]): SiteLinks`, với `SiteSettingsRow` là kiểu dòng của `siteSettings` (ném lỗi nếu mảng rỗng)
  - `errors.ts`:
    - `type FieldError = { path: string; code: string; message: string }`
    - `errorResponse(status: number, code: ErrorCode, fields?: Omit<FieldError, 'message'>[]): Response`
    - `ErrorCode` gồm đủ mã ở api-specification.md mục 7
  - `tests/workers/fixtures.ts`:
    - `testCfg: AppConfig` (`mediaBaseUrl: 'https://media.test'`)
    - `db(): Database`
    - `setSettings(patch: Partial<SiteLinks>): Promise<void>`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
// config.test.ts
expect(parseConfig({ SITE_NAME: 'X', MEDIA_BASE_URL: 'https://m.x', BLESSING_MODE: 'global' }))
  .toEqual({ siteName: 'X', mediaBaseUrl: 'https://m.x', blessingMode: 'global' });
expect(() => parseConfig({ SITE_NAME: 'X', MEDIA_BASE_URL: 'https://m.x', BLESSING_MODE: 'random' })).toThrow();
expect(() => parseConfig({ SITE_NAME: 'X', MEDIA_BASE_URL: 'ftp://m', BLESSING_MODE: 'global' })).toThrow();
expect(mediaUrl({ mediaBaseUrl: 'https://m.x/' }, 'images/a.webp')).toBe('https://m.x/images/a.webp');
expect(mediaUrl({ mediaBaseUrl: 'https://m.x' }, '/images/a.webp')).toBe('https://m.x/images/a.webp');

// errors.test.ts
const res = errorResponse(400, 'VALIDATION_FAILED', [{ path: 'seed', code: 'invalid_format' }]);
expect(res.status).toBe(400);
expect(await res.json()).toEqual({ error: { code: 'VALIDATION_FAILED', message: 'Dữ liệu chưa hợp lệ.',
  fields: [{ path: 'seed', code: 'invalid_format', message: 'Sai định dạng.' }] } });

// settings.test.ts
it('đọc link Đặt lịch từ site_settings', async () => {
  await setSettings({ bookingFormUrl: 'https://forms.gle/abc' });
  const [rows] = await db().batch([settingsQuery(db())]);
  expect(toSiteLinks(rows).bookingFormUrl).toBe('https://forms.gle/abc');
});
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run tests/unit/config.test.ts tests/unit/errors.test.ts tests/workers/settings.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết các module**

- `MEDIA_BASE_URL` chỉ nhận `https://`.
- `errors.vi.json` có `message` cho mọi `ErrorCode` và cho mọi `fields[].code` ở api-specification.md mục 7. Cụ thể: `VALIDATION_FAILED` → "Dữ liệu chưa hợp lệ.", `INTERNAL_ERROR` → "Có lỗi xảy ra, vui lòng thử lại sau.", `invalid_format` → "Sai định dạng."; các mã còn lại do người làm tự viết bằng tiếng Việt.
- Response lỗi có `Content-Type: application/json; charset=utf-8` và `Cache-Control: no-store`.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: cấu hình, đọc cài đặt chung và dạng lỗi API"
```

---

### Task 7: Chuyển Markdown thành HTML

> **Khác kế hoạch tổng (T0.1):** Test `iframe loading=lazy` không còn áp dụng: markup video theo T2.8 (`videoEmbedHtml` trong `src/shared/markdown.ts`, không có iframe phía server, F26).

**Files:**
- Create: `src/shared/markdown.ts`, `tests/unit/markdown.test.ts` (hàm thuần trong `src/shared/` để island admin dùng lại cho tab Xem trước, system-architecture.md mục 7.3)

**Interfaces:**
- Produces: `renderMarkdown(source: string | null): string | null`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
expect(renderMarkdown(null)).toBeNull();
expect(renderMarkdown('**đậm**')).toBe('<p><strong>đậm</strong></p>\n');
expect(renderMarkdown('<script>alert(1)</script>')).not.toContain('<script>');
expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('href="javascript:');
it('dòng chỉ có link YouTube thành iframe youtube-nocookie tải lười', () => {
  const html = renderMarkdown('https://www.youtube.com/watch?v=dQw4w9WgXcQ')!;
  expect(html).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
  expect(html).toContain('loading="lazy"');
});
it('youtu.be cũng nhận', …);
it('dòng chỉ có link video Facebook thành iframe plugin Facebook', …); // src bắt đầu bằng https://www.facebook.com/plugins/video.php?href=
it('link tên miền khác giữ nguyên là link', …);           // https://vimeo.com/1 → <a href=…>
it('link YouTube nằm giữa đoạn văn không thành iframe', …);
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/markdown.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết `renderMarkdown`**

- `markdown-it` với `{ html: false, linkify: true, breaks: true }`.
- Một core rule nhận diện đoạn văn chỉ gồm đúng một link YouTube (`youtube.com/watch?v=`, `youtu.be/`) hoặc Facebook video (`facebook.com/…/videos/…`, `fb.watch/…`), rồi thay bằng `<div class="video-embed"><iframe … loading="lazy" allowfullscreen title="Video"></iframe></div>`.
- Không làm ảnh xem trước "bấm mới tải" như TD-26; iframe tải lười đạt gần cùng hiệu quả mà không cần JS (ghi chú lệch nhỏ so với TD-26).

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: chuyển Markdown an toàn và nhúng video"
```

---

### Task 8: Loader trang Về chúng tôi

> **Khác kế hoạch tổng (T0.1):** Đổi tên theo T2.7 (`siteSettingsQuery`, `toSiteSettings`, `SiteLinks` = `Omit<SiteSettings, 'updatedAt'>`; fixture `testCfg`, `db()`, `setSettings`; F25). `mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, key)` (F9).

**Files:**
- Create: `src/shared/views.ts`, `src/server/pages/about.ts`, `tests/workers/about-loader.test.ts`
- Modify: `tests/workers/fixtures.ts`

**Interfaces:**
- Consumes: `Database`, `AppConfig`, `mediaUrl`, `settingsQuery`, `toSiteLinks`, `localize`, `localizeList`, `renderMarkdown`
- Produces:
  - `views.ts`:
    - `type ImageView = { url: string; width: number | null; height: number | null }`
    - `type AudioView = { url: string }`
    - `type ReaderView = { id: string; displayName: string; lineageName: string; lineageFigure: string; shortBio: string; fullBioHtml: string; specialties: string[]; suitedAudience: string[]; tools: string[]; thumbnail: ImageView; introAudio: AudioView; connectionAudio: AudioView | null; introIsConnection: boolean; deckPhotos: ImageView[] }`. `introIsConnection` đúng khi `connection_audio_id = intro_audio_id` (Q-A14, DS-128); khi đó `connectionAudio` là `null` và component hiện một trình phát nhãn gộp
    - `type AboutPageView = { missionHtml: string | null; philosophyHtml: string | null; readers: ReaderView[]; links: SiteLinks }`
  - `about.ts`:
    - `loadAboutPage(db: Database, cfg: AppConfig, locale: Locale): Promise<AboutPageView>`
    - `readerViewsQueries(db: Database, opts: { packageId?: string }): ReaderQueries`: bộ query builder có độ dài cố định, để ghép vào `db.batch` của loader khác. Có `packageId` thì chỉ lấy Reader có offering đang bật của gói đó
    - `toReaderViews(results: ReaderQueryResults, cfg: AppConfig, locale: Locale): ReaderView[]`, với `ReaderQueryResults` là phần kết quả batch tương ứng với `ReaderQueries`. Export cả hai kiểu
  - `fixtures.ts`:
    - `addMedia(kind: 'image' | 'audio'): Promise<string>`
    - `addToolPhoto(toolId: string): Promise<string>`
    - `addActiveReader(opts: { id: string; sortOrder?: number; lineageId?: string; toolIds?: string[]; deckPhotoCount?: number; connectionAudio?: 'none' | 'same' | 'distinct' }): Promise<void>`
    - `setContent(key: SiteContentKey, vi: string | null): Promise<void>`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('chỉ lấy Reader đang bật, theo sort_order', async () => {
  await addActiveReader({ id: 'r-b', sortOrder: 2 });
  await addActiveReader({ id: 'r-a', sortOrder: 1 });
  const v = await loadAboutPage(db(), testCfg, 'vi');
  expect(v.readers.map((r) => r.id)).toEqual(['r-a', 'r-b']);   // meo, lan-uyen, jane trong seed đang tắt
});
it('ảnh bộ bài gồm ảnh công cụ trước, ảnh riêng sau', …);        // tool tarot-rider có 1 ảnh, reader có 2 ảnh riêng → 3, ảnh đầu là ảnh công cụ
it('audio kết nối trùng file với audio giới thiệu thì không lặp và bật cờ gộp', async () => {
  await addActiveReader({ id: 'r-a', connectionAudio: 'same' });
  const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
  expect(r.connectionAudio).toBeNull();
  expect(r.introIsConnection).toBe(true);
});
it('audio kết nối khác file thì có, cờ gộp tắt', …);              // 'distinct' → url khác introAudio.url, introIsConnection false
it('chưa có audio kết nối thì null, cờ gộp tắt', …);              // 'none' → connectionAudio null, introIsConnection false
it('URL media ghép từ MEDIA_BASE_URL', …);                        // thumbnail.url bắt đầu bằng 'https://media.test/images/'
it('link Đặt lịch lấy từ cài đặt chung', …);                      // setSettings → v.links.bookingFormUrl
it('sứ mệnh NULL thì missionHtml null; có nội dung thì là HTML', …);
it('tên công cụ và dòng chảy đã bản địa hoá', …);                // lineageName 'Trung Hoa', tools ['Tarot Kinh Dịch', …]
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project workers tests/workers/about-loader.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết loader**

- Một `db.batch` gồm: `settingsQuery`; `site_content` với key `mission`, `philosophy`; Reader đang bật kèm dòng chảy; `reader_tools` + `tools` + `tool_photos`; `reader_deck_photos`; `media` liên quan.
- Ghép dữ liệu trong TypeScript.
- Thứ tự ảnh bộ bài: theo `reader_tools.sort_order`, trong mỗi công cụ theo `tool_photos.sort_order`; sau đó ảnh riêng theo `reader_deck_photos.sort_order`.
- `connectionAudio = null` khi `connection_audio_id` NULL hoặc bằng `intro_audio_id`.
- `introIsConnection = connection_audio_id !== null && connection_audio_id === intro_audio_id`. Không suy ra cờ từ `connectionAudio === null`, vì `null` còn có nghĩa là chưa có file.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: loader trang Về chúng tôi"
```

---

### Task 9: Loader danh mục gói và trang gói

> **Khác kế hoạch tổng (T0.1):** Loader nhận `cfg`: `loadPackagesIndex(db, cfg, locale)`, `toCategoryViews(results, cfg, locale)`; test index truyền `testCfg` (F35). Đổi tên theo T2.7 (F25).

**Files:**
- Create: `src/server/pages/packages.ts`, `tests/workers/packages-loader.test.ts`
- Modify: `src/shared/views.ts`, `tests/workers/fixtures.ts`

**Interfaces:**
- Consumes: `readerViewsQueries`, `toReaderViews`, `ReaderQueries`, `ReaderQueryResults` (Task 8), `isRomanceTopic` (Task 3)
- Produces:
  - `views.ts`:
    - `type PackageCardView = { id: string; name: string; summary: string | null; priceVnd: number | null }`
    - `type CategoryView = { id: string; name: string; packages: PackageCardView[] }`
    - `type PackagesIndexView = { categories: CategoryView[]; topics: string[]; scopeDisclaimerHtml: string | null; resultDeliveryHtml: string | null; paymentSummaryHtml: string | null; links: SiteLinks }`. `resultDeliveryHtml`, `paymentSummaryHtml` đọc cùng khoá `site_content` với `/quy-trinh`, để quy định huỷ và hoàn tiền chỉ có một nguồn (Q-M08). `scopeDisclaimerHtml` giữ `null` khi khoá NULL; câu mặc định do component hiện (Task 13)
    - `type PackagePageView = { id: string; name: string; categoryName: string; descriptionHtml: string; priceVnd: number | null; maxQuestions: number | null; deliverables: Deliverable[]; turnaroundMin: number; turnaroundMax: number; followUpScope: string | null; readers: ReaderView[]; links: SiteLinks }`
  - `packages.ts`:
    - `loadPackagesIndex(db: Database, locale: Locale): Promise<PackagesIndexView>`
    - `loadPackagePage(db: Database, cfg: AppConfig, id: string, locale: Locale): Promise<PackagePageView | null>`
    - `categoryViewsQueries(db: Database): CategoryQueries` (nhóm dịch vụ và gói đang bật) và `toCategoryViews(results: CategoryQueryResults, locale: Locale): CategoryView[]`, để Task 10 ghép vào batch. Nhóm không có gói nào đang bật thì bị bỏ
    - `topicsQuery(db: Database)` và `toTopicNames(rows: TopicRow[], locale: Locale): string[]` (theo `sort_order`, lọc lại bằng `isRomanceTopic`), để Task 10 ghép vào batch của Trang chủ
  - `fixtures.ts`: `addActivePackage(opts: { id: string; categoryId?: string; priceVnd?: number | null; readerIds?: string[]; inactiveReaderIds?: string[]; sortOrder?: number }): Promise<void>`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('danh mục chỉ có gói đang bật, nhóm theo category, theo sort_order', …);
it('chủ đề tình cảm bị lọc kể cả khi đã nằm trong DB', async () => {
  await env.DB.prepare("insert into topics (id, name) values ('love', json_object('vi','Tình cảm'))").run();
  const v = await loadPackagesIndex(db(), 'vi');
  expect(v.topics).not.toContain('Tình cảm');
  expect(v.topics).toHaveLength(6);
});
it('danh mục: scope_disclaimer NULL thì scopeDisclaimerHtml null', …);   // setContent('scope_disclaimer', null)
it('danh mục đọc result_delivery và payment_summary như trang Quy trình', async () => {
  const v = await loadPackagesIndex(db(), 'vi');
  expect(v.resultDeliveryHtml).toContain('3–5 ngày kể từ ngày bạn hoàn thành thanh toán');
  expect(v.paymentSummaryHtml).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
});
it('trang gói: id không tồn tại trả null', …);
it('trang gói: gói đang tắt trả null', …);                         // tarot-basic trong seed
it('trang gói: chỉ Reader có offering bật và Reader đang bật', …);  // 1 bật, 1 offering tắt, 1 Reader tắt → 1
it('trang gói: Reader theo readers.sort_order', …);
it('trang gói: giá NULL giữ là null', …);
it('trang gói: deliverables, số ngày, số câu hỏi đúng dữ liệu', …);
it('gói không có Reader nào vẫn trả về, readers rỗng', …);         // EX-10 do component xử lý
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project workers tests/workers/packages-loader.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết hai loader**

Mỗi loader một `db.batch`. `loadPackagesIndex` gom vào cùng batch: `settingsQuery`, `categoryViewsQueries`, `topicsQuery`, và `site_content` với key `scope_disclaimer`, `result_delivery`, `payment_summary`. `loadPackagePage` ghép `readerViewsQueries(db, { packageId: id })` vào batch của mình, nên chỉ lấy offering đang bật và Reader đang bật.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: loader danh mục gói và trang gói"
```

---

### Task 10: Loader Trang chủ, Quy trình, Hướng dẫn trải bài

> **Khác kế hoạch tổng (T0.1):** Loader nhận `cfg`: `loadHomePage(db, cfg, locale)`, `loadGuidesPage(db, cfg, locale)`; test index truyền `testCfg` (F35). Đổi tên theo T2.7 (F25).

**Files:**
- Create: `src/server/pages/home.ts`, `src/server/pages/process.ts`, `src/server/pages/guides.ts`, `tests/workers/content-loaders.test.ts`
- Modify: `src/shared/views.ts`

**Interfaces:**
- Consumes: `readerViewsQueries`, `toReaderViews` (Task 8), `categoryViewsQueries`, `toCategoryViews`, `CategoryQueries`, `CategoryQueryResults`, `topicsQuery`, `toTopicNames` (Task 9), `settingsQuery`, `toSiteLinks` (Task 6)
- Produces:
  - `views.ts`:
    - `type HomePageView = { taglineHtml: string | null; missionHtml: string | null; readingPrinciplesHtml: string | null; processStepsHtml: string | null; readerChoiceGuidanceHtml: string | null; energyConnectionHtml: string | null; resultDeliveryHtml: string | null; paymentSummaryHtml: string | null; scopeDisclaimerHtml: string | null; readers: ReaderView[]; categories: CategoryView[]; topics: string[]; guides: GuideView[]; links: SiteLinks }`. Các trường thêm theo thứ tự Trang chủ đã duyệt (DS-120): Reader rút gọn (DS-121), chủ đề và ranh giới, cách đăng ký kèm kết quả, quy định và tóm tắt hướng dẫn bốc bài. `resultDeliveryHtml`, `paymentSummaryHtml` cùng khoá với `/quy-trinh` và `/dich-vu` (Q-M08)
    - `type ProcessPageView = { processStepsHtml: string | null; readerChoiceGuidanceHtml: string | null; resultDeliveryHtml: string | null; energyConnectionHtml: string | null; paymentSummaryHtml: string | null; links: SiteLinks }`
    - `type GuideView = { method: GuideMethod; anchor: string; title: string; optionReaderDrawsHtml: string; optionSelfDrawHtml: string | null; bodyHtml: string | null; infographics: ImageView[] }`
    - `type GuidesPageView = { guides: GuideView[]; links: SiteLinks }`
    - `type BasicPageView = { links: SiteLinks }`
  - Hàm:
    - `loadHomePage(db, cfg, locale)` (cần `cfg` để ghép URL ảnh, audio của Reader), `loadProcessPage(db, locale)`, `loadGuidesPage(db, cfg, locale)`
    - `guideViewsQueries(db: Database): GuideQueries` và `toGuideViews(results: GuideQueryResults, cfg: AppConfig, locale: Locale): GuideView[]` trong `guides.ts` (bỏ hướng dẫn có `option_reader_draws` NULL, thứ tự tarot, astrology, i_ching), dùng chung cho `/huong-dan-trai-bai` và Trang chủ
    - `loadBasicPage(db): Promise<BasicPageView>` (cho trang thông điệp và trang lỗi)

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('Trang chủ: tagline nguyên văn, nguyên tắc trải bài NULL thì null', …);
it('Quy trình: bước 1 theo câu khách sửa', …);           // processStepsHtml chứa 'Chọn gói trải nghiệm, reader và điền form đăng ký.'
it('Quy trình: đoạn chọn Reader bằng trực giác in nghiêng', …); // chứa '<em>Bí quyết là'
it('Hướng dẫn: chỉ có Tarot vì hai hướng dẫn kia chưa viết', async () => {
  const v = await loadGuidesPage(db(), testCfg, 'vi');
  expect(v.guides.map((g) => [g.method, g.anchor])).toEqual([['tarot', 'tarot']]);
});
it('Hướng dẫn: có nội dung Kinh Dịch thì hiện với anchor kinh-dich, theo thứ tự tarot, astrology, i_ching', …);
it('Trang chủ: tóm tắt hướng dẫn cũng chỉ có Tarot', async () => {
  const v = await loadHomePage(db(), testCfg, 'vi');
  expect(v.guides.map((g) => g.method)).toEqual(['tarot']);
});
it('Trang chủ: đọc result_delivery, payment_summary, reader_choice_guidance, energy_connection', …); // như seed; setContent(key, null) → null
it('Trang chủ: chỉ Reader đang bật, theo sort_order; chủ đề không có tình cảm', …);
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project workers tests/workers/content-loaders.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết các loader**

Mỗi loader một `db.batch`. Hướng dẫn có `option_reader_draws` NULL thì bị bỏ (database-design.md mục 5.11; không hiện "Đang cập nhật", DS-134 đã bỏ). `loadHomePage` gom vào một batch: `settingsQuery`, `site_content` (`tagline`, `mission`, `reading_principles`, `process_steps`, `reader_choice_guidance`, `energy_connection`, `result_delivery`, `payment_summary`, `scope_disclaimer`), `readerViewsQueries(db, {})`, `categoryViewsQueries`, `topicsQuery`, `guideViewsQueries`.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: loader Trang chủ, Quy trình, Hướng dẫn trải bài"
```

---

### Task 11: Chuỗi giao diện, layout và component cơ bản

> **Khác kế hoạch tổng (T0.1):** `src/i18n/t.ts`, `tests/unit/i18n.test.ts`, `src/styles/tokens.css`, `src/styles/global.css` và font thuộc T1.3/T1.4, không tạo lại ở Task này. Khoá `reader.thumbnailAlt` (F11). AudioPlayer: bỏ giá trị mặc định `kind = 'intro'` và assertion của nó; test theo D-06 (render phía server có `<audio controls preload="none">`, nút tự dựng do script nâng cấp; F50). `SiteHeader` có 5 mục, mục quy trình mang nhãn "Cách đăng ký" (F52). Đổi tên theo T2.7 (F25).

**Files:**
- Create: `src/i18n/ui.vi.json`, `src/i18n/t.ts`, `src/styles/tokens.css`, `src/styles/global.css`, `src/assets/fonts/*.woff2`, `src/assets/fonts/OFL.txt`, `src/layouts/PublicLayout.astro`, `src/components/public/SiteHeader.astro`, `src/components/public/SiteFooter.astro`, `src/components/public/BookingButton.astro`, `src/components/public/ReaderListLink.astro`, `src/components/public/PriceTag.astro`, `src/components/public/AudioPlayer.astro`, `tests/unit/i18n.test.ts`, `tests/unit/basic-components.test.ts`

**Interfaces:**
- Consumes: `formatVnd`, `READER_LIST_HREF`, `SiteLinks`
- Produces:
  - `t(key: UiKey, params?: Record<string, string | number>): string`, với `UiKey = keyof typeof ui.vi.json`; thay `{tên}` bằng tham số.
  - Component và props:
    - `PublicLayout { title: string; description?: string; links: SiteLinks | null }`: `links` null thì ẩn chân trang (dùng cho trang 500, không đọc D1)
    - `BookingButton { href: string; readerName: string; packageName?: string }`: chữ hiển thị "Đặt lịch"; `readerName`, `packageName` chỉ dùng cho `aria-label` (CMP-15). Không có dòng chữ phụ dưới nút (DS-126 đã bỏ)
    - `ReaderListLink {}`: chữ hiển thị "Chọn Reader và đặt lịch" (DS-122), không nhận link form
    - `PriceTag { priceVnd: number | null; messengerUrl: string | null }`
    - `AudioPlayer { src: string; label: string; readerName: string; kind?: 'intro' | 'connect' | 'both' }`: `kind` mặc định `intro`, render thành `data-kind` (CMP-48); `readerName` cho `aria-label` của nút phát
    - `SiteFooter { links: SiteLinks }`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('BookingButton mở đúng link được truyền vào, tab mới, rel noopener', async () => {
  const root = await renderComponent(BookingButton, { href: 'https://forms.gle/abc', readerName: 'Mèo' });
  const a = root.querySelector('a')!;
  expect(a.getAttribute('href')).toBe('https://forms.gle/abc');
  expect(a.getAttribute('target')).toBe('_blank');
  expect(a.getAttribute('rel')).toContain('noopener');
  expect(a.text.trim()).toBe('Đặt lịch');
  expect(a.getAttribute('aria-label')).toMatch(/^Đặt lịch với Mèo/);   // tên truy cập bắt đầu bằng chữ hiển thị
  expect(root.querySelectorAll('p')).toHaveLength(0);                  // không có dòng phụ (DS-126 đã bỏ)
});
it('ReaderListLink dẫn tới danh sách Reader, không dẫn tới form', async () => {
  const a = (await renderComponent(ReaderListLink, {})).querySelector('a')!;
  expect(a.getAttribute('href')).toBe('/ve-chung-toi#reader');
  expect(a.text.trim()).toBe('Chọn Reader và đặt lịch');
});
it('PriceTag có giá', …);                                   // '99.000đ'
it('PriceTag không giá, có Messenger: "Liên hệ" là link Messenger', …);
it('PriceTag không giá, không Messenger: "Liên hệ" là chữ, không có <a>', …);  // Review Focus 1
it('AudioPlayer chỉ tải khi bấm', …);                        // preload="none", controls, src, nhãn; data-kind="intro" khi không truyền kind
it('SiteFooter ẩn link NULL', …);                             // chỉ messenger có giá trị → 1 link
it('t() thay tham số', () => expect(t('reader.thumbnailAlt', { name: 'Mèo' })).toBe('Ảnh đại diện của Mèo'));
it('nút mở rộng viết "Chi tiết", mở ra là "Thu gọn"', () => {                 // DS-125
  expect(t('reader.details')).toBe('Chi tiết');
  expect(t('reader.collapse')).toBe('Thu gọn');
});
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/basic-components.test.ts tests/unit/i18n.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết `ui.vi.json` và component**

Nội dung `ui.vi.json` (chuỗi cố định; người làm thêm khoá mới khi cần, câu chữ lấy theo component-library.md và page-specifications.md):

```json
{
  "site.nav.home": "Trang chủ",
  "site.nav.about": "Về chúng tôi",
  "site.nav.packages": "Gói dịch vụ",
  "site.nav.process": "Quy trình",
  "site.nav.guides": "Hướng dẫn trải bài",
  "site.nav.blessing": "Thông điệp vũ trụ",
  "site.footer.fanpage": "Fanpage",
  "site.footer.messenger": "Nhắn tin qua Messenger",
  "site.footer.email": "Email",
  "booking.cta": "Đặt lịch",
  "booking.ariaReader": "Đặt lịch với {name} (mở form đăng ký ở tab mới)",
  "booking.ariaReaderPackage": "Đặt lịch với {name}, gói {package} (mở form đăng ký ở tab mới)",
  "booking.readerListCta": "Chọn Reader và đặt lịch",
  "reader.details": "Chi tiết",
  "reader.collapse": "Thu gọn",
  "reader.detailsHidden": " về {name}",
  "reader.collapseHidden": " phần chi tiết về {name}",
  "reader.viewProfile": "Xem hồ sơ và đặt lịch",
  "reader.thumbnailAlt": "Ảnh đại diện của {name}",
  "reader.deckPhotoAlt": "Ảnh bộ bài của {name}",
  "reader.introAudio": "Nghe giới thiệu",
  "reader.connectionAudio": "Nghe hướng dẫn kết nối",
  "reader.introAndConnectionAudio": "Nghe giới thiệu và hướng dẫn kết nối",
  "reader.lineage": "Dòng chảy",
  "reader.specialties": "Sở trường",
  "reader.tools": "Công cụ",
  "reader.suitedAudience": "Phù hợp với",
  "reader.deckPhotos": "Các bộ bài",
  "package.priceContact": "Liên hệ",
  "package.comingSoon": "Sắp ra mắt",
  "package.maxQuestions": "Tối đa {count} câu hỏi",
  "package.deliverables": "Bạn nhận được",
  "package.turnaround": "{min}–{max} ngày kể từ ngày hoàn thành thanh toán",
  "package.followUp": "Đồng hành sau trải nghiệm",
  "package.readers": "Reader nhận gói này",
  "package.viewDetails": "Xem chi tiết",
  "deliverable.audio": "File ghi âm MP3",
  "deliverable.pdf": "Tài liệu PDF",
  "deliverable.spread_photo": "Ảnh trải bài",
  "deliverable.summary": "Bản tổng kết",
  "deliverable.meditation": "Bài thực hành thiền",
  "topics.title": "Chủ đề bạn có thể hỏi",
  "topics.boundaryLead": "Không xem về tình cảm.",
  "topics.boundaryDefault": "Chúng mình xem về quan hệ gia đình, bạn bè, đồng nghiệp. Không xem về người yêu và hẹn hò.",
  "terms.title": "Nhận kết quả và thanh toán",
  "terms.resultTitle": "Nhận kết quả",
  "terms.paymentTitle": "Thanh toán và quy định",
  "blessing.title": "Thông điệp vũ trụ",
  "blessing.emptyTitle": "Hôm nay chưa có thông điệp mới.",
  "blessing.emptyNote": "Các Reader đang chuẩn bị những thông điệp tiếp theo. Bạn quay lại sau nhé.",
  "notFound.title": "Không tìm thấy trang",
  "serverError.title": "Có lỗi xảy ra"
}
```

- `tokens.css`: chép nguyên khối `:root` của [docs/design/prototype/assets/public.css](../../design/prototype/assets/public.css) (màu `--paper`, `--lilac-*`, `--gold-*`, `--ink` `#000000`, `--ink-soft`; `--font-display`, `--font-body`; thang `--fs-*`, `--sp-*`; bo góc `--r-*`; bóng `--shadow-*`), thêm `--fs-56: 3.5rem` (DS-27). Không tự đặt mã màu khác; cần màu mới thì thêm token theo design-system.md mục 4. Token riêng của quản trị thuộc kế hoạch 2 (design-system.md mục 16.1). Vàng kim và tím chỉ dùng làm nền hoặc viền, không làm màu chữ nội dung (TR-11, DS-10, DS-11).
- `global.css` chỉ giữ phần nền tảng: `@font-face`, reset, `body`, focus, `.sr-only`, `[hidden]`. Style của từng thành phần đặt trong `<style>` của component, theo lớp CSS ở component-library.md (design-system.md mục 16.1). Ngân sách CSS mỗi trang ≤ 30 KB sau nén.
- Font (DS-20, DS-21, DS-22; system-architecture.md mục 9.2): hai họ font, một font tiêu đề **Fraunces** và một font nội dung **Be Vietnam Pro**, đều tự host, không gọi Google Fonts lúc chạy. Tải file woff2 một lần (Google Fonts hoặc kho chính thức của font, giấy phép SIL OFL 1.1), chỉ lấy tập ký tự Latin và Vietnamese, chỉ các độ đậm đang dùng: Be Vietnam Pro 400, 500, 600 và nghiêng 400; Fraunces variable thẳng và nghiêng (trục `wght` trong khoảng 340–520, `opsz`, `SOFT`). Nếu Fraunces variable quá nặng so với NFR-02 thì thay bằng bản tĩnh 340, 420, 460 và nghiêng 340 (DS-22). Đặt trong `src/assets/fonts/` kèm `OFL.txt`, để Vite gắn hash vào tên file. `@font-face` có `font-display: swap` và `unicode-range` theo tập ký tự. Không thêm package npm cho font.
- `PublicLayout` preload file Be Vietnam Pro 400 (import URL bằng `?url`); có preload thêm Fraunces thẳng (cho h1) hay không thì quyết khi đo trên bản build (DS-21). Fraunces nghiêng chỉ nạp khi trang dùng. Dung lượng font tăng thêm so với một font chỉ là ước tính, đo lại trên bản build thật.
- CSS viết cho chiều rộng 360–430 px trước; vùng chạm ≥ 44 × 44 px (NFR-01, NFR-04).
- `BookingButton`: `a.btn.btn-gold.btn-block` chữ "Đặt lịch" kèm icon mở tab mới, `aria-label` theo `booking.ariaReader` hoặc `booking.ariaReaderPackage`. Không render dòng phụ (DS-126 đã bỏ). `ReaderListLink`: `a.btn.btn-gold.btn-block` tới `READER_LIST_HREF`, chữ `booking.readerListCta`.
- `SiteHeader` có menu tới 6 đường dẫn: `/`, `/ve-chung-toi`, `/dich-vu`, `/quy-trinh`, `/huong-dan-trai-bai`, `/thong-diep-vu-tru`.
- `PublicLayout` đặt `<html lang="vi">`, `<title>`, `<meta name="description">`, link CSS, header, `<slot/>`, footer.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: chuỗi giao diện, layout và component cơ bản"
```

---

### Task 12: Thẻ Reader và trang Về chúng tôi

> **Khác kế hoạch tổng (T0.1):** Step 5 (kiểm tay): kiểm thêm trạng thái 0 Reader (EmptyState, có và không có Messenger) và RuleNote (F54). Anchor `#reader-<id>` chỉ cuộn tới thẻ, không tự mở "Chi tiết" (D-18).

**Files:**
- Create: `src/components/public/ReaderCard.astro`, `src/components/public/AboutContent.astro`, `src/pages/ve-chung-toi.astro`, `tests/unit/reader-card.test.ts`

**Interfaces:**
- Consumes: `ReaderView`, `AboutPageView`, `loadAboutPage`, `getDb`, `getConfig`, `BookingButton`, `AudioPlayer`, `readerAnchor`
- Produces:
  - `ReaderCard { reader: ReaderView; bookingFormUrl: string }`
  - `AboutContent { view: AboutPageView }`: thân trang, danh sách Reader có `id="reader"`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
const reader: ReaderView = { /* đủ trường, connectionAudio: null, introIsConnection: false, suitedAudience: [] */ };
const render = (r: Partial<ReaderView> = {}) =>
  renderComponent(ReaderCard, { reader: { ...reader, ...r }, bookingFormUrl: 'https://forms.gle/abc' });
const players = (root: HTMLElement) => root.querySelectorAll('audio');

it('nút Đặt lịch trên thẻ Reader mở link Google Form chung lấy từ cài đặt', async () => {
  const root = await render();
  const booking = root.querySelectorAll('a').filter((a) => a.text.trim() === 'Đặt lịch');
  expect(booking).toHaveLength(1);
  expect(booking[0].getAttribute('href')).toBe('https://forms.gle/abc');
});
it('thẻ có anchor reader-<id>; phần chi tiết dùng <details>, chữ "Chi tiết", mở ra là "Thu gọn"', async () => {
  const root = await render();
  expect(root.querySelector(`#reader-${reader.id}`)).not.toBeNull();
  const summary = root.querySelector('details > summary')!;
  expect(summary.querySelector('.more-closed')!.text).toContain('Chi tiết');   // DS-125
  expect(summary.querySelector('.more-open')!.text).toContain('Thu gọn');
});
it('Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ, không nằm trong <details>', async () => {
  const root = await render({ tools: ['Tarot Rider'], specialties: ['Công việc'], suitedAudience: ['Leader, dân công sở'] });
  const facts = root.querySelector('dl.facts')!;
  expect(facts.closest('details')).toBeNull();                                 // DS-127
  expect(facts.querySelectorAll('dt').map((dt) => dt.text.trim())).toEqual(['Công cụ', 'Sở trường', 'Phù hợp với']);
});
it('không có audio kết nối thì chỉ một trình phát, nhãn "Nghe giới thiệu"', async () => {
  const root = await render();
  expect(players(root)).toHaveLength(1);
  expect(root.text).toContain('Nghe giới thiệu');
  expect(root.text).not.toContain('hướng dẫn kết nối');
});
it('audio kết nối cùng file thì một trình phát, nhãn "Nghe giới thiệu và hướng dẫn kết nối"', async () => {
  const root = await render({ introIsConnection: true });                      // Review Focus 4, DS-128
  expect(players(root)).toHaveLength(1);
  expect(root.querySelector('[data-kind="both"]')!.text).toContain('Nghe giới thiệu và hướng dẫn kết nối');
});
it('có audio kết nối riêng thì hai trình phát; trình phát kết nối trong <details>, nhãn "Nghe hướng dẫn kết nối"', …);
it('ảnh bộ bài có alt "Ảnh bộ bài của <tên>"', …);
it('danh sách rỗng thì không in dòng đó, không in "null"', …);          // suitedAudience [] → không có dt "Phù hợp với"
it('AboutContent: danh sách có id="reader"; sứ mệnh NULL thì không có tiêu đề sứ mệnh', …);
```

`players` đếm thẻ `<audio>` mà `AudioPlayer` render (mỗi trình phát một thẻ).

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/reader-card.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết component và route**

- `ReaderCard` theo CMP-27, thứ tự:
  1. Ảnh thumbnail (`width`, `height`; ảnh đầu tiên không `loading="lazy"`), tên, dòng chảy, `AudioPlayer` giới thiệu, mô tả ngắn. `introIsConnection` đúng thì trình phát này có `kind="both"`, nhãn `reader.introAndConnectionAudio`; ngược lại `kind="intro"`, nhãn `reader.introAudio` (DS-128).
  2. `dl.facts` ngay trên thẻ, ngoài `<details>`: Công cụ, Sở trường, Phù hợp với, đúng thứ tự này ở mọi trang (DS-127). Danh sách rỗng thì bỏ dòng đó. "Phù hợp với" hiện theo phương án mặc định của Q-A11 (còn mở với khách).
  3. `<details class="more">`: `summary` gồm `span.more-closed` (`reader.details` + chữ ẩn `reader.detailsHidden`) và `span.more-open` (`reader.collapse` + chữ ẩn `reader.collapseHidden`); CSS đổi chữ theo `[open]`, không cần JS (DS-125, CMP-24). Thân: `fullBioHtml` (qua `set:html`), ảnh bộ bài (`loading="lazy"`), `AudioPlayer` kết nối (`kind="connect"`, nhãn `reader.connectionAudio`) chỉ khi `connectionAudio` khác `null`.
  4. `BookingButton` với `readerName`. Không có dòng phụ dưới nút (DS-126 đã bỏ).
- `ve-chung-toi.astro`: gọi `loadAboutPage(getDb(), getConfig(), 'vi')`, render `PublicLayout` + `AboutContent`.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Kiểm tra thủ công**

Run: `npm run dev`, rồi `curl -s -o /dev/null -w '%{http_code}' http://localhost:4321/ve-chung-toi`
Expected: `200`. HTML có `id="reader"`. Seed chưa có Reader bật nên danh sách rỗng.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: thẻ Reader và trang Về chúng tôi"
```

---

### Task 13: Trang danh mục gói và trang gói

**Files:**
- Create: `src/components/public/PackageCard.astro`, `src/components/public/PackageReaderBlock.astro`, `src/components/public/PackageDetail.astro`, `src/components/public/PackagesIndexContent.astro`, `src/components/public/TopicList.astro`, `src/components/public/TermsBlock.astro`, `src/pages/dich-vu/index.astro`, `src/pages/dich-vu/[id].astro`, `tests/unit/package-components.test.ts`

**Interfaces:**
- Consumes: `PackageCardView`, `PackagePageView`, `PackagesIndexView`, `loadPackagesIndex`, `loadPackagePage`, `PriceTag`, `BookingButton`, `AudioPlayer`, `packageHref`
- Produces:
  - `PackageCard { pkg: PackageCardView; messengerUrl: string | null }`
  - `PackageReaderBlock { reader: ReaderView; bookingFormUrl: string; packageName: string }`
  - `PackageDetail { view: PackagePageView }`
  - `PackagesIndexContent { view: PackagesIndexView }`
  - `TopicList { topics: string[]; scopeDisclaimerHtml: string | null }` (CMP-37): danh sách chủ đề và ranh giới. `scopeDisclaimerHtml` null thì hiện câu mặc định `topics.boundaryLead` + `topics.boundaryDefault`, nên ranh giới không xem tình cảm không bao giờ mất (F-G11). Dùng ở `/dich-vu` và Trang chủ (Task 14)
  - `TermsBlock { resultDeliveryHtml: string | null; paymentSummaryHtml: string | null }` (khối `.terms`, CMP-21): "Nhận kết quả và thanh toán", render hai khoá như Prose; khoá NULL thì bỏ phần đó, cả hai NULL thì không render gì. Dùng ở `/dich-vu` và Trang chủ (Task 14)

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('nút Đặt lịch trên trang gói mở link Google Form chung lấy từ cài đặt', async () => {
  const root = await renderComponent(PackageDetail, { view: viewWith2Readers('https://forms.gle/abc') });
  const booking = root.querySelectorAll('a').filter((a) => a.text.trim() === 'Đặt lịch');
  expect(booking).toHaveLength(2);
  for (const a of booking) expect(a.getAttribute('href')).toBe('https://forms.gle/abc');
});
it('gói chưa có Reader: hiện "Sắp ra mắt", không có nút Đặt lịch', …);     // EX-10
it('số ngày trả kết quả: "3–5 ngày kể từ ngày hoàn thành thanh toán"', …);
it('mục "Bạn nhận được" liệt kê đúng nhãn', …);                           // ['audio','spread_photo'] → 'File ghi âm MP3', 'Ảnh trải bài'
it('khối Reader trên trang gói có dòng chảy, sở trường, công cụ và audio', …);
it('khối Reader trên trang gói: audio cùng file thì một trình phát nhãn "Nghe giới thiệu và hướng dẫn kết nối"', …); // introIsConnection true → 1 thẻ <audio>, [data-kind="both"]
it('khối Reader trên trang gói: không có dòng phụ dưới nút Đặt lịch', …);  // DS-126 đã bỏ: không có .booking-note; chữ hiển thị không chứa "Form đăng ký dùng chung"
it('PackageCard dẫn tới /dich-vu/<id>', …);
it('PackagesIndexContent liệt kê chủ đề và câu không xem tình cảm', …);
it('TopicList: scope_disclaimer NULL thì vẫn hiện câu ranh giới mặc định', async () => {
  const root = await renderComponent(TopicList, { topics: ['Công việc'], scopeDisclaimerHtml: null });
  expect(root.querySelector('[role="note"]')!.text).toContain('Không xem về tình cảm.');
  expect(root.toString()).not.toContain('null');
});
it('TopicList: có scope_disclaimer thì dùng nội dung đó thay câu mặc định', …);
it('PackagesIndexContent hiện result_delivery và payment_summary; cả hai NULL thì bỏ khối', …);
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/package-components.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết component và route**

- Cấu tạo và trạng thái theo CMP-29 đến CMP-37 và PG-03, PG-04.
- `PackageReaderBlock` (CMP-36): audio giới thiệu và audio kết nối hiện thẳng trong khối. `introIsConnection` đúng thì một trình phát `kind="both"` nhãn `reader.introAndConnectionAudio`; có `connectionAudio` thì thêm trình phát `kind="connect"`. `dl.facts` theo cùng thứ tự với thẻ Reader: Công cụ, Sở trường, Phù hợp với (DS-127). `BookingButton` nhận `readerName`, `packageName`; không có dòng phụ (DS-126 đã bỏ).
- `PackagesIndexContent`: `TopicList` rồi danh sách gói theo nhóm, sau đó `TermsBlock` với `resultDeliveryHtml`, `paymentSummaryHtml` (cùng khoá với `/quy-trinh`, Q-M08). Nhóm chỉ có một gói thì ẩn tên nhóm bằng `.sr-only`, vẫn giữ trong DOM cho `aria-labelledby` (DS-124).
- `dich-vu/[id].astro`: loader trả `null` thì `return Astro.rewrite('/404')`.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Kiểm tra thủ công**

Run (khi `npm run dev` đang chạy):
- `curl -s -o /dev/null -w '%{http_code}' localhost:4321/dich-vu` → `200`
- `curl -s -o /dev/null -w '%{http_code}' localhost:4321/dich-vu/khong-co` → `404`
- `curl -s -o /dev/null -w '%{http_code}' localhost:4321/dich-vu/tarot-basic` → `404` (gói đang tắt trong seed)

Expected: đúng các mã trên (Review Focus 3).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: trang danh mục gói và trang gói"
```

---

### Task 14: Trang chủ, Quy trình, Hướng dẫn trải bài

> **Khác kế hoạch tổng (T0.1):** Thứ tự khối của `/quy-trinh` theo PG-05: PageIntro → `#cac-buoc` → `#ket-noi` → `#thanh-toan` → `#nhan-ket-qua` → `#bat-dau` StartBlock (luôn hiện) (F56).

**Files:**
- Create: `src/components/public/HomeContent.astro`, `src/components/public/ReaderSummary.astro`, `src/components/public/ProcessContent.astro`, `src/components/public/GuideSection.astro`, `src/pages/quy-trinh.astro`, `src/pages/huong-dan-trai-bai.astro`, `tests/unit/content-pages.test.ts`
- Modify: `src/pages/index.astro`

**Interfaces:**
- Consumes: `HomePageView`, `ProcessPageView`, `GuideView`, các loader ở Task 10, `ReaderListLink`, `PackageCard`, `TopicList`, `TermsBlock` (Task 13), `AudioPlayer`, `readerAnchor`
- Produces:
  - `HomeContent { view: HomePageView }`
  - `ReaderSummary { reader: ReaderView }` (CMP-26): Reader rút gọn ở Trang chủ: ảnh, tên, dòng chảy, công cụ, audio giới thiệu, link "Xem hồ sơ và đặt lịch" tới `/ve-chung-toi#reader-<id>`. Không có nút Đặt lịch, không nhận link form (DS-121)
  - `ProcessContent { view: ProcessPageView }`
  - `GuideSection { guide: GuideView; compact?: boolean }`: `compact` là bản gọn ở Trang chủ (CMP-43)

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
it('nút "Chọn Reader và đặt lịch" ở Trang chủ dẫn tới danh sách Reader', async () => {
  const root = await renderComponent(HomeContent, { view: homeView });
  const links = root.querySelectorAll('a');
  const booking = links.filter((a) => a.text.trim() === 'Chọn Reader và đặt lịch');
  expect(booking.length).toBeGreaterThan(0);
  for (const a of booking) expect(a.getAttribute('href')).toBe('/ve-chung-toi#reader');
  expect(links.filter((a) => a.text.trim() === 'Đặt lịch')).toHaveLength(0);   // DS-121
  expect(root.toString()).not.toContain('forms.gle');
});
it('nút "Chọn Reader và đặt lịch" ở trang Quy trình dẫn tới danh sách Reader', …); // như trên với ProcessContent
it('Trang chủ: Reader rút gọn có link "Xem hồ sơ và đặt lịch" tới /ve-chung-toi#reader-<id>', …);
it('Trang chủ: nguyên tắc trải bài NULL thì không có tiêu đề mục đó', …); // Review Focus 2
it('Trang chủ có thẻ gói dẫn tới trang gói và khối thông điệp vũ trụ', …); // có [data-blessing]
it('Trang chủ: scope_disclaimer NULL vẫn hiện câu "Không xem về tình cảm."', …);
it('Trang chủ hiện result_delivery và payment_summary cùng nội dung với trang Quy trình', …);
it('Trang chủ: tóm tắt hướng dẫn chỉ có các mục trong view.guides', …);  // guides chỉ có tarot → không có id "ban-do-sao", "kinh-dich", không có chữ "Đang cập nhật"
it('GuideSection là <details> với id theo anchor', …);               // id="kinh-dich"
```

`homeView.links.bookingFormUrl = 'https://forms.gle/abc'`, để test chứng minh Trang chủ không dùng link form.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/content-pages.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết component và route**

- Trang chủ theo F-H01 đến F-H06, thứ tự đã duyệt (DS-120, PG-01): khối mở đầu (tagline trong `h1.tagline`, bỏ thẻ `<p>` bao ngoài của `taglineHtml` vì `h1` không chứa được `<p>`; câu dẫn, tối đa ba lá bài Reader đầu theo `sort_order`, `ReaderListLink`) → khối thông điệp (`BlessingBlock` của Task 15; trước khi có Task 15, đặt `<section data-blessing hidden>`) → Về chúng tôi (sứ mệnh rút gọn kèm link `/ve-chung-toi`, `ReaderSummary` cho từng Reader) → Gói dịch vụ (`TopicList`, thẻ gói theo nhóm; nhóm một gói ẩn tên nhóm như Task 13) → Cách đăng ký (các bước, đoạn chọn Reader, `ReaderListLink`, `TermsBlock`, câu kết nối năng lượng, `GuideSection compact` cho từng mục trong `view.guides`, link `/huong-dan-trai-bai`) → Nguyên tắc trải bài. Khoá NULL thì ẩn phần đó, trừ `scope_disclaimer` (câu mặc định của `TopicList`).
- Quy trình: các bước, đoạn chọn Reader, kết nối năng lượng (kèm link `/ve-chung-toi#reader`), cách nhận kết quả, thanh toán và quy định, link `/huong-dan-trai-bai`, `ReaderListLink`.
- Hướng dẫn trải bài: một `GuideSection` cho mỗi mục trong `view.guides`; mục chưa có nội dung không có trong view nên không render, không có trạng thái "Đang cập nhật" (DS-134 đã bỏ). Các khối ĐX của bản mẫu (ví dụ bốc số, khối "Trước và sau khi bốc bài") không làm.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Kiểm tra thủ công**

Run: `curl -s localhost:4321/quy-trinh | grep -c 'Chọn gói trải nghiệm, reader và điền form đăng ký.'`
Expected: `1`. `/` và `/huong-dan-trai-bai` trả `200`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: Trang chủ, Quy trình và Hướng dẫn trải bài"
```

---

### Task 15: API thông điệp vũ trụ, khối thông điệp, health check

> **Khác kế hoạch tổng (T0.1):** Trong `handleBlessingToday(request, { db, mode, now, requestId })`, `now` là hàm `() => Date` (test truyền `now: () => NOW`, route truyền `now: () => new Date()`); `getTodayBlessing` giữ `now: Date` (K12). `BLESSING_MODES` / `BlessingMode` từ `src/config/config.ts`; `errorResponse(err, requestId)` như Task 6 (F9, F19). Fixture đổi thành `addBlessings(items: { text: string; isActive?: boolean }[]): Promise<number[]>` thay cho `addBlessings(texts, opts?)`, vd. `addBlessings([{ text: 'A' }, { text: 'B', isActive: false }])` (T4.1).

**Files:**
- Create: `src/server/modules/blessings/service.ts`, `src/server/api/blessing-today.ts`, `src/server/api/health.ts`, `src/pages/api/blessing/today.ts`, `src/pages/api/health.ts`, `src/scripts/blessing.ts`, `src/components/public/BlessingBlock.astro`, `src/pages/thong-diep-vu-tru.astro`, `tests/workers/blessing-api.test.ts`, `tests/unit/blessing-client.test.ts`, `tests/unit/blessing-block.test.ts`
- Modify: `src/components/public/HomeContent.astro` (dùng `BlessingBlock`), `tests/workers/fixtures.ts`

**Interfaces:**
- Consumes: `pickBlessing`, `BlessingMode`, `vnDateString`, `secondsUntilVnMidnight`, `errorResponse`, `localize`
- Produces:
  - `getTodayBlessing(db: Database, opts: { now: Date; seed: string | null; mode: BlessingMode; locale: Locale }): Promise<{ date: string; blessing: { id: number; text: string } | null }>`
  - `handleBlessingToday(request: Request, deps: { db: Database; mode: BlessingMode; now: Date }): Promise<Response>`
  - `handleHealth(db: Database): Promise<Response>`
  - `src/scripts/blessing.ts`:
    - `type BlessingStorage = { getItem(k: string): string | null; setItem(k: string, v: string): void }`
    - `type BlessingResult = { status: 'ready'; id: number; text: string } | { status: 'empty' } | { status: 'error' }`
    - `loadTodayBlessing(deps: { storage: BlessingStorage | null; now: Date; fetchJson: (url: string) => Promise<unknown>; newSeed: () => string }): Promise<BlessingResult>`. `empty` khi API trả `blessing: null`; `error` khi lỗi mạng hoặc response sai dạng, để trang riêng không báo nhầm "chưa có thông điệp" khi chỉ là lỗi mạng
    - `blessingState(result: BlessingResult, emptyBehavior: 'hide' | 'show'): 'ready' | 'empty' | 'error' | 'hidden'`: hàm thuần quyết định trạng thái hiển thị. `hide` (Trang chủ): `empty` và `error` đều thành `hidden` (EX-13). `show` (trang riêng): giữ `empty`, `error` (DS-133)
    - `initBlessingBlock(root: HTMLElement): Promise<void>`
  - `BlessingBlock { variant: 'home' | 'page' }` (CMP-46): `<section data-blessing data-empty="hide|show">` cùng `<script>` gọi `initBlessingBlock`. `home` → `data-empty="hide"`, section có `hidden` tới khi có thông điệp. `page` → `data-empty="show"`, section không `hidden`, lá bài ở trạng thái đang tải (`data-state="loading"`), có sẵn phần trống (`blessing.emptyTitle`, `blessing.emptyNote`) và phần lỗi (nút Thử lại) bị ẩn tới khi script đặt `data-state`
  - `fixtures.ts`: `addBlessings(texts: string[], opts?: { active?: boolean }): Promise<number[]>`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
// blessing-api.test.ts (workers)
it('trả một thông điệp đang bật', async () => {
  const ids = await addBlessings(['A', 'B', 'C']);
  const r = await getTodayBlessing(db(), { now: NOW, seed: 's1', mode: 'per_visitor', locale: 'vi' });
  expect(ids).toContain(r.blessing!.id);
  expect(r.date).toBe(vnDateString(NOW));
});
it('không chọn thông điệp đang tắt', …);                 // 1 bật, 3 tắt → luôn id bật
it('không có thông điệp nào thì blessing null', …);
it('handler: seed sai dạng trả 400 VALIDATION_FAILED', …); // seed '../x' và seed dài 65 ký tự
it('handler: Cache-Control private, max-age tới 0 giờ giờ Việt Nam', async () => {
  const res = await handleBlessingToday(new Request('https://x/api/blessing/today?seed=abc'), { db: db(), mode: 'per_visitor', now: NOW });
  expect(res.headers.get('cache-control')).toBe(`private, max-age=${secondsUntilVnMidnight(NOW)}`);
});
it('handler: chế độ global, hai seed khác nhau cùng kết quả', …);
it('health: 200 {"status":"ok"}', …);

// blessing-client.test.ts (unit)
it('đã có thông điệp hôm nay trong storage thì không gọi API', …);
it('thông điệp của hôm trước thì gọi API kèm seed đã lưu', …);     // URL '/api/blessing/today?seed=<seed>'
it('chưa có seed thì tạo bằng newSeed và lưu lại', …);
it('storage ném lỗi thì gọi API không kèm seed và vẫn trả thông điệp', …);
it('API trả blessing null thì trả { status: "empty" }, không lưu', …);
it('fetch lỗi mạng thì trả { status: "error" }', …);
it('blessingState: Trang chủ ẩn khối khi trống hoặc lỗi, trang riêng hiện lá bài trống', () => {
  expect(blessingState({ status: 'empty' }, 'hide')).toBe('hidden');      // EX-13
  expect(blessingState({ status: 'error' }, 'hide')).toBe('hidden');
  expect(blessingState({ status: 'empty' }, 'show')).toBe('empty');       // DS-133
  expect(blessingState({ status: 'error' }, 'show')).toBe('error');
  expect(blessingState({ status: 'ready', id: 1, text: 'A' }, 'hide')).toBe('ready');
});

// blessing-block.test.ts (unit)
it('BlessingBlock trên Trang chủ ẩn sẵn, data-empty="hide"', …);
it('BlessingBlock trên trang riêng không ẩn, data-empty="show", có câu "Hôm nay chưa có thông điệp mới."', …);
```

`NOW = new Date('2026-11-30T05:00:00Z')`. Storage giả là một object `Map`; bản ném lỗi thì ném ở cả `getItem` lẫn `setItem`.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run tests/workers/blessing-api.test.ts tests/unit/blessing-client.test.ts tests/unit/blessing-block.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết service, handler, route, script**

- Kiểm tra `seed`: `^[A-Za-z0-9-]{1,64}$`; `locale` ∈ `vi`, `en`, mặc định `vi`.
- Response 200: `{ date, blessing }` như api-specification.md mục 5.1.
- Khoá localStorage: `tmt.blessing` (JSON `{ date, id, text }`) và `tmt.seed`. Mọi lần đọc và ghi bọc `try/catch`.
- `newSeed` dùng `crypto.randomUUID()`.
- Route `src/pages/api/blessing/today.ts`: `GET` gọi `handleBlessingToday(request, { db: getDb(), mode: getConfig().blessingMode, now: new Date() })`. `src/pages/api/health.ts` tương tự.
- `thong-diep-vu-tru.astro`: `PublicLayout` + `BlessingBlock variant="page"`, dữ liệu link từ `loadBasicPage`. `HomeContent` dùng `BlessingBlock variant="home"`.
- `initBlessingBlock`: đọc `data-empty`, gọi `loadTodayBlessing`, rồi theo `blessingState`: `ready` thì điền chữ, đặt `data-state="ready"` và `data-length`, bỏ `hidden`; `hidden` thì giữ (Trang chủ ẩn cả khối khi không có thông điệp, EX-13); `empty` thì đặt `data-state="empty"`, hiện lá bài trống với `blessing.emptyTitle`, `blessing.emptyNote` (trang riêng, DS-133); `error` thì đặt `data-state="error"`, nút Thử lại gọi lại. Câu chữ các trạng thái theo CMP-46, không nói thông điệp chung hay riêng từng người (Q-A22).

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Kiểm tra thủ công**

Trước khi thêm thông điệp (seed không có thông điệp nào): mở `http://localhost:4321/thong-diep-vu-tru`, lá bài trống hiện "Hôm nay chưa có thông điệp mới."; mở `/`, không có khối thông điệp (EX-13, DS-133).

Thêm một thông điệp ở local:

```bash
npx wrangler d1 execute DB --local --command "insert into blessings (text) values (json_object('vi','Thông điệp thử'))"
```

Mở `http://localhost:4321/thong-diep-vu-tru` bằng trình duyệt: khối hiện "Thông điệp thử"; tải lại vẫn hiện. `curl localhost:4321/api/health` trả `{"status":"ok"}`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: API và khối thông điệp vũ trụ, health check"
```

---

### Task 16: Middleware, header bảo mật và cache, trang lỗi

**Files:**
- Create: `src/server/lib/http-headers.ts`, `src/server/lib/logger.ts`, `src/middleware.ts`, `src/pages/404.astro`, `src/pages/500.astro`, `public/robots.txt`, `tests/unit/http-headers.test.ts`

**Interfaces:**
- Consumes: `AppConfig`, `t`, `loadBasicPage`
- Produces:
  - `cachePolicy(pathname: string, status: number): { cacheControl: string; cacheTag: string | null } | null` (`null` = giữ header route đã đặt)
  - `securityHeaders(opts: { mediaOrigin: string }): Record<string, string>`
  - `log(level: 'info' | 'warn' | 'error', msg: string, fields?: Record<string, unknown>): void`

- [ ] **Step 1: Viết test (sẽ fail)**

```ts
expect(cachePolicy('/', 200)).toEqual({ cacheControl: 'public, max-age=0, s-maxage=86400', cacheTag: 'site-html' });
expect(cachePolicy('/dich-vu/tarot-basic', 200)).toEqual({ cacheControl: 'public, max-age=0, s-maxage=86400', cacheTag: 'site-html' });
expect(cachePolicy('/dich-vu/khong-co', 404)).toEqual({ cacheControl: 'public, max-age=0, s-maxage=60', cacheTag: 'site-html' });
expect(cachePolicy('/x', 500)).toEqual({ cacheControl: 'no-store', cacheTag: null });
expect(cachePolicy('/api/health', 200)).toEqual({ cacheControl: 'no-store', cacheTag: null });
expect(cachePolicy('/api/blessing/today', 200)).toBeNull();
expect(cachePolicy('/admin', 200)).toEqual({ cacheControl: 'no-store', cacheTag: null });

const h = securityHeaders({ mediaOrigin: 'https://media.test' });
expect(h['X-Content-Type-Options']).toBe('nosniff');
expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
expect(h['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
expect(h['Content-Security-Policy']).toContain("img-src 'self' https://media.test");
expect(h['Content-Security-Policy']).toContain('frame-src https://www.youtube-nocookie.com https://www.facebook.com');
expect(h['Content-Security-Policy']).toContain("frame-ancestors 'none'");
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `npx vitest run --project unit tests/unit/http-headers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Viết các module**

CSP:

```
default-src 'self'; img-src 'self' <mediaOrigin>; media-src 'self' <mediaOrigin>;
frame-src https://www.youtube-nocookie.com https://www.facebook.com;
script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

`Permissions-Policy: camera=(), microphone=(), geolocation=()`.

`middleware.ts`:
- Đặt `X-Request-Id` (lấy `cf-ray`, không có thì `crypto.randomUUID()`).
- Gọi `next()`, rồi áp `securityHeaders` với `mediaOrigin = new URL(getConfig().mediaBaseUrl).origin`, và áp `cachePolicy`.
- Ghi một dòng log `info` gồm `request_id`, `method`, `path`, `status`, `duration_ms`.
- Lỗi không bắt được thì log `error` kèm stack.

`404.astro` dùng `PublicLayout` với `t('notFound.title')` và link từ `loadBasicPage`. `500.astro` dùng `t('serverError.title')`, truyền `links: null` và không đọc D1, để trang lỗi vẫn hiện khi D1 lỗi. `robots.txt` cho phép mọi đường dẫn, chặn `/admin` và `/api/`.

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: lệnh ở Step 2.
Expected: PASS.

- [ ] **Step 5: Kiểm tra thủ công CSP**

Run: `npm run build && npm run dev`. Mở `/`, `/thong-diep-vu-tru` bằng trình duyệt, xem console.
Expected: không có lỗi "Content Security Policy". Nếu Astro chèn script inline làm CSP chặn, dùng tính năng CSP có sẵn của Astro (`security.csp`, sinh hash tự động) thay cho `script-src 'self'` trong middleware; ghi lại lựa chọn trong commit message.

Run: `curl -sI localhost:4321/ | grep -i -E 'cache-control|cache-tag|content-security-policy|x-request-id'`
Expected: có đủ 4 header.

- [ ] **Step 6: Chạy toàn bộ kiểm tra**

Run: `npm test && npm run check && npm run lint && npm run format:check && npm run build`
Expected: tất cả pass.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: header bảo mật, header cache, log request, trang lỗi"
```

---

## Đối chiếu yêu cầu

| Yêu cầu | Task |
|---|---|
| Test bắt buộc 1: nút Đặt lịch trên thẻ Reader và trang gói mở link form từ cài đặt (VAL-23) | 6, 8, 12, 13 (phần "đổi link qua API" ở kế hoạch 2) |
| Test bắt buộc 2: nút ở Trang chủ, Quy trình dẫn tới danh sách Reader (Q-M22) | 11, 14 |
| Test bắt buộc 3: thông điệp hợp lệ, cùng ngày cùng thông điệp (Q-A22) | 5, 15 |
| Test bắt buộc 4: không có chủ đề tình cảm (VAL-15) | 3, 4, 9 |
| Schema, ràng buộc (database-design.md mục 5) | 2 |
| Dữ liệu khởi tạo (data-model.md mục 7, BR-17) | 4 |
| F-H01 đến F-H06 | 14 |
| F-A01 đến F-A06, F-P04 (audio kết nối) | 8, 12 |
| F-S01 đến F-S03, F-G11 (kể cả `scope_disclaimer` NULL dùng câu mặc định), EX-10, EX-11 | 9, 11, 13, 14 |
| F-P01 đến F-P05, F-D01 đến F-D04, F-D06 | 4, 10, 14 |
| F-U01, EX-13 (Trang chủ ẩn khối; trang riêng hiện lá bài trống, DS-133) | 15 |
| F-G01 đến F-G08 (giao diện mobile, màu, menu, chân trang, audio, chi tiết, video, Messenger) | 7, 11, 12 |
| NFR-02 (ít JS, ảnh lười, audio chỉ tải khi bấm), NFR-04, NFR-05 | 3, 11, 12 |
| Bảo mật trang công khai (system-architecture.md mục 9.1) | 7, 16 |
| Header cache (api-specification.md mục 3.7) | 15, 16 |
| Logging (mục 9.4) | 16 |
| `/api/health` (mục 5.2) | 15 |
| Quyết định thiết kế duyệt nội bộ 02/12/2026 (docs/design/, Q-M15): DS-120, DS-121, DS-122, DS-124, DS-125, DS-127, DS-128, DS-133; DS-126, DS-134 đã bỏ; DS-22 hai họ font | 8, 9, 10, 11, 12, 13, 14, 15 |
