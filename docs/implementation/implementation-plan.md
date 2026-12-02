# Kế hoạch triển khai website The Masters Tarot

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Trạng thái:** v1.0 · bản nháp 02/12/2026 · **chờ người bảo trì kỹ thuật duyệt**. Chưa được viết code ứng dụng khi kế hoạch chưa được duyệt (CLAUDE.md).

**Goal:** Xây website giới thiệu The Masters Tarot (7 trang công khai, trang quản trị cho người không rành kỹ thuật, API thông điệp vũ trụ) chạy trên một Cloudflare Worker, đáp ứng mọi yêu cầu XN và GĐ trong `docs/`.

**Architecture:** Một ứng dụng Astro 6 render phía server trên Cloudflare Workers. Trang công khai đọc D1 lúc render qua hàm *loader* (một `db.batch` mỗi trang), không gọi API. Trang quản trị là trang Astro có island Preact, ghi qua REST `/api/admin/*`; mọi thao tác ghi là một batch D1 kèm `audit_log` và xoá cache tag `site-html`. Đăng nhập quản trị bằng Cloudflare Access (OTP qua email), Worker tự xác minh JWT.

**Tech Stack:** Astro 6, `@astrojs/cloudflare`, TypeScript strict, Cloudflare Workers (D1, R2, Access, Workers Cache), Drizzle ORM + drizzle-kit, zod, markdown-it, jose, Preact (chỉ trang quản trị), Vitest + `@cloudflare/vitest-plugin`, Astro Container API, `node-html-parser` (chỉ trong test), Playwright (chỉ E2E, chờ duyệt ở D-02), ESLint, Prettier, GitHub Actions, wrangler.

**Spec (đọc cùng kế hoạch khi thực hiện):**
- Yêu cầu: [docs/requirements/](../requirements/) v0.5 (mã F-, BR-, VAL-, EX-, UF-, NFR-, CON-, INT-, TR-).
- Kiến trúc: [docs/architecture/](../architecture/) v1.0 (mã TD-, AR-): [system-architecture.md](../architecture/system-architecture.md), [database-design.md](../architecture/database-design.md), [api-specification.md](../architecture/api-specification.md), [technical-decisions.md](../architecture/technical-decisions.md).
- Thiết kế: [docs/design/](../design/) v1.0, duyệt nội bộ 02/12/2026 (mã DS-, CMP-, PG-): [design-system.md](../design/design-system.md), [component-library.md](../design/component-library.md), [page-specifications.md](../design/page-specifications.md), bản mẫu [prototype/](../design/prototype/).
- Chi tiết bước cho phần trang công khai: [Kế hoạch 1/3 "Nền tảng và trang công khai"](../superpowers/plans/2026-11-30-public-site-foundation.md), gọi tắt **KH1**.

---

## 1. Cách đọc kế hoạch

- Kế hoạch có **8 milestone (M0–M7)**, mỗi milestone gồm các task mã `T<milestone>.<số>`. Mã task mới, không trùng các tiền tố mã khác của dự án.
- Mỗi task ghi: **Mục tiêu**, **Phụ thuộc**, **File**, **Interface** (tên hàm, kiểu mà task sau dùng), **Các bước**, **Test cases**, **Acceptance criteria** (AC) và **Yêu cầu** được đáp ứng.
- Task nào đã có bước chi tiết ở KH1 thì ghi "**Chi tiết:** KH1 Task n". Người thực hiện đọc cả hai; **chỗ nào khác nhau thì theo kế hoạch này** (vd. schema ở T2.1 có thêm `admin_users`, `audit_log`). KH1 không đánh số lại; T0.1 ghi chú vào KH1 rằng kế hoạch này là kế hoạch tổng.
- Mọi task làm theo TDD: viết test trước, chạy thấy đỏ, viết code, chạy thấy xanh, commit. Test nằm **trong từng task**; M6 chỉ chứa test xuyên nhiều task (tích hợp luồng, E2E, phi chức năng).
- Mỗi task kết thúc bằng một commit (message tiếng Việt, tiền tố `feat:`, `test:`, `chore:`, `docs:`). Mọi AC luôn ngầm gồm: `npm run check`, `npm run lint`, `npm run format:check`, `npm test` đều xanh.
- Kế hoạch không chứa code. Chữ ký hàm và tên file là quyết định của kế hoạch; thân hàm do người thực hiện viết.

### 1.1. Ánh xạ milestone bạn yêu cầu sang kiến trúc đã duyệt

| Milestone yêu cầu | Milestone trong kế hoạch | Ghi chú |
|---|---|---|
| — | **M0** Chốt quyết định còn mở | Các điểm kỹ thuật thiết kế còn để mở (mục 3) phải chốt và ghi vào `docs/` trước khi code |
| 1. Project Foundation | **M1** | Khởi tạo, cấu hình môi trường, cấu trúc thư mục, binding D1/R2, i18n, token giao diện |
| 2. Backend Foundation | **M2** | Migration, schema Drizzle (model), repository nền, hạ tầng API (lỗi, đọc body, ghi batch + audit + xoá cache), middleware, Markdown |
| 3. Authentication | **M3** | **Không có Register, mật khẩu, Password recovery** vì kiến trúc đã duyệt dùng Cloudflare Access OTP (TD-11, F-AD01, NFR-09). Ánh xạ: Register → người bảo trì cấp quyền bằng script (T3.4); Login → Access OTP + Worker xác minh JWT (T3.1, T3.2); Logout → `/cdn-cgi/access/logout` (T3.5); Password recovery → không áp dụng, mỗi lần đăng nhập nhận mã OTP mới, mất quyền thì liên hệ người bảo trì (T3.5, T7.5); Authorization → `can()` + chỉ `owner` sửa cài đặt chung (T3.3) |
| 4. Core Business Features | **M4** | Mỗi module nghiệp vụ một task: service, validation (zod dùng chung), quy tắc, API quản trị, loader đọc cho trang công khai |
| 5. Frontend | **M5** | Layout, component dùng chung, 7 trang công khai, 15 màn hình quản trị. "Tích hợp API" = island quản trị gọi `/api/admin/*`, khối thông điệp gọi `/api/blessing/today` (trang công khai không gọi API, TD-02) |
| 6. Testing | **M6** | Unit và integration đã nằm trong từng task (TDD). M6: test tích hợp xuyên luồng, E2E (Playwright, chờ D-02), kiểm thử phi chức năng và trên thiết bị thật |
| — | **M7** Triển khai và vận hành | Không có trong danh sách yêu cầu nhưng bắt buộc để truy vết NFR-11, TD-22, TD-23, AR-08: tài nguyên Cloudflare, CD, sao lưu, chuyển tên miền, tài liệu vận hành |

### 1.2. Thứ tự và phụ thuộc giữa milestone

```mermaid
flowchart LR
    M0[M0 Chốt quyết định] --> M1[M1 Foundation]
    M1 --> M2[M2 Backend Foundation]
    M2 --> M3[M3 Authentication]
    M2 --> M4a[M4 phần đọc: loader, thông điệp]
    M3 --> M4b[M4 phần ghi: API quản trị]
    M4a --> M5a[M5 trang công khai]
    M4b --> M5b[M5 trang quản trị]
    M5a --> M6[M6 Testing]
    M5b --> M6
    M2 --> M7a[M7 tài nguyên, CD]
    M6 --> M7b[M7 ra mắt]
```

Phần công khai (M4a → M5a) và phần quản trị (M3 → M4b → M5b) làm song song được sau M2. T7.1–T7.2 làm sớm được ngay sau M2 để Reader nhập nội dung qua `workers.dev` (system-architecture.md mục 8) khi trang quản trị xong.

---

## 2. Global Constraints

Mọi task ngầm phải tuân thủ mục này.

- **Runtime:** code trong `src/` chạy trên workerd: không `fs`, không module native, không API chỉ có ở Node. Node.js ≥ 22 chỉ chạy công cụ build và test.
- **Dependency:** chỉ các thư viện ở system-architecture.md mục 3.1 cộng `node-html-parser` (dev, chỉ test) và `@playwright/test` (dev, chỉ khi D-02 được duyệt). Không thêm thư viện UI, CSS, nén ảnh, state management. Thêm bất kỳ thư viện nào khác là thay đổi lớn, phải hỏi.
- **Chỉ các file sau được import `cloudflare:workers`:** `src/server/db/client.ts`, `src/config/env.ts`, file route trong `src/pages/`. Mọi module khác nhận `db`, `cfg`, `ctx` qua tham số. Test `unit` (Node) không import hai file `client.ts`, `env.ts`.
- **Phân lớp:** route (`src/pages`) → service → repository (Drizzle). Route không chứa quy tắc nghiệp vụ, không gọi Drizzle. Service của module này chỉ gọi hàm đọc của module khác. Island Preact chỉ import từ `src/shared/`, **không bao giờ** từ `src/server/`.
- **Component công khai** trong `src/components/public/` chỉ nhận dữ liệu qua props; không đọc D1, không đọc env.
- **Chuỗi hiển thị:** mọi chuỗi cho người dùng cuối (cả nhãn quản trị và thông báo lỗi API) nằm trong `src/i18n/ui.vi.json`, `admin.vi.json`, `errors.vi.json`, gọi qua `t()`. Không viết cứng tiếng Việt trong component, route, service.
- **Nội dung do admin quản lý** (ảnh, mô tả, audio, giá, link) đọc từ D1/R2, không viết cứng trong template.
- **Đặt tên:** bảng và cột D1 snake_case tiếng Anh, đúng database-design.md; thuộc tính TypeScript camelCase; JSON của API snake_case.
- **Đọc trang công khai:** mỗi loader một `db.batch(...)`. Chỉ hiện bản ghi `is_active = 1`. Nội dung `NULL` thì ẩn cả phần đó, kể cả tiêu đề. Ngoại lệ: `scope_disclaimer` NULL hiện câu ranh giới mặc định trong i18n (F-G11); `/thong-diep-vu-tru` không có thông điệp thì hiện lá bài trống (EX-13, DS-133). Hướng dẫn có `option_reader_draws` NULL thì ẩn mục, không hiện "Đang cập nhật" (DS-134 bỏ).
- **Ghi dữ liệu:** mỗi thao tác ghi là đúng một `db.batch`, gồm dòng `audit_log` với bản đầy đủ trước và sau; xong thì `waitUntil(purgeSiteHtml)`. Mọi `PUT` (trừ `sort-order`) bắt buộc `expected_updated_at`, sai thì 409 `STALE_WRITE` và không ghi.
- **Phân quyền:** không chặn theo Reader (Q-A21). Ngoại lệ duy nhất: `PUT /api/admin/site-settings` và trang `/admin/settings` chỉ cho `owner`. F-AD13 (chặn theo Reader) là ĐX, **không làm**.
- **Nút đặt lịch:** nút "Đặt lịch" trên thẻ Reader và trang gói có `href` = `site_settings.booking_form_url`, mở tab mới, `rel="noopener"`, không tham số điền sẵn, không dòng phụ (DS-126 bỏ). Nút ở Trang chủ và Quy trình mang nhãn "Chọn Reader và đặt lịch" (DS-122), `href="/ve-chung-toi#reader"`.
- **Tình cảm:** không chủ đề nào được hiển thị hay lưu nếu `isRomanceTopic(name)` đúng (VAL-15, BR-01).
- **Website không đặt cookie, không thu dữ liệu Querent** (CON-13). localStorage chỉ giữ seed và thông điệp đã xem. Log không ghi body, cookie, JWT.
- **Ngày** luôn tính theo `Asia/Ho_Chi_Minh`. **Giá** hiển thị `99.000đ`. Ngày hiển thị dd/mm/yyyy.
- **Ngân sách trang công khai:** JS ≤ 20 KB, CSS ≤ 30 KB sau gzip mỗi trang (design-system.md mục 16.2).
- **Mobile trước:** CSS viết cho 360–430 px trước; vùng chạm ≥ 44 × 44 px; trang quản trị cũng ưu tiên điện thoại.
- **Không làm mục ĐX, Bỏ, Chưa làm, Khách tự làm** (mục 6.3). Ý tưởng mới ghi thành đề xuất, không triển khai.
- **Không import bằng path alias;** dùng đường dẫn tương đối (giữ như KH1).
- **Bí mật:** không commit `.env`, `.dev.vars`, token. Chỉ commit `.dev.vars.example`. Token Cloudflare cho CI nằm trong GitHub Secrets.

## 3. Quyết định cần chốt trước khi triển khai (M0)

Các điểm kỹ thuật mà tài liệu thiết kế còn để mở (page-specifications.md mục 5.3, component-library.md mục 12), cộng hai điểm phát sinh từ yêu cầu lập kế hoạch. Mỗi điểm có phương án đề xuất. **Duyệt kế hoạch = duyệt phương án đề xuất**, trừ điểm bạn chọn khác. T0.1 ghi các quyết định vào `docs/` trong cùng lần thay đổi.

| Mã | Điểm cần chốt | Phương án đề xuất | Chặn task | Tài liệu cần sửa |
|---|---|---|---|---|
| D-01 | Milestone "Authentication" yêu cầu Register, Login, Logout, Password recovery | Theo kiến trúc đã duyệt: **không** làm đăng ký tự phục vụ, mật khẩu hay khôi phục mật khẩu. Ánh xạ như mục 1.1 | M3 | Không sửa (đã đúng TD-11) |
| D-02 | E2E: kiến trúc ghi Playwright "sau MVP, không bắt buộc"; bạn yêu cầu E2E | Thêm devDependency `@playwright/test`, chạy E2E trên khung hình điện thoại ở local và CI (T6.2). Đây là dependency mới nên cần bạn duyệt rõ | T6.2 | system-architecture.md mục 3.1, 10; technical-decisions.md TD-21 |
| D-03 | `display_name`: CHECK D1 1–80, api-specification.md ghi 120 | 80 (khớp CHECK và bản mẫu) | T4.9 | api-specification.md mục 3.8, 6.3 |
| D-04 | Route quản trị chưa ghi trong kiến trúc: danh sách hướng dẫn, màn hình sửa từng khoá nội dung chung, tham số `[method]` | `/admin/guides`, `/admin/guides/[method]` với `tarot`, `ban-do-sao`, `kinh-dich` (ánh xạ sang `tarot`, `astrology`, `i_ching` của API), `/admin/content`, `/admin/content/[key]` | T5.13, T5.14 | system-architecture.md mục 4.4 |
| D-05 | Ngắt dòng trong Markdown | `markdown-it` với `breaks: true` (như KH1 Task 7) | T2.8 | system-architecture.md mục 7.3, technical-decisions.md TD-10 |
| D-06 | AudioPlayer: KH1 kiểm tra `controls`; thiết kế (CMP-48) dùng nút tự dựng | Nâng cấp dần: server render `<audio controls preload="none">` dùng được khi không có JS; script thay bằng nút tự dựng theo CMP-48. Test cả hai trạng thái | T5.1 | component-library.md CMP-48, mục 12; KH1 Task 11 |
| D-07 | Quy ước Markdown để render `process_steps`, `reader_choice_guidance`, dòng số lá trong `option_self_draw` | `process_steps`: danh sách có thứ tự → khối `.steps`. `reader_choice_guidance`: cả khối bọc trong `figure.intuition`. Dòng dạng `- {chủ đề}: N số` trong `option_self_draw` (Tarot) → `TopicCountList`; dòng không khớp hiện chữ thường | T4.4, T5.4 | component-library.md CMP-38, CMP-39, CMP-44 |
| D-08 | Thư viện media cần biết file đang dùng ở đâu; `GET /api/admin/media` chưa trả | Thêm `used_in: [{ entity_type, entity_id, label }]` vào mỗi item của `GET /api/admin/media` (tính bằng `findMediaUsages`) | T4.6, T5.16 | api-specification.md mục 6.9 |
| D-09 | Trang 500 khi D1 lỗi không đọc được `site_settings` | Ẩn link liên hệ (như bản mẫu); không đổi kiến trúc | T5.6 | Không |
| D-10 | Hộp "Chọn từ thư viện" của `MediaPicker` chưa thiết kế | Làm hộp đơn giản: danh sách từ `GET /api/admin/media?kind=`, `LoadMore`, bấm một file để chọn; dùng lại style `MediaLibrary` và `ConfirmDialog` | T5.9 | page-specifications.md mục 5.1 |
| D-11 | Ràng buộc `packages_active_complete` làm lúc ra mắt chỉ Tarot basic hiện | Giữ ràng buộc; gói nào có đủ mô tả mới bật. Không đổi mô hình dữ liệu | T4.10 | Không |
| D-12 | Slug gói nhóm 3: bản mẫu `giai-ma-su-menh`, KH1 `giai-ma-su-menh-linh-hon` | `giai-ma-su-menh-linh-hon` (KH1) | T2.3 | page-specifications.md mục 5.3 #2 |

Các điểm còn mở **không** chặn kế hoạch (giữ nguyên theo tài liệu): `isRomanceTopic` so khớp chuỗi con theo api-specification.md mục 6.5 (so theo ranh giới từ là ĐX, #22); thông điệp vũ trụ cần JavaScript (#26, phụ thuộc Q-A22); nhãn link quay lại trong quản trị lấy theo bản mẫu từng trang (#27).

Câu hỏi còn mở với khách **không chặn code**, vì đã tham số hoá: Q-A22 (biến `BLESSING_MODE`), Q-A01, Q-A11 (nội dung), Q-M01, Q-M02, Q-C04, Q-A19 (nội dung gói, hướng dẫn), Q-M24 / F-AD08 (giữ trần 20 MB của TD-14 tới khi khách chốt), Q-A23 (hàm `can()`). **Chặn ra mắt:** Q-M23 (tài khoản Cloudflare, nameserver) chặn T7.1, T7.4; nội dung thật (Q-M06, TR-15) chặn T7.5.

## 4. Review Focus

Năm tình huống tài liệu ngụ ý nhưng dễ bị bỏ sót, xếp theo khả năng gây lỗi cho người dùng. Test cho mỗi tình huống nằm ở task sở hữu code.

1. **Hai người (hoặc hai tab) cùng sửa một bản ghi:** người lưu sau nhận 409 `STALE_WRITE`, không ghi đè; form giữ phần đã sửa ở ô chỉ đọc và khoá Lưu tới khi "Tải lại bản mới nhất" (DS-137). Test ở T2.5 (`assertFresh`), T4.9 (API), T5.8 (`EntityForm`), T6.2 (E2E hai context).
2. **File upload "giả":** HEIC đổi đuôi thành `.jpg`, SVG, file 0 byte, file > 20 MB, ảnh gửi với `kind=audio`: bị từ chối đúng mã 415 `UNSUPPORTED_FILE_TYPE` / 413 `FILE_TOO_LARGE` / 400, không có gì ghi vào R2 hay D1. Test ở T4.6.
3. **Nội dung còn trống lúc ra mắt (Q-M06, TR-15):** Reader chưa đủ hồ sơ, gói chưa có mô tả, khoá `site_content` NULL, hướng dẫn chưa viết: trang ẩn cả phần (kể cả tiêu đề), không in "null", không vỡ bố cục; ranh giới tình cảm vẫn hiện. Test ở T4.2–T4.4, T5.2–T5.4.
4. **Trình duyệt trong Zalo, Facebook chặn localStorage:** khối thông điệp vẫn hiện, vẫn cùng một thông điệp trong ngày (chế độ không seed), không lỗi JS. Test ở T5.5, kiểm tra tay ở T6.3.
5. **Ranh giới ngày theo giờ Việt Nam:** 16:59:59Z và 17:00:00Z là hai ngày VN khác nhau; 00:30 giờ VN vẫn là "hôm nay" dù UTC còn hôm qua; `max-age` của `/api/blessing/today` hết đúng lúc 0 giờ VN. Test ở T2.2 (`vnDateString`, `secondsUntilVnMidnight`), T4.1.

## 5. Cấu trúc file

Bổ sung cho cấu trúc ở KH1 mục "Cấu trúc file" (phần công khai giữ nguyên). Chỉ liệt kê thư mục và file mới hoặc khác.

```
.dev.vars.example                    # DEV_ADMIN_EMAIL, không có giá trị thật
playwright.config.ts                 # chỉ khi D-02 được duyệt
seed/admin-user.mjs                  # CLI cấp/thu quyền quản trị (T3.4)
seed/admin-user-sql.mjs              # hàm thuần sinh SQL, có unit test
scripts/check-budgets.mjs            # đo JS/CSS sau gzip trên dist/ (T6.3)
.github/workflows/ci.yml             # T1.1; T7.2 thêm job deploy
.github/workflows/backup.yml         # T7.3
docs/operations/runbook.md           # T7.5: cấp quyền, khôi phục, đổi link form, chuyển tên miền
docs/operations/admin-guide.md       # T7.5: hướng dẫn Reader dùng trang quản trị
src/
  config/config.ts                   # thêm ACCESS_TEAM_DOMAIN, ACCESS_AUD, DEV_ADMIN_EMAIL
  i18n/admin.vi.json                 # chuỗi trang quản trị
  shared/
    limits.ts                        # giới hạn độ dài (api-specification.md mục 3.8)
    slug.ts                          # suggestSlug()
    readiness.ts                     # readerMissingFields(), packageMissingFields()
    api-types.ts                     # ErrorCode, ApiErrorBody, kiểu record trả về của API
    schemas/                         # zod schema ghi, dùng chung cho Worker và island
      reader.ts, package.ts, catalog.ts, topic.ts, guide.ts,
      site-content.ts, site-settings.ts, blessing.ts, sort-order.ts
  server/
    lib/errors.ts                    # ApiError, errorResponse(), fromZodError()
    lib/http.ts                      # readJson(), json(), noContent(), parsePaging()
    lib/write.ts                     # commitWrite(), assertFresh(), nowIso()
    lib/cache.ts                     # purgeSiteHtml()
    lib/origin.ts                    # assertSameOrigin()
    modules/
      auth/jwt.ts, auth/repository.ts, auth/authenticate.ts, auth/can.ts
      audit/repository.ts, audit/service.ts
      media/file-type.ts, media/repository.ts, media/service.ts
      catalog/, topics/, readers/, packages/, guides/, site-content/,
      settings/, blessings/          # repository.ts, service.ts
      sort-order/service.ts
    pages/                           # loader trang công khai (KH1): about, packages, home, process, guides
    api/                             # handler công khai (KH1): blessing-today, health
    admin/                           # loader cho trang quản trị (đọc, phía server)
  components/
    admin/                           # island .tsx và component .astro của quản trị
      lib/api.ts                     # adminFetch()
      lib/use-entity-form.ts         # hook trạng thái form
  layouts/AdminLayout.astro
  styles/admin.css
  pages/
    admin/index.astro, readers/{index,new,[id]}.astro, packages/{index,new,[id]}.astro,
          catalog.astro, topics.astro, guides/{index,[method]}.astro,
          content/{index,[key]}.astro, blessings.astro, media.astro,
          settings.astro, history.astro, [...rest].astro
    api/admin/me.ts, readers/{index,[id]}.ts, packages/{index,[id]}.ts,
              lineages/…, tools/…, categories/…, topics/…, sort-order/[collection].ts,
              draw-guides/[method].ts, site-content/[key].ts, site-settings.ts,
              blessings/{index,[id]}.ts, media/{index,[id]}.ts
tests/
  unit/…                             # Node: hàm thuần, component Astro, island Preact
  workers/…                          # workerd + D1/R2 local: service, endpoint
  e2e/…                              # Playwright (D-02)
```

---

## 6. Milestone và task

### M0 · Chốt quyết định còn mở

#### T0.1 · Ghi quyết định vào tài liệu và nối KH1 với kế hoạch tổng

- **Mục tiêu:** tài liệu kiến trúc, thiết kế và KH1 khớp với các quyết định D-01 đến D-12, để người thực hiện không gặp hai nguồn mâu thuẫn.
- **Phụ thuộc:** kế hoạch này được duyệt.
- **File:** Sửa `docs/architecture/system-architecture.md` (mục 3.1, 4.4, 7.3, 10), `docs/architecture/api-specification.md` (mục 3.8, 6.3, 6.9), `docs/architecture/technical-decisions.md` (TD-10, TD-21), `docs/design/component-library.md` (mục 10, 12), `docs/design/page-specifications.md` (mục 5.1, 5.3), `docs/superpowers/plans/2026-11-30-public-site-foundation.md` (đầu file: ghi chú "kế hoạch tổng là docs/implementation/implementation-plan.md"; sửa test AudioPlayer theo D-06), `CLAUDE.md` (mục "Tình trạng dự án": đã có kế hoạch triển khai; thêm tiền tố mã `T` và `D-`).
- **Các bước:**
  1. Với mỗi quyết định D-xx được duyệt, sửa đúng các tài liệu ở cột "Tài liệu cần sửa" (mục 3); ghi nguồn "theo quyết định của người bảo trì kỹ thuật (ngày duyệt)".
  2. Chuyển các dòng tương ứng ở page-specifications.md mục 5.3 và component-library.md mục 12 từ "Còn mở" sang "Đã xử lý".
  3. Sửa KH1: ghi chú đầu file; Task 11 test AudioPlayer theo D-06; Task 4 slug theo D-12.
  4. Cập nhật CLAUDE.md.
- **Test cases:** không có test tự động (chỉ sửa tài liệu).
- **Acceptance criteria:**
  - [ ] `grep -rn "120 ký tự" docs/architecture/api-specification.md` không còn áp cho `display_name`.
  - [ ] system-architecture.md mục 4.4 liệt kê `/admin/guides`, `/admin/guides/[method]`, `/admin/content/[key]`.
  - [ ] Không còn dòng "Còn mở" nào ở page-specifications.md mục 5.3 cho #2, #3, #11, #12, #16, #19, #23, #28, #30.
  - [ ] Một commit `docs:`.
- **Yêu cầu:** CLAUDE.md "Cập nhật tài liệu"; mục 3 của kế hoạch.

### M1 · Project Foundation

#### T1.1 · Khởi tạo dự án, công cụ, cấu trúc thư mục và CI

- **Mục tiêu:** repo chạy được `dev`, `build`, `check`, `lint`, `format`, hai bộ test (unit trong Node, workers trong workerd có D1), CI chạy trên mọi pull request.
- **Phụ thuộc:** T0.1.
- **Chi tiết:** KH1 Task 1 (giữ nguyên lệnh cài, cấu hình, smoke test). Khác: thêm `@astrojs/preact`, `preact`, `jose` vào lệnh cài; thêm `@astrojs/preact` vào `astro.config.mjs` (chỉ dùng cho `src/components/admin/**`); tạo sẵn các thư mục ở mục 5 bằng `.gitkeep` khi chưa có file.
- **File:** như KH1 Task 1, cộng `.dev.vars.example`.
- **Interface:** script npm `dev`, `build`, `check`, `lint`, `format`, `format:check`, `test`, `test:unit`, `test:workers`, `db:generate`, `db:migrate:local`, `cf-typegen`; binding `DB` (D1 `tmt-content`), `MEDIA` (R2 `tmt-media`); `renderComponent(component, props)` trong `tests/unit/helpers/render.ts`.
- **Các bước:** theo KH1 Task 1 Step 1–7; thêm bước cài Preact và kiểm tra một island tối giản (`tests/unit/fixtures/Counter.tsx`) render được trong test unit.
- **Test cases:**
  - `render được component Astro trong Node` (KH1).
  - `truy vấn được D1 trong workerd`: `select 1 as x` → `{ x: 1 }` (KH1).
  - `render được island Preact trong Node`: render `Counter` với `start=2` → chữ "2".
- **Acceptance criteria:**
  - [ ] `npm run cf-typegen && npm test && npm run check && npm run lint && npm run format:check && npm run build` xanh, build ra `dist/`.
  - [ ] CI chạy các bước trên ở pull request.
  - [ ] CLAUDE.md có bảng lệnh và cách chạy một test đơn lẻ.
  - [ ] `.gitignore` chặn `.dev.vars`, `.env*` (trừ `.dev.vars.example`).
- **Yêu cầu:** TD-03, TD-04, TD-05, TD-21, TD-22 (phần PR), TD-25, CLAUDE.md "Lệnh build".

#### T1.2 · Cấu hình kỹ thuật và môi trường

- **Mục tiêu:** một hàm thuần đọc và kiểm tra mọi biến môi trường; thiếu hoặc sai thì báo lỗi rõ khi khởi động, không âm thầm chạy sai.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 6 (phần `config.ts`, `env.ts`). Khác: thêm biến Access và dev.
- **File:** Tạo `src/config/config.ts`, `src/config/env.ts`, `tests/unit/config.test.ts`. Sửa `wrangler.jsonc` (vars), `.dev.vars.example`.
- **Interface:**
  - `type AppConfig = { siteName: string; mediaBaseUrl: string; blessingMode: 'per_visitor' | 'global'; accessTeamDomain: string | null; accessAud: string | null; devAdminEmail: string | null }`
  - `parseConfig(env: Record<string, unknown>, opts: { isDev: boolean }): AppConfig` — `devAdminEmail` luôn `null` khi `isDev = false`; `accessTeamDomain`, `accessAud` bắt buộc khi `isDev = false`.
  - `mediaUrl(cfg: AppConfig, r2Key: string): string`
  - `getConfig(): AppConfig` trong `env.ts` (đọc `cloudflare:workers`, `isDev = import.meta.env.DEV`, nhớ kết quả).
- **Các bước:** viết test → cài `parseConfig` bằng zod → `mediaUrl` nối không trùng dấu `/` → `getConfig` → thêm vars vào `wrangler.jsonc` (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` để giá trị giả, T7.1 thay) → `.dev.vars.example` có `DEV_ADMIN_EMAIL=`.
- **Test cases:**
  - Đủ biến hợp lệ → trả `AppConfig` đúng giá trị.
  - `BLESSING_MODE` thiếu → `per_visitor`; `BLESSING_MODE=random` → lỗi nêu tên biến.
  - `MEDIA_BASE_URL` không phải `https://` → lỗi.
  - `isDev=false`, có `DEV_ADMIN_EMAIL` → `devAdminEmail === null`.
  - `isDev=false`, thiếu `ACCESS_AUD` → lỗi; `isDev=true`, thiếu → `null`.
  - `mediaUrl` với base có và không có `/` cuối → cùng `https://media.example/images/a.webp`.
- **Acceptance criteria:**
  - [ ] Mọi test trên xanh.
  - [ ] Không file nào ngoài `env.ts` đọc biến môi trường trực tiếp.
- **Yêu cầu:** TD-17, system-architecture.md mục 7.1, 8; CLAUDE.md "Bảo mật".

#### T1.3 · Khung i18n

- **Mục tiêu:** mọi chuỗi giao diện gọi qua `t()` có kiểm tra khoá lúc biên dịch; cấu trúc sẵn cho tiếng Anh ở Giai đoạn 2.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 11 (phần `t.ts`, `ui.vi.json`) — tách sớm ra đây vì M3, M4 cần `errors.vi.json`, `admin.vi.json`.
- **File:** Tạo `src/i18n/t.ts`, `src/i18n/ui.vi.json`, `src/i18n/admin.vi.json`, `src/i18n/errors.vi.json`, `src/i18n/routes.ts`, `tests/unit/i18n.test.ts`.
- **Interface:**
  - `t(key: UiKey, params?: Record<string, string | number>): string`, `ta(key: AdminKey, params?)`, `te(code: ErrorCode | FieldErrorCode): string`.
  - `routes.ts`: `type Locale = 'vi' | 'en'`; `ROUTES: Record<RouteName, Record<Locale, string>>`; `localizedPath(name: RouteName, locale: Locale): string`. Giai đoạn 1 chỉ dùng `vi`.
- **Các bước:** test → `t()` thay `{tên}` bằng tham số, thiếu tham số thì giữ nguyên chỗ trống và cảnh báo trong dev → `errors.vi.json` có đủ mã ở api-specification.md mục 7 và mã `fields[].code`.
- **Test cases:**
  - `t('booking.cta')` → "Đặt lịch".
  - `t('reader.thumbAlt', { name: 'Mèo' })` → "Ảnh đại diện của Mèo".
  - Mỗi mã lỗi trong `ErrorCode` có câu trong `errors.vi.json` (test lặp qua danh sách mã).
  - `localizedPath('about', 'vi')` → `/ve-chung-toi`.
- **Acceptance criteria:**
  - [ ] Gọi `t('khoa-khong-co')` làm `npm run check` báo lỗi kiểu.
  - [ ] Test xanh.
- **Yêu cầu:** NFR-06, TR-17, VAL-19, CLAUDE.md "i18n", system-architecture.md mục 7.2.

#### T1.4 · Nền tảng giao diện: token, font, CSS gốc

- **Mục tiêu:** một file token dùng chung cho trang công khai và quản trị; hai họ font tự host; CSS gốc.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 11 (phần `tokens.css`, `global.css`, font) và design-system.md mục 16.1.
- **File:** Tạo `src/styles/tokens.css` (khối `:root` của `docs/design/prototype/assets/public.css`, thêm `--fs-56`, nhóm token riêng của quản trị có chú thích), `src/styles/global.css` (reset, `body`, focus, `.sr-only`, `[hidden]`), `src/assets/fonts/*.woff2`, `src/assets/fonts/OFL.txt`.
- **Các bước:** chép token → đổi hex trong symbol `art-*` sang `currentColor`/token (DS-16) → tải Fraunces và Be Vietnam Pro, chỉ tập Latin + Vietnamese, chỉ độ đậm đang dùng (DS-20..DS-22) → khai báo `@font-face` với `font-display: swap`.
- **Test cases:**
  - `tests/unit/tokens.test.ts`: đọc `tokens.css`, mọi biến màu chữ nội dung là đen theo design-system.md mục 4.1 (CON-15); có `--fs-56`.
- **Acceptance criteria:**
  - [ ] Chỉ có một file token trong repo.
  - [ ] Tổng dung lượng font tải mỗi trang được ghi vào mô tả commit (đo bằng `ls -l` trên `dist/`), để T6.3 so ngân sách.
- **Yêu cầu:** F-G02, CON-04, CON-15, NFR-05 (font đủ dấu), TD-06, DS-16, DS-20..DS-22.

### M2 · Backend Foundation

#### T2.1 · Schema D1 và migration đầu

- **Mục tiêu:** đủ 18 bảng của database-design.md mục 4 với mọi `CHECK`, khoá ngoại, index; migration `0000` sinh bằng drizzle-kit.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 2. **Khác:** thêm bảng `admin_users` (mục 5.16, có index `uq_admin_users_reader`) và `audit_log` (mục 5.17, hai index); `readers.display_name` CHECK 1–80.
- **File:** Tạo `src/shared/enums.ts`, `src/server/db/schema.ts`, `src/server/db/client.ts`, `migrations/0000_*.sql`, `tests/workers/schema.test.ts`.
- **Interface:** bảng Drizzle `lineages`, `tools`, `toolPhotos`, `readers`, `readerTools`, `readerDeckPhotos`, `categories`, `packages`, `offerings`, `topics`, `drawGuides`, `drawGuideInfographics`, `blessings`, `siteContent`, `siteSettings`, `media`, `adminUsers`, `auditLog`; `type Database = DrizzleD1Database<typeof schema>`; `getDb(): Database` trong `client.ts`.
- **Các bước:** theo KH1 Task 2; `CHECK` dùng hàm JSON mà Drizzle không sinh được thì viết tay vào file migration (database-design.md mục 11).
- **Test cases** (thêm vào test của KH1):
  - Chèn `readers` có `is_active=1` mà thiếu `short_bio` → lỗi `readers_active_complete`.
  - Chèn `packages` với `turnaround_days_min=5, max=3` → lỗi `packages_turnaround`.
  - Chèn `site_settings` với `id=2` → lỗi; `booking_form_url='http://x'` → lỗi.
  - Chèn `admin_users` hai dòng cùng `reader_id` → lỗi unique; email `MEO@X.VN` và `meo@x.vn` → lỗi unique (NOCASE).
  - Chèn `audit_log` với `entity_type='foo'` → lỗi; `before_json='{'` → lỗi.
  - Xoá `media` đang là `thumbnail_id` của Reader → lỗi khoá ngoại.
  - Xoá Reader → `reader_tools`, `reader_deck_photos`, `offerings` của Reader bị xoá theo; `admin_users.reader_id` về NULL.
- **Acceptance criteria:**
  - [ ] `npm run db:migrate:local` áp dụng sạch trên D1 trống.
  - [ ] Mọi ràng buộc ở database-design.md mục 5 có ít nhất một test.
- **Yêu cầu:** database-design.md mục 2–7, 11; TD-07, TD-08, TD-09; VAL-13 (phần DB), VAL-14, VAL-19, VAL-20, VAL-21, VAL-22, VAL-23 (phần DB).

#### T2.2 · Hàm thuần và hằng số dùng chung

- **Mục tiêu:** các hàm thuần mà cả Worker và island cần, có test đầy đủ.
- **Phụ thuộc:** T2.1.
- **Chi tiết:** KH1 Task 3 (`localized`, `format`, `topics`, `dates`, `routes`). **Thêm:** `limits.ts`, `slug.ts`.
- **File:** Tạo `src/shared/localized.ts`, `format.ts`, `topics.ts`, `dates.ts`, `routes.ts`, `limits.ts`, `slug.ts` và test tương ứng trong `tests/unit/`.
- **Interface (thêm so với KH1):**
  - `LIMITS = { displayName: 80, name: 120, shortText: 600, listItem: 120, listItems: 20, markdown: 20000, blessing: 1000, photos: 20, jsonBodyBytes: 262144, uploadBytes: 20971520 } as const`
  - `suggestSlug(name: string): string` — dùng `normalizeVi`, thay khoảng trắng và ký tự lạ bằng `-`, gộp `-`, cắt 64 ký tự.
- **Test cases (thêm so với KH1):**
  - `isRomanceTopic`: "Tình cảm", "tình yêu", "Người yêu", "hẹn hò", "Love", "tinh cam" (không dấu), "HẸN HÒ" → `true`; "Gia đình", "Các mối quan hệ", "Công việc" → `false`.
  - `vnDateString(new Date('2026-12-01T16:59:59Z'))` → `2026-12-01`; `...T17:00:00Z` → `2026-12-02`.
  - `secondsUntilVnMidnight(new Date('2026-12-01T16:59:00Z'))` → `60`.
  - `formatVnd(99000)` → `99.000đ`; `formatVnd(1500000)` → `1.500.000đ`.
  - `suggestSlug('Lan Uyên')` → `lan-uyen`; `suggestSlug('Đạo  Trương Quả Lão!')` → `dao-truong-qua-lao`; chuỗi 100 ký tự → dài 64.
- **Acceptance criteria:** [ ] test xanh; [ ] không file nào trong `src/shared/` import từ `src/server/`.
- **Yêu cầu:** VAL-15, BR-01 (test bắt buộc 4, phần 1), NFR-05, Q-A22 (ngày VN), api-specification.md mục 3.8, TR-10.

#### T2.3 · Dữ liệu khởi tạo

- **Mục tiêu:** migration `0001` tạo nội dung khởi tạo theo data-model.md mục 7 để website chạy được ngay với dữ liệu thật đã có.
- **Phụ thuộc:** T2.1, T2.2.
- **Chi tiết:** KH1 Task 4 (danh sách id, câu nguyên văn, tagline theo DS-123). Slug gói nhóm 3 theo D-12.
- **File:** Tạo `migrations/0001_initial_content.sql`, `tests/workers/seed.test.ts`.
- **Test cases** (KH1 Task 4, nhấn mạnh):
  - Không chủ đề seed nào có `isRomanceTopic(name.vi) = true` (test bắt buộc 4, phần 4).
  - Bước 1 của `process_steps` chứa đúng "Chọn gói trải nghiệm, reader và điền form đăng ký." và không chứa "trên website" (BR-17).
  - Offering đúng Q-M03: `ban-do-sao-co-ban` chỉ có `lan-uyen`; bốn gói còn lại có đủ `meo`, `lan-uyen`, `jane`.
  - Không có chuỗi "Hiền Minh", "Minh Thư" trong mọi bảng (Q-C01, Q-C02).
  - Mọi Reader và gói seed có `is_active = 0`; có đúng 1 dòng `site_settings`, 3 dòng `draw_guides`, 10 khoá `site_content`.
- **Acceptance criteria:** [ ] test xanh; [ ] `npm run dev` mở `/` không lỗi (trang tạm).
- **Yêu cầu:** data-model.md mục 7, BR-02, BR-17, F-P01, F-P02, Q-M03, Q-C01, Q-C02, CON-14.

#### T2.4 · Hạ tầng API: lỗi, đọc body, request id, log

- **Mục tiêu:** mọi endpoint trả lỗi cùng một dạng (api-specification.md mục 3.4), đọc body có giới hạn, có `X-Request-Id`, log JSON một dòng không lộ dữ liệu nhạy cảm.
- **Phụ thuộc:** T1.3, T2.1.
- **Chi tiết:** KH1 Task 6 (`errors.ts`) và Task 16 (`logger.ts`). Khác: thêm đọc body và phân trang.
- **File:** Tạo/sửa `src/server/lib/errors.ts`, `src/server/lib/http.ts`, `src/server/lib/logger.ts`, `src/shared/api-types.ts`, `tests/unit/errors.test.ts`, `tests/unit/http.test.ts`.
- **Interface:**
  - `class ApiError extends Error { status: number; code: ErrorCode; fields?: FieldError[]; detail?: string }`
  - `errorResponse(err: unknown, requestId: string): Response` — lỗi không phải `ApiError` → 500 `INTERNAL_ERROR`, không lộ `message`.
  - `fromZodError(error: ZodError): ApiError` — `path` dạng chấm (`short_bio.vi`), `code` thuộc tập `fields[].code` của mục 7.
  - `readJson<T>(request: Request, schema: ZodType<T>): Promise<T>` — `Content-Type` khác JSON → 415 `UNSUPPORTED_MEDIA_TYPE`; > 256 KB → 413 `PAYLOAD_TOO_LARGE`; JSON hỏng → 400 `INVALID_JSON`; sai schema → 400 `VALIDATION_FAILED`.
  - `json(data: unknown, status?: number): Response` (đặt `no-store`), `noContent(): Response`.
  - `parsePaging(url: URL): { page: number; pageSize: number }` (mặc định 1 và 30, tối đa 100).
  - `log(level, msg, fields?)` (KH1).
- **Test cases:**
  - `errorResponse(new Error('SELECT * FROM secret'))` → 500, body không chứa "SELECT".
  - `readJson` với `text/plain` → 415; body 300 KB → 413; `{` → 400 `INVALID_JSON`; thiếu `display_name` → 400, `fields[0].path === 'display_name'`, `code === 'required'`.
  - Chuỗi dài quá giới hạn → `code === 'too_long'`.
  - `parsePaging('?page=0&page_size=500')` → `{ page: 1, pageSize: 100 }`.
  - `log` bỏ các khoá `authorization`, `cookie`, `cf-access-jwt-assertion`, `body` nếu có trong `fields`.
- **Acceptance criteria:** [ ] test xanh; [ ] `message` của lỗi lấy từ `errors.vi.json`.
- **Yêu cầu:** api-specification.md mục 3.1, 3.4, 3.5, 7; system-architecture.md mục 9.4; NFR-10; TD-24.

#### T2.5 · Hạ tầng ghi: batch, nhật ký, kiểm tra đụng độ, xoá cache

- **Mục tiêu:** một cách ghi duy nhất cho mọi service: một batch D1 gồm lệnh nghiệp vụ và dòng `audit_log`, rồi xoá cache tag `site-html` qua `waitUntil`.
- **Phụ thuộc:** T2.1, T2.4.
- **File:** Tạo `src/server/lib/write.ts`, `src/server/lib/cache.ts`, `src/server/modules/audit/repository.ts`, `tests/workers/write.test.ts`, `tests/unit/cache.test.ts`.
- **Interface:**
  - `type AdminContext = { db: Database; user: AdminUser; now: () => Date; waitUntil: (p: Promise<unknown>) => void; purge: PurgeFn }` (`AdminUser` định nghĩa ở T3.2; T2.5 dùng kiểu tối thiểu `{ email: string }` rồi T3.2 mở rộng).
  - `type AuditEntry = { action: 'create' | 'update' | 'delete'; entityType: EntityType; entityId: string; before: unknown | null; after: unknown | null }`
  - `commitWrite(ctx: AdminContext, statements: BatchItem[], audit: AuditEntry | AuditEntry[]): Promise<void>`
  - `assertFresh(currentUpdatedAt: string, expected: string): void` — khác thì ném `ApiError(409, 'STALE_WRITE')`.
  - `nowIso(d: Date): string` (ISO 8601 UTC có mili giây).
  - `type PurgeFn = (tags: string[]) => Promise<void>`; `purgeSiteHtml(purge: PurgeFn, opts?: { retries?: number; delayMs?: number }): Promise<void>` — lỗi do giới hạn tần suất thì thử lại (mặc định 3 lần, cách 20 giây), hết lượt thì `log('warn')`, không ném lỗi.
- **Các bước:** test → `commitWrite` nối `INSERT audit_log` vào cuối `statements` rồi `db.batch` → sau khi batch thành công mới gọi `ctx.waitUntil(purgeSiteHtml(ctx.purge))` → route lấy `purge` từ `ExecutionContext` theo cách adapter Astro 6 cung cấp (`ctx.cache.purge({ tags })`, TD-15); không có thì dùng hàm rỗng và log một lần (AR-03).
- **Test cases:**
  - Batch có một lệnh lỗi (vi phạm CHECK) → không có dòng nào được ghi, kể cả `audit_log`; `purge` không được gọi.
  - Batch thành công → đúng một dòng `audit_log` với `actor_email`, `before_json`, `after_json` là JSON hợp lệ; `purge` được gọi với `['site-html']`.
  - `assertFresh('2026-12-02T01:00:00.000Z', '2026-12-02T00:59:59.000Z')` → 409 `STALE_WRITE`.
  - `purgeSiteHtml` với `purge` lỗi 2 lần rồi thành công → gọi 3 lần, không ném lỗi; lỗi mãi → log `warn` (giả lập timer).
- **Acceptance criteria:** [ ] test xanh; [ ] không service nào gọi `db.batch` trực tiếp (kiểm bằng `grep` trong AC của các task M4).
- **Yêu cầu:** system-architecture.md mục 5.3; database-design.md mục 9; TD-15, TD-24; TR-18; NFR-07 (sửa xong hiện ngay).

#### T2.6 · Middleware chung: header bảo mật, header cache, log request

- **Mục tiêu:** mọi response có header bảo mật và header cache đúng loại đường dẫn; mọi request được log một dòng.
- **Phụ thuộc:** T1.2, T2.4.
- **Chi tiết:** KH1 Task 16 (`cachePolicy`, `securityHeaders`, `middleware.ts`). **Khác:** phần xác thực admin thêm ở T3.2; trang lỗi công khai làm ở T5.6.
- **File:** Tạo `src/server/lib/http-headers.ts`, `src/middleware.ts`, `tests/unit/http-headers.test.ts`.
- **Interface:** `cachePolicy(pathname: string, status: number)`, `securityHeaders(opts: { mediaOrigin: string; isAdmin: boolean }): Record<string, string>` (KH1, thêm `isAdmin` để đặt `X-Frame-Options: DENY`).
- **Test cases** (KH1 Task 16, thêm):
  - `/admin/readers` và `/api/admin/me` → `Cache-Control: no-store`, không có `Cache-Tag`.
  - `/` status 200 → `public, max-age=0, s-maxage=86400` và `Cache-Tag: site-html`; status 404 → không cache lâu.
  - CSP: `script-src 'self'`; `frame-src` chỉ `https://www.youtube-nocookie.com` và `https://www.facebook.com`; `img-src`, `media-src` gồm `'self'` và `mediaOrigin`.
  - `isAdmin=true` → có `X-Frame-Options: DENY`.
  - Mọi response có `X-Request-Id` (lấy từ `cf-ray`, thiếu thì UUID).
- **Acceptance criteria:** [ ] test xanh; [ ] `curl -I http://localhost:4321/` thấy đủ header ở mục 9.1 system-architecture.md.
- **Yêu cầu:** system-architecture.md mục 9.1, 9.4; api-specification.md mục 3.7; TD-15; CON-03 (CSP có chỗ nới cho chatbot sau này, ghi chú trong code).

#### T2.7 · Đọc cài đặt chung

- **Mục tiêu:** một hàm duy nhất cung cấp link Google Form chung, fanpage, Messenger, email cho mọi trang và component.
- **Phụ thuộc:** T2.1, T2.3.
- **Chi tiết:** KH1 Task 6 (`settings/repository.ts`, `tests/workers/fixtures.ts`).
- **File:** Tạo `src/server/modules/settings/repository.ts`, `tests/workers/settings.test.ts`, `tests/workers/fixtures.ts`.
- **Interface:** `type SiteSettings = { bookingFormUrl: string; fanpageUrl: string | null; messengerUrl: string | null; contactEmail: string | null; updatedAt: string }`; `siteSettingsQuery(db)` (trả câu lệnh để loader gộp vào batch) và `getSiteSettings(db): Promise<SiteSettings>`; fixture `setBookingFormUrl(url: string)`.
- **Test cases:** đọc dòng seed → đúng giá trị; `setBookingFormUrl('https://forms.gle/test')` rồi đọc → giá trị mới.
- **Acceptance criteria:** [ ] test xanh; [ ] không chỗ nào khác đọc bảng `site_settings` (kiểm bằng `grep`).
- **Yêu cầu:** VAL-23, INT-03, F-AD10, TD-17, system-architecture.md mục 5.6.

#### T2.8 · Render Markdown và nhúng video

- **Mục tiêu:** một hàm thuần chuyển Markdown thành HTML an toàn, dùng chung cho Worker và tab "Xem trước" của trang quản trị.
- **Phụ thuộc:** T2.2, D-05.
- **Chi tiết:** KH1 Task 7.
- **File:** Tạo `src/shared/markdown.ts`, `tests/unit/markdown.test.ts`.
- **Interface:** `renderMarkdown(source: string | null, opts?: { videoMode?: 'embed' | 'placeholder' }): string | null` — `placeholder` cho tab Xem trước (không tải trình phát).
- **Test cases** (KH1 Task 7, nhấn mạnh):
  - `<script>alert(1)</script>` → bị escape, không có thẻ `script`.
  - `[x](javascript:alert(1))` → không sinh `href="javascript:`.
  - Một dòng chỉ có `https://youtu.be/abc` → khung video dùng `youtube-nocookie.com`, chưa có `iframe` tới khi bấm; `videoMode: 'placeholder'` → chỉ khung chờ.
  - Link YouTube nằm giữa câu → giữ là link thường.
  - Hai dòng liền nhau → có `<br>` (D-05).
  - `null` hoặc chỉ khoảng trắng → `null`.
- **Acceptance criteria:** [ ] test xanh; [ ] `markdown-it` cấu hình `html: false`, `breaks: true`.
- **Yêu cầu:** TD-10, TD-26, F-G07, INT-09, system-architecture.md mục 7.3, 9.1 (XSS).

### M3 · Authentication và Authorization

Không có đăng ký tự phục vụ, mật khẩu hay khôi phục mật khẩu (D-01). Access chặn ở edge; Worker vẫn tự xác minh mọi request admin (hai lớp, system-architecture.md mục 5.2).

#### T3.1 · Xác minh JWT của Cloudflare Access

- **Mục tiêu:** hàm thuần xác minh header `Cf-Access-Jwt-Assertion`: chữ ký RS256 theo JWKS, `aud`, `iss`, `exp`; trả email.
- **Phụ thuộc:** T1.2, T2.4.
- **File:** Tạo `src/server/modules/auth/jwt.ts`, `tests/unit/access-jwt.test.ts`.
- **Interface:**
  - `verifyAccessJwt(token: string | null, opts: { teamDomain: string; aud: string; jwks: JWTVerifyGetKey; now?: Date }): Promise<{ email: string }>` — mọi lỗi ném `ApiError(401, 'UNAUTHENTICATED')`.
  - `accessJwks(teamDomain: string): JWTVerifyGetKey` — `createRemoteJWKSet` của `jose` tới `<teamDomain>/cdn-cgi/access/certs`, nhớ trong bộ nhớ isolate.
- **Các bước:** test với cặp khoá RSA sinh trong test (`jose.generateKeyPair`) và `createLocalJWKSet` → cài `verifyAccessJwt` bằng `jwtVerify` (`algorithms: ['RS256']`, `audience`, `issuer = teamDomain`) → lấy claim `email`, thiếu thì 401.
- **Test cases:**
  - Token hợp lệ → `{ email: 'meo@example.com' }`.
  - `null`, chuỗi rác, chữ ký bằng khoá khác, `aud` khác, `iss` khác, `exp` đã qua, `alg: none`, thiếu claim `email` → đều 401 `UNAUTHENTICATED`.
- **Acceptance criteria:** [ ] test xanh; [ ] không log token.
- **Yêu cầu:** F-AD01, NFR-09, TD-11, api-specification.md mục 2.1.

#### T3.2 · Middleware xác thực quản trị và tra người dùng

- **Mục tiêu:** mọi request tới `/admin*` và `/api/admin/*` có người dùng hợp lệ trong `Astro.locals.user`, hoặc bị chặn 401/403 đúng dạng; môi trường dev bỏ qua Access bằng `DEV_ADMIN_EMAIL`.
- **Phụ thuộc:** T2.6, T3.1.
- **File:** Tạo `src/server/modules/auth/repository.ts`, `src/server/modules/auth/authenticate.ts`, `tests/workers/authenticate.test.ts`. Sửa `src/middleware.ts`, `src/env.d.ts` (kiểu `App.Locals`).
- **Interface:**
  - `type AdminUser = { id: number; email: string; displayName: string; role: 'owner' | 'reader'; readerId: string | null }`
  - `findActiveAdminByEmail(db: Database, email: string): Promise<AdminUser | null>` (không phân biệt hoa thường, `is_active = 1`).
  - `authenticateAdmin(request: Request, deps: { db: Database; cfg: AppConfig; jwks: JWTVerifyGetKey | null }): Promise<AdminUser>` — có `cfg.devAdminEmail` thì bỏ JWT; JWT lỗi → 401; email không có hoặc đã tắt → 403 `FORBIDDEN`.
  - `Astro.locals.user: AdminUser | undefined`.
  - Middleware: với `/api/admin/*` lỗi trả JSON (T2.4); với `/admin*` lỗi trả trang chặn (T3.5).
- **Test cases:**
  - JWT hợp lệ, email có trong `admin_users` (khác hoa thường) → trả người dùng đúng vai trò.
  - JWT hợp lệ, email không có → 403; email có nhưng `is_active = 0` → 403.
  - `GET /api/admin/me` không có header → 401 JSON `UNAUTHENTICATED`.
  - `cfg.devAdminEmail = 'owner@dev.local'` (đã có trong `admin_users`) → qua mà không cần JWT; `devAdminEmail = null` → 401.
  - Đường dẫn công khai `/`, `/api/blessing/today` không bị kiểm tra.
- **Acceptance criteria:** [ ] test xanh; [ ] log của request admin có `actor` (email), không có JWT.
- **Yêu cầu:** F-AD01, NFR-09, api-specification.md mục 2.1, system-architecture.md mục 5.2, 8 (DEV_ADMIN_EMAIL).

#### T3.3 · Phân quyền, kiểm tra Origin và `GET /api/admin/me`

- **Mục tiêu:** một hàm `can()` chứa mọi quy tắc quyền; request ghi khác tên miền bị chặn; island biết người dùng hiện tại.
- **Phụ thuộc:** T3.2.
- **File:** Tạo `src/server/modules/auth/can.ts`, `src/server/lib/origin.ts`, `src/pages/api/admin/me.ts`, `tests/unit/can.test.ts`, `tests/workers/admin-me.test.ts`, `tests/unit/origin.test.ts`.
- **Interface:**
  - `type AdminAction = 'read' | 'create' | 'update' | 'delete'`; `type AdminResource = 'reader' | 'package' | 'catalog' | 'topic' | 'draw_guide' | 'site_content' | 'site_settings' | 'blessing' | 'media' | 'audit'`.
  - `can(user: AdminUser, action: AdminAction, resource: AdminResource): boolean` — `true` với mọi người dùng đang hoạt động, trừ `update` trên `site_settings` chỉ `owner`.
  - `assertCan(user, action, resource): void` (ném 403 `FORBIDDEN`).
  - `assertSameOrigin(request: Request): void` — với `POST`, `PUT`, `DELETE`: header `Origin` phải bằng `new URL(request.url).origin`, sai hoặc thiếu → 403 `ORIGIN_MISMATCH`. Middleware gọi cho mọi `/api/admin/*`.
  - `GET /api/admin/me` → `{ email, display_name, role, reader_id }`.
- **Test cases:**
  - `can(reader, 'update', 'site_settings')` → `false`; `can(owner, 'update', 'site_settings')` → `true`; `can(reader, 'update', 'reader')` → `true` (Q-A21, không chặn theo Reader); `can(reader, 'update', 'package')` → `true`.
  - `PUT` có `Origin: https://evil.example` → 403 `ORIGIN_MISMATCH`; thiếu `Origin` → 403; `GET` không cần `Origin`.
  - `/api/admin/me` với người dùng reader gắn `meo` → `role: 'reader', reader_id: 'meo'`; response có `Cache-Control: no-store`.
- **Acceptance criteria:** [ ] test xanh; [ ] API không trả header CORS.
- **Yêu cầu:** Q-A21, F-AD10, F-AD13 (chừa chỗ, không làm), TD-12, api-specification.md mục 2.2, 3.6, 6.2.

#### T3.4 · Cấp và thu quyền quản trị (thay cho "Register")

- **Mục tiêu:** người bảo trì thêm, tắt người dùng quản trị và gắn hồ sơ Reader bằng một lệnh, không sửa SQL tay.
- **Phụ thuộc:** T2.1.
- **File:** Tạo `seed/admin-user-sql.mjs`, `seed/admin-user.mjs`, `tests/unit/admin-user-sql.test.ts`. Sửa `package.json` (script `admin-user`).
- **Interface:**
  - `buildAdminUserSql(cmd: { action: 'add'; email: string; displayName: string; role: 'owner' | 'reader'; readerId?: string } | { action: 'deactivate'; email: string } | { action: 'link'; email: string; readerId: string | null }): string` — chuỗi SQL đã escape dấu nháy.
  - CLI: `npm run admin-user -- add --email meo@example.com --name "Mèo" --role reader --reader meo [--remote]` gọi `wrangler d1 execute DB --command <sql>` (thêm `--remote` khi có cờ).
- **Test cases:**
  - `add` → `INSERT INTO admin_users (email, display_name, role, reader_id) VALUES (...)`; tên có dấu nháy đơn `O'Neil` được escape.
  - `role: 'admin'` → ném lỗi trước khi sinh SQL; email không có `@` → ném lỗi.
  - `deactivate` → `UPDATE admin_users SET is_active = 0 WHERE email = ... COLLATE NOCASE`.
- **Acceptance criteria:** [ ] test xanh; [ ] chạy `npm run admin-user -- add ...` trên D1 local rồi `DEV_ADMIN_EMAIL` bằng email đó vào được `/api/admin/me`.
- **Yêu cầu:** F-AD01, UF-09 (cấp quyền Reader mới), system-architecture.md mục 5.2 (cấp quyền), database-design.md mục 5.16.

#### T3.5 · Trang chặn 401/403, đăng xuất

- **Mục tiêu:** người dùng hết phiên hoặc chưa được cấp quyền thấy trang giải thích bằng tiếng Việt và lối ra; ai cũng đăng xuất được.
- **Phụ thuộc:** T1.3, T1.4, T3.2.
- **File:** Tạo `src/components/admin/AccessGate.astro`, `src/pages/admin/_gate.ts` (hàm render dùng trong middleware), `tests/unit/access-gate.test.ts`. Sửa `src/middleware.ts`, `src/i18n/admin.vi.json`.
- **Interface:** `AccessGate { status: 401 | 403 | 500; email?: string; requestId?: string; variant?: 'page' | 'inline' }` (CMP-82, PG-24). Hằng số `LOGOUT_HREF = '/cdn-cgi/access/logout'` trong `src/shared/routes.ts`.
- **Các bước:** test render → component theo bản mẫu `prototype/admin/loi.html` → middleware trả HTML status đúng cho `/admin*` khi `authenticateAdmin` ném 401/403.
- **Test cases:**
  - 401: h1 "Phiên đăng nhập đã hết hạn", link "Đăng nhập lại" tới `/admin`, link "Về website".
  - 403: h1 "Tài khoản chưa được cấp quyền", hiện email đang đăng nhập, link "Đăng xuất để dùng email khác" tới `/cdn-cgi/access/logout`; không có tên hay liên lạc người bảo trì.
  - 500: hiện mã request và nút "Sao chép mã".
  - Mỗi biến thể đúng một `<h1>`, một vùng `main`, có `noindex`.
- **Acceptance criteria:** [ ] test xanh; [ ] mở `/admin` khi không có `DEV_ADMIN_EMAIL` ở dev thấy trang 401 status 401.
- **Yêu cầu:** F-AD01, NFR-09, PG-24, CMP-82, api-specification.md mục 2.1 (bảng kết quả), system-architecture.md mục 4.4 (đăng xuất).

### M4 · Core Business Features

Mỗi module ghi theo cùng khuôn: zod schema trong `src/shared/schemas/` (dùng chung với island) → service (quy tắc VAL-, `commitWrite`) → route mỏng trong `src/pages/api/admin/`. Route luôn: lấy `locals.user`, `assertCan`, `readJson`, gọi service, trả `json`/`noContent`, bắt lỗi bằng `errorResponse`. Hàm đọc cho trang quản trị (`list…ForAdmin`, `get…ForEdit`) nằm trong service của module.

**AC chung cho T4.5–T4.14:** mọi thao tác ghi thành công có đúng một dòng `audit_log` và gọi `purge`; mọi `PUT` thiếu hoặc sai `expected_updated_at` trả 409/400 và không ghi; người dùng không đăng nhập nhận 401; `grep -rn "db.batch" src/server/modules` chỉ thấy trong loader đọc.

#### T4.1 · Thông điệp vũ trụ: chọn thông điệp, API công khai, health check

- **Mục tiêu:** `GET /api/blessing/today` luôn trả một thông điệp hợp lệ (hoặc `null` khi danh sách trống), cùng ngày cùng seed thì cùng thông điệp; `GET /api/health` cho smoke test.
- **Phụ thuộc:** T2.2, T2.4, T2.6.
- **Chi tiết:** KH1 Task 5 (`pickBlessing`) và Task 15 (phần service, endpoint, health; phần giao diện ở T5.5).
- **File:** Tạo `src/server/modules/blessings/pick.ts`, `src/server/modules/blessings/service.ts`, `src/server/api/blessing-today.ts`, `src/server/api/health.ts`, `src/pages/api/blessing/today.ts`, `src/pages/api/health.ts`, `tests/unit/pick-blessing.test.ts`, `tests/workers/blessing-api.test.ts`, `tests/workers/health.test.ts`.
- **Interface:** `pickBlessing(activeIds, date, seed, mode): Promise<number | null>`; `getTodayBlessing(db, { now, seed, mode, locale })`; `handleBlessingToday(request, deps)`; `handleHealth(db)` (KH1).
- **Test cases** (test bắt buộc 3):
  - Danh sách 1 phần tử và N phần tử, nhiều seed, nhiều ngày → kết quả luôn thuộc danh sách; danh sách rỗng → `null`.
  - Cùng ngày, cùng seed, gọi 100 lần → cùng id; `global` → mọi seed cùng id.
  - `2026-12-01T17:30:00Z` và `2026-12-02T16:59:00Z` (cùng ngày VN 02/12) → cùng id.
  - 1.000 seed ngẫu nhiên trên 10 id → mỗi id được chọn 50–150 lần (phân bố đều).
  - API: `seed` không khớp `^[A-Za-z0-9-]{1,64}$` (vd. `../x`, 65 ký tự) → 400 `VALIDATION_FAILED`; thông điệp tắt không bao giờ được trả; `locale=en` khi thiếu bản `en` → trả `vi`; `Cache-Control: private, max-age=<giây tới 0 giờ VN>`.
  - Health: D1 trả lời → 200 `{"status":"ok"}`; D1 lỗi (giả lập) → 503 `{"status":"degraded"}`, không lộ phiên bản.
- **Acceptance criteria:** [ ] test xanh; [ ] đổi `BLESSING_MODE` không cần sửa code.
- **Yêu cầu:** F-U01, BR-15, INT-11, Q-A08, Q-A22, VAL-17 (phía đọc), TD-16, api-specification.md mục 5; CLAUDE.md test bắt buộc 3.

#### T4.2 · Loader trang Về chúng tôi

- **Mục tiêu:** dữ liệu đủ cho danh sách Reader (thẻ, chi tiết, audio, ảnh bộ bài) trong một batch.
- **Phụ thuộc:** T2.3, T2.7, T2.8.
- **Chi tiết:** KH1 Task 8 (gồm `ReaderView`, cờ `introIsConnection` DS-128, ảnh công cụ trước ảnh riêng).
- **File:** Tạo `src/shared/views.ts`, `src/server/pages/about.ts`, `tests/workers/about-loader.test.ts`. Sửa `tests/workers/fixtures.ts`.
- **Test cases** (KH1 Task 8, nhấn mạnh): Reader tắt không xuất hiện; thứ tự theo `sort_order`; thêm Reader thứ 4 bằng fixture → loader trả 4 thẻ, không sửa code (CON-14); `intro_audio_id = connection_audio_id` → `introIsConnection = true`; `mission` NULL → `missionHtml = null`; mọi `bookingFormUrl` lấy từ `site_settings`.
- **Acceptance criteria:** [ ] test xanh; [ ] loader dùng đúng một `db.batch`.
- **Yêu cầu:** F-A01–F-A06, F-P04, BR-13, BR-14, CON-14, Q-A14, DS-127, DS-128; UF-02.

#### T4.3 · Loader danh mục gói và trang gói

- **Mục tiêu:** dữ liệu cho `/dich-vu` và `/dich-vu/[id]`, gồm cả các trường thiết kế cần mà KH1 còn thiếu.
- **Phụ thuộc:** T4.2.
- **Chi tiết:** KH1 Task 9. **Thêm** (component-library.md mục 10, "Còn chờ"): `PackageCardView` có `maxQuestions`, `deliverables`, `readers: { id, displayName, thumbnailUrl, lineageName }[]`, `hasNoReaders`; `PackagePageView` có `summaryHtml`, `categoryPackageCount`, `topics: string[]`, `scopeDisclaimerHtml`.
- **File:** Tạo `src/server/pages/packages.ts`, `tests/workers/packages-loader.test.ts`. Sửa `src/shared/views.ts`, `tests/workers/fixtures.ts`.
- **Interface:** `loadPackagesIndex(db, locale): Promise<PackagesIndexView>`; `loadPackagePage(db, id, locale): Promise<PackagePageView | null>` (KH1).
- **Test cases** (KH1 Task 9, thêm):
  - Chủ đề trong DB có "Tình yêu" (chèn thẳng, bỏ qua API) → không xuất hiện trong `topics` của cả hai loader (test bắt buộc 4, phần 3).
  - Gói tắt hoặc id không tồn tại → `null`.
  - Offering của Reader đang tắt → Reader không hiện; gói còn 0 Reader → `hasNoReaders = true` (EX-10).
  - `price_vnd = null` → `priceVnd = null` (EX-11).
  - `scope_disclaimer` NULL → `scopeDisclaimerHtml = null` (component sẽ hiện câu mặc định).
  - `ban-do-sao-co-ban` → chỉ Lan Uyên.
- **Acceptance criteria:** [ ] test xanh; [ ] mỗi loader một `db.batch`.
- **Yêu cầu:** F-S01–F-S03, F-S05, F-G11, F-P03, F-P05, BR-01, BR-10, BR-12, EX-10, EX-11, CON-12, Q-C05, Q-A09, Q-M03, Q-M14, VAL-15; UF-01.

#### T4.4 · Loader Trang chủ, Quy trình, Hướng dẫn trải bài

- **Mục tiêu:** dữ liệu cho ba trang nội dung, theo quy ước Markdown D-07.
- **Phụ thuộc:** T4.3, D-07.
- **Chi tiết:** KH1 Task 10. **Thêm:** `GuideView.author`; tách `option_self_draw` của Tarot thành `topicCounts: { topic: string; count: number }[]` và phần chữ còn lại theo D-07.
- **File:** Tạo `src/server/pages/home.ts`, `process.ts`, `guides.ts`, `src/shared/guide-parse.ts`, `tests/workers/content-loaders.test.ts`, `tests/unit/guide-parse.test.ts`. Sửa `src/shared/views.ts`.
- **Interface:** `loadHomePage(db, locale)`, `loadProcessPage(db, locale)`, `loadGuidesPage(db, locale)` (KH1); `parseTopicCounts(markdown: string): { counts: { topic: string; count: number }[]; rest: string }`.
- **Test cases** (KH1 Task 10, thêm):
  - `parseTopicCounts('- Công việc – tài chính: 4 số\n- Mối quan hệ: 5 số\nGhi chú')` → hai dòng đếm, `rest = 'Ghi chú'`; dòng "- Kinh doanh: chưa có" → nằm trong `rest`.
  - Hướng dẫn `astrology` có `option_reader_draws` NULL → không có trong `guides` của cả trang hướng dẫn lẫn Trang chủ.
  - `reading_principles` NULL → `readingPrinciplesHtml = null`.
  - `result_delivery`, `payment_summary` đọc từ cùng một khoá cho Trang chủ, Quy trình, `/dich-vu`.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-H01–F-H06, F-P01–F-P05, F-D01–F-D04, F-D06, BR-03–BR-05, BR-17, Q-C03, Q-M05, Q-M08, Q-A16; UF-03, UF-04.

#### T4.5 · Nhật ký thay đổi: đọc và lọc

- **Mục tiêu:** đọc `audit_log` có lọc và phân trang cho trang Nhật ký, và "lần lưu cuối" cho các form.
- **Phụ thuộc:** T2.5.
- **File:** Tạo `src/server/modules/audit/service.ts`, `tests/workers/audit-read.test.ts`. Sửa `src/server/modules/audit/repository.ts`.
- **Interface:**
  - `listAuditLog(db, filter: { entityType?: EntityType; actorEmail?: string; action?: AuditAction; page: number; pageSize: number }): Promise<Paged<AuditRow>>` — `AuditRow` có `actorDisplayName` (join `admin_users` theo email, người đã bị xoá thì `null`).
  - `lastSaved(db, entityType, entityId): Promise<{ at: string; actorEmail: string } | null>`.
- **Test cases:** 35 dòng → trang 2 cỡ 30 có 5 dòng, mới nhất trước; lọc `entityType='reader'` chỉ trả dòng Reader; người làm đã bị xoá khỏi `admin_users` → `actorDisplayName = null`, vẫn có email.
- **Acceptance criteria:** [ ] test xanh; [ ] không có hàm sửa hay xoá `audit_log`.
- **Yêu cầu:** TR-18, AR-07, system-architecture.md mục 4.4 (`/admin/history`), PG-23.

#### T4.6 · Media: upload, danh sách, xoá

- **Mục tiêu:** upload ảnh và audio an toàn lên R2, liệt kê có nơi đang dùng, chỉ xoá file không còn dùng.
- **Phụ thuộc:** T2.5, T3.3, D-08.
- **File:** Tạo `src/server/modules/media/file-type.ts`, `repository.ts`, `service.ts`, `src/pages/api/admin/media/index.ts`, `src/pages/api/admin/media/[id].ts`, `tests/unit/file-type.test.ts`, `tests/workers/media-api.test.ts`.
- **Interface:**
  - `detectFileType(head: Uint8Array): { contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'audio/mpeg' | 'audio/mp4'; kind: 'image' | 'audio'; ext: 'jpg' | 'png' | 'webp' | 'mp3' | 'm4a' } | null` (magic bytes ở api-specification.md mục 6.9).
  - `uploadMedia(ctx: AdminContext & { bucket: R2Bucket }, input: { file: File; kind: 'image' | 'audio'; width?: number; height?: number }): Promise<MediaRecord>` — ghi R2 trước (`images/<uuid>.<ext>` hoặc `audio/<uuid>.<ext>`, `Cache-Control: public, max-age=31536000, immutable`), rồi `commitWrite`; ghi D1 lỗi thì log key mồ côi.
  - `listMedia(db, cfg, { kind?, page, pageSize }): Promise<Paged<MediaRecord & { used_in: MediaUsage[] }>>`
  - `findMediaUsages(db, mediaId): Promise<MediaUsage[]>` với `MediaUsage = { entity_type: 'reader' | 'tool' | 'draw_guide'; entity_id: string; label: string }` — quét `readers` (3 cột), `reader_deck_photos`, `tool_photos`, `draw_guide_infographics`.
  - `deleteMedia(ctx, id): Promise<void>` — đang dùng → 409 `IN_USE` với `fields` liệt kê nơi dùng; không thì xoá D1 (có audit) rồi xoá R2, lỗi R2 chỉ log.
- **Test cases:**
  - `detectFileType`: đầu JPEG, PNG, WebP, MP3 (`ID3` và frame sync `FF FB`), M4A (`ftyp` + `M4A `, `isom`, `mp42`) → đúng loại; SVG (`<svg`), HEIC (`ftypheic`), GIF, PDF, 0 byte → `null`.
  - Upload JPEG với `kind=image` → 201, có object trên R2 local, có dòng `media` và `audit_log`, `url` ghép từ `MEDIA_BASE_URL`.
  - HEIC đổi tên `.jpg` → 415 `UNSUPPORTED_FILE_TYPE`, không có object R2, không có dòng D1.
  - JPEG gửi với `kind=audio` → 415.
  - File 20 MB + 1 byte → 413 `FILE_TOO_LARGE`.
  - `Content-Type` của request là JSON → 415 `UNSUPPORTED_MEDIA_TYPE`.
  - `GET ?kind=image&page=1&page_size=2` → 2 ảnh mới nhất, `total` đúng, ảnh đang là thumbnail của Mèo có `used_in` chứa `{ entity_type: 'reader', entity_id: 'meo' }`.
  - Xoá ảnh đang là ảnh công cụ → 409 `IN_USE`; xoá file không dùng → 204, mất cả dòng D1 lẫn object R2.
- **Acceptance criteria:** [ ] test xanh; [ ] không tin phần mở rộng hay `Content-Type` của file do trình duyệt gửi; [ ] trần 20 MB đọc từ `LIMITS.uploadBytes` (đổi khi Q-M24 được chốt).
- **Yêu cầu:** F-AD02 (thay ảnh, audio), VAL-16, NFR-13 (chừa chỗ), TD-13, TD-14, AR-09, api-specification.md mục 6.9, system-architecture.md mục 5.4, 9.1 (file độc hại).

#### T4.7 · Danh mục: dòng chảy, công cụ, nhóm dịch vụ

- **Mục tiêu:** tạo, sửa, xoá ba danh sách dùng chung; không xoá được mục đang dùng; bớt ảnh công cụ không được làm Reader đang hiện mất hết ảnh bộ bài.
- **Phụ thuộc:** T4.6, T2.2.
- **File:** Tạo `src/shared/schemas/catalog.ts`, `src/server/modules/catalog/repository.ts`, `service.ts`, `src/pages/api/admin/{lineages,tools,categories}/index.ts`, `[id].ts`, `tests/unit/catalog-schema.test.ts`, `tests/workers/catalog-api.test.ts`.
- **Interface:** `lineageCreateSchema`, `lineageUpdateSchema`, `toolCreateSchema`, `toolUpdateSchema`, `categoryCreateSchema`, `categoryUpdateSchema`; service `createLineage`, `updateLineage`, `deleteLineage`, tương tự cho `Tool`, `Category`; `listCatalogForAdmin(db, cfg): Promise<CatalogAdminView>` (mỗi mục kèm danh sách nơi dùng để hiện "Dùng trong hồ sơ: …", "N gói: …").
- **Test cases:**
  - Tạo dòng chảy `id='hy-lap'` → 201; tạo trùng → 409 `ID_TAKEN`; `id='Hy Lap'` → 400 `invalid_format`.
  - Xoá dòng chảy còn Reader → 409 `IN_USE`; xoá công cụ còn Reader dùng → 409; xoá nhóm còn gói → 409.
  - Sửa `photo_ids` của `tarot-rider` thành `[]` khi Jane đang hiện, chỉ dùng công cụ này và không có ảnh riêng → 400, `fields[0].path = 'photo_ids'`, `code = 'min_items'`, `message` có "Jane" (VAL-13).
  - `photo_ids` trỏ tới media loại audio → 400 `wrong_media_kind`; trùng id → 400 `duplicate`; 21 ảnh → 400.
  - `type='crystal'` → 400.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD02, F-AD03, VAL-13, VAL-16, api-specification.md mục 6.5, PG-15.

#### T4.8 · Chủ đề

- **Mục tiêu:** sửa danh sách chủ đề như nội dung chung; không bao giờ lưu được chủ đề tình cảm.
- **Phụ thuộc:** T2.5, T2.2.
- **File:** Tạo `src/shared/schemas/topic.ts`, `src/server/modules/topics/repository.ts`, `service.ts`, `src/pages/api/admin/topics/index.ts`, `[id].ts`, `tests/workers/topics-api.test.ts`.
- **Interface:** `topicCreateSchema`, `topicUpdateSchema` (có `.superRefine` gọi `isRomanceTopic` cho `name.vi` và `name.en`, mã `romance_topic`); `createTopic`, `updateTopic`, `deleteTopic`, `listTopicsForAdmin`.
- **Test cases** (test bắt buộc 4, phần 2):
  - `POST` với `name.vi` lần lượt "Tình cảm", "tình yêu", "Người yêu", "hẹn hò", "Love", "tinh cam" → 400, `fields[0].code = 'romance_topic'`.
  - `name.en = 'Dating'` (vi hợp lệ) → 400, `path = 'name.en'`.
  - `PUT` đổi "Gia đình" thành "Hẹn hò" → 400, DB không đổi.
  - "Các mối quan hệ" → 201.
  - Xoá chủ đề → 204, tự do.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** VAL-15, BR-01, F-AD05, F-G11, F-S01, Q-A16, CON-11; CLAUDE.md test bắt buộc 4.

#### T4.9 · Reader: tạo, sửa, xoá

- **Mục tiêu:** Reader tự sửa hồ sơ (ảnh, mô tả, audio, công cụ, ảnh bộ bài); chủ dự án tạo hồ sơ trống cho Reader mới; chỉ bật hiện được khi đủ VAL-13.
- **Phụ thuộc:** T4.6, T4.7, D-03.
- **File:** Tạo `src/shared/schemas/reader.ts`, `src/shared/readiness.ts`, `src/server/modules/readers/repository.ts`, `service.ts`, `src/pages/api/admin/readers/index.ts`, `[id].ts`, `tests/unit/readiness.test.ts`, `tests/workers/readers-api.test.ts`.
- **Interface:**
  - `readerCreateSchema`, `readerUpdateSchema` (trường theo api-specification.md mục 6.3; `display_name` ≤ 80).
  - `readerMissingFields(r: { shortBio: unknown; fullBio: unknown; specialties: unknown; thumbnailId: string | null; introAudioId: string | null; toolIds: string[]; deckPhotoCount: number }): ReaderMissingField[]` với `ReaderMissingField = 'short_bio' | 'full_bio' | 'specialties' | 'thumbnail_id' | 'intro_audio_id' | 'tool_ids' | 'deck_photos'` — dùng chung cho server (VAL-13) và `ReadinessChecklist` (T5.10).
  - `createReader(ctx, input): Promise<ReaderRecord>`, `updateReader(ctx, id, input)`, `deleteReader(ctx, id)`, `listReadersForAdmin(db, cfg)` (kèm `missingCount`), `getReaderForEdit(db, cfg, id)` (kèm ảnh công cụ, `lastSaved`).
  - `ReaderRecord` = dạng trả về ở api-specification.md mục 6.3.
- **Test cases:**
  - `POST` tối thiểu (`id`, `display_name`, `lineage_id`) → 201, `is_active = false`, `sort_order` = lớn nhất + 1 (CON-14, CON-17).
  - `POST` với `is_active: true` khi thiếu → 400, `fields` liệt kê từng trường thiếu theo `readerMissingFields`.
  - Reader không có ảnh riêng nhưng công cụ có ảnh → bật hiện được (VAL-13 tính cả ảnh công cụ).
  - `thumbnail_id` trỏ tới audio → 400 `wrong_media_kind`; `intro_audio_id = connection_audio_id` → hợp lệ (Q-A14).
  - `PUT` gửi kèm `id` khác → bị bỏ qua, slug không đổi; `expected_updated_at` cũ → 409 `STALE_WRITE`, DB không đổi (Review Focus 1).
  - `PUT` thay `tool_ids`, `deck_photo_ids` → bảng nối đúng thứ tự; `audit_log.after_json` chứa `tool_ids` và `deck_photo_ids`.
  - `display_name` 81 ký tự → 400 `too_long`; `specialties.vi` có 21 phần tử → 400.
  - `DELETE` Reader đang bật → 409 `ACTIVE_CANNOT_DELETE`; Reader tắt → 204, offering bị xoá theo, media còn nguyên.
  - Người dùng `reader` gắn `meo` sửa hồ sơ `jane` → 200 (Q-A21, không chặn).
- **Acceptance criteria:** [ ] test xanh + AC chung M4; [ ] lưu xong, loader T4.2 trả nội dung mới ngay (không cache trong Worker).
- **Yêu cầu:** F-AD02, F-A03–F-A05, F-P04, VAL-13, VAL-16, VAL-19, CON-14, CON-17, BR-16, BR-18, Q-A05, Q-A14, Q-A21, UF-08, UF-09, api-specification.md mục 6.3.

#### T4.10 · Gói: tạo, sửa, xoá, Reader nhận gói

- **Mục tiêu:** chủ dự án cập nhật giá, phạm vi, kết quả nhận được, mô tả và Reader nhận gói.
- **Phụ thuộc:** T4.9, D-11.
- **File:** Tạo `src/shared/schemas/package.ts`, `src/server/modules/packages/repository.ts`, `service.ts`, `src/pages/api/admin/packages/index.ts`, `[id].ts`, `tests/workers/packages-api.test.ts`. Sửa `src/shared/readiness.ts` (`packageMissingFields`).
- **Interface:** `packageCreateSchema`, `packageUpdateSchema` (api-specification.md mục 6.4); `packageMissingFields(p): ('summary' | 'description' | 'deliverables')[]`; `createPackage`, `updatePackage`, `deletePackage`, `listPackagesForAdmin(db)` (nhóm theo `categories`, kèm Reader đang nhận, `missingCount`, `hasNoReaders`), `getPackageForEdit(db, id)`.
- **Test cases:**
  - `price_vnd: 0` hoặc `-1` hoặc `99.5` → 400 (VAL-14); `null` → hợp lệ ("Liên hệ", EX-11).
  - `turnaround_days_min: 5, max: 3` → 400 `out_of_range` (VAL-21); thiếu → mặc định 3 và 5 (Q-A09).
  - `max_questions: 0` → 400 (VAL-22).
  - `deliverables: ['audio','audio']` → 400 `duplicate`; `['video']` → 400.
  - `method: 'i_ching'` → 400 (Q-C11).
  - `offerings` trùng `reader_id` → 400 `duplicate` (VAL-20); `reader_id` không tồn tại → 400 `not_found`.
  - Bật gói thiếu `description` → 400 (D-11).
  - Bỏ chọn một Reader → offering `is_active = false`, Reader biến mất khỏi loader T4.3.
  - `follow_up_scope` 601 ký tự → 400.
  - `DELETE` gói đang bật → 409; gói tắt → 204, offering bị xoá theo.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD03, F-S02, F-S03, VAL-14, VAL-20–VAL-22, BR-02, EX-10, EX-11, Q-C05, Q-A09, Q-M03, Q-M14, Q-C11, A-03, api-specification.md mục 6.4.

#### T4.11 · Sắp lại thứ tự

- **Mục tiêu:** đổi thứ tự Reader, gói, nhóm, dòng chảy, công cụ, chủ đề bằng một request.
- **Phụ thuộc:** T4.7–T4.10.
- **File:** Tạo `src/shared/schemas/sort-order.ts`, `src/server/modules/sort-order/service.ts`, `src/pages/api/admin/sort-order/[collection].ts`, `tests/workers/sort-order-api.test.ts`.
- **Interface:** `reorder(ctx, collection: SortableCollection, ids: string[]): Promise<void>` với `SortableCollection = 'readers' | 'packages' | 'categories' | 'lineages' | 'tools' | 'topics'`.
- **Test cases:**
  - `PUT /sort-order/readers` `{ ids: ['lan-uyen','meo','jane'] }` → 200; loader T4.2 trả đúng thứ tự mới; 3 dòng `audit_log` `action = update`.
  - Thiếu một id hoặc thừa id lạ → 400; collection `media` → 404.
  - Không cần `expected_updated_at`.
- **Acceptance criteria:** [ ] test xanh + AC chung M4 (một batch cho cả thao tác).
- **Yêu cầu:** F-AD02, F-AD03, F-AD05, api-specification.md mục 6.7, PG-11, PG-13.

#### T4.12 · Hướng dẫn trải bài và nội dung chung

- **Mục tiêu:** chủ dự án sửa ba hướng dẫn (kèm infographic) và 10 khoá nội dung chung; để trống là ẩn phần đó trên web (trừ `scope_disclaimer`).
- **Phụ thuộc:** T4.6, T2.8.
- **File:** Tạo `src/shared/schemas/guide.ts`, `src/shared/schemas/site-content.ts`, `src/server/modules/guides/{repository,service}.ts`, `src/server/modules/site-content/{repository,service}.ts`, `src/pages/api/admin/draw-guides/[method].ts`, `src/pages/api/admin/site-content/[key].ts`, `tests/workers/guides-api.test.ts`, `tests/workers/site-content-api.test.ts`.
- **Interface:** `drawGuideUpdateSchema`, `siteContentUpdateSchema`; `updateDrawGuide(ctx, method: GuideMethod, input)`, `listGuidesForAdmin(db)`, `getGuideForEdit(db, cfg, method)`; `updateSiteContent(ctx, key: SiteContentKey, input)`, `listSiteContentForAdmin(db)`, `getSiteContentForEdit(db, key)`; `GUIDE_ADMIN_SLUGS: Record<'tarot' | 'ban-do-sao' | 'kinh-dich', GuideMethod>` trong `src/shared/routes.ts` (D-04).
- **Test cases:**
  - `PUT /draw-guides/kinh_dich` → 404; `/draw-guides/i_ching` thiếu `title` → 400.
  - `infographic_ids` trỏ tới audio → 400; 21 ảnh → 400.
  - `PUT /site-content/mission` `value: null` → 200; loader trang Về chúng tôi trả `missionHtml = null`.
  - `PUT /site-content/khong-co` → 404.
  - `value.vi` 20.001 ký tự → 400 `too_long`.
  - `PUT /site-content/scope_disclaimer` `value: null` → 200; `/dich-vu` vẫn hiện câu ranh giới mặc định (kiểm ở T5.3).
- **Acceptance criteria:** [ ] test xanh + AC chung M4; [ ] không có API tạo hay xoá hướng dẫn, khoá nội dung.
- **Yêu cầu:** F-AD05, F-AD06, F-D01–F-D04, F-D06, F-H06, F-A01, F-A02, F-P01–F-P05, F-G11, Q-M05, Q-M06, Q-C02 (quy ước `author`), api-specification.md mục 6.6.

#### T4.13 · Cài đặt chung (chỉ chủ dự án)

- **Mục tiêu:** chủ dự án đổi link Google Form chung, fanpage, Messenger, email; mọi nút "Đặt lịch" đổi theo ngay, không deploy lại.
- **Phụ thuộc:** T2.7, T3.3, T2.5.
- **File:** Tạo `src/shared/schemas/site-settings.ts`, `src/server/modules/settings/service.ts`, `src/pages/api/admin/site-settings.ts`, `tests/workers/site-settings-api.test.ts`.
- **Interface:** `siteSettingsUpdateSchema` (`booking_form_url` bắt buộc `https://`; ba trường còn lại `https://` / email hoặc `null`); `updateSiteSettings(ctx, input): Promise<SiteSettingsRecord>`.
- **Test cases** (test bắt buộc 1, phần API):
  - Owner `PUT` `booking_form_url = 'https://forms.gle/new'` → 200; `getSiteSettings` trả link mới; `purge` được gọi.
  - Người dùng `reader` `PUT` → 403 `FORBIDDEN`, DB không đổi.
  - `booking_form_url` rỗng, `null`, `http://forms.gle/x`, `forms.gle/x` → 400; ghi thẳng vào D1 `http://…` → D1 từ chối (CHECK).
  - `messenger_url: null` → hợp lệ; `contact_email: 'abc'` → 400.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD10, VAL-23, INT-03, EX-20, Q-M22, TD-17, api-specification.md mục 2.2, 6.6; CLAUDE.md test bắt buộc 1.

#### T4.14 · Thông điệp vũ trụ (quản trị)

- **Mục tiêu:** chủ dự án thêm, sửa, bật/tắt, xoá thông điệp; luôn còn ít nhất một thông điệp đang bật.
- **Phụ thuộc:** T4.1, T2.5.
- **File:** Tạo `src/shared/schemas/blessing.ts`, `src/server/modules/blessings/repository.ts`, sửa `service.ts`, tạo `src/pages/api/admin/blessings/index.ts`, `[id].ts`, `tests/workers/blessings-api.test.ts`.
- **Interface:** `blessingCreateSchema`, `blessingUpdateSchema`; `createBlessing`, `updateBlessing`, `deleteBlessing`, `listBlessingsForAdmin(db, { filter: 'all' | 'active' | 'inactive', page, pageSize })` (mới nhất trước, kèm `activeCount`, `total`).
- **Test cases:**
  - `POST` text 1.000 ký tự → 201; 1.001 → 400; chỉ khoảng trắng → 400.
  - Tắt thông điệp đang bật cuối cùng → 409 `LAST_ACTIVE_BLESSING`; xoá nó → 409; có hai cái thì tắt một → 200.
  - Hai request tắt hai thông điệp cuối gần như cùng lúc → đúng một thành công, cái còn lại 409 (kiểm tra trong cùng batch bằng điều kiện SQL, không chỉ đọc trước).
  - Thêm thông điệp mới → `getTodayBlessing` chọn trong danh sách id mới ngay (không cache phía server); người xem đã lưu thông điệp hôm nay trong localStorage vẫn giữ thông điệp cũ tới hết ngày (giao diện PG-20 nhắc điều này).
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD07, F-U01, VAL-17, EX-13, Q-M07, api-specification.md mục 6.8.

### M5 · Frontend

Cấu tạo HTML, lớp CSS, câu chữ và trạng thái của component lấy theo component-library.md (CMP-), page-specifications.md (PG-) và bản mẫu trong `docs/design/prototype/`; phần chỉ thuộc bản mẫu (design-system.md mục 16.4) không mang sang. Script trình duyệt viết theo kiểu của KH1: logic là hàm thuần nhận phụ thuộc qua tham số (storage, fetch, now), test trong Node; phần gắn DOM mỏng. Island quản trị cũng vậy: trạng thái form là reducer thuần có unit test; hành vi trên trình duyệt kiểm ở E2E (T6.2).

**Phần công khai**

#### T5.1 · Layout công khai và component dùng chung

- **Mục tiêu:** khung trang công khai (đầu trang, menu điện thoại, chân trang) và các component nhỏ mà mọi trang dùng.
- **Phụ thuộc:** T1.3, T1.4, T2.7, T2.8, D-06.
- **Chi tiết:** KH1 Task 11. **Khác:** AudioPlayer theo D-06; thêm `VideoEmbed` (CMP-51) và script mở `<details>` theo anchor.
- **File:** như KH1 Task 11, cộng `src/components/public/VideoEmbed.astro`, `src/scripts/audio.ts`, `src/scripts/details-anchor.ts`, `src/scripts/nav.ts`, `src/scripts/video.ts`, test tương ứng trong `tests/unit/`.
- **Interface (thêm so với KH1):**
  - `AudioPlayer { src: string; label: string; kind: 'intro' | 'connect' | 'both'; readerName: string }` — HTML server có `<audio controls preload="none">`; script `enhanceAudio(root, deps)` thay bằng nút tự dựng, mỗi lúc một file phát.
  - `audioController(players: AudioLike[]): { play(i: number): void }` (hàm thuần: phát cái này thì dừng cái khác).
  - `detailsToOpen(hash: string, detailsIds: string[], containerOf: (id: string) => string | null): string | null`.
- **Test cases** (KH1 Task 11, thêm):
  - `BookingButton { href: 'https://forms.gle/abc', readerName: 'Mèo' }` → `<a href="https://forms.gle/abc" target="_blank" rel="noopener">`, `aria-label` chứa "Mèo", nhãn "Đặt lịch", không có dòng chữ phụ.
  - `ReaderListLink` → `href="/ve-chung-toi#reader"`, nhãn "Chọn Reader và đặt lịch" (test bắt buộc 2, phần component).
  - `AudioPlayer` không JS → có `<audio controls preload="none" src=…>`; `kind='both'` → nhãn "Nghe giới thiệu và hướng dẫn kết nối".
  - `audioController`: phát người 2 khi người 1 đang phát → người 1 `pause()` được gọi.
  - `detailsToOpen('#reader-meo', …)` → id của `<details>` chứa `#reader-meo`.
  - `SiteFooter` với `fanpageUrl = null` → không có link fanpage; `messengerUrl` có → nút Messenger tới link đó.
  - `PriceTag { priceVnd: null, messengerUrl: null }` → chữ "Liên hệ", không có `<a href="null">`.
- **Acceptance criteria:** [ ] test xanh; [ ] trang tạm dùng `PublicLayout` dùng được bằng bàn phím (Tab qua menu, Esc đóng menu).
- **Yêu cầu:** F-G01–F-G08, NFR-01, NFR-03 (không API mới), NFR-04, INT-07, INT-09, INT-10, CON-03 (chỗ chèn script), DS-122, DS-125, DS-126 (bỏ), CMP-01–CMP-24, CMP-30, CMP-31, CMP-41, CMP-48, CMP-51.

#### T5.2 · Thẻ Reader và trang Về chúng tôi (PG-02)

- **Mục tiêu:** trang `/ve-chung-toi` với sứ mệnh, triết lý và mọi Reader đang hiện.
- **Phụ thuộc:** T4.2, T5.1.
- **Chi tiết:** KH1 Task 12.
- **File:** như KH1 Task 12.
- **Test cases** (KH1 Task 12, nhấn mạnh — test bắt buộc 1, phần thẻ Reader):
  - Đặt `booking_form_url` giả, render trang với 3 Reader → mọi nút "Đặt lịch" có `href` đúng bằng giá trị đó; đổi giá trị rồi render lại → `href` đổi theo.
  - Thẻ hiện Công cụ, Sở trường, Phù hợp với ngoài phần Chi tiết (DS-127); Chi tiết có mô tả dài, ảnh bộ bài, audio kết nối; nhãn "Chi tiết"/"Thu gọn".
  - Có `id="reader"` trên danh sách và `id="reader-meo"` trên thẻ.
  - `mission` NULL → không có tiêu đề "Mục đích phục vụ".
  - Không có chuỗi "Minh Thư", "Hiền Minh".
- **Acceptance criteria:** [ ] test xanh; [ ] ở 360 px không cuộn ngang (kiểm tay trên `npm run dev`).
- **Yêu cầu:** F-A01–F-A06, F-P04, F-G05, F-G06, BR-13, Q-C01, Q-C02, PG-02, CMP-27, CMP-28, CMP-49; UF-02; CLAUDE.md test bắt buộc 1.

#### T5.3 · Danh mục gói và trang gói (PG-03, PG-04)

- **Mục tiêu:** `/dich-vu` và `/dich-vu/[id]` đủ khối theo thiết kế, gồm các props KH1 còn thiếu.
- **Phụ thuộc:** T4.3, T5.1.
- **Chi tiết:** KH1 Task 13. **Thêm:** `PackageCard` nhận `maxQuestions`, `deliverables`, `readers`, `variant: 'full' | 'compact'`; `PriceTag` nhận `maxQuestions`, `size`; `PackageDetail` hiện `summary`, chủ đề và ranh giới (khối 5 của PG-04), gói không tồn tại → trang 404 biến thể gói (DS-124).
- **File:** như KH1 Task 13.
- **Test cases** (KH1 Task 13, thêm):
  - Trang gói có 3 Reader → 3 nút "Đặt lịch", cả 3 `href` = `booking_form_url` (test bắt buộc 1, phần trang gói).
  - Gói không có Reader → "Sắp ra mắt", không có nút "Đặt lịch" (EX-10).
  - Gói `price_vnd = null` → "Liên hệ" dẫn tới `messenger_url` (EX-11).
  - `scope_disclaimer` NULL → vẫn hiện câu ranh giới mặc định (gia đình, bạn bè, đồng nghiệp được xem; người yêu, hẹn hò không) trên `/dich-vu` và trang gói (F-G11).
  - `/dich-vu/khong-co` và gói tắt → status 404.
  - Không có chủ đề tình cảm trong HTML dù DB có (đã lọc ở loader).
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-S01–F-S03, F-S05, F-G11, F-P03, F-P05, EX-10, EX-11, BR-12, CON-12, Q-C07, DS-124, PG-03, PG-04, CMP-29–CMP-37; UF-01; CLAUDE.md test bắt buộc 1 và 4.

#### T5.4 · Trang chủ, Quy trình, Hướng dẫn trải bài (PG-01, PG-05, PG-06)

- **Mục tiêu:** ba trang nội dung; nút ở Trang chủ và Quy trình dẫn tới danh sách Reader.
- **Phụ thuộc:** T4.4, T5.2, T5.3, D-07.
- **Chi tiết:** KH1 Task 14. **Thêm:** render `process_steps` thành `.steps`, `reader_choice_guidance` thành `figure.intuition`, `topicCounts` thành `TopicCountList` theo D-07; `GuideSection` hiện `author` nếu có.
- **File:** như KH1 Task 14, cộng `src/components/public/TopicCountList.astro`.
- **Test cases** (KH1 Task 14, thêm — test bắt buộc 2):
  - Trang chủ và `/quy-trinh`: mọi nút đặt lịch có `href="/ve-chung-toi#reader"`, nhãn "Chọn Reader và đặt lịch", HTML không chứa `booking_form_url`.
  - `/quy-trinh` bước 1 đúng "Chọn gói trải nghiệm, reader và điền form đăng ký." (BR-17); có quy định huỷ và hoàn tiền (Q-M08).
  - `/huong-dan-trai-bai` có ba `<details>` với `id` `tarot`, `ban-do-sao`, `kinh-dich`; hướng dẫn chưa có nội dung thì không có `<details>` đó.
  - Tarot có `TopicCountList` 4/5/7 và câu "0–77", "không chọn trùng số".
  - Trang chủ: `reading_principles` NULL → không có tiêu đề "Nguyên tắc trải bài"; có thẻ dẫn tới từng gói đang bật (Q-C07).
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-H01–F-H06, F-P01–F-P05, F-D01–F-D04, F-D06, F-G06, BR-03–BR-05, BR-17, Q-C03, Q-M22, DS-121–DS-123, PG-01, PG-05, PG-06, CMP-25, CMP-26, CMP-38–CMP-45; UF-03, UF-04, UF-05; CLAUDE.md test bắt buộc 2.

#### T5.5 · Khối thông điệp và trang Thông điệp vũ trụ (PG-07)

- **Mục tiêu:** người xem nhận một thông điệp mỗi ngày, mở lại trong ngày không đổi; Trang chủ ẩn khối khi trống, trang riêng hiện lá trống.
- **Phụ thuộc:** T4.1, T5.4.
- **Chi tiết:** KH1 Task 15 (phần `src/scripts/blessing.ts`, `BlessingBlock`, `thong-diep-vu-tru.astro`).
- **File:** như KH1 Task 15 (phần giao diện).
- **Test cases** (KH1 Task 15, nhấn mạnh — Review Focus 4):
  - Storage ném lỗi ở cả `getItem` và `setItem` → gọi API không kèm seed, vẫn trả thông điệp, không ném lỗi.
  - Đã có thông điệp của hôm nay (ngày VN) trong storage → không gọi API.
  - Thông điệp lưu từ hôm qua → gọi API kèm seed đã lưu.
  - `blessingState`: `empty`/`error` ở Trang chủ → `hidden`; ở trang riêng → `empty`/`error`.
  - `data-length`: 160 ký tự → `short`, 161 → `medium`, 421 → `long`.
- **Acceptance criteria:** [ ] test xanh; [ ] JS trang `/thong-diep-vu-tru` ≤ 20 KB gzip.
- **Yêu cầu:** F-U01, F-H05, BR-15, EX-13, INT-11, Q-A08, Q-A22, DS-133, PG-07, CMP-46; UF-06; CLAUDE.md test bắt buộc 3.

#### T5.6 · Trang lỗi công khai, robots, SEO cơ bản

- **Mục tiêu:** 404 và 500 thân thiện, đúng status; mỗi trang có `<title>` và mô tả tiếng Việt.
- **Phụ thuộc:** T5.1, D-09.
- **Chi tiết:** KH1 Task 16 (phần `404.astro`, `500.astro`, `robots.txt`).
- **File:** `src/pages/404.astro`, `src/pages/500.astro`, `src/components/public/ErrorPage.astro`, `public/robots.txt`, `tests/unit/error-page.test.ts`, `tests/unit/page-meta.test.ts`.
- **Test cases:**
  - 404: status 404, link về Trang chủ và danh sách gói; không cache lâu.
  - 500 khi D1 lỗi (giả lập loader ném lỗi): status 500, không lộ chi tiết, không có link liên hệ (D-09), log `error` có stack.
  - Mỗi trang công khai có `<title>` riêng và `<meta name="description">` tiếng Việt từ i18n.
  - `robots.txt` chặn `/admin` và `/api/`.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** NFR-12 (phần tiêu đề, mô tả; Open Graph là ĐX), PG-08, CMP-47, system-architecture.md mục 9.4.

**Phần quản trị**

#### T5.7 · Khung quản trị và trang đầu (PG-10)

- **Mục tiêu:** khung trang quản trị ưu tiên điện thoại, menu theo vai trò, trang đầu có lối tắt "Hồ sơ của tôi".
- **Phụ thuộc:** T3.3, T3.5, T4.5.
- **File:** Tạo `src/layouts/AdminLayout.astro`, `src/styles/admin.css`, `src/components/admin/AdminNav.astro`, `AdminPageHead.astro`, `AdminSectionList.astro`, `MyProfileCard.astro`, `Snackbar.tsx`, `FormNotice.astro`, `src/pages/admin/index.astro`, `src/pages/admin/[...rest].astro` (404 trong khung), `src/server/admin/home.ts`, `tests/unit/admin-layout.test.ts`, `tests/workers/admin-home.test.ts`.
- **Interface:** `AdminLayout { title: string; user: AdminUser; current: AdminNavKey }`; `loadAdminHome(db, cfg, user): Promise<AdminHomeView>` (`myProfile` khi `user.readerId`, kèm `lastSaved`).
- **Test cases:**
  - Owner: có mục "Cài đặt chung" (thẻ "Chỉ chủ dự án"), không có thẻ hồ sơ.
  - Reader gắn `meo`: có `MyProfileCard` (ảnh, tên, trạng thái, "Sửa hồ sơ của tôi" → `/admin/readers/meo`), không có mục "Cài đặt chung"; có lời nhắc thoả thuận Q-A21.
  - Reader chưa gắn hồ sơ: thông báo info "Tài khoản của bạn chưa gắn với hồ sơ Reader nào".
  - Menu có link đăng xuất tới `/cdn-cgi/access/logout`.
  - `/admin/khong-co` → status 404 trong khung, link "Về trang đầu quản trị".
  - Mọi trang admin có `<meta name="robots" content="noindex">`.
- **Acceptance criteria:** [ ] test xanh; [ ] ở 360 px menu thu gọn, vùng chạm ≥ 44 px.
- **Yêu cầu:** F-AD01, TD-12, NFR-01, NFR-07, PG-10, PG-24 (404), CMP-02, CMP-17–CMP-19, CMP-76, CMP-83, CMP-84, design-system.md mục 15.

#### T5.8 · Bộ form quản trị dùng chung

- **Mục tiêu:** một bộ island và reducer xử lý mọi trạng thái lưu chung (đang lưu, đã lưu, lỗi dữ liệu, 409, mất mạng, lỗi máy chủ, hết phiên) cho mọi màn hình sửa.
- **Phụ thuộc:** T5.7, T2.4 (`api-types.ts`).
- **File:** Tạo `src/components/admin/lib/api.ts`, `src/components/admin/lib/form-state.ts`, `src/components/admin/lib/use-entity-form.ts`, `src/components/admin/{EntityForm,SaveBar,TextField,CharCounter,SelectField,NumberField,MoneyField,RangeField,UrlField,ChoiceList,EnglishFieldDisclosure,ListEditor,ActiveToggle,ReadinessChecklist,ConfirmDialog,DangerZone}.tsx`, `tests/unit/admin-api-client.test.ts`, `tests/unit/form-state.test.ts`.
- **Interface:**
  - `adminFetch<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown | FormData, deps?: { fetch: typeof fetch }): Promise<ApiResult<T>>` với `ApiResult<T> = { ok: true; data: T } | { ok: false; kind: 'validation' | 'stale' | 'conflict' | 'forbidden' | 'auth' | 'network' | 'server'; error: ApiErrorBody | null; requestId: string | null }`.
  - `formReducer(state: FormState, action: FormAction): FormState` — trạng thái `idle | dirty | saving | saved | invalid | stale | failed`; `stale` giữ bản đã sửa (`draftSnapshot`) và khoá Lưu tới action `reloadLatest` (DS-137).
  - `useEntityForm<T>({ initial: T; schema: ZodType; save: (v: T) => Promise<ApiResult<T>> })`.
  - Trường dùng giới hạn từ `LIMITS`; `MoneyField` chỉ nhận chữ số, hiện xem trước bằng `formatVnd`.
- **Test cases:**
  - `adminFetch`: 409 `STALE_WRITE` → `kind: 'stale'`; 409 `IN_USE` → `kind: 'conflict'`; 401 → `auth`; 403 → `forbidden`; 400 → `validation` có `fields`; `fetch` ném lỗi → `network`; 500 → `server` có `requestId` từ header; luôn gửi `Content-Type: application/json` với body object (trình duyệt tự gửi `Origin`).
  - `formReducer`: `save` khi `invalid` → không đổi trạng thái; nhận `stale` → `draftSnapshot` bằng giá trị đang sửa, `canSave = false`; `reloadLatest` → giá trị mới từ server, `canSave = false` tới khi sửa tiếp.
  - Lỗi `fields` của server gắn đúng vào trường theo `path` (`short_bio.vi`).
  - `MoneyField` nhập "99k" → lỗi "Chỉ nhập chữ số…"; nhập trống → `null`.
- **Acceptance criteria:** [ ] test xanh; [ ] không file nào trong `src/components/admin/` import từ `src/server/` (thêm luật ESLint `no-restricted-imports` cho thư mục này).
- **Yêu cầu:** NFR-07, TR-10, api-specification.md mục 3.3, 3.4, DS-137, CMP-56–CMP-63, CMP-65–CMP-69, CMP-74, CMP-84; Review Focus 1.

#### T5.9 · Trình soạn Markdown và bộ chọn media

- **Mục tiêu:** người không rành kỹ thuật soạn nội dung dài có xem trước, tải ảnh và audio từ điện thoại, chọn lại file đã có.
- **Phụ thuộc:** T5.8, T4.6, T2.8, D-10.
- **File:** Tạo `src/components/admin/{MarkdownEditor,MediaPicker,MediaChooserDialog,UploadQueue,PhotoRows}.tsx`, `src/components/admin/lib/upload.ts`, `src/components/admin/lib/markdown-toolbar.ts`, `tests/unit/markdown-toolbar.test.ts`, `tests/unit/upload.test.ts`.
- **Interface:**
  - `applyToolbar(text: string, selStart: number, selEnd: number, cmd: 'bold' | 'italic' | 'list' | 'link' | 'heading'): { text: string; selStart: number; selEnd: number }`.
  - `MarkdownEditor { value; onChange; maxLength; hint? }` — tab "Soạn" / "Xem trước"; xem trước gọi `renderMarkdown(v, { videoMode: 'placeholder' })` (DS-139).
  - `uploadFile(file: File, kind: 'image' | 'audio', deps: { xhr?: …; onProgress(p: number): void }): { promise: Promise<ApiResult<MediaRecord>>; cancel(): void }` — kiểm tra trước khi gửi: đuôi và `file.type` thuộc loại nhận, ≤ `LIMITS.uploadBytes`; đọc `width`, `height` của ảnh.
  - `MediaPicker { kind; value: MediaRef | null; onChange }`; `MediaChooserDialog { kind; onPick }` (D-10).
- **Test cases:**
  - `applyToolbar('abc', 0, 3, 'bold')` → `**abc**`, vùng chọn giữ chữ `abc`; `link` khi không chọn chữ → chèn `[chữ](https://)`.
  - `uploadFile` với file `.heic` → lỗi ngay "Chỉ nhận JPG, PNG hoặc WebP", không gửi request; file 21 MB → lỗi nêu dung lượng thật và giới hạn; `cancel()` → promise trả `network` đã huỷ, không có snackbar lỗi.
- **Acceptance criteria:** [ ] test xanh; [ ] trên điện thoại (thử `npm run dev` qua mạng LAN) chọn được ảnh từ thư viện ảnh và file ghi âm M4A.
- **Yêu cầu:** F-AD02, F-G07 (gợi ý dán link video), VAL-16, TD-10, TD-14, DS-139, CMP-52–CMP-55, CMP-64, PG-21 (phần tải lên); Review Focus 2.

#### T5.10 · Quản lý Reader (PG-11, PG-12)

- **Mục tiêu:** danh sách Reader (đổi thứ tự, thấy mục còn thiếu) và form sửa, thêm hồ sơ theo PG-12.
- **Phụ thuộc:** T4.9, T4.11, T5.9.
- **File:** Tạo `src/pages/admin/readers/index.astro`, `new.astro`, `[id].astro`, `src/components/admin/{EntityList,ReorderMode,ReaderForm,DeckPhotoList}.tsx`, `src/server/admin/readers.ts`, `tests/workers/admin-readers-pages.test.ts`, `tests/unit/reorder.test.ts`.
- **Interface:** `moveItem(ids: string[], index: number, dir: -1 | 1): string[]` (thuần, dùng chung cho mọi danh sách đổi thứ tự); `ReaderForm { initial: ReaderRecord | null; lineages; tools; mode: 'create' | 'edit'; viewer: AdminUser }`.
- **Các bước:** trang Astro gọi `listReadersForAdmin` / `getReaderForEdit` → truyền dữ liệu ban đầu vào island (không gọi API khi mở form, system-architecture.md mục 6) → island lưu qua `POST`/`PUT /api/admin/readers`.
- **Test cases:**
  - `moveItem(['a','b','c'], 0, -1)` → không đổi; `(…, 0, 1)` → `['b','a','c']`.
  - `/admin/readers` render đủ Reader theo `sort_order`, hồ sơ thiếu có "Còn thiếu N mục" đúng bằng `readerMissingFields(...).length`.
  - `/admin/readers/khong-co` → 404 trong khung.
  - `/admin/readers/new` có ô "Đường dẫn hồ sơ", không có khối Xoá; `/admin/readers/meo` không có ô đường dẫn.
  - Reader `jane` mở hồ sơ `meo` → có lời nhắc Q-A21, form vẫn sửa được.
  - Chọn "Dùng cùng file giới thiệu" → payload có `connection_audio_id === intro_audio_id`.
- **Acceptance criteria:** [ ] test xanh; [ ] E2E T6.2 kịch bản "Reader sửa hồ sơ" xanh.
- **Yêu cầu:** F-AD02, F-A03–F-A05, F-P04, VAL-13, CON-14, CON-17, Q-A05, Q-A14, Q-A21, DS-136, PG-11, PG-12, CMP-70; UF-08, UF-09.

#### T5.11 · Quản lý gói (PG-13, PG-14)

- **Mục tiêu:** chủ dự án thấy gói theo nhóm như trên website, sửa giá, phạm vi, kết quả, mô tả, Reader nhận gói.
- **Phụ thuộc:** T4.10, T4.11, T5.9, T5.10 (`moveItem`, `EntityList`).
- **File:** Tạo `src/pages/admin/packages/index.astro`, `new.astro`, `[id].astro`, `src/components/admin/{GroupedEntityList,PackageForm,DeliverablesChoice,OfferingChoice}.tsx`, `src/server/admin/packages.ts`, `tests/workers/admin-packages-pages.test.ts`, `tests/unit/package-form.test.ts`.
- **Test cases:**
  - Danh sách: mỗi nhóm một `h2` theo `sort_order`; gói chưa giá hiện "Chưa có giá" kèm chữ ẩn "website hiện Liên hệ"; gói không có Reader có thẻ "Website hiện Sắp ra mắt"; nhóm không có gói có link `/admin/packages/new?category=<id>`.
  - Đổi thứ tự trong nhóm → request gửi đủ mọi id, nối theo thứ tự nhóm.
  - Form: xem trước "Website hiện: 99.000đ"; bỏ chọn mọi Reader → ghi chú "Trang gói sẽ ghi Sắp ra mắt và không có nút Đặt lịch"; `method` không có lựa chọn Kinh Dịch.
  - `/admin/packages/new?category=vong-lap-tam-thuc` → select nhóm chọn sẵn.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD03, F-S02, F-S03, VAL-14, VAL-20–VAL-22, EX-10, EX-11, Q-C05, Q-C11, PG-13, PG-14.

#### T5.12 · Danh mục và chủ đề (PG-15, PG-16)

- **Mục tiêu:** sửa dòng chảy, công cụ (kèm ảnh bộ bài), nhóm dịch vụ và chủ đề tại chỗ; chặn chủ đề tình cảm ngay khi gõ.
- **Phụ thuộc:** T4.7, T4.8, T4.11, T5.9.
- **File:** Tạo `src/pages/admin/catalog.astro`, `src/pages/admin/topics.astro`, `src/components/admin/{CatalogList,SegmentedFilter,InUseDialog,RuleMessage,BoundaryNote}.tsx`, `src/server/admin/catalog.ts`, `tests/workers/admin-catalog-pages.test.ts`, `tests/unit/topic-rule.test.ts`.
- **Test cases:**
  - `/admin/catalog#cong-cu` mở đúng tab; mỗi dòng chảy có "Dùng trong hồ sơ: …".
  - Xoá công cụ đang dùng → hộp "Chưa xoá được" nêu Reader đang dùng (dữ liệu từ 409 `IN_USE`).
  - Chủ đề: gõ "hẹn hò" (trễ 250 ms) → `RuleMessage` "Nhóm không nhận xem về tình cảm", viền gold-700, Lưu bị chặn; API trả `romance_topic` cũng hiện cùng thông báo.
  - `BoundaryNote` cố định có ranh giới và link tới nội dung chung `scope_disclaimer`.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD02, F-AD03, F-AD05, VAL-13, VAL-15, BR-01, F-G11, PG-15, PG-16, CMP-72–CMP-75.

#### T5.13 · Hướng dẫn trải bài (PG-17, PG-18)

- **Mục tiêu:** chủ dự án (và Mèo cho Kinh Dịch) sửa ba hướng dẫn và infographic.
- **Phụ thuộc:** T4.12, T5.9, D-04.
- **File:** Tạo `src/pages/admin/guides/index.astro`, `src/pages/admin/guides/[method].astro`, `src/components/admin/{BlockList,GuideForm}.tsx`, `src/server/admin/guides.ts`, `tests/workers/admin-guides-pages.test.ts`.
- **Test cases:**
  - `/admin/guides` có đúng 3 hàng; hướng dẫn chưa có nội dung có trạng thái "Đang trống" với câu đúng như website đang hiện (ẩn mục).
  - `/admin/guides/ban-do-sao` mở hướng dẫn `astrology`; `/admin/guides/i_ching` → 404.
  - Form Tarot có hộp mẹo định dạng dòng `- {chủ đề}: N số` và nhắc Kinh doanh, Gia đình chưa có số lá (Q-C04).
  - Người viết Kinh Dịch gợi ý "Mèo", không có chữ "Hiền Minh".
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD06, F-D01–F-D04, F-D06, Q-M05, Q-C02, Q-C04, PG-17, PG-18, CMP-71.

#### T5.14 · Nội dung chung (PG-19)

- **Mục tiêu:** sửa 10 khoá nội dung chung, mỗi màn hình một khoá, biết rõ khoá hiện ở trang nào.
- **Phụ thuộc:** T4.12, T5.9, D-04.
- **File:** Tạo `src/pages/admin/content/index.astro`, `src/pages/admin/content/[key].astro`, `src/components/admin/ContentBlockForm.tsx`, `src/server/admin/content.ts`, `tests/workers/admin-content-pages.test.ts`.
- **Test cases:**
  - Danh sách 4 nhóm, 10 dòng; mỗi dòng có "Hiện ở: …" đúng bảng PG-19 (vd. `payment_summary` → Quy trình, Trang chủ, Gói dịch vụ).
  - `process_steps` và `reader_choice_guidance` có thông báo "Nội dung nguyên văn đã chốt với khách" (không khoá ô).
  - `scope_disclaimer` trống → trạng thái "Đang trống, website dùng câu mặc định"; các khoá khác trống → "website ẩn phần này".
  - `payment_summary` có gợi ý không ghi số tài khoản (Q-M13).
  - `/admin/content/khong-co` → 404.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD05, F-H01, F-H06, F-A01, F-A02, F-P01–F-P05, F-G11, BR-17, Q-M13, PG-19.

#### T5.15 · Thông điệp vũ trụ (PG-20)

- **Mục tiêu:** thêm từng thông điệp hoặc nhiều thông điệp một lúc, sửa, bật/tắt, xoá; không tắt được thông điệp cuối.
- **Phụ thuộc:** T4.14, T5.8.
- **File:** Tạo `src/pages/admin/blessings.astro`, `src/components/admin/{BlessingList,BulkBlessingAdd,LoadMore,ListSection}.tsx`, `src/components/admin/lib/bulk-blessing.ts`, `tests/unit/bulk-blessing.test.ts`, `tests/workers/admin-blessings-page.test.ts`.
- **Interface:** `splitBlessings(text: string): { items: string[]; tooLong: number[] }` (ngăn bằng dòng trống, bỏ khoảng trắng thừa, `tooLong` là số thứ tự từ 1); `runBulkAdd(items, post, onProgress): Promise<{ added: number; remaining: string[] }>` (dừng ở lỗi đầu tiên, trả phần chưa thêm).
- **Test cases:**
  - `splitBlessings('A\n\nB\n\n\n C ')` → `['A','B','C']`; đoạn thứ 2 dài 1.001 ký tự → `tooLong = [2]`.
  - `runBulkAdd` lỗi ở mục 3/5 → `added = 2`, `remaining` là mục 3–5, không gửi lặp mục 1–2.
  - Trang: chỉ còn một thông điệp đang bật → công tắc và nút Xoá của nó bị tắt, có dòng giải thích.
  - Bộ lọc "Đang tắt" khi không có → `ListBlank` + "Xem tất cả".
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD07, F-U01, VAL-17, EX-13, Q-M07, PG-20, CMP-77, CMP-78, CMP-80, CMP-81.

#### T5.16 · Thư viện ảnh và audio (PG-21)

- **Mục tiêu:** tải nhiều file lên một lúc, xem file đang dùng ở đâu, xoá file không dùng.
- **Phụ thuộc:** T4.6, T5.9, D-08.
- **File:** Tạo `src/pages/admin/media.astro`, `src/components/admin/{MediaLibrary,MediaFileCard}.tsx`, `tests/workers/admin-media-page.test.ts`.
- **Test cases:**
  - File có `used_in` → nút Xoá tắt kèm "Gỡ file khỏi nơi đang dùng thì mới xoá được."; file không dùng → xoá được, biến mất khỏi danh sách.
  - Xoá gặp 409 `IN_USE` (vừa được gắn ở nơi khác) → thông báo vàng nêu nơi vừa gắn.
  - Lọc Ảnh/Audio gọi `GET /api/admin/media?kind=…`; "Xem thêm" tải trang kế.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD02, VAL-16, TD-14, PG-21, CMP-54, CMP-55.

#### T5.17 · Cài đặt chung (PG-22)

- **Mục tiêu:** chủ dự án đổi link form chung và các link liên hệ, thử link ngay sau khi lưu; Reader thấy thẻ chặn.
- **Phụ thuộc:** T4.13, T5.8.
- **File:** Tạo `src/pages/admin/settings.astro`, `src/components/admin/SettingsForm.tsx`, `tests/workers/admin-settings-page.test.ts`.
- **Test cases:**
  - Owner: form có 4 trường; "Mở thử" tắt khi ô trống hoặc chưa phải `https://`; nhập `http://…` → câu lỗi riêng cho `http://`.
  - Reader: status 200 với thẻ chặn trong khung (`AccessGate variant="inline"`), form **không có trong DOM**, không lộ giá trị link.
  - Lưu xong khi link form vừa đổi → nhắc thử lại các nút Đặt lịch và tự sửa danh sách Reader/gói trong Google Form (EX-20, TR-02).
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD10, VAL-23, EX-20, TR-02, Q-M22, PG-22, CMP-61.

#### T5.18 · Nhật ký thay đổi (PG-23) và trang 500 quản trị

- **Mục tiêu:** xem ai sửa gì, lúc nào, trước và sau; chép lại nội dung cũ khi sửa nhầm. Lỗi render trang quản trị hiện trang 500 có mã request.
- **Phụ thuộc:** T4.5, T5.7.
- **File:** Tạo `src/pages/admin/history.astro`, `src/components/admin/AuditLog.astro`, `src/shared/audit-diff.ts`, `tests/unit/audit-diff.test.ts`, `tests/workers/admin-history-page.test.ts`. Sửa `src/middleware.ts` (bắt lỗi `/admin*` → `AccessGate status=500`).
- **Interface:** `diffFields(before: unknown, after: unknown): { path: string; before: string | null; after: string | null }[]` (chỉ trường đổi; mảng so theo toàn bộ giá trị).
- **Test cases:**
  - `diffFields({ a: 1, b: { vi: 'x' } }, { a: 1, b: { vi: 'y' } })` → `[{ path: 'b.vi', before: 'x', after: 'y' }]`.
  - Nhóm theo ngày giờ VN: dòng `2026-12-01T17:30:00Z` nằm dưới ngày 02/12/2026.
  - Lọc theo `entity_type=reader` qua query string giữ khi bấm "Xem thêm".
  - Lỗi ném trong trang `/admin/readers` → status 500, có mã request, không lộ stack.
- **Acceptance criteria:** [ ] test xanh; [ ] không có nút khôi phục (ĐX).
- **Yêu cầu:** TR-18, AR-07, PG-23, PG-24 (500), CMP-79, NFR-05 (ngày dd/mm/yyyy).

### M6 · Testing

Unit và integration của từng chức năng đã nằm trong M1–M5. M6 kiểm tra những gì chỉ thấy được khi ghép các phần lại.

#### T6.1 · Test tích hợp xuyên luồng

- **Mục tiêu:** chứng minh các luồng UF chạy đúng từ API ghi tới HTML công khai, trong một Worker thật (workerd, D1/R2 local).
- **Phụ thuộc:** M4, M5.
- **File:** Tạo `tests/workers/flows/booking-link.test.ts`, `content-update.test.ts`, `add-reader.test.ts`, `topics-never-romance.test.ts`.
- **Test cases:**
  - **Test bắt buộc 1 (trọn luồng):** owner `PUT /api/admin/site-settings` link mới → `SELF.fetch('/ve-chung-toi')` và `SELF.fetch('/dich-vu/tarot-basic')` → mọi nút "Đặt lịch" có `href` mới; reader gọi cùng API → 403, HTML không đổi.
  - **Test bắt buộc 2:** `SELF.fetch('/')` và `/quy-trinh` → nút đặt lịch `href="/ve-chung-toi#reader"`, không chứa link form.
  - **Test bắt buộc 3:** `SELF.fetch('/api/blessing/today?seed=s1')` hai lần cùng ngày → cùng `id`; tắt mọi thông điệp trừ một → luôn ra id đó.
  - **Test bắt buộc 4 (trọn luồng):** `POST /api/admin/topics` "Tình cảm" → 400; chèn thẳng D1 một chủ đề "hẹn hò" → `/`, `/dich-vu`, `/dich-vu/tarot-basic` không chứa "hẹn hò".
  - **UF-08:** Reader `PUT` hồ sơ của mình → `audit_log` có dòng mới; `purge` được gọi; `/ve-chung-toi` hiện mô tả mới ngay.
  - **UF-09 / CON-14:** owner tạo Reader thứ tư, gắn media, bật hiện, thêm vào offering của `tarot-basic` → Reader xuất hiện ở `/ve-chung-toi` và trang gói, không sửa code.
- **Acceptance criteria:** [ ] mọi test xanh trong `npm run test:workers`.
- **Yêu cầu:** CLAUDE.md bốn test bắt buộc; UF-01, UF-02, UF-06, UF-08, UF-09; CON-14; NFR-07.

#### T6.2 · E2E trên khung hình điện thoại (chờ D-02)

- **Mục tiêu:** kiểm hành vi trên trình duyệt thật mà test Node không thấy: menu, `<details>`, audio, localStorage, island quản trị, 409 giữa hai tab.
- **Phụ thuộc:** M5, D-02.
- **File:** Tạo `playwright.config.ts` (project `mobile-chromium` 390×844 và `mobile-webkit`; `webServer` chạy `npm run dev` với D1 local đã migrate + seed + dữ liệu E2E, `DEV_ADMIN_EMAIL` là owner), `tests/e2e/fixtures/seed-e2e.sql` (3 Reader đủ nội dung, đang hiện, media giả), `tests/e2e/public.spec.ts`, `tests/e2e/admin.spec.ts`. Sửa `package.json` (script `test:e2e`), `.github/workflows/ci.yml` (job E2E chạy sau test).
- **Test cases:**
  - **UF-01:** Trang chủ → thẻ gói Tarot basic → trang gói → nút "Đặt lịch" của Mèo có `href` = link form, `target="_blank"` (không mở tab thật).
  - **UF-02:** Trang chủ → "Chọn Reader và đặt lịch" → cuộn tới `#reader`; bấm "Chi tiết" của Lan Uyên → mở; bấm lại → "Thu gọn".
  - `/huong-dan-trai-bai#kinh-dich` mở sẵn mục Kinh Dịch.
  - Audio: bấm phát Mèo rồi phát Jane → chỉ Jane đang phát.
  - **UF-06:** `/thong-diep-vu-tru` hiện thông điệp; tải lại → cùng chữ; xoá localStorage, chặn localStorage bằng `addInitScript` → vẫn hiện thông điệp.
  - Menu điện thoại: mở, Esc đóng, focus trở về nút menu.
  - **Quản trị:** sửa mô tả ngắn của Mèo → Lưu → "Đã lưu" → mở `/ve-chung-toi` thấy mô tả mới.
  - **Review Focus 1:** mở hồ sơ Mèo ở hai tab, lưu tab 1, lưu tab 2 → tab 2 hiện thông báo 409, phần đã sửa ở ô chỉ đọc, Lưu tắt tới khi "Tải lại bản mới nhất".
  - Upload ảnh JPEG nhỏ ở PG-12 → thanh tiến độ → ảnh mới hiện, "Ảnh mới sẽ lên website khi bạn bấm Lưu".
  - Thêm 3 thông điệp bằng "Thêm nhiều thông điệp một lúc" → danh sách tăng 3.
  - Chủ đề "Hẹn hò" → không lưu được.
- **Acceptance criteria:** [ ] `npm run test:e2e` xanh ở local và CI; [ ] chạy dưới 5 phút.
- **Yêu cầu:** NFR-01, NFR-03 (một phần), F-G05, F-G06, F-U01, F-AD02, F-AD05, F-AD07, DS-137, UF-01, UF-02, UF-06, UF-08; system-architecture.md mục 10 (E2E).

#### T6.3 · Kiểm thử phi chức năng và trên thiết bị thật

- **Mục tiêu:** đo và ghi lại hiệu năng, ngân sách, khả năng tiếp cận, tương thích trình duyệt trong ứng dụng trước khi ra mắt.
- **Phụ thuộc:** M5; phần đo trên production thuộc T7.4.
- **File:** Tạo `scripts/check-budgets.mjs`, `tests/unit/check-budgets.test.ts`, `docs/implementation/test-report.md`. Sửa `.github/workflows/ci.yml` (chạy `node scripts/check-budgets.mjs` sau `build`).
- **Interface:** `measureBudgets(distDir: string): { page: string; jsGzip: number; cssGzip: number }[]` và `checkBudgets(rows, { js: 20480, css: 30720 }): string[]` (danh sách vi phạm), dùng `node:zlib`.
- **Các bước:**
  1. Viết và nối `check-budgets` vào CI.
  2. Chạy kiểm tra tay theo bảng dưới, ghi kết quả vào `test-report.md` (thiết bị, phiên bản, đạt/không, ảnh chụp nếu lỗi).

  | Hạng mục | Cách kiểm | Đạt khi |
  |---|---|---|
  | NFR-03 | Mở 7 trang công khai và `/admin` trong trình duyệt của Zalo, Facebook, Messenger trên iOS và Android; iOS Safari; Android Chrome | Hiển thị đúng, audio phát được, thông điệp hiện, nút Đặt lịch mở Google Form |
  | NFR-04 | Bàn phím (Tab, Enter, Esc) qua mọi trang; VoiceOver hoặc TalkBack trên thẻ Reader, `<details>`, audio; kiểm độ tương phản các cặp màu mới phát sinh so với design-system.md mục 4.2 | Dùng được không cần chuột; tương phản chữ ≥ 4,5:1 |
  | NFR-01 | Mọi trang ở 360, 390, 430 px | Không cuộn ngang; vùng chạm ≥ 44 px |
  | NFR-02, AR-02 | Lighthouse mobile trên bản `npm run build` + `wrangler dev`; đo lại trên production ở T7.4 | LCP Trang chủ ≤ 2,5 s (mục tiêu ĐX, ghi số đo); CPU render Trang chủ dưới 10 ms |
- **Test cases:** `checkBudgets` với trang JS 21.000 byte → trả một vi phạm nêu tên trang; dưới ngưỡng → mảng rỗng.
- **Acceptance criteria:** [ ] CI chặn khi vượt ngân sách; [ ] `test-report.md` có đủ các dòng của bảng trên; lỗi tìm được ghi thành task sửa trước T7.5.
- **Yêu cầu:** NFR-01–NFR-04, AR-02, design-system.md mục 13, 16.2, TR-06 (trình duyệt trong ứng dụng).

### M7 · Triển khai và vận hành

#### T7.1 · Tài nguyên Cloudflare và production trước khi có tên miền

- **Mục tiêu:** Worker production chạy ở `*.workers.dev` với D1, R2 thật; Access bảo vệ toàn bộ hostname để Reader bắt đầu nhập nội dung.
- **Phụ thuộc:** M2; **Q-M23** (tài khoản Cloudflare đứng tên ai) phải chốt trước.
- **File:** Sửa `wrangler.jsonc` (`database_id` thật, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `MEDIA_BASE_URL` là URL `r2.dev` tạm). Tạo `docs/operations/runbook.md` (mục "Dựng môi trường").
- **Các bước:**
  1. Trên tài khoản giữ lâu dài: tạo D1 `tmt-content` (location hint `apac`), R2 `tmt-media`, `tmt-backups`; bật Workers Observability.
  2. Tạo ứng dụng Access cho hostname `workers.dev` của Worker, chính sách chỉ các email được cấp, OTP qua email, phiên 30 ngày (GĐ).
  3. `wrangler d1 migrations apply DB --remote`; cấp quyền owner đầu tiên bằng `npm run admin-user -- add … --remote`.
  4. Deploy tay lần đầu; kiểm tra.
- **Test cases (kiểm tay):** mở `https://<worker>.workers.dev/` khi chưa đăng nhập → trang đăng nhập Access (khách truy cập không thấy site); đăng nhập email được cấp → vào `/admin`; email không có trong `admin_users` → trang 403; `curl /api/admin/me` không cookie → bị Access chặn.
- **Acceptance criteria:** [ ] các bước trên ghi trong runbook đủ để làm lại; [ ] không token nào nằm trong repo.
- **Yêu cầu:** system-architecture.md mục 3, 8; TD-01, TD-11, AR-08; NFR-08, NFR-09, CON-05.

#### T7.2 · Triển khai tự động (CD)

- **Mục tiêu:** push vào `main` thì kiểm tra, áp migration, deploy, smoke test; hỏng thì quay lui được.
- **Phụ thuộc:** T7.1, T1.1.
- **File:** Sửa `.github/workflows/ci.yml` (job `deploy` chỉ cho `main`). Sửa `docs/operations/runbook.md` (mục "Deploy và quay lui").
- **Các bước:** job `deploy` cần job kiểm tra xanh → `wrangler d1 migrations apply DB --remote` → `wrangler deploy` → smoke test `GET /api/health` = 200 (khi có Access trên toàn hostname: dùng service token của Access lưu trong GitHub Secrets, hoặc chỉ chạy smoke test sau T7.4). Token Cloudflare quyền tối thiểu (Workers, D1, R2) trong GitHub Secrets.
- **Test cases (kiểm tay):** một commit nhỏ vào `main` → deploy xanh; cố ý làm smoke test hỏng ở nhánh thử → job đỏ; `wrangler rollback` về bản trước chạy được.
- **Acceptance criteria:** [ ] migration luôn chạy trước deploy; [ ] runbook có lệnh quay lui code và Time Travel.
- **Yêu cầu:** TD-22, system-architecture.md mục 8, NFR-11.

#### T7.3 · Sao lưu hằng tuần và quy trình khôi phục

- **Mục tiêu:** có bản xuất D1 hằng tuần trong `tmt-backups` (giữ 26 tuần) và quy trình khôi phục đã thử.
- **Phụ thuộc:** T7.1.
- **File:** Tạo `.github/workflows/backup.yml`. Sửa `docs/operations/runbook.md` (mục "Sao lưu và khôi phục").
- **Các bước:** workflow lịch hằng tuần: `wrangler d1 export tmt-content --remote --output backup-<ngày>.sql` → `wrangler r2 object put tmt-backups/d1/…` → đặt lifecycle rule 26 tuần trên bucket. Viết quy trình: Time Travel (`wrangler d1 time-travel restore`), khôi phục từ file SQL vào database mới, khôi phục một bản ghi từ `audit_log`.
- **Test cases (kiểm tay):** chạy workflow bằng `workflow_dispatch` → có file trong bucket; nhập file đó vào một D1 thử → số dòng các bảng khớp; Time Travel về 5 phút trước trên D1 thử chạy được.
- **Acceptance criteria:** [ ] một lần khôi phục thử thành công, ghi thời gian thực hiện (RTO mục tiêu ≤ 1 giờ).
- **Yêu cầu:** TD-23, NFR-11, system-architecture.md mục 9.5, AR-07.

#### T7.4 · Chuyển sang tên miền riêng và bật cache

- **Mục tiêu:** website công khai chạy trên tên miền riêng, cache HTML ở edge, Access chỉ bảo vệ `/admin*` và `/api/admin/*`, `workers.dev` tắt.
- **Phụ thuộc:** T7.2; tên miền đã trỏ nameserver về Cloudflare (Q-M23).
- **File:** Sửa `wrangler.jsonc` (route tên miền, `MEDIA_BASE_URL = https://media.<tên-miền>`, `ACCESS_AUD` mới, `workers_dev: false`, tắt preview URL). Sửa `docs/operations/runbook.md` (mục "Chuyển tên miền").
- **Các bước:** theo system-architecture.md mục 8 ("Nhập nội dung trước khi có tên miền", bước 1–4); bật Workers Cache; kiểm tra giới hạn hiện hành của Workers Cache (AR-03), nếu không phù hợp thì dùng phương án dự phòng của TD-15 và báo lại trước khi làm.
- **Test cases (kiểm tay):**
  - `curl -I https://<tên-miền>/` hai lần → lần hai phục vụ từ cache; sửa mô tả một Reader trong admin → tải lại `/ve-chung-toi` thấy ngay (purge theo tag).
  - `https://<tên-miền>/admin` → trang đăng nhập Access; `https://<worker>.workers.dev/` → không truy cập được.
  - Ảnh, audio tải từ `media.<tên-miền>` với `Cache-Control: immutable`; audio tua được (Range).
  - Đo lại LCP Trang chủ, CPU (T6.3).
- **Acceptance criteria:** [ ] các kiểm tra trên đạt; [ ] dữ liệu Reader đã nhập trước đó còn nguyên (cùng database, bucket).
- **Yêu cầu:** TD-13, TD-15, AR-03, AR-08, NFR-02, NFR-07, system-architecture.md mục 8, 9.1.

#### T7.5 · Tài liệu vận hành, hướng dẫn sử dụng và kiểm tra trước ra mắt

- **Mục tiêu:** người bảo trì và Reader tự vận hành được; ra mắt khi đủ điều kiện.
- **Phụ thuộc:** T7.4, T6.3; nội dung thật (Q-M06, TR-15).
- **File:** Hoàn thiện `docs/operations/runbook.md`; tạo `docs/operations/admin-guide.md`, `docs/implementation/launch-checklist.md`. Sửa `CLAUDE.md` (tình trạng dự án).
- **Các bước:**
  1. Runbook: cấp quyền người mới (thêm email vào Access + `npm run admin-user`), thu quyền khi Reader nghỉ (tắt `admin_users`, gỡ email Access, tắt `readers.is_active`), đổi link form (EX-20), khôi phục, theo dõi dashboard (request, lỗi, CPU, dòng đọc D1), khi gần hạn mức gói Free thì trình khách phương án có phí (CON-05).
  2. Hướng dẫn Reader (tiếng Việt, có ảnh chụp điện thoại): đăng nhập bằng mã OTP, đánh dấu thư của Cloudflare "không phải thư rác" (AR-06), "khôi phục" khi mất quyền = liên hệ người bảo trì (D-01), sửa hồ sơ, tải ảnh và audio, bật "Hiện trên website", thoả thuận chỉ sửa phần của mình (Q-A21), nhắc tự sửa Google Form khi đổi Reader, gói, chủ đề (TR-02).
  3. Checklist ra mắt: link Google Form thật trong `site_settings`; fanpage, Messenger, email thật; Reader và gói đủ nội dung đã bật; bỏ nội dung tạm; mọi mục T6.3 đạt; sao lưu tuần đầu có file.
- **Test cases (kiểm tay):** một Reader làm theo `admin-guide.md` trên điện thoại của mình, tự đổi ảnh đại diện mà không cần hỏi thêm.
- **Acceptance criteria:** [ ] checklist ra mắt đủ dấu; [ ] chủ dự án xác nhận ra mắt.
- **Yêu cầu:** NFR-11, AR-05, AR-06, TR-02, TR-15, EX-20, UF-08, UF-09, system-architecture.md mục 9.5, CON-17.

---

## 7. Ma trận truy vết

Mọi yêu cầu có trong `docs/requirements/` đều ở một trong hai bảng: có task triển khai (7.1) hoặc có lý do không có task (7.2).

### 7.1. Yêu cầu có task triển khai

| Yêu cầu | Task |
|---|---|
| **Test bắt buộc 1** (nút Đặt lịch trên thẻ Reader, trang gói = `booking_form_url`) | T2.7, T4.2, T4.13, T5.1, T5.2, T5.3, T6.1, T6.2 |
| **Test bắt buộc 2** (nút Trang chủ, Quy trình → danh sách Reader) | T5.1, T5.4, T6.1 |
| **Test bắt buộc 3** (thông điệp hợp lệ, cùng ngày cùng thông điệp) | T4.1, T5.5, T6.1, T6.2 |
| **Test bắt buộc 4** (không có chủ đề tình cảm) | T2.2, T2.3, T4.3, T4.8, T5.3, T5.12, T6.1 |
| F-G01, NFR-01, CON-01 | T1.4, T5.1, T5.7, T6.2, T6.3 |
| F-G02, CON-04, CON-15 | T1.4, T5.1 |
| F-G03, F-G04 | T5.1 |
| F-G05, INT-10 | T5.1, T5.2, T6.2 |
| F-G06 | T5.1, T5.2, T5.4, T6.2 |
| F-G07, INT-09 | T2.8, T5.1, T5.9 |
| F-G08, INT-07, BR-08, CON-09 | T2.7, T5.1, T5.3 |
| F-G11, BR-01, CON-11, VAL-15 | T2.2, T4.3, T4.8, T4.12, T5.3, T5.12, T5.14 |
| F-H01, F-H02, F-H03, F-H04, F-H05, F-H06 | T4.4, T5.4, T5.5 |
| F-A01, F-A02, F-A03, F-A04, F-A05, F-A06, BR-13, BR-14 | T4.2, T5.2 |
| F-S01, F-S02, F-S03, F-S05, BR-12, CON-12 | T4.3, T5.3 |
| F-P01, F-P02, F-P03, F-P04, F-P05, BR-17 | T2.3, T4.4, T4.12, T5.4, T5.14 |
| F-D01, F-D02, F-D03, F-D04, F-D06, BR-03, BR-04, BR-05 | T4.4, T4.12, T5.4, T5.13 |
| F-B04 (phía website: ranh giới tình cảm), EX-03 (phía website) | T4.3, T5.3 |
| F-O04, F-O05 (phía website: kết quả nhận được, phạm vi đồng hành) | T4.3, T5.3 |
| EX-02 (phía website: chỉ hiện Reader nhận gói) | T4.3, T5.3 |
| EX-15, EX-16, TR-04 (phía website: chỉ hiển thị quy tắc, không kiểm tra số) | T4.4, T5.4 |
| EX-04, EX-23 (phía website: đăng quy định huỷ, hoàn tiền) | T4.4, T5.4 |
| F-U01, BR-15, INT-11, VAL-17, EX-13 | T4.1, T4.14, T5.5, T5.15 |
| F-AD01, NFR-09 | T3.1–T3.5, T5.7, T7.1 |
| F-AD02, BR-16, BR-18, CON-06, CON-17 | T4.6, T4.7, T4.9, T5.9, T5.10, T5.12, T5.16 |
| F-AD03 | T4.10, T5.11 |
| F-AD05 | T4.8, T4.12, T5.12, T5.14 |
| F-AD06 | T4.12, T5.13 |
| F-AD07 | T4.14, T5.15 |
| F-AD10 (ĐX, làm theo quyết định của người bảo trì), INT-03 | T2.7, T3.3, T4.13, T5.17 |
| BR-02 | T2.3, T4.10 |
| BR-06 (phía website) | T5.2, T5.3 |
| BR-09, BR-10, BR-11 (phía website: đăng quy định, kết quả, phạm vi) | T4.3, T4.4, T5.3, T5.4 |
| VAL-13 | T2.1, T4.7, T4.9, T5.10 |
| VAL-14, VAL-20, VAL-21, VAL-22 | T2.1, T4.10, T5.11 |
| VAL-16 | T4.6, T5.9, T5.16 |
| VAL-19, NFR-06, TR-17, A-06 | T1.3, T2.1, T2.2, T5.8 (`EnglishFieldDisclosure`) |
| VAL-23 | T2.1, T2.7, T4.13, T5.17 |
| EX-10, EX-11 | T4.3, T4.10, T5.3, T5.11 |
| EX-20, TR-02 | T4.13, T5.17, T7.5 |
| EX-24 (vẫn đăng ký được khi không nghe audio) | T5.2 (không có bước nào chặn) |
| UF-01, UF-02 | T4.2, T4.3, T5.2, T5.3, T6.2 |
| UF-03, UF-04 | T4.4, T5.4 |
| UF-05 | T5.1, T5.3 (Messenger) |
| UF-06 | T4.1, T5.5, T6.2 |
| UF-08 | T4.5–T4.14, T5.7–T5.18, T6.1, T7.5 |
| UF-09, CON-14 | T3.4, T4.9, T5.10, T6.1, T7.5 |
| NFR-02 | T5.1, T6.3, T7.4 |
| NFR-03, TR-06 | T5.5, T6.3 |
| NFR-04 | T5.1, T6.3 |
| NFR-05 | T2.2, T5.18 |
| NFR-07 | T2.5, T6.1, T7.4 |
| NFR-08, CON-05, CON-16 | T7.1, T7.5 |
| NFR-11 | T7.2, T7.3, T7.5 |
| NFR-12 (tiêu đề, mô tả) | T5.6 |
| INT-01 | T4.2–T4.4 |
| INT-02 | M3, M4 |
| CON-02 (tiếng Anh làm sau) | T1.3 (cấu trúc sẵn) |
| CON-03, INT-08 (chèn chatbot về sau) | T2.6 (CSP), T5.1 (chỗ chèn script) |
| CON-13, NFR-10 | Global Constraints; T2.4 (log), T5.5 (localStorage) |
| TR-10 | T2.2 (`LIMITS`), T4.6, T5.8 |
| TR-18, AR-07 | T2.5, T4.5, T5.18, T7.3 |
| TR-09, TR-19, AR-01, AR-04 | T7.5 (theo dõi hạn mức), kiến trúc đã chấp nhận |
| TR-15 | T7.5 |
| TR-20, AR-05 | Phân lớp và test trong mọi task; T7.5 (runbook) |
| AR-02 | T6.3, T7.4 |
| AR-03 | T2.5, T7.4 |
| AR-06 | T7.5 |
| AR-08 | T7.1, T7.4 |
| AR-09, NFR-13, F-AD08 (chừa chỗ) | T4.6 (trần 20 MB đọc từ `LIMITS`) |
| TD-01 đến TD-26 | T1.1 (TD-03–05, 21, 22, 25), T1.2 (TD-17), T1.4 (TD-06), T2.1 (TD-07–09), T2.5 (TD-15, 24), T2.8 (TD-10, 26), T3.1–T3.3 (TD-11, 12), T4.1 (TD-16), T4.6 (TD-13, 14), T4.x (TD-18, 19), T7.1–T7.4 (TD-01, 22, 23); TD-02, TD-20 là nguyên tắc chung |
| DS-, CMP-, PG- | T1.4, T5.1–T5.18 (mỗi task ghi mã cụ thể) |

### 7.2. Yêu cầu không có task, và lý do

| Yêu cầu | Lý do |
|---|---|
| F-G09, F-AD11 (tiếng Anh) | Giai đoạn 2 (P2). Cấu trúc đã sẵn ở T1.3, T2.1 |
| F-A07, F-B02, VAL-12, VAL-18, VAL-24, F-S04 | Bỏ hoặc Chưa làm (Q-C01, Q-M22, Q-A16, Q-A13) |
| F-B01, F-B03, F-B04, F-B05, F-B06, F-B10, F-O01, F-O03, F-O04, F-O05 (phần vận hành), BR-06 (phần form, email), BR-07, BR-09, BR-10, BR-11 (phần vận hành), BR-19, UF-07, VAL-01, VAL-02, VAL-03, VAL-04, VAL-05, VAL-06, VAL-07, VAL-08, VAL-09, VAL-10, VAL-11, INT-04, INT-05, CON-07, CON-08, CON-10, EX-01, EX-02, EX-03, EX-04, EX-05, EX-06, EX-07, EX-09, EX-14, EX-15, EX-16, EX-17, EX-18, EX-19, EX-21, EX-22, EX-23 (phần vận hành), TR-01, TR-03, TR-04, TR-05, TR-07, TR-08, TR-12, TR-13, TR-14, TR-16, A-01, A-04, A-05 | Khách tự làm (CON-13): Google Form, Gmail, thanh toán, gửi kết quả, pháp lý. Website chỉ dẫn link và hiển thị quy định. EX-05, EX-17, EX-19, EX-22 đồng thời mang dấu Bỏ |
| F-G10, F-G12, F-U03, F-AD08, F-AD09, F-AD12, F-AD13, F-AD14, NFR-12 (Open Graph), INT-12, INT-13, EX-08, EX-12, chỉ số thành công | ĐX chưa duyệt: không làm. Kiến trúc đã chừa chỗ (vd. `can()` cho F-AD13, `LIMITS.uploadBytes` cho F-AD08) |
| F-G13, F-D05, F-U02, F-B07, F-B08, F-B09, F-AD04, F-O02, INT-06 | ĐX · Bỏ |
| A-02, A-03 | Giả định, không cần code riêng (không có tài khoản Querent; giá cố định nằm trong T4.10) |
| TR-11 | Đã xử lý ở thiết kế (design-system.md mục 4.2); T6.3 kiểm lại cặp màu mới |
| Q-xx còn mở | Không chặn code (mục 3); khi khách chốt thì sửa nội dung hoặc cấu hình, không đổi kế hoạch trừ Q-A23 (sửa `can()`), Q-M24 (sửa `LIMITS`, thêm nén ảnh nếu F-AD08 được duyệt) |

## 8. Ghi chú tự rà soát

- **Độ phủ:** mọi mã F-, BR-, VAL-, EX-, UF-, NFR-, CON-, INT- trong `docs/requirements/` có mặt ở 7.1 hoặc 7.2; bốn test bắt buộc của CLAUDE.md có test ở task sở hữu code và ở T6.1.
- **Nhất quán tên:** `AdminUser`, `AdminContext`, `commitWrite`, `assertFresh`, `readerMissingFields`, `LIMITS`, `renderMarkdown`, `getSiteSettings` được định nghĩa một lần (T2.x, T3.2, T4.9) và dùng đúng tên ở task sau. Tên của KH1 (`pickBlessing`, `loadPackagePage`, `ReaderView`…) giữ nguyên.
- **Khác với KH1:** schema có thêm `admin_users`, `audit_log` (T2.1); `display_name` ≤ 80 (D-03); AudioPlayer nâng cấp dần (D-06); `PackageCardView`, `PackagePageView`, `GuideView` thêm trường (T4.3, T4.4); i18n và token tách ra M1 (T1.3, T1.4).
- **Rủi ro thực hiện:** API Container của Astro 6 và cách lấy `ExecutionContext`/`ctx.cache.purge` qua adapter có thể khác mô tả; gặp khác biệt thì dừng và báo, không đổi cách test (KH1 Task 1 Step 4). Workers Cache là sản phẩm mới (AR-03): T7.4 kiểm lại trước khi bật.
