# Kế hoạch triển khai website The Masters Tarot

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Trạng thái:** v1.1 · đã duyệt 02/12/2026 (v1.0); sửa theo rà soát trước triển khai 02/12/2026. Các điểm sửa ở v1.1 (F1–F80) ghi ở mục 9; quyết định mới D-13 đến D-20 ở mục 3 là phán quyết của controller khi rà soát, người bảo trì kỹ thuật đã duyệt 02/12/2026. Bổ sung sau kiểm tra kế hoạch v1.1 (02/12/2026, K1–K21) ghi ở mục 9.2.

**Goal:** Xây website giới thiệu The Masters Tarot (7 trang công khai, trang quản trị cho người không rành kỹ thuật, API thông điệp vũ trụ) chạy trên một Cloudflare Worker, đáp ứng mọi yêu cầu XN và GĐ trong `docs/`.

**Architecture:** Một ứng dụng Astro 7 (từ T6.4, D-21; trước đó Astro 6) render phía server trên Cloudflare Workers. Trang công khai đọc D1 lúc render qua hàm *loader* (một `db.batch` mỗi trang), không gọi API. Trang quản trị là trang Astro có island Preact, ghi qua REST `/api/admin/*`; mọi thao tác ghi là một batch D1 kèm `audit_log` và xoá cache tag `site-html`. Đăng nhập quản trị bằng Cloudflare Access (OTP qua email), Worker tự xác minh JWT.

**Tech Stack:** Astro 7 (D-21, T6.4), `@astrojs/cloudflare` 14, Vite 8, Node ≥ 22.23.4 cho công cụ, TypeScript strict, Cloudflare Workers (D1, R2, Access, Workers Cache), Drizzle ORM + drizzle-kit, zod 4 (cài trực tiếp, D-14), markdown-it, jose, Preact (chỉ trang quản trị), Vitest + `@cloudflare/vitest-plugin` (tên mới của `@cloudflare/vitest-pool-workers`, D-14), Astro Container API, `node-html-parser` (chỉ trong test), Playwright (chỉ E2E, chờ duyệt ở D-02), ESLint, Prettier, GitHub Actions, wrangler.

**Spec (đọc cùng kế hoạch khi thực hiện):**
- Yêu cầu: [docs/requirements/](../requirements/) v0.5 (mã F-, BR-, VAL-, EX-, UF-, NFR-, CON-, INT-, TR-).
- Kiến trúc: [docs/architecture/](../architecture/) v1.0 (mã TD-, AR-): [system-architecture.md](../architecture/system-architecture.md), [database-design.md](../architecture/database-design.md), [api-specification.md](../architecture/api-specification.md), [technical-decisions.md](../architecture/technical-decisions.md).
- Thiết kế: [docs/design/](../design/) v1.0, duyệt nội bộ 02/12/2026 (mã DS-, CMP-, PG-): [design-system.md](../design/design-system.md), [component-library.md](../design/component-library.md), [page-specifications.md](../design/page-specifications.md), bản mẫu [prototype/](../design/prototype/).
- Chi tiết bước cho phần trang công khai: [Kế hoạch 1/3 "Nền tảng và trang công khai"](../superpowers/plans/2026-11-30-public-site-foundation.md), gọi tắt **KH1**.

---

## 1. Cách đọc kế hoạch

- Kế hoạch có **8 milestone (M0–M7)**, mỗi milestone gồm các task mã `T<milestone>.<số>` (riêng T7.1 tách thành T7.1a, T7.1b ở v1.1). Mã task mới, không trùng các tiền tố mã khác của dự án.
- Mỗi task ghi: **Mục tiêu**, **Phụ thuộc**, **File**, **Interface** (tên hàm, kiểu mà task sau dùng), **Các bước**, **Test cases**, **Acceptance criteria** (AC) và **Yêu cầu** được đáp ứng.
- Task nào đã có bước chi tiết ở KH1 thì ghi "**Chi tiết:** KH1 Task n". Người thực hiện đọc cả hai; **chỗ nào khác nhau thì theo kế hoạch này** (vd. schema ở T2.1 có thêm `admin_users`, `audit_log`). KH1 không đánh số lại; T0.1 ghi chú vào KH1 rằng kế hoạch này là kế hoạch tổng.
- Mọi task làm theo TDD: viết test trước, chạy thấy đỏ, viết code, chạy thấy xanh, commit. Test nằm **trong từng task**; M6 chỉ chứa test xuyên nhiều task (tích hợp luồng, E2E, phi chức năng).
- Mỗi task kết thúc bằng một commit (message tiếng Việt, tiền tố `feat:`, `test:`, `chore:`, `docs:`). Mọi AC luôn ngầm gồm: `npm run check`, `npm run lint`, `npm run format:check`, `npm test` đều xanh; từ T1.1 trở đi `npm run test:flows` (build rồi chạy `tests/flows/`) cũng xanh.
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
| 6. Testing | **M6** | Unit và integration đã nằm trong từng task (TDD). M6: test tích hợp xuyên luồng, E2E (Playwright, chờ D-02), kiểm thử phi chức năng và trên thiết bị thật; nâng Astro 7 (T6.4, D-21) |
| — | **M7** Triển khai và vận hành | Không có trong danh sách yêu cầu nhưng bắt buộc để truy vết NFR-11, TD-22, TD-23, AR-08: tài nguyên Cloudflare, CD, sao lưu, chuyển tên miền, tài liệu vận hành |

### 1.2. Thứ tự và phụ thuộc giữa milestone

```mermaid
flowchart LR
    M0[M0 Chốt quyết định] --> M1[M1 Foundation]
    M1 --> M2[M2 Backend Foundation]
    M2 --> M3[M3 Authentication]
    M2 --> M4a[M4 phần đọc: loader, thông điệp]
    M3 --> M4b[M4 phần ghi: API quản trị]
    M4a --> M4b
    M4a --> M5a[M5 trang công khai]
    M4b --> M5b[M5 trang quản trị]
    M5a --> M6[M6 Testing]
    M5b --> M6
    M2 --> M7a[M7 T7.1a tài nguyên, deploy đầu]
    M7a --> M7c[M7 T7.2 CD, T7.3 sao lưu]
    M3 --> M7b1[M7 T7.1b cấp quyền, kiểm tra admin: cần T3.4, T3.5, T5.7]
    M7a --> M7b1
    M5b -->|T5.7| M7b1
    M6 --> M7b[M7 T7.4, T7.5 ra mắt]
```

M4a gồm T4.1–T4.5; M4b gồm T4.6–T4.14. M4b phụ thuộc M4a vì test của T4.9–T4.12 dùng loader T4.2, T4.3 và `lastSaved` của T4.5 (F43). Sau M2: phần công khai (M4a → M5a) và M3 chạy song song được; phần quản trị (M4b → M5b) chờ cả M3 lẫn M4a. T7.1a làm sớm ngay sau M2 (và khi Q-M23 đã chốt); T7.1b làm khi đã có T7.1a, T3.4, T3.5 và T5.7 (T5.7 thuộc M5b và cần T4.9 của M4b cho thẻ "Hồ sơ của tôi", nên T7.1b đi sau đoạn M4b → T5.7, không bắt đầu ngay sau M4a), để Reader nhập nội dung qua `workers.dev` (system-architecture.md mục 8). T7.2 cần T4.1 (`/api/health`).

---

## 2. Global Constraints

Mọi task ngầm phải tuân thủ mục này.

- **Runtime:** code trong `src/` chạy trên workerd: không `fs`, không module native, không API chỉ có ở Node. Node.js ≥ 22 chỉ chạy công cụ build và test.
- **Dependency:** chỉ các thư viện ở system-architecture.md mục 3.1 (bản đã cập nhật ở T0.1 theo D-14: `@cloudflare/vitest-plugin`, `zod@^4` cài trực tiếp, `@playwright/test` khi D-02 được duyệt) cộng `node-html-parser` (dev, chỉ test). Công cụ kiểu và build (`typescript`, `@astrojs/check`, `@types/markdown-it`, plugin ESLint/Prettier) không thuộc danh sách thư viện runtime. Không thêm thư viện UI, CSS, nén ảnh, state management. Thêm bất kỳ thư viện nào khác là thay đổi lớn, phải hỏi.
- **Chỉ các file sau được import `cloudflare:workers`:** `src/server/db/client.ts`, `src/config/env.ts`, file route trong `src/pages/`. Mọi module khác nhận `db`, `cfg`, `ctx` qua tham số. Test `unit` (Node) không import hai file `client.ts`, `env.ts`.
- **Phân lớp:** route (`src/pages`) → service → repository (Drizzle). Route không chứa quy tắc nghiệp vụ, không gọi Drizzle. Service của module này chỉ gọi hàm đọc của module khác. Island Preact được import `src/shared/`, `src/i18n/`, `src/components/admin/**` và package npm chạy được trên trình duyệt; **không bao giờ** import `src/server/`, `src/config/`, `cloudflare:workers` (luật ESLint ở T5.8). `src/i18n/*` là thuần: không import `src/server/`, `src/config/`, `cloudflare:workers`.
- **Component công khai** trong `src/components/public/` chỉ nhận dữ liệu qua props; không đọc D1, không đọc env.
- **Chuỗi hiển thị:** mọi chuỗi cho người dùng cuối nằm trong `src/i18n/ui.vi.json` (trang công khai), `admin.vi.json` (nhãn quản trị), `errors.vi.json` (thông báo lỗi API và mẫu thông báo theo trường, D-15), gọi qua `t()`, `ta()`, `te()`. Không viết cứng tiếng Việt trong component, route, service.
- **Nội dung do admin quản lý** (ảnh, mô tả, audio, giá, link) đọc từ D1/R2, không viết cứng trong template.
- **Đặt tên:** bảng và cột D1 snake_case tiếng Anh, đúng database-design.md; thuộc tính TypeScript camelCase, **trừ** kiểu dữ liệu truyền qua API (wire type) trong `src/shared/api-types.ts`, viết snake_case đúng JSON; JSON của API snake_case. Ngoại lệ duy nhất trong `api-types.ts`: `AdminUser` (T2.4) là kiểu người dùng dùng chung cho server và props của island, không phải JSON của API, nên viết camelCase (`displayName`, `readerId`); JSON của `GET /api/admin/me` vẫn snake_case qua `handleMe` (T3.3). Kiểu chỉ dùng phía server (vd. `AuditRow`, `AuditPage` của T4.5) viết camelCase, nằm trong service, không dùng `Paged` (`Paged` là wire type). Dữ liệu ban đầu mà trang Astro truyền cho island (`…EditView`, `…Record`, `CatalogAdminView`, `BlessingAdminPage`, `LastSaved`) là wire type snake_case trong `api-types.ts`, vì island không được import `src/server/`.
- **Request id:** middleware tính request id một lần (`requestIdFrom`, T2.6), lưu `locals.requestId`, dùng cho header `X-Request-Id`, log và mã sự cố trên trang lỗi. Route truyền `locals.requestId` cho `errorResponse`; không tự sinh id khác.
- **Đọc trang công khai:** mỗi loader một `db.batch(...)`. Chỉ hiện bản ghi `is_active = 1`. Nội dung `NULL` thì ẩn cả phần đó, kể cả tiêu đề. Ngoại lệ: `scope_disclaimer` NULL hiện câu ranh giới mặc định trong i18n (F-G11); `/thong-diep-vu-tru` không có thông điệp thì hiện lá bài trống (EX-13, DS-133). Hướng dẫn có `option_reader_draws` NULL thì ẩn mục, không hiện "Đang cập nhật" (DS-134 bỏ).
- **Ghi dữ liệu:** mỗi thao tác ghi đi qua `commitWrite` (T2.5): đúng một `db.batch`, gồm một dòng `audit_log` với bản đầy đủ trước và sau (ngoại lệ: `sort-order` ghi một dòng cho mỗi id, F45); xong thì `waitUntil(purgeSiteHtml)`. Ngoài `write.ts`, `db.batch` chỉ dùng trong hàm chỉ đọc (loader, `list…ForAdmin`, `get…ForEdit`, `listMedia`, `getTodayBlessing`). Mọi `PUT` (trừ `sort-order`) bắt buộc `expected_updated_at`, sai thì 409 `STALE_WRITE` và không ghi.
- **Phân quyền:** không chặn theo Reader (Q-A21). Ngoại lệ duy nhất: `PUT /api/admin/site-settings` và trang `/admin/settings` chỉ cho `owner`. Mọi chỗ kiểm quyền gọi `can()` / `assertCan()` (T3.3), không so `role` trực tiếp; trang và mục menu cài đặt chung kiểm `can(user, 'update', 'site_settings')`. F-AD13 (chặn theo Reader) là ĐX, **không làm**.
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

D-01 đến D-12 được duyệt cùng kế hoạch v1.0 (02/12/2026). D-13 đến D-20 phát sinh khi rà soát trước triển khai; nguồn: **phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026**. Người bảo trì kỹ thuật đã duyệt D-13 đến D-20 ngày 02/12/2026 (trao đổi trực tiếp), nên khi ghi vào `docs/` (T0.1) cả 20 quyết định mang nguồn "theo quyết định của người bảo trì kỹ thuật (02/12/2026)". Các quyết định này đảo ngược được; cột "Phương án đề xuất" ghi cả chi phí nếu phải đổi. D-21 phát sinh sau M6 (08/12/2026), theo quyết định của người bảo trì kỹ thuật.

| Mã | Điểm cần chốt | Phương án đề xuất | Chặn task | Tài liệu cần sửa |
|---|---|---|---|---|
| D-01 | Milestone "Authentication" yêu cầu Register, Login, Logout, Password recovery | Theo kiến trúc đã duyệt: **không** làm đăng ký tự phục vụ, mật khẩu hay khôi phục mật khẩu. Ánh xạ như mục 1.1 | M3 | Không sửa (đã đúng TD-11) |
| D-02 | E2E: kiến trúc ghi Playwright "sau MVP, không bắt buộc"; bạn yêu cầu E2E | Thêm devDependency `@playwright/test`, chạy E2E trên khung hình điện thoại ở local và CI (T6.2). Đây là dependency mới nên cần bạn duyệt rõ | T6.2 | system-architecture.md mục 3.1, 10; technical-decisions.md TD-21 |
| D-03 | `display_name`: CHECK D1 1–80, api-specification.md ghi 120 | 80 (khớp CHECK và bản mẫu) | T4.9 | api-specification.md mục 3.8, 6.3 |
| D-04 | Route quản trị chưa ghi trong kiến trúc: danh sách hướng dẫn, màn hình sửa từng khoá nội dung chung, tham số `[method]` | `/admin/guides`, `/admin/guides/[method]` với `tarot`, `ban-do-sao`, `kinh-dich` (ánh xạ sang `tarot`, `astrology`, `i_ching` của API), `/admin/content`, `/admin/content/[key]` | T5.13, T5.14 | system-architecture.md mục 4.4; api-specification.md mục 6.6 (ghi chú ánh xạ slug quản trị → `method` của API; route quản trị nằm ở system-architecture.md mục 4.4, không thêm vào api-specification.md mục 4) |
| D-05 | Ngắt dòng trong Markdown | `markdown-it` với `breaks: true` (như KH1 Task 7) | T2.8 | system-architecture.md mục 7.3, technical-decisions.md TD-10 |
| D-06 | AudioPlayer: KH1 kiểm tra `controls`; thiết kế (CMP-48) dùng nút tự dựng | Nâng cấp dần: server render `<audio controls preload="none">` dùng được khi không có JS; script thay bằng nút tự dựng theo CMP-48. `kind` là prop bắt buộc (bỏ giá trị mặc định `'intro'` của KH1). Test cả hai trạng thái | T5.1 | component-library.md CMP-48 (mục Cấu tạo), CMP-26 (`aria-label` đặt trên nút đã nâng cấp; không JS thì dùng `controls` gốc), mục 12; KH1 Task 11 |
| D-07 | Quy ước Markdown để render `process_steps`, `reader_choice_guidance`, dòng số lá trong `option_self_draw` | Parser chấp nhận cách viết của dữ liệu khởi tạo (giữ nguyên văn brief). `process_steps`: danh sách (`1.` hoặc `-`) → khối `.steps`, bỏ tiền tố `Bước N:` ở đầu mục; đoạn sau danh sách → `.steps-after`; không có danh sách thì hiện văn xuôi (`parseSteps`, T4.4). `reader_choice_guidance`: cả khối bọc trong `figure.intuition`. Dòng bắt đầu bằng `-`, `*` hoặc `N.` có dạng `{chủ đề}: N số` (cho phép chữ hoặc dấu câu sau `số`) trong `option_self_draw` (Tarot) → `TopicCountList`; dòng không khớp hiện chữ thường (`parseTopicCounts`, T4.4) | T4.4, T5.4 | component-library.md CMP-38, CMP-39, CMP-44 |
| D-08 | Thư viện media cần biết file đang dùng ở đâu; `GET /api/admin/media` chưa trả | Thêm `used_in: Usage[]` (kiểu `Usage = { entity_type, entity_id, label }` của D-17) và `uploaded_by` (email) vào mỗi item của `GET /api/admin/media`; `uploaded_by` có cả trong response 201 của upload. `used_in` tính theo tập cho cả trang (một truy vấn `UNION ALL` hoặc ≤ 6 truy vấn `IN (…)`, trong một batch đọc), không truy vấn từng file | T4.6, T5.16 | api-specification.md mục 6.9; database-design.md mục 7 |
| D-09 | Trang 500 khi D1 lỗi không đọc được `site_settings` | Ẩn link liên hệ (như bản mẫu); không đổi kiến trúc | T5.6 | Không |
| D-10 | Hộp "Chọn từ thư viện" của `MediaPicker` chưa thiết kế | Làm hộp đơn giản: danh sách từ `GET /api/admin/media?kind=`, `LoadMore` (T5.8), bấm một file để chọn; dùng lớp CSS thẻ media chung `.mf-*` do T5.9 định nghĩa (T5.16 dùng lại) và `ConfirmDialog` | T5.9 | page-specifications.md mục 5.1 |
| D-11 | Ràng buộc `packages_active_complete` làm lúc ra mắt chỉ Tarot basic hiện | Giữ ràng buộc; gói nào có đủ mô tả mới bật. Không đổi mô hình dữ liệu | T4.10 | page-specifications.md mục 5.3 #1; component-library.md mục 12 mục 1 |
| D-12 | Slug gói nhóm 3: bản mẫu `giai-ma-su-menh`, KH1 `giai-ma-su-menh-linh-hon` | `giai-ma-su-menh-linh-hon` (KH1) | T2.3 | page-specifications.md mục 5.3 #2 |
| D-13 | Chỗ để dữ liệu khởi tạo: system-architecture.md mục 7.4 và database-design.md mục 11 ghi thư mục `seed/`; KH1 và kế hoạch dùng migration `0001` | Dữ liệu khởi tạo là migration `migrations/0001_initial_content.sql`; `seed/` chỉ chứa script cấp quyền quản trị (T3.4). Khớp KH1, tránh hai đường nạp dữ liệu. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: chuyển SQL sang `seed/` | T2.3 | system-architecture.md mục 4.3 (cây thư mục), 7.4; database-design.md mục 11 |
| D-14 | Tên gói test và dependency thực tế: kiến trúc ghi `@cloudflare/vitest-pool-workers` (npm đã đổi tên), zod qua `astro/zod`, chưa ghi công cụ phát triển | Ghi `@cloudflare/vitest-plugin` (tên mới, không phải dependency mới); `zod@^4` cài trực tiếp (island không phụ thuộc `astro/zod`); `@playwright/test` (D-02); `typescript`, `@astrojs/check`, `@types/markdown-it`, plugin ESLint/Prettier là công cụ, ngoài danh sách thư viện runtime. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: chỉ sửa tài liệu | T1.1 | system-architecture.md mục 3.1, 10; technical-decisions.md TD-21; CLAUDE.md (dòng "Test") |
| D-15 | Chỗ để thông báo lỗi API: api-specification.md mục 3.4 ghi `admin.vi.json`; KH1 và kế hoạch dùng `errors.vi.json` (cũng phục vụ `/api/blessing/today` công khai) | Thông báo lỗi API và mẫu thông báo theo trường nằm trong `src/i18n/errors.vi.json`; mỗi file một mối quan tâm. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: đổi tên file | T1.3, T2.4 | api-specification.md mục 3.4; system-architecture.md (dòng `i18n/` trong cây thư mục mục 4.3) |
| D-16 | CSP `img-src` chặn ảnh chờ YouTube của CMP-51 (`i.ytimg.com/vi/<id>/hqdefault.jpg`) | Thêm đúng `https://i.ytimg.com` vào `img-src` (máy chủ ảnh chỉ đọc); không dùng `*`. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: bỏ ảnh chờ, để khung 16:9 trống (sửa CMP-51, TD-26) | T2.6, T2.8 | system-architecture.md mục 9.1; technical-decisions.md TD-26 (Hệ quả) |
| D-17 | Body lỗi 409 `IN_USE` chưa có chỗ liệt kê nơi đang dùng (`fields` chỉ dành cho lỗi dữ liệu) | Thêm trường tuỳ chọn `usages: Usage[]` vào body lỗi, chỉ cho 409 `IN_USE`; `Usage = { entity_type: 'reader' \| 'package' \| 'tool' \| 'draw_guide'; entity_id; label }` trong `src/shared/api-types.ts`, dùng chung cho `used_in` của D-08. `fields` giữ cho lỗi dữ liệu; mục 7 không đổi. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: đổi dạng API | T2.4, T4.6, T4.7, T5.8, T5.12, T5.16 | api-specification.md mục 3.4, 6.5, 6.9 |
| D-18 | Anchor `#reader-<id>`: PG-02 ghi mở "Chi tiết", nhưng thẻ nằm ngoài `<details>` và component-library.md mục 9 chỉ mở `<details>` theo id của chính nó | `#reader-<id>` chỉ cuộn tới thẻ, không tự mở "Chi tiết"; `details-anchor` chỉ mở `<details>` có id trùng hash hoặc chứa phần tử có id đó. Khớp CMP-24 mục 9. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: thêm id cho `details.more` sau | T5.1, T5.2 | page-specifications.md PG-02 (dòng anchor) |
| D-19 | "Tải lại bản mới nhất" sau 409 cần đọc lại bản ghi, nhưng không có API GET từng bản ghi cho quản trị (đúng thiết kế) | "Tải lại bản mới nhất" / "Tải lại danh sách" = tắt chặn `beforeunload` rồi `location.reload()`; không thêm API GET. Muốn có `GET /api/admin/{entity}/{id}` sau này phải duyệt. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: thêm endpoint GET | T5.8 | page-specifications.md mục 5.1 (dòng "Đụng độ" và ghi chú khung xương) |
| D-20 | Slug `new` của Reader hoặc gói trùng route `/admin/readers/new`, `/admin/packages/new` | Giữ chỗ slug `new`: schema tạo Reader và gói từ chối `id = 'new'` (400 `invalid_format`); `suggestSlug` không trả `new`. Nguồn: phán quyết của controller khi rà soát trước triển khai (02/12/2026), người bảo trì kỹ thuật đã duyệt 02/12/2026. Đổi lại: không tốn gì | T2.2, T4.9, T4.10, T5.10, T5.11 | api-specification.md mục 6.3, 6.4 |
| D-21 | Astro 6 không còn nhận bản vá bảo mật; `npm audit --omit=dev` báo advisory của `astro` (critical, 8 advisory, gồm XSS và RCE qua tối ưu ảnh AVIF), `sharp` (high, libvips, libheif, librsvg) và `esbuild` | Nâng `astro` lên ^7.4.14, `@astrojs/cloudflare` lên ^14.4.10, `@astrojs/preact` lên ^6.1.6 trước khi ra mắt; không thêm dependency mới, không đổi `wrangler` hay `@cloudflare/vitest-plugin`. Kéo theo Vite 8 và Node ≥ 22.23.4 cho công cụ (`.nvmrc` `22.23`, `engines`). Giữ nguyên hành vi: `compressHTML: true`, `imageService: 'passthrough'`, CSP ghép hash, cache HTML công khai, ngân sách JS/CSS. Nguồn: theo quyết định của người bảo trì kỹ thuật, 08/12/2026 (câu hỏi của controller trước T7.2). Đổi lại: ở lại Astro 6 và chấp nhận advisory | T6.4 (trước T7.2) | CLAUDE.md (Stack, Node); system-architecture.md mục 3, 3.1; technical-decisions.md TD-03 |

Các điểm còn mở **không** chặn kế hoạch (giữ nguyên theo tài liệu): `isRomanceTopic` so khớp chuỗi con theo api-specification.md mục 6.5 (so theo ranh giới từ là ĐX, #22); thông điệp vũ trụ cần JavaScript (#26, phụ thuộc Q-A22); nhãn link quay lại trong quản trị lấy theo bản mẫu từng trang (#27).

Câu hỏi còn mở với khách **không chặn code**, vì đã tham số hoá: Q-A22 (biến `BLESSING_MODE`), Q-A01, Q-A11 (nội dung), Q-M01, Q-M02, Q-C04, Q-A19 (nội dung gói, hướng dẫn), Q-M24 / F-AD08 (giữ trần 20 MB của TD-14 tới khi khách chốt), Q-A23 (hàm `can()`). **Chặn ra mắt:** Q-M23 (tài khoản Cloudflare, nameserver) chặn T7.1a, T7.4; nội dung thật (Q-M06, TR-15) chặn T7.5.

## 4. Review Focus

Năm tình huống tài liệu ngụ ý nhưng dễ bị bỏ sót, xếp theo khả năng gây lỗi cho người dùng. Test cho mỗi tình huống nằm ở task sở hữu code.

1. **Hai người (hoặc hai tab) cùng sửa một bản ghi:** người lưu sau nhận 409 `STALE_WRITE`, không ghi đè; form giữ phần đã sửa ở ô chỉ đọc và khoá Lưu tới khi "Tải lại bản mới nhất" (DS-137). Test ở T2.5 (`assertFresh`), T4.9 (API), T5.8 (`EntityForm`), T6.2 (E2E hai context).
2. **File upload "giả":** HEIC đổi đuôi thành `.jpg`, SVG, file 0 byte, file > 20 MB, ảnh gửi với `kind=audio`: bị từ chối đúng mã 415 `UNSUPPORTED_FILE_TYPE` / 413 `FILE_TOO_LARGE` / 400, không có gì ghi vào R2 hay D1. Test ở T4.6.
3. **Nội dung còn trống lúc ra mắt (Q-M06, TR-15):** Reader chưa đủ hồ sơ, gói chưa có mô tả, khoá `site_content` NULL, hướng dẫn chưa viết: trang ẩn cả phần (kể cả tiêu đề), không in "null", không vỡ bố cục; ranh giới tình cảm vẫn hiện. Test ở T4.2–T4.4, T5.2–T5.4.
4. **Trình duyệt trong Zalo, Facebook chặn localStorage:** khối thông điệp vẫn hiện, vẫn cùng một thông điệp trong ngày (chế độ không seed), không lỗi JS. Test ở T5.5, kiểm tra tay ở T6.3.
5. **Ranh giới ngày theo giờ Việt Nam:** 16:59:59Z và 17:00:00Z là hai ngày VN khác nhau; 00:30 giờ VN vẫn là "hôm nay" dù UTC còn hôm qua; `max-age` của `/api/blessing/today` hết đúng lúc 0 giờ VN. Test ở T2.2 (`vnDateString`, `secondsUntilVnMidnight`), T4.1.

## 5. Cấu trúc file

Bổ sung cho cấu trúc ở KH1 mục "Cấu trúc file" (phần công khai giữ nguyên trừ chỗ ghi khác). Chỉ liệt kê thư mục và file mới hoặc khác. Mỗi file có đúng một task tạo; task sau chỉ "Sửa".

```
.dev.vars.example                    # DEV_ADMIN_EMAIL, không có giá trị thật
playwright.config.ts                 # chỉ khi D-02 được duyệt (T6.2)
vitest.flows.config.ts               # project test "flows": chạy Worker đã build (T1.1 tạo, F7; T6.1 thêm test)
wrangler.flows.jsonc                 # main/assets → bản build, cùng binding D1/R2 và migration; vars như production
                                     # (T1.1 tạo; T1.2, T6.1 sửa)
migrations/0001_initial_content.sql  # dữ liệu khởi tạo (T2.3, D-13)
seed/admin-user.mjs                  # CLI cấp/thu quyền quản trị (T3.4); seed/ chỉ chứa script này (D-13)
seed/admin-user-sql.mjs              # hàm thuần sinh SQL, có unit test
scripts/check-budgets.mjs            # đo JS/CSS sau gzip từ HTML lấy qua wrangler dev + dist/client (T6.3)
scripts/smoke.sh                     # smoke test sau deploy: GET / và /api/health (T7.2)
scripts/backup.sh                    # xuất D1, ghi vào R2 tmt-backups, đọc lại để kiểm (T7.3)
scripts/prepare-restore.mjs          # sắp lại bản xuất D1 để nhập vào database rỗng (T7.3)
vitest.backup.config.ts              # project test "backup": sao lưu rồi khôi phục trên D1/R2 local (T7.3)
.github/workflows/ci.yml             # T1.1; T6.1, T6.2, T6.3 thêm bước; T7.2 thêm job deploy; T7.3 thêm test:backup
.github/workflows/backup.yml         # T7.3
docs/operations/runbook.md           # T7.1a tạo; T7.1b–T7.5 bổ sung: cấp quyền, khôi phục, đổi link form, chuyển tên miền
docs/operations/admin-guide.md       # T7.5: hướng dẫn Reader dùng trang quản trị
docs/implementation/test-report.md   # T6.3: kết quả kiểm thử phi chức năng
docs/implementation/launch-checklist.md # T7.5: checklist ra mắt
src/
  env.d.ts                           # App.Locals: requestId (T2.6), user (T3.2), gate (T3.5)
  config/config.ts                   # AppConfig, BLESSING_MODES; thêm ACCESS_TEAM_DOMAIN, ACCESS_AUD, DEV_ADMIN_EMAIL
  i18n/routes.ts                     # Locale (khai báo duy nhất), ROUTES, localizedPath (T1.3)
  i18n/admin.vi.json                 # chuỗi trang quản trị
  i18n/errors.vi.json                # thông báo lỗi API, mẫu thông báo theo trường (D-15)
  shared/
    enums.ts                         # + ENTITY_TYPES, AUDIT_ACTIONS, ADMIN_ROLES, MEDIA_KINDS, MEDIA_CONTENT_TYPES (T2.1)
    limits.ts                        # giới hạn độ dài (api-specification.md mục 3.8)
    slug.ts                          # suggestSlug()
    routes.ts                        # READER_LIST_HREF, packageHref, GUIDE_ANCHORS, GUIDE_ADMIN_SLUGS, LOGOUT_HREF, mediaUsageHref
    readiness.ts                     # readerMissingFields(), packageMissingFields()
    guide-parse.ts                   # parseTopicCounts(), parseSteps() (T4.4, D-07)
    audit-label.ts                   # auditEntityLabel() (T4.5)
    audit-diff.ts                    # diffFields() (T5.18)
    last-saved.ts                    # toLastSavedView() (T5.7)
    api-types.ts                     # ERROR_CODES, FIELD_ERROR_CODES (T1.3); FieldError, Usage (D-17), ApiErrorBody, Paged, AdminUser (T2.4);
                                     # LastSaved (T4.5); MediaRecord, MediaRef (T4.6);
                                     # LineageRecord, ToolRecord, CategoryRecord, CatalogAdminView (T4.7); TopicRecord (T4.8);
                                     # ReaderRecord, ReaderEditView (T4.9); PackageRecord, PackageEditView (T4.10);
                                     # DrawGuideRecord, GuideEditView, SiteContentRecord, SiteContentEditView (T4.12);
                                     # SiteSettingsRecord (T4.13); BlessingAdminItem, BlessingAdminPage (T4.14)
                                     # — wire type snake_case; riêng AdminUser camelCase (ngoại lệ ở mục 2)
    schemas/                         # zod schema ghi, dùng chung cho Worker và island
      reader.ts, package.ts, catalog.ts, topic.ts, guide.ts,
      site-content.ts, site-settings.ts, blessing.ts, sort-order.ts
  server/
    lib/errors.ts                    # ApiError (có usages), AuthError, errorResponse(), fromZodError()
    lib/http.ts                      # readJson(), json(), noContent(), parsePaging()
    lib/http-headers.ts              # cachePolicy(), securityHeaders(), requestIdFrom()
    lib/write.ts                     # AdminContext, AuditActor, commitWrite() (có guard), assertFresh(), nowIso()
    lib/admin-context.ts             # createAdminContext(): nơi duy nhất nối exec.cache.purge (T2.5)
    lib/cache.ts                     # purgeSiteHtml(), PURGE_RETRY_DELAYS_MS
    lib/origin.ts                    # assertSameOrigin()
    lib/admin-boundary.ts            # adminErrorBoundary(): lỗi trang /admin* → gate 500 (T5.18)
    modules/
      auth/jwt.ts, auth/repository.ts, auth/authenticate.ts (adminGate, handleMe), auth/can.ts
      audit/repository.ts, audit/service.ts
      media/file-type.ts, media/repository.ts, media/service.ts
      catalog/, topics/, readers/, packages/, guides/, site-content/,
      settings/, blessings/          # repository.ts, service.ts
      sort-order/service.ts
    pages/                           # loader trang công khai (KH1): about, packages, home, process, guides
    api/                             # handler công khai (KH1): blessing-today, health
    admin/                           # loader trang quản trị: chỉ ghép hàm đọc của service (list…ForAdmin,
                                     # get…ForEdit, lastSaved), không có SQL riêng (F48)
  components/
    public/                          # (KH1 Task 11 và T5.1) layout, component dùng chung; không có VideoEmbed.astro
    admin/                           # island .tsx và component .astro của quản trị
      CspProbe.tsx                   # tạm: island kiểm CSP (T2.6 tạo, T5.7 xoá)
      AccessGate.astro               # T3.5
      AdminEmptyState.tsx            # trạng thái trống của danh sách quản trị (T5.8); khác public/EmptyState.astro (T5.1)
      lib/api.ts                     # adminFetch()
      lib/form-state.ts, lib/use-entity-form.ts
      lib/snackbar.ts                # showSnackbar() (T5.7)
      lib/nav-sheet.ts               # trạng thái menu quản trị (T5.7)
      lib/reorder.ts                 # moveItem() (T5.8), reorderInGroup() (T5.11)
      lib/url-field.ts               # urlFieldState() (T5.8)
      lib/reader-form.ts             # buildReaderPayload() (T5.10)
      lib/upload.ts, lib/markdown-toolbar.ts (T5.9), lib/catalog-tabs.ts (T5.12),
      lib/bulk-blessing.ts (T5.15), lib/media-list.ts (T5.16), lib/settings-form.ts (T5.17)
  scripts/                           # audio.ts, details-anchor.ts, nav.ts, video.ts (T5.1), blessing.ts (T5.5)
  layouts/AdminLayout.astro
  styles/admin.css                   # T3.5 tạo (token quản trị, .gate*); T5.7 trở đi bổ sung
  pages/
    csp-probe.astro                  # tạm: trang gắn CspProbe client:load, noindex (T2.6 tạo, T5.7 xoá)
    admin/gate.astro                 # trang chặn 401/403/500 do middleware chuyển tới (T3.5)
    admin/index.astro, readers/{index,new,[id]}.astro, packages/{index,new,[id]}.astro,
          catalog.astro, topics.astro, guides/{index,[method]}.astro,
          content/{index,[key]}.astro, blessings.astro, media.astro,
          settings.astro, history.astro, [...rest].astro
    api/admin/me.ts, readers/{index,[id]}.ts, packages/{index,[id]}.ts,
              lineages/…, tools/…, categories/…, topics/…, sort-order/[collection].ts,
              draw-guides/[method].ts, site-content/[key].ts, site-settings.ts,
              blessings/{index,[id]}.ts, media/{index,[id]}.ts
tests/
  unit/…                             # Node: hàm thuần, component Astro, island Preact (render tĩnh)
  unit/fixtures/Counter.tsx          # island tối giản cho smoke test Preact (T1.1)
  workers/…                          # workerd + D1/R2 local: service, handler, hàm gate thuần
  workers/fixtures.ts                # T2.5 tạo (testCfg, db()); T2.7 setSettings; T3.2 addAdminUser; T4.1 addBlessings;
                                     # T4.2 addActiveReader; T4.3 addActivePackage
  flows/…                            # Worker đã build chạy qua SELF: luồng UF, route thật, trang lỗi (T6.1, F7)
  flows/csp.test.ts                  # chính sách CSP thực thi trên HTML đã build (T2.6)
  flows/helpers/access.ts            # khoá RS256, JWKS giả, signAccess() (T6.1)
  e2e/…                              # Playwright (D-02)
```

---

## 6. Milestone và task

### M0 · Chốt quyết định còn mở

#### T0.1 · Ghi quyết định vào tài liệu và nối KH1 với kế hoạch tổng

- **Mục tiêu:** tài liệu kiến trúc, thiết kế và KH1 khớp với các quyết định D-01 đến D-20 và các điểm sửa của rà soát trước triển khai, để người thực hiện không gặp hai nguồn mâu thuẫn.
- **Phụ thuộc:** kế hoạch này được duyệt.
- **File** (chỉ sửa tài liệu):
  - `docs/architecture/system-architecture.md`: mục 3.1 và 10 (D-02, D-14); 4.1 dòng island (F5); 4.3 cây thư mục: `seed/` chỉ có script cấp quyền, `migrations/0001_initial_content.sql` (D-13), dòng `i18n/` có `errors.vi.json` (D-15), bỏ `VideoEmbed.astro` (F26); 4.4 (D-04); 7.3 (D-05); 7.4 (D-13); 9.1 `img-src` thêm `https://i.ytimg.com` (D-16); mục 13 dòng "thời gian thử lại khi xoá cache": ghi giá trị của T2.5 (F20).
  - `docs/architecture/api-specification.md`: mục 3.4 (thông báo lấy từ `errors.vi.json`, D-15; trường `usages` cho 409 `IN_USE`, D-17); 3.8, 6.3 (D-03; slug `new` bị từ chối, D-20); 6.4 (D-20); 6.5 (dòng 409 `IN_USE` của danh mục trả `usages`, D-17); 6.6 (ghi chú ánh xạ slug quản trị `tarot`/`ban-do-sao`/`kinh-dich` → `tarot`/`astrology`/`i_ching`; route quản trị ở system-architecture.md mục 4.4, D-04); 6.7 (sắp thứ tự không đổi `updated_at`, mỗi id một dòng `audit_log`; ngoại lệ của database-design.md dòng 23, F45); 6.9 (`used_in`, `uploaded_by`, D-08; `usages` khi 409, D-17).
  - `docs/architecture/database-design.md`: mục 7 (cách tính nơi dùng media theo tập, D-08); mục 11 (D-13).
  - `docs/architecture/technical-decisions.md`: TD-05 dòng "Hệ quả" (luật import của island, F5); TD-10 (D-05); TD-15 (giá trị thử lại xoá cache, F20); TD-21 (D-02, D-14); TD-26 "Hệ quả" (D-16).
  - `docs/design/component-library.md`: CMP-11 (5 mục điều hướng, F52); CMP-26 (`aria-label` trên nút đã nâng cấp, D-06); CMP-30 (`size` mặc định `'row'`, F53); CMP-38, CMP-39, CMP-44 (quy ước D-07); CMP-48 mục Cấu tạo (D-06); CMP-51 "File dự kiến" (markup từ `src/shared/markdown.ts`, script `src/scripts/video.ts`, không có `VideoEmbed.astro`, F26); CMP-87 dòng "hướng dẫn đang cập nhật" (F68); mục 10; mục 12 (mục 1, 3, 5–9 → "Đã xử lý").
  - `docs/design/page-specifications.md`: mục 5.1 (D-10, D-19); 5.3 (D-11 cho #1, D-12 cho #2, các dòng khác ở AC); PG-02 dòng anchor `#reader-<id>` (D-18); PG-12 ghi chú `{email}` là dữ liệu ví dụ, đầu trang hiện tên hiển thị khi có (F38); PG-17, PG-18 (dòng "Đang trống, website ghi đang cập nhật" → "Đang trống, website ẩn mục này"; "đã lưu khi trống" → phần này đang trống nên website ẩn mục, F68).
  - `docs/design/prototype/admin/guides.html`, `docs/design/prototype/admin/guide-edit.html`: cùng câu chữ của F68, đủ năm chỗ đang tả hành vi cũ của DS-134: `guides.html` dòng 160 (câu dẫn "…thì website ghi là đang cập nhật" → "…thì website ẩn mục đó") và dòng 223 (nhãn "Đang trống, website ghi đang cập nhật" → "Đang trống, website ẩn mục này"); `guide-edit.html` dòng 200 (thông báo trống "Trang Hướng dẫn trải bài đang ghi mục này là đang cập nhật…" → trang đang ẩn mục này), dòng 429 (thông báo "đã lưu khi trống" → "…nên website ẩn mục này") và dòng 605 (hai nhãn trạng thái trong script → "website ẩn mục này", "Sẽ bị ẩn sau khi bấm Lưu"). Số dòng theo bản tại commit 92f565f.
  - `docs/superpowers/plans/2026-11-30-public-site-foundation.md` (KH1): ghi chú ở các Task theo bước 3.
  - `CLAUDE.md`: mục "Tình trạng dự án" (đã có kế hoạch triển khai; thêm tiền tố mã `T` và `D-`); dòng "Test" ở mục "Kiến trúc" ghi `@cloudflare/vitest-plugin` (D-14); dòng island ở "Phân lớp" theo F5.
  - `docs/implementation/implementation-plan.md`: dòng Trạng thái đã cập nhật ở v1.1, không cần sửa thêm.
- **Các bước:**
  1. Với mỗi quyết định D-01 đến D-20, sửa đúng các tài liệu ở cột "Tài liệu cần sửa" (mục 3). Nguồn ghi cho cả D-01 đến D-20: "theo quyết định của người bảo trì kỹ thuật (02/12/2026)" (D-13 đến D-20 người bảo trì đã duyệt 02/12/2026; không ghi "xác nhận sau").
  2. Chuyển các dòng tương ứng ở page-specifications.md mục 5.3 (cả #1 theo D-11) và component-library.md mục 12 (mục 1, 3, 5–9) từ "Còn mở" sang "Đã xử lý".
  3. Sửa KH1:
     - Đầu file: ghi chú "kế hoạch tổng là docs/implementation/implementation-plan.md; chỗ khác nhau theo kế hoạch tổng".
     - Task 3: bỏ câu so khớp theo ranh giới từ của `isRomanceTopic` và hai ca âm "Glove", "Updating skills" (so khớp chuỗi con, F16; có thể thêm "Self-love" → `true` là chặn thừa chấp nhận được); `Locale` khai báo một lần ở `src/i18n/routes.ts`, `localized.ts` re-export; `READER_LIST_HREF` dựng từ `localizedPath('about','vi') + '#reader'` (F12); `enums.ts`, `schema.ts` là "Sửa" (F15).
     - Task 4: slug theo D-12; dữ liệu nằm ở migration `0001` (D-13).
     - Task 5, 6, 15: `BLESSING_MODES` và `BlessingMode` xuất từ `src/config/config.ts`, `pick.ts` import từ đó; test `parseConfig` dùng chữ ký `(env, { isDev })`; `mediaUrl(cfg: Pick<AppConfig,'mediaBaseUrl'>, key)` (F9).
     - Task 6, 15: `errorResponse(err, requestId)` thay cho `(status, code, fields?)`; test lỗi viết lại thành `errorResponse(new ApiError(400,'VALIDATION_FAILED',[…]), 'req-1')`; `handleBlessingToday(request, { db, mode, now, requestId })` (F19).
     - Task 15: trong `handleBlessingToday`, `now` là hàm `() => Date` (test truyền `now: () => NOW`, route truyền `now: () => new Date()`); `getTodayBlessing` giữ `now: Date`. Fixture đổi thành `addBlessings(items: { text: string; isActive?: boolean }[]): Promise<number[]>` (thay `addBlessings(texts, opts?)`; vd. `addBlessings([{ text: 'A' }, { text: 'B', isActive: false }])`) (T4.1).
     - Task 6, 8–11: đổi tên theo T2.7: `settingsQuery` → `siteSettingsQuery`, `toSiteLinks` → `toSiteSettings`; `SiteLinks` = `Omit<SiteSettings,'updatedAt'>`; fixture `testCfg`, `db()`, `setSettings` (F25); file `tests/workers/fixtures.ts` do T2.5 tạo (`testCfg`, `db()`), Task 6 chỉ thêm `setSettings` (T2.7).
     - Task 7: test `iframe loading=lazy` không còn áp dụng; markup video theo T2.8 (`videoEmbedHtml`, không có iframe phía server, F26).
     - Task 9, 10: loader nhận `cfg` (`loadPackagesIndex(db, cfg, locale)`, `loadHomePage(db, cfg, locale)`, `loadGuidesPage(db, cfg, locale)`, `toCategoryViews(results, cfg, locale)`); test index truyền `testCfg` (F35).
     - Task 11: `t.ts`, `i18n.test.ts`, `tokens.css`, `global.css`, font thuộc T1.3/T1.4, không tạo lại; khoá `reader.thumbnailAlt` (F11); AudioPlayer: bỏ giá trị mặc định `kind = 'intro'` và assertion của nó, test theo D-06 (F50); `SiteHeader` 5 mục, mục quy trình là "Cách đăng ký" (F52).
     - Task 12 Step 5: kiểm tay thêm trạng thái 0 Reader (EmptyState, có/không Messenger) và RuleNote (F54).
     - Task 14: thứ tự khối `/quy-trinh` theo PG-05: PageIntro → `#cac-buoc` → `#ket-noi` → `#thanh-toan` → `#nhan-ket-qua` → `#bat-dau` StartBlock (luôn hiện) (F56).
  4. Cập nhật CLAUDE.md.
- **Test cases:** không có test tự động (chỉ sửa tài liệu).
- **Acceptance criteria:**
  - [ ] `grep -rn "120 ký tự" docs/architecture/api-specification.md` không còn áp cho `display_name`.
  - [ ] system-architecture.md mục 4.4 liệt kê `/admin/guides`, `/admin/guides/[method]`, `/admin/content/[key]`; api-specification.md mục 6.6 có ghi chú ánh xạ slug.
  - [ ] Không còn dòng "Còn mở" nào ở page-specifications.md mục 5.3 cho #1, #2, #3, #11, #12, #16, #19, #23, #28, #30; component-library.md mục 12 mục 1, 3, 5–9 ghi "Đã xử lý".
  - [ ] `grep -rn vitest-pool-workers CLAUDE.md docs/architecture` không ra kết quả.
  - [ ] `grep -rn "ghi đang cập nhật\|thành đang cập nhật\|là đang cập nhật" docs/design` không ra kết quả.
  - [ ] `grep -n "đang cập nhật" docs/design/prototype/admin/guides.html docs/design/prototype/admin/guide-edit.html` không ra kết quả (đủ năm chỗ đã liệt kê ở mục File).
  - [ ] `grep -rn "admin.vi.json" docs/architecture/api-specification.md` không còn nói thông báo lỗi lấy từ `admin.vi.json`.
  - [ ] Mỗi D-13 đến D-20 có mặt ở mọi tài liệu trong cột "Tài liệu cần sửa" của nó, ghi đúng nguồn.
  - [ ] Một commit `docs:`.
- **Yêu cầu:** CLAUDE.md "Cập nhật tài liệu"; mục 3 của kế hoạch; F1–F5, F11, F12, F16, F17, F19, F20, F25, F26, F35, F38, F40–F42, F45, F50–F54, F56, F62, F65, F68 (mục 9.1); K9, K12, K17, K18 (mục 9.2).

### M1 · Project Foundation

#### T1.1 · Khởi tạo dự án, công cụ, cấu trúc thư mục và CI

- **Mục tiêu:** repo chạy được `dev`, `build`, `check`, `lint`, `format`, ba bộ test (unit trong Node, workers trong workerd có D1, flows chạy Worker đã build), CI chạy trên mọi pull request.
- **Phụ thuộc:** T0.1.
- **Chi tiết:** KH1 Task 1 (giữ nguyên lệnh cài, cấu hình, smoke test). Khác: thêm `@astrojs/preact`, `preact`, `jose` vào lệnh cài; thêm `@astrojs/preact` vào `astro.config.mjs` (chỉ dùng cho `src/components/admin/**`); gói test là `@cloudflare/vitest-plugin`, `zod@^4` cài trực tiếp (D-14); tạo sẵn các thư mục ở mục 5 bằng `.gitkeep` khi chưa có file.
- **File:** như KH1 Task 1, cộng `.dev.vars.example`, `tests/unit/fixtures/Counter.tsx`, `vitest.flows.config.ts`, `wrangler.flows.jsonc`, `tests/flows/smoke.test.ts`. Sửa `tests/unit/smoke.test.ts` (thêm ca island Preact), `tsconfig.json` (`jsx: react-jsx`, `jsxImportSource: preact` cho toàn dự án), `vitest.unit.config.ts` (giữ `configFile: false`, truyền `integrations: [preact()]` trực tiếp), `tests/unit/helpers/render.ts` (container tạo bằng `loadRenderers([getContainerRenderer()])` của Preact; tên API ở Astro 6 có thể khác), `CLAUDE.md` (bảng lệnh).
- **Interface:** script npm `dev`, `build`, `check`, `lint`, `format`, `format:check`, `test` (unit + workers), `test:unit`, `test:workers`, `test:flows` (build rồi chạy `tests/flows/`), `db:generate`, `db:migrate:local`, `cf-typegen`; binding `DB` (D1 `tmt-content`), `MEDIA` (R2 `tmt-media`); `renderComponent(component, props)` trong `tests/unit/helpers/render.ts` (render được cả island Preact).
  - Project test **flows** (F7): `wrangler.flows.jsonc` có `main`/`assets` trỏ tới Worker Astro đã build, cùng binding D1/R2 và thư mục migration với `wrangler.test.jsonc`; test nằm ở `tests/flows/`, gọi qua `SELF.fetch`; `test:workers` không chạy `tests/flows/`. Task sau (T5.3, T5.6, T6.1) thêm test vào đây.
- **Các bước:** theo KH1 Task 1 Step 1–7; kiểm tra `@cloudflare/vitest-plugin` chạy được với Vitest 4 (không được thì dừng và báo); thêm bước cài Preact và kiểm tra island tối giản `Counter.tsx` render được trong test unit; dựng project flows và một smoke test; thêm bước CI `npm run test:flows` sau `build`. Nếu Worker đã build không chạy được trong pool (vd. `astro:middleware`), dừng và báo (KH1 Task 1 Step 4); không tự dựng hạ tầng khác.
- **Test cases:**
  - `render được component Astro trong Node` (KH1).
  - `truy vấn được D1 trong workerd`: `select 1 as x` → `{ x: 1 }` (KH1).
  - `render được island Preact trong Node`: render `Counter` với `start=2` → chữ "2".
  - Flows: `SELF.fetch('/')` → status 200 (trang tạm).
- **Acceptance criteria:**
  - [ ] `npm run cf-typegen && npm test && npm run check && npm run lint && npm run format:check && npm run build && npm run test:flows` xanh, build ra `dist/`.
  - [ ] CI chạy các bước trên ở pull request.
  - [ ] CLAUDE.md có bảng lệnh và cách chạy một test đơn lẻ (cả ba project).
  - [ ] `.gitignore` chặn `.dev.vars`, `.env*` (trừ `.dev.vars.example`).
  - [ ] `package.json` không có `@cloudflare/vitest-pool-workers`; mọi dependency có trong system-architecture.md mục 3.1 đã cập nhật (D-14) hoặc là công cụ phát triển.
- **Yêu cầu:** TD-03, TD-04, TD-05, TD-21, TD-22 (phần PR), TD-25, D-14, CLAUDE.md "Lệnh build".

#### T1.2 · Cấu hình kỹ thuật và môi trường

- **Mục tiêu:** một hàm thuần đọc và kiểm tra mọi biến môi trường; thiếu hoặc sai thì báo lỗi rõ khi khởi động, không âm thầm chạy sai.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 6 (phần `config.ts`, `env.ts`). Khác: thêm biến Access và dev; test `parseConfig` của KH1 viết theo chữ ký `(env, { isDev })`.
- **File:** Tạo `src/config/config.ts`, `src/config/env.ts`, `tests/unit/config.test.ts`. Sửa `wrangler.jsonc` (vars), `wrangler.flows.jsonc` (tạo ở T1.1; thêm vars `SITE_NAME`, `MEDIA_BASE_URL`, `BLESSING_MODE`, `ACCESS_TEAM_DOMAIN = https://test.cloudflareaccess.com`, `ACCESS_AUD` giữ chỗ đúng dạng; **không** có `DEV_ADMIN_EMAIL`, vì bản build có `isDev = false` nên `parseConfig` bắt buộc hai biến Access ngay khi T2.6 gọi `getConfig()`; T6.1 chỉ kiểm hoặc chỉnh các giá trị này), `.dev.vars.example`.
- **Interface:**
  - `BLESSING_MODES = ['per_visitor', 'global'] as const`; `type BlessingMode = (typeof BLESSING_MODES)[number]` — khai báo duy nhất; `src/server/modules/blessings/pick.ts` (T4.1) import từ đây.
  - `type AppConfig = { siteName: string; mediaBaseUrl: string; blessingMode: BlessingMode; accessTeamDomain: string | null; accessAud: string | null; devAdminEmail: string | null }`
  - `parseConfig(env: Record<string, unknown>, opts: { isDev: boolean }): AppConfig` — `devAdminEmail` luôn `null` khi `isDev = false`; `accessTeamDomain`, `accessAud` bắt buộc khi `isDev = false`. `ACCESS_TEAM_DOMAIN` phải là origin `https://` không có path, không có `/` cuối; lưu `new URL(v).origin` (dùng nguyên văn làm `iss` khi xác minh JWT, T3.1).
  - `mediaUrl(cfg: Pick<AppConfig, 'mediaBaseUrl'>, r2Key: string): string`
  - `getConfig(): AppConfig` trong `env.ts` (đọc `cloudflare:workers`, `isDev = import.meta.env.DEV`, nhớ kết quả).
- **Các bước:** viết test → cài `parseConfig` bằng zod → `mediaUrl` nối không trùng dấu `/` → `getConfig` → thêm vars vào `wrangler.jsonc` (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` để giá trị giả nhưng đúng dạng, T7.1a thay) → `.dev.vars.example` có `DEV_ADMIN_EMAIL=` → test đọc vars đã commit trong `wrangler.jsonc` (đọc bằng `unstable_readConfig` của wrangler đã cài hoặc bỏ comment rồi `JSON.parse`; không thêm dependency).
- **Test cases:**
  - Đủ biến hợp lệ → trả `AppConfig` đúng giá trị.
  - `BLESSING_MODE` thiếu → `per_visitor`; `BLESSING_MODE=random` → lỗi nêu tên biến.
  - `MEDIA_BASE_URL` không phải `https://` → lỗi.
  - `isDev=false`, có `DEV_ADMIN_EMAIL` → `devAdminEmail === null`.
  - `isDev=false`, thiếu `ACCESS_AUD` → lỗi; `isDev=true`, thiếu → `null`.
  - `ACCESS_TEAM_DOMAIN = 'team.cloudflareaccess.com'` (thiếu scheme) → lỗi; `'https://team.cloudflareaccess.com/'` → lỗi (có `/` cuối); `'https://team.cloudflareaccess.com'` → giữ nguyên.
  - Vars đã commit trong `wrangler.jsonc` qua `parseConfig(vars, { isDev: false })` → không lỗi (giá trị giữ chỗ cũng phải qua; T7.1a điền giá trị thật thì test vẫn xanh). Vars của `wrangler.flows.jsonc` cũng qua `parseConfig(vars, { isDev: false })`, `accessTeamDomain === 'https://test.cloudflareaccess.com'`, không có `DEV_ADMIN_EMAIL`.
  - `mediaUrl` với base có và không có `/` cuối → cùng `https://media.example/images/a.webp`.
- **Acceptance criteria:**
  - [ ] Mọi test trên xanh.
  - [ ] Chỉ `env.ts` đọc `SITE_NAME`, `MEDIA_BASE_URL`, `BLESSING_MODE`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `DEV_ADMIN_EMAIL`; binding `DB`/`MEDIA` theo Global Constraints (chỉ `client.ts`, `env.ts`, file route import `cloudflare:workers`).
- **Yêu cầu:** TD-17, system-architecture.md mục 7.1, 8; CLAUDE.md "Bảo mật".

#### T1.3 · Khung i18n

- **Mục tiêu:** mọi chuỗi giao diện gọi qua `t()` có kiểm tra khoá lúc biên dịch; cấu trúc sẵn cho tiếng Anh ở Giai đoạn 2.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 11 (phần `t.ts`, `ui.vi.json`) — tách sớm ra đây vì M3, M4 cần `errors.vi.json`, `admin.vi.json`. T5.1 không tạo lại các file này.
- **File:** Tạo `src/i18n/t.ts`, `src/i18n/ui.vi.json`, `src/i18n/admin.vi.json`, `src/i18n/errors.vi.json`, `src/i18n/routes.ts`, `src/shared/api-types.ts`, `tests/unit/i18n.test.ts`.
- **Interface:**
  - `src/shared/api-types.ts`: `ERROR_CODES` (16 mã của api-specification.md mục 7) và `FIELD_ERROR_CODES` (9 mã `fields[].code`) là mảng `as const`; `type ErrorCode = (typeof ERROR_CODES)[number]`, `type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number]`. T2.4 bổ sung file này.
  - `t(key: UiKey, params?: Record<string, string | number>): string`, `ta(key: AdminKey, params?)`, `te(code: ErrorCode | FieldErrorCode, params?): string`.
  - `routes.ts`: `type Locale = 'vi' | 'en'` (**khai báo duy nhất** trong dự án; `src/shared/localized.ts` re-export); `ROUTES: Record<RouteName, Record<Locale, string>>`; `localizedPath(name: RouteName, locale: Locale): string`. File thuần: không đọc JSON, không import `src/shared/` hay `src/server/`. Giai đoạn 1 chỉ dùng `vi`.
- **Các bước:** test → `t()` thay `{tên}` bằng tham số, thiếu tham số thì giữ nguyên chỗ trống và cảnh báo trong dev → `errors.vi.json` có đủ mã ở api-specification.md mục 7 và mã `fields[].code`, kèm mẫu thông báo theo trường có tham số (D-15).
- **Test cases:**
  - `t('booking.cta')` → "Đặt lịch".
  - `t('reader.thumbnailAlt', { name: 'Mèo' })` → "Ảnh đại diện của Mèo".
  - Lặp qua `ERROR_CODES` và `FIELD_ERROR_CODES`: mỗi mã có câu trong `errors.vi.json`.
  - `localizedPath('about', 'vi')` → `/ve-chung-toi`.
- **Acceptance criteria:**
  - [ ] Gọi `t('khoa-khong-co')` làm `npm run check` báo lỗi kiểu.
  - [ ] Test xanh.
  - [ ] `src/i18n/*` thuần: không import `src/server/`, `src/config/`, `cloudflare:workers` (để island dùng được).
- **Yêu cầu:** NFR-06, TR-17, VAL-19, D-15, CLAUDE.md "i18n", system-architecture.md mục 7.2.

#### T1.4 · Nền tảng giao diện: token, font, CSS gốc

- **Mục tiêu:** một file token dùng chung cho trang công khai và quản trị; hai họ font tự host; CSS gốc.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 11 (phần `tokens.css`, `global.css`, font) và design-system.md mục 16.1. T5.1 không tạo lại các file này. Bước đổi màu symbol `art-*` (DS-16) chuyển sang T5.1 vì sprite nằm trong `PublicLayout`.
- **File:** Tạo `src/styles/tokens.css` (khối `:root` của `docs/design/prototype/assets/public.css`, thêm `--fs-56`, nhóm token riêng của quản trị có chú thích), `src/styles/global.css` (reset, `body`, focus, `.sr-only`, `[hidden]`), `src/assets/fonts/*.woff2`, `src/assets/fonts/OFL.txt`, `tests/unit/tokens.test.ts`.
- **Các bước:** chép token → tải Fraunces và Be Vietnam Pro, chỉ tập Latin + Vietnamese, chỉ độ đậm đang dùng (DS-20..DS-22) → khai báo `@font-face` với `font-display: swap` → ghi dung lượng từng file woff2 (`ls -l src/assets/fonts`) vào mô tả commit.
- **Test cases:**
  - `tests/unit/tokens.test.ts`: đọc `tokens.css`; `--ink` = `#000000` (CON-15); mọi token công khai và quản trị của design-system.md mục 4.1 có mặt với đúng giá trị; `--fs-56: 3.5rem`.
- **Acceptance criteria:**
  - [ ] Chỉ có một file token trong repo.
  - [ ] Dung lượng từng file font ghi trong mô tả commit; tổng font tải mỗi trang đo ở T5.1 sau khi có preload.
- **Yêu cầu:** F-G02, CON-04, CON-15, NFR-05 (font đủ dấu), TD-06, DS-20..DS-22.

### M2 · Backend Foundation

#### T2.1 · Schema D1 và migration đầu

- **Mục tiêu:** đủ 18 bảng của database-design.md mục 4 với mọi `CHECK`, khoá ngoại, index; migration `0000` sinh bằng drizzle-kit.
- **Phụ thuộc:** T1.1.
- **Chi tiết:** KH1 Task 2. **Khác:** thêm bảng `admin_users` (mục 5.16, có index `uq_admin_users_reader`) và `audit_log` (mục 5.17, hai index); `readers.display_name` CHECK 1–80; hằng số enum dùng chung ở `src/shared/enums.ts`.
- **File:** Tạo `src/shared/enums.ts`, `src/server/db/schema.ts`, `src/server/db/client.ts`, `migrations/0000_*.sql`, `tests/workers/schema.test.ts`.
- **Interface:**
  - Bảng Drizzle `lineages`, `tools`, `toolPhotos`, `readers`, `readerTools`, `readerDeckPhotos`, `categories`, `packages`, `offerings`, `topics`, `drawGuides`, `drawGuideInfographics`, `blessings`, `siteContent`, `siteSettings`, `media`, `adminUsers`, `auditLog`; `type Database = DrizzleD1Database<typeof schema>`; `getDb(): Database` trong `client.ts`.
  - `src/shared/enums.ts` thêm (mảng `as const` kèm kiểu suy ra): `ENTITY_TYPES` (11 giá trị của database-design.md mục 5.17) → `EntityType`; `AUDIT_ACTIONS` (`create`, `update`, `delete`) → `AuditAction`; `ADMIN_ROLES` (`owner`, `reader`) → `AdminRole`; `MEDIA_KINDS` (`image`, `audio`) → `MediaKind`; `MEDIA_CONTENT_TYPES` (5 loại của api-specification.md mục 6.9) → `MediaContentType`. Danh sách trong `CHECK` dựng từ các hằng số này.
- **Các bước:** theo KH1 Task 2; `CHECK` dùng hàm JSON mà Drizzle không sinh được thì viết tay vào file migration (database-design.md mục 11). Giá trị mặc định của cột thời gian theo database-design.md mục 2.
- **Test cases** (thêm vào test của KH1):
  - Chèn `readers` có `is_active=1` mà thiếu `short_bio` → lỗi `readers_active_complete`.
  - Chèn `packages` với `turnaround_days_min=5, max=3` → lỗi `packages_turnaround`.
  - Chèn `site_settings` với `id=2` → lỗi; `booking_form_url='http://x'` → lỗi.
  - Chèn `admin_users` hai dòng cùng `reader_id` → lỗi unique; email `MEO@X.VN` và `meo@x.vn` → lỗi unique (NOCASE).
  - Chèn `audit_log` với `entity_type='foo'` → lỗi; `before_json='{'` → lỗi; mọi giá trị của `ENTITY_TYPES` chèn được.
  - Xoá `media` đang là `thumbnail_id` của Reader → lỗi khoá ngoại.
  - Xoá Reader → `reader_tools`, `reader_deck_photos`, `offerings` của Reader bị xoá theo; `admin_users.reader_id` về NULL.
  - (Tuỳ chọn) giá trị mặc định của cột thời gian khớp dạng ISO có mili giây `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$`.
- **Acceptance criteria:**
  - [ ] `npm run db:migrate:local` áp dụng sạch trên D1 trống.
  - [ ] Mọi ràng buộc ở database-design.md mục 5 có ít nhất một test.
- **Yêu cầu:** database-design.md mục 2–7, 11; TD-07, TD-08, TD-09; VAL-13 (phần DB), VAL-14, VAL-19, VAL-20, VAL-21, VAL-22, VAL-23 (phần DB).

#### T2.2 · Hàm thuần và hằng số dùng chung

- **Mục tiêu:** các hàm thuần mà cả Worker và island cần, có test đầy đủ.
- **Phụ thuộc:** T1.3 (`Locale`, `localizedPath`), T2.1.
- **Chi tiết:** KH1 Task 3 (`localized`, `format`, `topics`, `dates`, `routes`). **Thêm:** `limits.ts`, `slug.ts`. **Khác KH1:** `isRomanceTopic` so khớp **chuỗi con** sau khi chuẩn hoá (api-specification.md mục 6.5; so theo ranh giới từ là ĐX #22), bỏ ca "Glove", "Updating skills" của KH1; `Locale` không khai báo lại trong `localized.ts` mà re-export từ `src/i18n/routes.ts`.
- **File:** Tạo `src/shared/localized.ts`, `format.ts`, `topics.ts`, `dates.ts`, `routes.ts`, `limits.ts`, `slug.ts` và test tương ứng trong `tests/unit/`. Sửa `src/shared/enums.ts`, `src/server/db/schema.ts` (chuyển `LocText`/`LocList` theo KH1 Task 3).
- **Interface (thêm so với KH1):**
  - `LIMITS = { displayName: 80, name: 120, shortText: 600, listItem: 120, listItems: 20, markdown: 20000, blessing: 1000, photos: 20, jsonBodyBytes: 262144, uploadBytes: 20971520 } as const`
  - `suggestSlug(name: string): string` — `normalizeVi` → mỗi chuỗi ký tự ngoài `[a-z0-9]` thành một `-` → bỏ `-` ở hai đầu → cắt 64 ký tự → bỏ `-` ở cuối; kết quả `new` thì thêm hậu tố `-1` (D-20).
  - `src/shared/routes.ts`: `READER_LIST_HREF = localizedPath('about', 'vi') + '#reader'`; `packageHref(id)` dựng từ `ROUTES`; không viết cứng `/ve-chung-toi`, `/dich-vu`. `GUIDE_ANCHORS` giữ như KH1.
- **Test cases (thêm so với KH1):**
  - `isRomanceTopic`: "Tình cảm", "tình yêu", "Người yêu", "hẹn hò", "Love", "tinh cam" (không dấu), "HẸN HÒ" → `true`; "Gia đình", "Các mối quan hệ", "Công việc" → `false`; (tuỳ chọn) "Self-love" → `true` (chặn thừa, chấp nhận).
  - `vnDateString(new Date('2026-12-01T16:59:59Z'))` → `2026-12-01`; `...T17:00:00Z` → `2026-12-02`.
  - `secondsUntilVnMidnight(new Date('2026-12-01T16:59:00Z'))` → `60`.
  - `formatVnd(99000)` → `99.000đ`; `formatVnd(1500000)` → `1.500.000đ`.
  - `suggestSlug('Lan Uyên')` → `lan-uyen`; `suggestSlug('Đạo  Trương Quả Lão!')` → `dao-truong-qua-lao`; `suggestSlug('a'.repeat(100))` → dài 64; chuỗi có dấu cách ngay vị trí 64 (`'a'.repeat(63) + ' b'`) → `'a'.repeat(63)`, không có `-` cuối; `suggestSlug('New')` → `new-1`.
  - `READER_LIST_HREF` bắt đầu bằng `localizedPath('about', 'vi')` và kết thúc bằng `#reader`.
- **Acceptance criteria:** [ ] test xanh; [ ] không file nào trong `src/shared/` import từ `src/server/`; [ ] `type Locale` chỉ khai báo ở `src/i18n/routes.ts`.
- **Yêu cầu:** VAL-15, BR-01 (test bắt buộc 4, phần 1), NFR-05, Q-A22 (ngày VN), api-specification.md mục 3.8, 6.5, TR-10, D-20.

#### T2.3 · Dữ liệu khởi tạo

- **Mục tiêu:** migration `0001` tạo nội dung khởi tạo theo data-model.md mục 7 để website chạy được ngay với dữ liệu thật đã có.
- **Phụ thuộc:** T2.1, T2.2.
- **Chi tiết:** KH1 Task 4 (danh sách id, câu nguyên văn, tagline theo DS-123). Slug gói nhóm 3 theo D-12. Dữ liệu nằm ở migration, không ở `seed/` (D-13). Câu chữ của `process_steps` và dòng số lá Tarot trong `option_self_draw` giữ nguyên văn brief (danh sách có "Bước N:", dòng "1. Công việc – tài chính: 4 số tương ứng với 4 lá"); parser ở T4.4 đọc được dạng này (D-07), không viết lại dữ liệu cho hợp parser.
- **File:** Tạo `migrations/0001_initial_content.sql`, `tests/workers/seed.test.ts`.
- **Test cases** (KH1 Task 4, nhấn mạnh):
  - Không chủ đề seed nào có `isRomanceTopic(name.vi) = true` (test bắt buộc 4, phần 4).
  - Bước 1 của `process_steps` chứa đúng "Chọn gói trải nghiệm, reader và điền form đăng ký." và không chứa "trên website" (BR-17).
  - Offering đúng Q-M03: `ban-do-sao-co-ban` chỉ có `lan-uyen`; bốn gói còn lại có đủ `meo`, `lan-uyen`, `jane`.
  - Không có chuỗi "Hiền Minh", "Minh Thư" trong mọi bảng (Q-C01, Q-C02).
  - Mọi Reader và gói seed có `is_active = 0`; có đúng 1 dòng `site_settings`, 3 dòng `draw_guides`, 10 khoá `site_content`.
- **Acceptance criteria:** [ ] test xanh; [ ] `npm run dev` mở `/` không lỗi (trang tạm).
- **Yêu cầu:** data-model.md mục 7, BR-02, BR-17, F-P01, F-P02, Q-M03, Q-C01, Q-C02, CON-14, D-13.

#### T2.4 · Hạ tầng API: lỗi, đọc body, request id, log

- **Mục tiêu:** mọi endpoint trả lỗi cùng một dạng (api-specification.md mục 3.4), đọc body có giới hạn, có `X-Request-Id`, log JSON một dòng không lộ dữ liệu nhạy cảm.
- **Phụ thuộc:** T1.3, T2.1, T2.2 (`LIMITS`).
- **Chi tiết:** KH1 Task 6 (`errors.ts`) và Task 16 (`logger.ts`). **Khác KH1:** `errorResponse(err, requestId)` thay cho `(status, code, fields?)` của KH1; test lỗi của KH1 viết lại thành `errorResponse(new ApiError(400, 'VALIDATION_FAILED', […]), 'req-1')`. Thêm đọc body và phân trang.
- **File:** Tạo `src/server/lib/errors.ts`, `src/server/lib/http.ts`, `src/server/lib/logger.ts`, `tests/unit/errors.test.ts`, `tests/unit/http.test.ts`. Sửa `src/shared/api-types.ts` (tạo ở T1.3).
- **Interface:**
  - `src/shared/api-types.ts` thêm: `type FieldError = { path: string; code: FieldErrorCode; message: string }`; `type Usage = { entity_type: 'reader' | 'package' | 'tool' | 'draw_guide'; entity_id: string; label: string }` (D-17); `type ApiErrorBody = { error: { code: ErrorCode; message: string; fields?: FieldError[]; usages?: Usage[] } }` (dạng theo api-specification.md mục 3.4); `type Paged<T> = { items: T[]; page: number; page_size: number; total: number }`; `type AdminUser = { id: number; email: string; displayName: string; role: AdminRole; readerId: string | null }` (dùng cả ở server lẫn island; T3.2 import, không khai báo lại).
  - `class ApiError extends Error { status: number; code: ErrorCode; fields?: FieldError[]; usages?: Usage[]; detail?: string }`, `constructor(status, code, fields?, usages?, detail?)` — `usages` chỉ dùng cho 409 `IN_USE` (D-17).
  - `errorResponse(err: unknown, requestId: string): Response` — lỗi không phải `ApiError` → 500 `INTERNAL_ERROR`, không lộ `message`; có header `X-Request-Id: requestId`; body có `usages` khi lỗi có.
  - `fromZodError(error: ZodError): ApiError` — `path` dạng chấm (`short_bio.vi`), `code` chỉ thuộc `FIELD_ERROR_CODES`; `message` lấy từ `te()`.
  - `readJson<T>(request: Request, schema: ZodType<T>): Promise<T>` — `Content-Type` khác JSON → 415 `UNSUPPORTED_MEDIA_TYPE`; > `LIMITS.jsonBodyBytes` → 413 `PAYLOAD_TOO_LARGE`; JSON hỏng → 400 `INVALID_JSON`; sai schema → 400 `VALIDATION_FAILED`.
  - `json(data: unknown, status?: number): Response` (đặt `no-store`), `noContent(): Response`.
  - `parsePaging(url: URL): { page: number; pageSize: number }` (mặc định 1 và 30, tối đa 100).
  - `log(level, msg, fields?)` (KH1).
- **Test cases:**
  - `errorResponse(new Error('SELECT * FROM secret'), 'req-1')` → 500, body không chứa "SELECT", header `X-Request-Id: req-1`.
  - `errorResponse(new ApiError(409, 'IN_USE', undefined, [{ entity_type: 'reader', entity_id: 'jane', label: 'Jane' }]), 'req-2')` → body có `usages[0].entity_id === 'jane'`, không có `fields`.
  - `readJson` với `text/plain` → 415; body 300 KB → 413; `{` → 400 `INVALID_JSON`; thiếu `display_name` → 400, `fields[0].path === 'display_name'`, `code === 'required'`.
  - Chuỗi dài quá giới hạn → `code === 'too_long'`; mọi `code` do `fromZodError` sinh ra thuộc `FIELD_ERROR_CODES`.
  - `parsePaging(new URL('https://x/?page=0&page_size=500'))` → `{ page: 1, pageSize: 100 }`.
  - `log` bỏ các khoá `authorization`, `cookie`, `cf-access-jwt-assertion`, `body` nếu có trong `fields`.
- **Acceptance criteria:** [ ] test xanh; [ ] `message` của lỗi lấy từ `errors.vi.json` (D-15); [ ] không hằng số 256 KB nào ngoài `LIMITS`.
- **Yêu cầu:** api-specification.md mục 3.1, 3.4, 3.5, 7; system-architecture.md mục 9.4; NFR-10; TD-24; D-15, D-17.

#### T2.5 · Hạ tầng ghi: batch, nhật ký, kiểm tra đụng độ, xoá cache

- **Mục tiêu:** một cách ghi duy nhất cho mọi service: một batch D1 gồm lệnh nghiệp vụ và dòng `audit_log`, rồi xoá cache tag `site-html` qua `waitUntil`; một chỗ duy nhất dựng ngữ cảnh ghi cho route.
- **Phụ thuộc:** T1.2 (`AppConfig`), T2.1, T2.4.
- **File:** Tạo `src/server/lib/write.ts`, `src/server/lib/admin-context.ts`, `src/server/lib/cache.ts`, `src/server/modules/audit/repository.ts`, `tests/workers/write.test.ts`, `tests/workers/fixtures.ts` (chỉ `testCfg`, `db()`; T2.7 trở đi bổ sung), `tests/unit/cache.test.ts`, `tests/unit/admin-context.test.ts`.
- **Interface:**
  - Fixture trong `tests/workers/fixtures.ts`: `testCfg: AppConfig` (đủ 6 trường của T1.2), `db(): Database` (Drizzle trên binding D1 của test). `write.test.ts` dựng `AdminContext` từ hai fixture này; task sau chỉ "Sửa" file fixture.
  - `type AuditActor = { email: string }` (trong `write.ts`; `AdminUser` thoả kiểu này, T3.2 không sửa `write.ts`).
  - `type AdminContext = { db: Database; cfg: AppConfig; user: AuditActor; now: () => Date; waitUntil: (p: Promise<unknown>) => void; purge: PurgeFn }`.
  - `createAdminContext(args: { db: Database; cfg: AppConfig; user: AuditActor; exec: ExecutionContext }): AdminContext` trong `admin-context.ts` — **chỗ duy nhất** nối `exec.cache.purge({ tags })` (TD-15) thành `PurgeFn`; adapter không có `cache` thì dùng hàm rỗng cấp module, `log('warn')` đúng một lần cho cả isolate (AR-03). Nhận `ExecutionContext` qua tham số, không import `cloudflare:workers`.
  - `type AuditEntry = { action: AuditAction; entityType: EntityType; entityId: string; before: unknown | null; after: unknown | null }`
  - `commitWrite(ctx: AdminContext, statements: BatchItem<'sqlite'>[], audit: AuditEntry | AuditEntry[], opts?: { guard?: { index: number; error: ApiError } }): Promise<D1Result[]>` — dòng audit ghi `occurred_at = nowIso(ctx.now())`, `actor_email = ctx.user.email`; nhiều dòng audit gộp thành `INSERT` nhiều dòng, mỗi lệnh dưới 100 tham số. Có `guard`: lệnh audit đặt ngay sau lệnh `statements[guard.index]` và chỉ chèn dòng khi lệnh ngay trước nó đổi ít nhất một dòng (điều kiện dựa trên số dòng vừa đổi của SQLite, nằm trong chính lệnh audit, không đọc trước); nếu `results[guard.index].meta.changes === 0` thì không gọi purge và ném `guard.error`. `BatchItem` của Drizzle chỉ dùng phía server.
  - `assertFresh(currentUpdatedAt: string, expected: string): void` — khác thì ném `ApiError(409, 'STALE_WRITE')`.
  - `nowIso(d: Date): string` (ISO 8601 UTC có mili giây).
  - `type PurgeFn = (tags: string[]) => Promise<void>`; `PURGE_RETRY_DELAYS_MS = [5000, 15000]`, `PURGE_BUDGET_MS = 25000`; `purgeSiteHtml(purge: PurgeFn, opts?: { delaysMs?: number[]; sleep?: (ms: number) => Promise<void> }): Promise<void>` — gọi lần đầu, lỗi thì chờ lần lượt theo `delaysMs` rồi thử lại; mỗi lần lỗi `log('warn')`; hết lượt thì thôi, không ném lỗi. Tổng thời gian chờ cộng thời gian gọi nằm trong `PURGE_BUDGET_MS` (dưới cửa sổ 30 giây của `waitUntil`); `s-maxage=86400` là lưới an toàn.
- **Các bước:** test → `commitWrite` nối `INSERT audit_log` (vị trí theo `guard` nếu có, không thì cuối `statements`) rồi `db.batch` → sau khi batch thành công (và guard qua) mới gọi `ctx.waitUntil(purgeSiteHtml(ctx.purge))` → `createAdminContext`. Khuôn route của M4: `locals.user` → `assertCan` → `createAdminContext` → `readJson` → service.
- **Test cases:**
  - Batch có một lệnh lỗi (vi phạm CHECK) → không có dòng nào được ghi, kể cả `audit_log`; `purge` không được gọi.
  - Batch thành công → đúng một dòng `audit_log` với `actor_email`, `occurred_at` từ `ctx.now()`, `before_json`, `after_json` là JSON hợp lệ; `purge` được gọi với `['site-html']`.
  - `audit` là mảng 40 phần tử → 40 dòng, mỗi lệnh INSERT dưới 100 tham số.
  - `guard` với lệnh UPDATE có điều kiện khớp 0 dòng → dữ liệu nghiệp vụ không đổi, không có dòng `audit_log` mới, `purge` không được gọi, ném 409 đúng `guard.error`.
  - `assertFresh('2026-12-02T01:00:00.000Z', '2026-12-02T00:59:59.000Z')` → 409 `STALE_WRITE`.
  - `purgeSiteHtml` với `purge` lỗi 1 lần rồi thành công → gọi 2 lần, không ném lỗi, một `warn`; lỗi mãi → gọi 3 lần, 3 `warn` (giả lập `sleep`).
  - Tổng `PURGE_RETRY_DELAYS_MS` cộng thời gian chờ tối đa của mỗi lần gọi ≤ `PURGE_BUDGET_MS`.
  - `createAdminContext`: `exec.cache.purge` nhận đúng `{ tags: ['site-html'] }`; `exec` không có `cache` → `purge` là hàm rỗng, gọi hai lần chỉ có một `warn`.
- **Acceptance criteria:** [ ] test xanh; [ ] mọi thao tác ghi đi qua `commitWrite`; ngoài `write.ts`, `db.batch` chỉ có trong hàm chỉ đọc (`list…ForAdmin`, `get…ForEdit`, `listMedia`, `getTodayBlessing`, loader); hàm dựng câu lệnh (vd. `siteSettingsQuery`, `mediaUsagesStatement` của T4.6) không tự chạy batch; [ ] chỉ `admin-context.ts` gọi `cache.purge`.
- **Yêu cầu:** system-architecture.md mục 5.3; database-design.md mục 9; TD-15, TD-24; TR-18; NFR-07 (sửa xong hiện ngay); VAL-17 (cơ chế `guard`).

#### T2.6 · Middleware chung: header bảo mật, header cache, request id, log request

- **Mục tiêu:** mọi response có header bảo mật và header cache đúng loại đường dẫn; mỗi request có một request id duy nhất trong `locals`, header và log; mọi request được log một dòng.
- **Phụ thuộc:** T1.1 (Preact, project flows), T1.2 (vars của `wrangler.flows.jsonc`), T2.4.
- **Chi tiết:** KH1 Task 16 (`cachePolicy`, `securityHeaders`, `middleware.ts`). **Khác:** phần xác thực admin thêm ở T3.2; trang lỗi công khai làm ở T5.6; CSP cho phép island hydrate (F24) và ảnh chờ YouTube (D-16).
- **File:** Tạo `src/server/lib/http-headers.ts`, `src/middleware.ts`, `src/env.d.ts` (`App.Locals { requestId: string }`), `tests/unit/http-headers.test.ts`, `tests/flows/csp.test.ts`, `src/components/admin/CspProbe.tsx` (tạm: island tối giản, vd. nút đếm, nằm trong đường dẫn `src/components/admin/**` mà `@astrojs/preact` biên dịch, T1.1), `src/pages/csp-probe.astro` (tạm: trang gắn `CspProbe` bằng `client:load`, `noindex`, không dùng layout công khai; `tests/unit/fixtures/Counter.tsx` không vào bản build nên không dùng được ở đây). T5.7 xoá hai file tạm này khi island quản trị thật nhận việc kiểm CSP. Sửa `astro.config.mjs` (bật `security.csp` của Astro, dùng hash), `docs/architecture/system-architecture.md` mục 9.1 (ghi cách phát CSP đã chọn; ghi chú CON-03: chatbot sau này nới `script-src` qua cấu hình Astro).
- **Interface:**
  - `cachePolicy(pathname: string, status: number)`, `securityHeaders(opts: { mediaOrigin: string; isAdmin: boolean }): Record<string, string>` (KH1, thêm `isAdmin` để đặt `X-Frame-Options: DENY`).
  - `requestIdFrom(headers: Headers, newId: () => string = () => crypto.randomUUID()): string` — lấy `cf-ray`, thiếu thì `newId()`.
  - Middleware tính `requestIdFrom` một lần, lưu `locals.requestId`, dùng cho header `X-Request-Id` và dòng log.
  - CSP: chọn một trong hai cách và ghi vào system-architecture.md mục 9.1: (a) một chính sách duy nhất (có hash của Astro) phát bằng header; hoặc (b) header của middleware bỏ `script-src`/`default-src`, giữ `frame-ancestors 'none'` và các directive không liên quan script, để thẻ meta CSP của Astro quản `script-src`. Không để hai chính sách cùng chặn script inline của island.
- **Test cases** (KH1 Task 16, thêm):
  - `/admin/readers` và `/api/admin/me` → `Cache-Control: no-store`, không có `Cache-Tag`.
  - `/` status 200 → `public, max-age=0, s-maxage=86400` và `Cache-Tag: site-html`; status 404 → đúng `{ 'Cache-Control': 'public, max-age=0, s-maxage=60', 'Cache-Tag': 'site-html' }` (KH1).
  - Unit `securityHeaders` (`tests/unit/http-headers.test.ts`), phần chung cho cả hai cách: `frame-ancestors 'none'`; `frame-src` chỉ `https://www.youtube-nocookie.com` và `https://www.facebook.com`; `img-src` gồm `'self'`, `mediaOrigin` và đúng `https://i.ytimg.com`, không có `*`; `media-src` gồm `'self'` và `mediaOrigin`.
  - Unit, theo cách đã chọn: (a) header có `script-src` gồm `'self'`, không có `'unsafe-inline'`, `'unsafe-eval'`; (b) header **không** có `script-src` lẫn `default-src`, vẫn giữ đủ các directive ở ca trên.
  - Flows (`tests/flows/csp.test.ts`, Worker đã build qua `SELF`): `GET /` → lấy chính sách `script-src` đang thực thi: từ header `Content-Security-Policy` với (a), từ `<meta http-equiv="Content-Security-Policy">` trong HTML với (b); chính sách đó có `'self'` (và hash của Astro nếu có script), không có `'unsafe-inline'`, `'unsafe-eval'`; `script-src` chỉ được khai báo ở đúng một nơi (header hoặc meta, không cả hai). Header vẫn có `frame-ancestors 'none'`.
  - `isAdmin=true` → có `X-Frame-Options: DENY`.
  - `requestIdFrom(new Headers({ 'cf-ray': 'abc' }))` → `'abc'`; không có `cf-ray` → giá trị của `newId` được truyền vào.
- **Acceptance criteria:** [ ] test xanh (`npm test`, `npm run test:flows`); [ ] `curl -I http://localhost:4321/` thấy đủ header ở mục 9.1 system-architecture.md, `X-Request-Id` trùng với `requestId` trong dòng log; [ ] `npm run build` + `wrangler dev`, mở `/csp-probe`: island `CspProbe` hydrate (bấm thì số đổi), console không có lỗi CSP (kiểm tay, ghi vào mô tả commit).
- **Yêu cầu:** system-architecture.md mục 9.1, 9.4; api-specification.md mục 3.7; TD-15; CON-03 (CSP có chỗ nới cho chatbot sau này); D-16.

#### T2.7 · Đọc cài đặt chung

- **Mục tiêu:** một hàm duy nhất cung cấp link Google Form chung, fanpage, Messenger, email cho mọi trang và component.
- **Phụ thuộc:** T1.2, T2.1, T2.3, T2.5 (`tests/workers/fixtures.ts` có `testCfg`, `db()`).
- **Chi tiết:** KH1 Task 6 (`settings/repository.ts`, phần `setSettings` của `tests/workers/fixtures.ts`; file fixture đã được T2.5 tạo). **Khác KH1 (tên):** `settingsQuery` → `siteSettingsQuery`, `toSiteLinks` → `toSiteSettings`; `SiteLinks` giữ làm kiểu props cho view và component.
- **File:** Tạo `src/server/modules/settings/repository.ts`, `tests/workers/settings.test.ts`. Sửa `tests/workers/fixtures.ts` (thêm `setSettings`).
- **Interface:**
  - `type SiteSettings = { bookingFormUrl: string; fanpageUrl: string | null; messengerUrl: string | null; contactEmail: string | null; updatedAt: string }`; `type SiteLinks = Omit<SiteSettings, 'updatedAt'>` (view, `PublicLayout`, `SiteFooter` nhận `links: SiteLinks`).
  - `siteSettingsQuery(db)` (trả câu lệnh để loader gộp vào batch); `toSiteSettings(rows): SiteSettings` (ném lỗi khi không có dòng); `getSiteSettings(db): Promise<SiteSettings>` dựng từ hai hàm trên.
  - Fixture thêm vào `tests/workers/fixtures.ts` (đã có `testCfg`, `db()` từ T2.5): `setSettings(patch: Partial<SiteLinks>): Promise<void>`; `setBookingFormUrl(url)` là lớp bọc mỏng tuỳ chọn.
- **Test cases:** đọc dòng seed → đúng giá trị; `setSettings({ bookingFormUrl: 'https://forms.gle/test' })` rồi đọc → giá trị mới; `toSiteSettings([])` → ném lỗi.
- **Acceptance criteria:** [ ] test xanh; [ ] `grep -rn "site_settings\|siteSettings" src` chỉ thấy truy vấn bảng trong `settings/repository.ts` (cộng `schema.ts`, migration, test).
- **Yêu cầu:** VAL-23, INT-03, F-AD10, TD-17, system-architecture.md mục 5.6.

#### T2.8 · Render Markdown và nhúng video

- **Mục tiêu:** một hàm thuần chuyển Markdown thành HTML an toàn, dùng chung cho Worker và tab "Xem trước" của trang quản trị; một nguồn duy nhất của markup video CMP-51.
- **Phụ thuộc:** T1.3 (chuỗi hiển thị), T2.2, D-05, D-16.
- **Chi tiết:** KH1 Task 7. **Khác KH1:** markup video theo CMP-51 và TD-26, không render `iframe` phía server; thay cho test `iframe loading=lazy` của KH1 Task 7. T5.1 không tạo `VideoEmbed.astro`; chỉ có script `src/scripts/video.ts` gắn hành vi.
- **File:** Tạo `src/shared/markdown.ts`, `tests/unit/markdown.test.ts`.
- **Interface:**
  - `renderMarkdown(source: string | null, opts?: { videoMode?: 'embed' | 'placeholder' }): string | null` — `placeholder` cho tab Xem trước (không tải trình phát).
  - `videoEmbedHtml(video: { provider: 'youtube' | 'facebook'; id: string; url: string }, labels: { play: string; error: string; link: string }): string` — sinh `figure.video[data-state="idle"][data-provider][data-embed-src]` > `.video-frame` (`.video-poster` với ảnh `https://i.ytimg.com/vi/<id>/hqdefault.jpg` cho YouTube, `button.video-play[aria-label]`, `.video-player` rỗng, `.video-error[role=alert]`) + `figcaption.video-link`. Facebook không có ảnh chờ. Nhãn lấy từ i18n (truyền vào hoặc import `t()`). `placeholder` → `p.md-pv-video`.
- **Test cases** (KH1 Task 7, nhấn mạnh):
  - `<script>alert(1)</script>` → bị escape, không có thẻ `script`.
  - `[x](javascript:alert(1))` → không sinh `href="javascript:`.
  - Một dòng chỉ có `https://youtu.be/dQw4w9WgXcQ` → `figure.video` có `data-embed-src` tới `youtube-nocookie.com`, ảnh chờ `https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg`, đủ các lớp ở trên, **không có `<iframe`**; `videoMode: 'placeholder'` → chỉ `p.md-pv-video`.
  - Id YouTube sai dạng (không đủ 11 ký tự hợp lệ) → giữ là link thường.
  - Link video Facebook → `figure.video[data-provider="facebook"]`, không có `.video-poster`.
  - Link YouTube nằm giữa câu → giữ là link thường.
  - Hai dòng liền nhau → có `<br>` (D-05).
  - `null` hoặc chỉ khoảng trắng → `null`.
- **Acceptance criteria:** [ ] test xanh; [ ] `markdown-it` cấu hình `html: false`, `breaks: true`; [ ] chỉ `markdown.ts` sinh markup `figure.video`.
- **Yêu cầu:** TD-10, TD-26, F-G07, INT-09, CMP-51, system-architecture.md mục 7.3, 9.1 (XSS), D-16.

### M3 · Authentication và Authorization

Không có đăng ký tự phục vụ, mật khẩu hay khôi phục mật khẩu (D-01). Access chặn ở edge; Worker vẫn tự xác minh mọi request admin (hai lớp, system-architecture.md mục 5.2).

#### T3.1 · Xác minh JWT của Cloudflare Access

- **Mục tiêu:** hàm thuần xác minh header `Cf-Access-Jwt-Assertion`: chữ ký RS256 theo JWKS, `aud`, `iss`, `exp`; trả email.
- **Phụ thuộc:** T1.2, T2.4.
- **File:** Tạo `src/server/modules/auth/jwt.ts`, `tests/unit/access-jwt.test.ts`.
- **Interface:**
  - `verifyAccessJwt(token: string | null, opts: { teamDomain: string; aud: string; jwks: JWTVerifyGetKey; now?: Date }): Promise<{ email: string }>` — mọi lỗi ném `ApiError(401, 'UNAUTHENTICATED')`. `teamDomain` là `cfg.accessTeamDomain` đã chuẩn hoá thành origin ở T1.2, dùng nguyên văn làm `issuer`.
  - `accessJwks(teamDomain: string): JWTVerifyGetKey` — `createRemoteJWKSet` của `jose` tới `<teamDomain>/cdn-cgi/access/certs`, nhớ trong bộ nhớ isolate.
- **Các bước:** test với cặp khoá RSA sinh trong test (`jose.generateKeyPair`) và `createLocalJWKSet` → cài `verifyAccessJwt` bằng `jwtVerify` (`algorithms: ['RS256']`, `audience`, `issuer = teamDomain`) → lấy claim `email`, thiếu thì 401.
- **Test cases:**
  - Token hợp lệ (`iss = 'https://team.cloudflareaccess.com'`) → `{ email: 'meo@example.com' }`.
  - `null`, chuỗi rác, chữ ký bằng khoá khác, `aud` khác, `iss` khác (kể cả `'https://team.cloudflareaccess.com/'` có `/` cuối), `exp` đã qua, `alg: none`, thiếu claim `email` → đều 401 `UNAUTHENTICATED`.
- **Acceptance criteria:** [ ] test xanh; [ ] không log token.
- **Yêu cầu:** F-AD01, NFR-09, TD-11, api-specification.md mục 2.1.

#### T3.2 · Cổng xác thực quản trị và tra người dùng

- **Mục tiêu:** mọi request tới `/admin*` và `/api/admin/*` có người dùng hợp lệ trong `Astro.locals.user`, hoặc bị chặn 401/403 đúng dạng; môi trường dev bỏ qua Access bằng `DEV_ADMIN_EMAIL`. Logic nằm trong hàm thuần test được trong workerd; middleware chỉ nối dây (F7).
- **Phụ thuộc:** T2.6, T3.1.
- **File:** Tạo `src/server/modules/auth/repository.ts`, `src/server/modules/auth/authenticate.ts`, `tests/workers/authenticate.test.ts`. Sửa `src/middleware.ts`, `src/env.d.ts` (thêm `user?: AdminUser` vào `App.Locals`), `src/server/lib/errors.ts` (`AuthError`), `tests/workers/fixtures.ts` (`addAdminUser`).
- **Interface:**
  - `AdminUser` import từ `src/shared/api-types.ts` (T2.4); không khai báo lại, không có kiểu `AdminViewer` thứ hai.
  - `class AuthError extends ApiError { email?: string }` — 403 mang email đăng nhập (JWT hoặc dev) để trang chặn hiện; `errorResponse` **không** đưa `email` vào JSON.
  - `findActiveAdminByEmail(db: Database, email: string): Promise<AdminUser | null>` (không phân biệt hoa thường, `is_active = 1`).
  - `authenticateAdmin(request: Request, deps: { db: Database; cfg: AppConfig; jwks: JWTVerifyGetKey | null }): Promise<AdminUser>` — có `cfg.devAdminEmail` thì bỏ JWT; JWT lỗi → `AuthError` 401; email không có hoặc đã tắt → `AuthError` 403 `FORBIDDEN` có `email`.
  - `adminGate(request: Request, pathname: string, deps: { db: Database; cfg: AppConfig; jwks: JWTVerifyGetKey | null; requestId: string }): Promise<{ user: AdminUser } | { response: Response } | { gate: { kind: 401 | 403; email?: string } } | null>` — `null` với đường dẫn công khai; `/api/admin/*` lỗi → `{ response }` JSON qua `errorResponse(err, requestId)`; `/admin*` lỗi → `{ gate }` (T3.5 nối vào trang chặn; trước T3.5 middleware trả status tương ứng với nội dung tối giản).
  - Middleware: gọi `adminGate`, gán `locals.user`, log có `actor` (email).
  - Fixture `addAdminUser({ email, displayName?, role, readerId?, isActive? }): Promise<AdminUser>` — mọi test M3–M6 dùng lại, không tự chèn `admin_users`.
- **Test cases** (gọi `adminGate` / `authenticateAdmin` trực tiếp với `Request`, JWKS cục bộ):
  - JWT hợp lệ, email có trong `admin_users` (khác hoa thường) → `{ user }` đúng vai trò.
  - JWT hợp lệ, email không có → 403 có `email` đó; email có nhưng `is_active = 0` → 403 có `email`.
  - `adminGate` cho `/api/admin/me` không có header → `{ response }` 401 JSON `UNAUTHENTICATED`, có `X-Request-Id`; body 403 không chứa email.
  - `/admin/readers` không có header → `{ gate: { kind: 401 } }`.
  - `cfg.devAdminEmail = 'owner@dev.local'` (đã thêm bằng `addAdminUser`) → qua mà không cần JWT; `devAdminEmail = null` → 401.
  - Đường dẫn công khai `/`, `/api/blessing/today` → `null`, không tra D1.
- **Acceptance criteria:** [ ] test xanh; [ ] log của request admin có `actor` (email), không có JWT.
- **Yêu cầu:** F-AD01, NFR-09, api-specification.md mục 2.1, system-architecture.md mục 5.2, 8 (DEV_ADMIN_EMAIL).

#### T3.3 · Phân quyền, kiểm tra Origin và `GET /api/admin/me`

- **Mục tiêu:** một hàm `can()` chứa mọi quy tắc quyền; request ghi khác tên miền bị chặn ngay sau bước xác thực; island biết người dùng hiện tại.
- **Phụ thuộc:** T3.2.
- **File:** Tạo `src/server/modules/auth/can.ts`, `src/server/lib/origin.ts`, `src/pages/api/admin/me.ts`, `tests/unit/can.test.ts`, `tests/workers/admin-me.test.ts`, `tests/unit/origin.test.ts`. Sửa `src/server/modules/auth/authenticate.ts` (`adminGate` gọi `assertSameOrigin`, `handleMe`), `src/middleware.ts`, `tests/workers/authenticate.test.ts` (tạo ở T3.2; thêm các ca `adminGate` về thứ tự xác thực → Origin).
- **Interface:**
  - `type AdminAction = 'read' | 'create' | 'update' | 'delete'`; `type AdminResource = 'reader' | 'package' | 'catalog' | 'topic' | 'draw_guide' | 'site_content' | 'site_settings' | 'blessing' | 'media' | 'audit'`.
  - `can(user: AdminUser, action: AdminAction, resource: AdminResource): boolean` — `true` với mọi người dùng đang hoạt động, trừ `update` trên `site_settings` chỉ `owner` (api-specification.md mục 2.2; đọc cài đặt chung vẫn `true` vì giá trị vốn công khai). Giao diện ẩn trang và mục menu cài đặt chung theo `can(user, 'update', 'site_settings')` (T5.7, T5.17).
  - `assertCan(user, action, resource): void` (ném 403 `FORBIDDEN`).
  - `assertSameOrigin(request: Request): void` — với `POST`, `PUT`, `DELETE`: header `Origin` phải bằng `new URL(request.url).origin`, sai hoặc thiếu → 403 `ORIGIN_MISMATCH`.
  - Thứ tự trong `adminGate` cho `/api/admin/*`: xác thực (401/403) → `assertSameOrigin` cho `POST`/`PUT`/`DELETE` (403 `ORIGIN_MISMATCH`) → handler (system-architecture.md mục 5.2).
  - `handleMe(user: AdminUser): Response` → `{ email, display_name, role, reader_id }` qua `json()` (`no-store`); `src/pages/api/admin/me.ts` chỉ gọi hàm này.
- **Test cases:**
  - `can(reader, 'update', 'site_settings')` → `false`; `can(owner, 'update', 'site_settings')` → `true`; `can(reader, 'read', 'site_settings')` → `true`; `can(reader, 'update', 'reader')` → `true` (Q-A21, không chặn theo Reader); `can(reader, 'update', 'package')` → `true`.
  - `assertSameOrigin`: `PUT` có `Origin: https://evil.example` → 403 `ORIGIN_MISMATCH`; thiếu `Origin` → 403; `GET` không cần `Origin`.
  - `adminGate` (workers, trong `tests/workers/authenticate.test.ts`): người dùng đã xác thực `PUT` với Origin lạ → `{ response }` 403 `ORIGIN_MISMATCH`; chưa xác thực `PUT` với Origin lạ → 401 (xác thực trước); `GET` không có Origin → `{ user }`.
  - `handleMe` với người dùng reader gắn `meo` → `role: 'reader', reader_id: 'meo'`; response có `Cache-Control: no-store`.
- **Acceptance criteria:** [ ] test xanh; [ ] API không trả header CORS; [ ] không chỗ nào ngoài `can.ts` so sánh `role` để quyết định quyền.
- **Yêu cầu:** Q-A21, F-AD10, F-AD13 (chừa chỗ, không làm), TD-12, api-specification.md mục 2.2, 3.6, 6.2.

#### T3.4 · Cấp và thu quyền quản trị (thay cho "Register")

- **Mục tiêu:** người bảo trì thêm, tắt người dùng quản trị và gắn hồ sơ Reader bằng một lệnh, không sửa SQL tay.
- **Phụ thuộc:** T2.1 (code); T3.3 (AC kiểm tay).
- **File:** Tạo `seed/admin-user-sql.mjs`, `seed/admin-user.mjs`, `tests/unit/admin-user-sql.test.ts`. Sửa `package.json` (script `admin-user`).
- **Interface:**
  - `buildAdminUserSql(cmd: { action: 'add'; email: string; displayName: string; role: 'owner' | 'reader'; readerId?: string } | { action: 'deactivate'; email: string } | { action: 'link'; email: string; readerId: string | null }): string` — chuỗi SQL đã escape dấu nháy.
  - CLI: `npm run admin-user -- add --email meo@example.com --name "Mèo" --role reader --reader meo [--remote]`; `… deactivate --email …`; `… link --email … --reader meo`; `… link --email … --unlink`. Gọi `wrangler d1 execute DB --command <sql>` (thêm `--remote` khi có cờ).
- **Test cases:**
  - `add` → `INSERT INTO admin_users (email, display_name, role, reader_id) VALUES (...)`; tên có dấu nháy đơn `O'Neil` được escape.
  - `role: 'admin'` → ném lỗi trước khi sinh SQL; email không có `@` → ném lỗi.
  - `deactivate` → `UPDATE admin_users SET is_active = 0 WHERE email = ... COLLATE NOCASE`.
  - `link` với `readerId: 'meo'` → `UPDATE admin_users SET reader_id = 'meo' WHERE email = ... COLLATE NOCASE`; `readerId: null` → `reader_id = NULL`; email có dấu nháy được escape.
- **Acceptance criteria:** [ ] test xanh; [ ] chạy `npm run admin-user -- add ...` trên D1 local rồi `DEV_ADMIN_EMAIL` bằng email đó vào được `/api/admin/me` (cần T3.3).
- **Yêu cầu:** F-AD01, UF-09 (cấp quyền Reader mới), system-architecture.md mục 5.2 (cấp quyền), database-design.md mục 5.16, D-13.

#### T3.5 · Trang chặn 401/403/404/500, đăng xuất

- **Mục tiêu:** người dùng hết phiên hoặc chưa được cấp quyền thấy trang giải thích bằng tiếng Việt và lối ra; ai cũng đăng xuất được; một component chặn dùng cho mọi biến thể mà T5.x cần.
- **Phụ thuộc:** T1.3, T1.4, T3.2.
- **File:** Tạo `src/components/admin/AccessGate.astro`, `src/pages/admin/gate.astro`, `src/styles/admin.css` (dùng token quản trị của `tokens.css`, thêm lớp `.gate*`; T5.7 bổ sung), `tests/unit/access-gate.test.ts`, `tests/flows/admin-gate.test.ts`. Sửa `src/middleware.ts`, `src/env.d.ts` (`gate?: { kind; email?; requestId }`), `src/shared/routes.ts` (`LOGOUT_HREF`), `src/i18n/admin.vi.json`.
- **Interface:**
  - `AccessGate { kind: 401 | 403 | 404 | 500 | 'owner_only'; email?: string; requestId?: string }` (CMP-82, PG-24). Khung suy từ `kind`: 401/403/500 là trang riêng; 404 và `owner_only` là thẻ trong `AdminLayout` (T5.7).
  - `LOGOUT_HREF = '/cdn-cgi/access/logout'` trong `src/shared/routes.ts`.
  - Middleware: `adminGate` trả `{ gate }` → đặt `locals.gate = { kind, email?, requestId: locals.requestId }` rồi `return next('/admin/gate')`; khi `locals.gate` đã có thì không xác thực lại.
  - `src/pages/admin/gate.astro`: không có `locals.gate` → 404; có thì đặt status theo `kind`, render khung tối giản (không `AdminLayout`, không đọc D1), `no-store`, `noindex`.
- **Các bước:** test render → component theo bản mẫu `prototype/admin/loi.html` → `gate.astro` → middleware chuyển `/admin*` lỗi xác thực tới gate.
- **Test cases:**
  - Unit (render `AccessGate`): 401: h1 "Phiên đăng nhập đã hết hạn", link "Đăng nhập lại" tới `/admin`, link "Về website". 403: h1 "Tài khoản chưa được cấp quyền", hiện email đang đăng nhập, câu nhắc liên hệ "người bảo trì kỹ thuật" (không có tên hay liên lạc cụ thể), link "Đăng xuất để dùng email khác" tới `LOGOUT_HREF`. 500: tiêu đề, mã request, nút "Sao chép mã", "Tải lại trang", "Về trang đầu quản trị". 404: thẻ có hai link (trang đầu quản trị, website). `owner_only`: thẻ "chỉ chủ dự án" không lộ dữ liệu. Mỗi biến thể đúng một `<h1>`; biến thể trang có một vùng `main` và `noindex`.
  - Unit (trang `gate.astro`, render bằng Container API `renderToResponse` có truyền `locals`; cùng file `tests/unit/access-gate.test.ts`): `locals.gate = { kind: 403, email: 'la@example.com', requestId: 'r-1' }` → status 403, HTML có `la@example.com`, `Cache-Control: no-store`; `kind: 401` → status 401; `kind: 500` → status 500, HTML có `r-1`; không có `locals.gate` → 404. Nếu Container API của Astro 6 không truyền được `locals` hoặc không trả status thì dừng và báo; khi đó ca 403 chỉ còn ở flows của T6.1.
  - Flows (`SELF`, Worker đã build không có `DEV_ADMIN_EMAIL`): `GET /admin` không có JWT → status 401, HTML trang chặn 401; `GET /admin/gate` trực tiếp → 404. Đường middleware → `locals.gate` → trang 403 có email (F28) kiểm trọn ở T6.1 (`admin-errors.test.ts`, cần `signAccess`).
- **Acceptance criteria:** [ ] test xanh; [ ] mở `/admin` khi không có `DEV_ADMIN_EMAIL` ở dev thấy trang 401 status 401.
- **Yêu cầu:** F-AD01, NFR-09, PG-24, CMP-82, api-specification.md mục 2.1 (bảng kết quả), system-architecture.md mục 4.4 (đăng xuất).

### M4 · Core Business Features

M4a = T4.1–T4.5 (đọc), M4b = T4.6–T4.14 (ghi, chờ M3 và M4a).

Mỗi module ghi theo cùng khuôn: zod schema trong `src/shared/schemas/` (dùng chung với island) → service (quy tắc VAL-, `commitWrite`) → route mỏng trong `src/pages/api/admin/`. Route luôn: lấy `locals.user` → `assertCan` → `createAdminContext({ db, cfg, user, exec })` (T2.5; không tự nối `purge` hay `waitUntil`) → `readJson` → gọi service → trả `json`/`noContent`; bắt lỗi bằng `errorResponse(err, locals.requestId)`. Service ghi nhận `AdminContext` (có `cfg` để dựng URL media bằng `mediaUrl(ctx.cfg, key)`). Hàm đọc cho trang quản trị (`list…ForAdmin`, `get…ForEdit`) nằm trong service của module; loader `src/server/admin/*` chỉ ghép các hàm này, không có SQL riêng. Kiểu dữ liệu trả qua API (wire type, snake_case) khai báo trong `src/shared/api-types.ts` bởi task giới thiệu nó (task đó ghi `api-types.ts` là "Sửa").

**AC chung cho T4.5–T4.14:** mọi thao tác ghi thành công đi qua `commitWrite`, có đúng một dòng `audit_log` (ngoại lệ: `sort-order` một dòng mỗi id, T4.11) và gọi `purge` (kiểm ở test service qua `PurgeFn` giả); mọi `PUT` (trừ `sort-order`, T4.11) thiếu hoặc sai `expected_updated_at` trả 409/400 và không ghi; người dùng không đăng nhập nhận 401 (đã test ở `adminGate`, T3.2); mỗi chỗ `db.batch` trong `src/server/modules` nằm trong hàm `list…`, `get…` hoặc `load…` chỉ đọc (kiểm bằng `grep -rn "db.batch" src/server/modules`); hàm ghi (`create…`, `update…`, `delete…`, `upload…`) cần đọc trước khi ghi thì chạy từng truy vấn đơn, không gọi `db.batch`; test audit + purge của service là kiểm tra chính.

#### T4.1 · Thông điệp vũ trụ: chọn thông điệp, API công khai, health check

- **Mục tiêu:** `GET /api/blessing/today` luôn trả một thông điệp hợp lệ (hoặc `null` khi danh sách trống), cùng ngày cùng seed thì cùng thông điệp; `GET /api/health` cho smoke test.
- **Phụ thuộc:** T2.2, T2.4, T2.6.
- **Chi tiết:** KH1 Task 5 (`pickBlessing`) và Task 15 (phần service, endpoint, health; phần giao diện ở T5.5). **Khác KH1:** `BlessingMode` import từ `src/config/config.ts` (T1.2), không khai báo trong `pick.ts`; `handleBlessingToday` nhận `requestId` và dùng `errorResponse(err, requestId)` (T2.4); `now` của `handleBlessingToday` là hàm `() => Date` (KH1: `now: Date`; test truyền `now: () => NOW`, route truyền `now: () => new Date()`), còn `getTodayBlessing` giữ `now: Date` như KH1; fixture `addBlessings(items: { text; isActive? }[])` thay chữ ký `addBlessings(texts: string[], opts?: { active?: boolean })` của KH1 (test KH1 `addBlessings(['A','B','C'])` viết lại thành `addBlessings([{ text: 'A' }, { text: 'B' }, { text: 'C' }])`). T0.1 ghi hai điểm này vào KH1 Task 15. Service đọc D1 trực tiếp ở task này; T4.14 chuyển truy vấn đọc sang `blessings/repository.ts`, test của T4.1 giữ nguyên và vẫn xanh.
- **File:** Tạo `src/server/modules/blessings/pick.ts`, `src/server/modules/blessings/service.ts`, `src/server/api/blessing-today.ts`, `src/server/api/health.ts`, `src/pages/api/blessing/today.ts`, `src/pages/api/health.ts`, `tests/unit/pick-blessing.test.ts`, `tests/workers/blessing-api.test.ts`, `tests/workers/health.test.ts`. Sửa `tests/workers/fixtures.ts` (`addBlessings`).
- **Interface:** `pickBlessing(activeIds, date, seed, mode: BlessingMode): Promise<number | null>`; `getTodayBlessing(db: Database, opts: { now: Date; seed: string | null; mode: BlessingMode; locale: Locale })` (KH1); `handleBlessingToday(request: Request, deps: { db: Database; mode: BlessingMode; now: () => Date; requestId: string }): Promise<Response>` (route truyền `locals.requestId`); `handleHealth(db)` (KH1); fixture `addBlessings(items: { text: string; isActive?: boolean }[]): Promise<number[]>`.
- **Test cases** (test bắt buộc 3):
  - Danh sách 1 phần tử và N phần tử, nhiều seed, nhiều ngày → kết quả luôn thuộc danh sách; danh sách rỗng → `null`.
  - Cùng ngày, cùng seed, gọi 100 lần → cùng id; `global` → mọi seed cùng id.
  - `2026-12-01T17:30:00Z` và `2026-12-02T16:59:00Z` (cùng ngày VN 02/12) → cùng id.
  - 1.000 seed cố định `seed-0` … `seed-999` trên 10 id → mỗi id được chọn 50–150 lần (phân bố đều, kết quả lặp lại được).
  - API: `seed` không khớp `^[A-Za-z0-9-]{1,64}$` (vd. `../x`, 65 ký tự) → `ApiError(400, 'VALIDATION_FAILED', [{ path: 'seed', code: 'invalid_format' }])`, response có `X-Request-Id` = `requestId` truyền vào; thông điệp tắt không bao giờ được trả; `locale=en` khi thiếu bản `en` → trả `vi`; `Cache-Control: private, max-age=<giây tới 0 giờ VN>`.
  - Health: D1 trả lời → 200 `{"status":"ok"}`; D1 lỗi (giả lập) → 503 `{"status":"degraded"}`, không lộ phiên bản.
- **Acceptance criteria:** [ ] test xanh; [ ] đổi `BLESSING_MODE` không cần sửa code; [ ] `BlessingMode` chỉ khai báo ở `config.ts`.
- **Yêu cầu:** F-U01, BR-15, INT-11, Q-A08, Q-A22, VAL-17 (phía đọc), TD-16, api-specification.md mục 5; CLAUDE.md test bắt buộc 3.

#### T4.2 · Loader trang Về chúng tôi

- **Mục tiêu:** dữ liệu đủ cho danh sách Reader (thẻ, chi tiết, audio, ảnh bộ bài) trong một batch.
- **Phụ thuộc:** T2.3, T2.7, T2.8.
- **Chi tiết:** KH1 Task 8 (gồm `ReaderView`, `AboutPageView`, `loadAboutPage(db, cfg, locale)`, cờ `introIsConnection` DS-128, ảnh công cụ trước ảnh riêng). Tên cài đặt chung theo T2.7 (`siteSettingsQuery`, `toSiteSettings`, `links: SiteLinks`).
- **File:** Tạo `src/shared/views.ts`, `src/server/pages/about.ts`, `tests/workers/about-loader.test.ts`. Sửa `tests/workers/fixtures.ts` (`addActiveReader` theo KH1).
- **Test cases** (KH1 Task 8, nhấn mạnh): Reader tắt không xuất hiện; thứ tự theo `sort_order`; tạo 3 Reader đang hiện bằng `addActiveReader` → 3 thẻ, thêm Reader thứ 4 → 4 thẻ, không sửa code (CON-14; Reader seed vẫn tắt); `intro_audio_id = connection_audio_id` → `introIsConnection = true`; `mission` NULL → `missionHtml = null`; mọi `bookingFormUrl` lấy từ `site_settings`.
- **Acceptance criteria:** [ ] test xanh; [ ] loader dùng đúng một `db.batch`.
- **Yêu cầu:** F-A01–F-A06, F-P04, BR-13, BR-14, CON-14, Q-A14, DS-127, DS-128; UF-02.

#### T4.3 · Loader danh mục gói và trang gói

- **Mục tiêu:** dữ liệu cho `/dich-vu` và `/dich-vu/[id]`, gồm cả các trường thiết kế cần mà KH1 còn thiếu.
- **Phụ thuộc:** T4.2.
- **Chi tiết:** KH1 Task 9. **Khác KH1:** loader và `toCategoryViews` nhận `cfg` (dựng URL ảnh Reader); test index của KH1 truyền `testCfg`. **Thêm** (component-library.md mục 10): `PackageCardView` có `maxQuestions`, `deliverables`, `readers: { id: string; displayName: string; thumbnail: ImageView; lineageId: string }[]` (CMP-29, CMP-32; chỉ thêm `lineageName` nếu component hiện tên dòng chảy), `hasNoReaders`; `PackagePageView` có `summary: string | null` (chữ thường, không Markdown: lời dẫn trang và `meta description`), `categoryPackageCount`, `topics: string[]`, `scopeDisclaimerHtml`, `energyConnectionHtml: string | null` (khối PackageNext của PG-04; đọc cùng batch với `scope_disclaimer`).
- **File:** Tạo `src/server/pages/packages.ts`, `tests/workers/packages-loader.test.ts`. Sửa `src/shared/views.ts`, `tests/workers/fixtures.ts` (`addActivePackage`).
- **Interface:** `loadPackagesIndex(db, cfg, locale): Promise<PackagesIndexView>`; `loadPackagePage(db, cfg, id, locale): Promise<PackagePageView | null>`; `toCategoryViews(results, cfg, locale)` (truy vấn nối offering đang bật → Reader đang hiện, dòng chảy, ảnh đại diện).
- **Test cases** (KH1 Task 9, thêm):
  - Chủ đề trong DB có "Tình yêu" (chèn thẳng, bỏ qua API) → không xuất hiện trong `topics` của cả hai loader (test bắt buộc 4, phần 3).
  - Gói tắt hoặc id không tồn tại → `null`.
  - Offering của Reader đang tắt → Reader không hiện; gói còn 0 Reader → `hasNoReaders = true` (EX-10).
  - Thẻ gói: mỗi Reader có `thumbnail.src` dựng từ `testCfg.mediaBaseUrl`.
  - `price_vnd = null` → `priceVnd = null` (EX-11).
  - `scope_disclaimer` NULL → `scopeDisclaimerHtml = null` (component sẽ hiện câu mặc định); `energy_connection` NULL → `energyConnectionHtml = null` (component hiện câu dự phòng trong i18n).
  - `summary` trả nguyên chữ, không bọc HTML.
- **Acceptance criteria:** [ ] test xanh; [ ] mỗi loader một `db.batch`.
- **Yêu cầu:** F-S01–F-S03, F-S05, F-G11, F-P03, F-P05, BR-01, BR-10, BR-12, EX-10, EX-11, CON-12, Q-C05, Q-A09, Q-M14, VAL-15, PG-04, CMP-29, CMP-33; UF-01. (Q-M03 đã kiểm ở T2.3 và các test lọc offering ở trên.)

#### T4.4 · Loader Trang chủ, Quy trình, Hướng dẫn trải bài

- **Mục tiêu:** dữ liệu cho ba trang nội dung, theo quy ước Markdown D-07, đọc được dữ liệu khởi tạo giữ nguyên văn brief.
- **Phụ thuộc:** T4.3, D-07.
- **Chi tiết:** KH1 Task 10. **Khác KH1:** `loadHomePage`, `loadGuidesPage` nhận `cfg` (thẻ gói có ảnh Reader); test của KH1 truyền `testCfg`. **Thêm:** `GuideView.author`; tách `option_self_draw` của Tarot thành `topicCounts` và phần chữ còn lại; tách `process_steps` thành các bước (D-07).
- **File:** Tạo `src/server/pages/home.ts`, `process.ts`, `guides.ts`, `src/shared/guide-parse.ts`, `tests/workers/content-loaders.test.ts`, `tests/unit/guide-parse.test.ts`. Sửa `src/shared/views.ts`.
- **Interface:**
  - `loadHomePage(db, cfg, locale)`, `loadProcessPage(db, locale)`, `loadGuidesPage(db, cfg, locale)`, `loadBasicPage(db)` (KH1).
  - `parseTopicCounts(markdown: string): { counts: { topic: string; count: number }[]; rest: string }` — mỗi dòng khớp `/^\s*(?:[-*]|\d+\.)\s+(.+?):\s*(\d+)\s*số(?=\s|$).*$/u` thành một dòng đếm (không dùng `\b`, sai với tiếng Việt); dòng khác vào `rest`.
  - `parseSteps(markdown: string): { steps: string[]; after: string } | null` — mục danh sách `1.` hoặc `-`, bỏ tiền tố `Bước \d+:` ở đầu mục; đoạn sau danh sách vào `after`; không có danh sách → `null` (trang hiện văn xuôi).
  - View: `processSteps: { stepsHtml: string[]; afterHtml: string | null } | null`.
- **Test cases** (KH1 Task 10, thêm):
  - `parseTopicCounts('- Công việc – tài chính: 4 số\n- Mối quan hệ: 5 số\nGhi chú')` → hai dòng đếm, `rest = 'Ghi chú'`; dòng "- Kinh doanh: chưa có" → nằm trong `rest`; dòng "1. Công việc – tài chính: 4 số tương ứng với 4 lá" → `{ topic: 'Công việc – tài chính', count: 4 }`.
  - `parseSteps('- Bước 1: A\n- Bước 2: B\n\nSau đó')` → `{ steps: ['A','B'], after: 'Sau đó' }`; `'1. A\n2. B'` → hai bước; văn xuôi → `null`.
  - Trên dữ liệu khởi tạo thật (D1 sau migration `0001`): Tarot `topicCounts` là `[4, 5, 7]`, `rest` còn "0–77" và "không chọn"; `process_steps` ra 5 bước, bước 1 đúng "Chọn gói trải nghiệm, reader và điền form đăng ký." (BR-17), không bước nào bắt đầu bằng "Bước".
  - Hướng dẫn `astrology` có `option_reader_draws` NULL → không có trong `guides` của cả trang hướng dẫn lẫn Trang chủ.
  - `reading_principles` NULL → `readingPrinciplesHtml = null`; `process_steps` NULL → `processSteps = null`.
  - `result_delivery`, `payment_summary` đọc từ cùng một khoá cho Trang chủ, Quy trình, `/dich-vu`.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-H01–F-H06, F-P01–F-P05, F-D01–F-D04, F-D06, BR-03–BR-05, BR-17, Q-C03, Q-M05, Q-M08, Q-A16, D-07; UF-03, UF-04.

#### T4.5 · Nhật ký thay đổi: đọc và lọc

- **Mục tiêu:** đọc `audit_log` có lọc và phân trang cho trang Nhật ký, và "lần lưu cuối" cho các form.
- **Phụ thuộc:** T2.5.
- **File:** Tạo `src/server/modules/audit/service.ts`, `src/shared/audit-label.ts`, `tests/workers/audit-read.test.ts`, `tests/unit/audit-label.test.ts`. Sửa `src/server/modules/audit/repository.ts`, `src/shared/api-types.ts` (`LastSaved`).
- **Interface:**
  - `listAuditLog(db, filter: { entityType?: EntityType; actorEmail?: string; action?: AuditAction; page: number; pageSize: number }): Promise<AuditPage>` với `AuditPage = { items: AuditRow[]; page: number; pageSize: number; total: number }` (kiểu phía server, camelCase, khai báo trong `audit/service.ts`; không dùng `Paged` vì `Paged` là wire type; trang Nhật ký là component server, không có island nhận dữ liệu này) — sắp `occurred_at DESC, id DESC`. `AuditRow = { id; occurredAt; action; entityType; entityId; actorEmail; actorDisplayName: string | null; entityLabel: string; entityExists: boolean; before: unknown | null; after: unknown | null }` (`actorDisplayName` join `admin_users` theo email, người đã bị xoá thì `null`; `before`/`after` đã parse JSON; `entityExists` tính bằng một truy vấn cho mỗi loại thực thể có mặt trong trang).
  - `auditEntityLabel(type: EntityType, before: unknown, after: unknown): string` (thuần, `src/shared/audit-label.ts`) — lấy `after ?? before`; `name.vi` hoặc `display_name`; thông điệp cắt ngắn; `site_settings` dùng nhãn i18n.
  - `src/shared/api-types.ts` thêm wire type `LastSaved = { at: string; actor_email: string; actor_display_name: string | null }` — **dạng duy nhất** của "lần lưu cuối": `ReaderEditView.last_saved` (T4.9), `PackageEditView.last_saved` (T4.10), `GuideEditView.last_saved`, `SiteContentEditView.last_saved` (T4.12) và đầu vào của `toLastSavedView` (T5.7) đều dùng kiểu này.
  - `lastSaved(db, entityType, entityId): Promise<LastSaved | null>` (cùng LEFT JOIN; trả thẳng dạng `LastSaved`, nên service và loader quản trị không phải đổi dạng).
  - `listAuditActors(db): Promise<{ email: string; displayName: string | null }[]>` — `DISTINCT actor_email` LEFT JOIN `admin_users` (gồm cả người đã bị xoá), cho bộ lọc người làm.
- **Test cases:**
  - 35 dòng → trang 2 cỡ 30 có 5 dòng, mới nhất trước; hai dòng cùng `occurred_at` → dòng `id` lớn hơn trước.
  - Lọc `entityType='reader'` chỉ trả dòng Reader; người làm đã bị xoá khỏi `admin_users` → `actorDisplayName = null`, vẫn có email.
  - Dòng của Reader đã xoá → `entityExists = false`, `entityLabel` lấy từ `before`.
  - `lastSaved`: trả dòng mới nhất của đúng thực thể, bỏ qua thực thể khác, dạng `{ at, actor_email, actor_display_name }`; chưa có dòng → `null`; người làm đã bị xoá → `actor_display_name = null`.
  - `listAuditActors` có cả email không còn trong `admin_users`.
  - `auditEntityLabel('reader', null, { display_name: 'Mèo' })` → "Mèo"; `('topic', { name: { vi: 'Gia đình' } }, null)` → "Gia đình"; thông điệp 300 ký tự → bị cắt.
- **Acceptance criteria:** [ ] test xanh; [ ] không có hàm sửa hay xoá `audit_log`.
- **Yêu cầu:** TR-18, AR-07, system-architecture.md mục 4.4 (`/admin/history`), PG-12 (đầu trang "lần lưu cuối"), PG-23, CMP-18.

#### T4.6 · Media: upload, danh sách, xoá

- **Mục tiêu:** upload ảnh và audio an toàn lên R2, liệt kê có nơi đang dùng và người tải lên, chỉ xoá file không còn dùng.
- **Phụ thuộc:** T2.5, T3.3, D-08, D-17.
- **File:** Tạo `src/server/modules/media/file-type.ts`, `repository.ts`, `service.ts`, `src/pages/api/admin/media/index.ts`, `src/pages/api/admin/media/[id].ts`, `tests/unit/file-type.test.ts`, `tests/unit/media-usage-href.test.ts`, `tests/workers/media-api.test.ts`. Sửa `src/shared/api-types.ts`, `src/shared/routes.ts` (`mediaUsageHref`).
- **Interface:**
  - `src/shared/api-types.ts` thêm (wire type, snake_case): `MediaRecord = { id; kind: MediaKind; url; content_type: MediaContentType; size_bytes; width: number | null; height: number | null; original_filename: string | null; uploaded_by: string; created_at }` (`uploaded_by` là email, D-08); `MediaRef = Pick<MediaRecord, 'id' | 'url' | 'kind' | 'original_filename' | 'content_type' | 'size_bytes' | 'width' | 'height'>` (island dùng; payload chỉ gửi `id`). `Usage` có từ T2.4 (D-17).
  - `detectFileType(head: Uint8Array): { contentType: MediaContentType; kind: MediaKind; ext: 'jpg' | 'png' | 'webp' | 'mp3' | 'm4a' } | null` (magic bytes ở api-specification.md mục 6.9).
  - `uploadMedia(ctx: AdminContext & { bucket: R2Bucket }, input: { file: File; kind: MediaKind; width?: string | number; height?: string | number }): Promise<MediaRecord>` — kiểm tra mọi trường **trước** khi ghi R2: `width`/`height` tuỳ chọn, số nguyên dương ≤ 100000 (không phải số → `invalid_format`, ≤ 0 hoặc quá lớn → `out_of_range`, 400 `VALIDATION_FAILED`), bỏ qua (NULL) với audio; `original_filename` cắt còn 255 code point, rỗng → NULL. Sau đó ghi R2 (`images/<uuid>.<ext>` hoặc `audio/<uuid>.<ext>`, `Cache-Control: public, max-age=31536000, immutable`), rồi `commitWrite`; ghi D1 lỗi thì log key mồ côi. `url` dựng bằng `mediaUrl(ctx.cfg, key)`.
  - `listMedia(db, cfg, { kind?, page, pageSize }): Promise<Paged<MediaRecord & { used_in: Usage[] }>>` — đọc trong một batch.
  - Tính nơi dùng media (D-08, chọn phương án một truy vấn `UNION ALL`; không dùng phương án ≤ 6 truy vấn `IN (…)`, để không hàm nào ngoài danh sách hàm chỉ đọc phải chạy `db.batch`):
    - `mediaUsagesStatement(db): BatchItem<'sqlite'>` trong `media/repository.ts` — **chỉ dựng** một câu lệnh, không chạy: một truy vấn `UNION ALL` qua mọi nơi tham chiếu media (`readers` 3 cột, `reader_deck_photos`, `tool_photos`, `draw_guide_infographics`), trả mỗi dòng gồm id media và thông tin để dựng `Usage` (loại, id, nhãn); không có tham số nên không chạm giới hạn 100 tham số của D1, số câu lệnh không phụ thuộc số file.
    - `toMediaUsages(rows, mediaIds: string[]): Map<string, Usage[]>` (thuần) — lọc trong bộ nhớ theo `mediaIds`.
    - `listMedia` nối `mediaUsagesStatement` vào batch đọc của chính nó; `deleteMedia` chạy câu lệnh đó như một truy vấn đơn (không `db.batch`) rồi gọi `toMediaUsages(rows, [id])`. Không truy vấn từng file.
  - `deleteMedia(ctx: AdminContext & { bucket: R2Bucket }, id: string): Promise<void>` — tính nơi dùng như trên; đang dùng → `ApiError(409, 'IN_USE')` có `usages` (D-17); không thì xoá D1 (có audit) rồi xoá R2, lỗi R2 chỉ log.
  - `mediaUsageHref(u: Usage): string` trong `src/shared/routes.ts` (thuần, dùng cho T5.12, T5.16): `reader` → `/admin/readers/<id>`, `package` → `/admin/packages/<id>`, `tool` → `/admin/catalog#cong-cu`, `draw_guide` → `/admin/guides/${GUIDE_ANCHORS[method]}` (không dùng `method` thô).
- **Test cases:**
  - `detectFileType`: đầu JPEG, PNG, WebP, MP3 (`ID3` và frame sync `FF FB`), M4A (`ftyp` + `M4A `, `isom`, `mp42`) → đúng loại; SVG (`<svg`), HEIC (`ftypheic`), GIF, PDF, 0 byte → `null`.
  - Upload JPEG với `kind=image` → 201, có object trên R2 local, có dòng `media` và `audit_log`, `url` ghép từ `MEDIA_BASE_URL`, `uploaded_by` = email người dùng.
  - `width=0` → 400 `out_of_range`; `width='abc'` → 400 `invalid_format`; cả hai không có object R2, không có dòng D1. Tên file 300 ký tự → lưu 255 ký tự. Audio gửi kèm `width` → `width = null`.
  - HEIC đổi tên `.jpg` → 415 `UNSUPPORTED_FILE_TYPE`, không có object R2, không có dòng D1.
  - JPEG gửi với `kind=audio` → 415.
  - File 20 MB + 1 byte → 413 `FILE_TOO_LARGE`.
  - `Content-Type` của request là JSON → 415 `UNSUPPORTED_MEDIA_TYPE`.
  - `GET ?kind=image&page=1&page_size=2` → 2 ảnh mới nhất, `total` đúng, mỗi item có `uploaded_by`; ảnh đang là thumbnail của Mèo có `used_in` chứa `{ entity_type: 'reader', entity_id: 'meo' }`.
  - 30 media ở `page_size=30` (và 100 media ở `page_size=100`) → `used_in` đúng cho từng file, số câu lệnh D1 của request ≤ 10.
  - `toMediaUsages` (trong `tests/workers/media-api.test.ts`): dòng của file không nằm trong `mediaIds` bị bỏ; một file dùng ở hai nơi → hai `Usage`.
  - Xoá ảnh đang là ảnh công cụ `tarot-rider` → 409 `IN_USE`, `usages[0]` = `{ entity_type: 'tool', entity_id: 'tarot-rider', … }`; xoá file không dùng → 204, mất cả dòng D1 lẫn object R2.
  - `mediaUsageHref`: `{ entity_type: 'draw_guide', entity_id: 'astrology' }` → `/admin/guides/ban-do-sao`; `i_ching` → `/admin/guides/kinh-dich`; `reader`/`tool` đúng như trên.
- **Acceptance criteria:** [ ] test xanh; [ ] `grep -rn "db.batch" src/server/modules/media` chỉ ra chỗ trong `listMedia` (AC chung M4, T2.5); [ ] không tin phần mở rộng hay `Content-Type` của file do trình duyệt gửi; [ ] trần 20 MB đọc từ `LIMITS.uploadBytes` (đổi khi Q-M24 được chốt).
- **Yêu cầu:** F-AD02 (thay ảnh, audio), VAL-16, NFR-13 (chừa chỗ), TD-13, TD-14, AR-09, api-specification.md mục 6.9, system-architecture.md mục 5.4, 9.1 (file độc hại), D-08, D-17, PG-21.

#### T4.7 · Danh mục: dòng chảy, công cụ, nhóm dịch vụ

- **Mục tiêu:** tạo, sửa, xoá ba danh sách dùng chung; không xoá được mục đang dùng (trả nơi đang dùng); bớt ảnh công cụ không được làm Reader đang hiện mất hết ảnh bộ bài.
- **Phụ thuộc:** T4.6, T2.2, D-17.
- **File:** Tạo `src/shared/schemas/catalog.ts`, `src/server/modules/catalog/repository.ts`, `service.ts`, `src/pages/api/admin/{lineages,tools,categories}/index.ts`, `[id].ts`, `tests/unit/catalog-schema.test.ts`, `tests/workers/catalog-api.test.ts`. Sửa `src/shared/api-types.ts`.
- **Interface:**
  - `src/shared/api-types.ts` thêm (wire type, snake_case): `LineageRecord`, `ToolRecord`, `CategoryRecord` (dạng trả về ở api-specification.md mục 6.5; `ToolRecord` có `photos: MediaRef[]`) và `CatalogAdminView = { lineages: (LineageRecord & { usages: Usage[] })[]; tools: (ToolRecord & { usages: Usage[] })[]; categories: (CategoryRecord & { usages: Usage[] })[] }` — dữ liệu ban đầu của `CatalogList` (T5.12) và danh sách dòng chảy, công cụ cho `ReaderForm` (T5.10).
  - `lineageCreateSchema`, `lineageUpdateSchema`, `toolCreateSchema`, `toolUpdateSchema`, `categoryCreateSchema`, `categoryUpdateSchema`; service `createLineage`, `updateLineage`, `deleteLineage`, tương tự cho `Tool`, `Category`; xoá mục đang dùng → `ApiError(409, 'IN_USE')` có `usages: Usage[]` (D-17); `listCatalogForAdmin(db, cfg): Promise<CatalogAdminView>` (mỗi mục kèm `usages` để hiện "Dùng trong hồ sơ: …", "N gói: …" và để T5.12 mở hộp "Chưa xoá được" trước khi gọi DELETE).
- **Test cases:**
  - Tạo dòng chảy `id='hy-lap'` → 201; tạo trùng → 409 `ID_TAKEN`; `id='Hy Lap'` → 400 `invalid_format`.
  - Xoá dòng chảy còn Reader → 409 `IN_USE`, `usages` liệt kê Reader; xoá công cụ `tarot-rider` còn Jane dùng → 409, `usages` chứa `{ entity_type: 'reader', entity_id: 'jane' }`; xoá nhóm còn gói → 409, `usages` là các gói (`entity_type: 'package'`) của nhóm.
  - Sửa `photo_ids` của `tarot-rider` thành `[]` khi Jane đang hiện, chỉ dùng công cụ này và không có ảnh riêng → 400, `fields[0].path = 'photo_ids'`, `code = 'min_items'`, `message` (từ `errors.vi.json`, D-15) có "Jane" (VAL-13).
  - `photo_ids` trỏ tới media loại audio → 400 `wrong_media_kind`; trùng id → 400 `duplicate`; 21 ảnh → 400.
  - `type='crystal'` → 400.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD02, F-AD03, VAL-13, VAL-16, api-specification.md mục 6.5, PG-15, D-15, D-17.

#### T4.8 · Chủ đề

- **Mục tiêu:** sửa danh sách chủ đề như nội dung chung; không bao giờ lưu được chủ đề tình cảm.
- **Phụ thuộc:** T2.5, T2.2.
- **File:** Tạo `src/shared/schemas/topic.ts`, `src/server/modules/topics/repository.ts`, `service.ts`, `src/pages/api/admin/topics/index.ts`, `[id].ts`, `tests/workers/topics-api.test.ts`. Sửa `src/shared/api-types.ts` (`TopicRecord`).
- **Interface:** `topicCreateSchema`, `topicUpdateSchema` (có `.superRefine` gọi `isRomanceTopic` cho `name.vi` và `name.en`, mã `romance_topic`); `createTopic`, `updateTopic`, `deleteTopic`, `listTopicsForAdmin(db): Promise<TopicRecord[]>`; `TopicRecord` (dạng trả về ở api-specification.md mục 6.5, snake_case) trong `api-types.ts`, island ở trang chủ đề (T5.12) nhận kiểu này.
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
- **Phụ thuộc:** T4.2 (loader cho AC), T4.5 (`lastSaved`), T4.6, T4.7, D-03, D-20.
- **File:** Tạo `src/shared/schemas/reader.ts`, `src/shared/readiness.ts`, `src/server/modules/readers/repository.ts`, `service.ts`, `src/pages/api/admin/readers/index.ts`, `[id].ts`, `tests/unit/readiness.test.ts`, `tests/workers/readers-api.test.ts`. Sửa `src/shared/api-types.ts`.
- **Interface:**
  - `readerCreateSchema`, `readerUpdateSchema` (trường theo api-specification.md mục 6.3; `display_name` ≤ 80; `id = 'new'` → `invalid_format`, D-20).
  - `readerMissingFields(r: { shortBio: unknown; fullBio: unknown; specialties: unknown; thumbnailId: string | null; introAudioId: string | null; toolIds: string[]; deckPhotoCount: number }): ReaderMissingField[]` với `ReaderMissingField = 'short_bio' | 'full_bio' | 'specialties' | 'thumbnail_id' | 'intro_audio_id' | 'tool_ids' | 'deck_photo_ids'` — dùng chung cho server (VAL-13) và `ReadinessChecklist` (T5.10).
  - Ánh xạ sang `fields[]` của lỗi: `short_bio.vi` / `required`, `full_bio.vi` / `required`, `specialties.vi` / `min_items`, `thumbnail_id` / `required`, `intro_audio_id` / `required`, `tool_ids` / `min_items`, `deck_photo_ids` / `min_items`.
  - `src/shared/api-types.ts` thêm: `ReaderRecord` (dạng trả về ở api-specification.md mục 6.3, snake_case) và `ReaderEditView = { record: ReaderRecord; tool_photos: MediaRef[]; last_saved: LastSaved | null }` (dữ liệu ban đầu của `ReaderForm`; `last_saved` lấy nguyên từ `lastSaved` của T4.5, kiểu `LastSaved`; trang gọi `toLastSavedView(view.last_saved)` của T5.7 để hiện CMP-18).
  - `createReader(ctx, input): Promise<ReaderRecord>`, `updateReader(ctx, id, input)`, `deleteReader(ctx, id)`, `listReadersForAdmin(db, cfg)` (kèm `missingCount`), `getReaderForEdit(db, cfg, id): Promise<ReaderEditView | null>` (kèm ảnh công cụ, `last_saved`). `getReaderForEdit` cũng là nguồn của thẻ "Hồ sơ của tôi" ở trang đầu quản trị (T5.7). URL media dựng bằng `mediaUrl(ctx.cfg, …)` / `mediaUrl(cfg, …)`.
- **Test cases:**
  - `POST` tối thiểu (`id`, `display_name`, `lineage_id`) → 201, `is_active = false`, `sort_order` = lớn nhất + 1 (CON-14, CON-17).
  - `POST` với `id: 'new'` → 400 `invalid_format` (D-20).
  - `POST` với `is_active: true` khi thiếu mọi trường → 400, `fields` gồm đúng 7 cặp `path`/`code` ở trên.
  - Reader không có ảnh riêng nhưng công cụ có ảnh → bật hiện được (VAL-13 tính cả ảnh công cụ).
  - `thumbnail_id` trỏ tới audio → 400 `wrong_media_kind`; `intro_audio_id = connection_audio_id` → hợp lệ (Q-A14).
  - `PUT` gửi kèm `id` khác → bị bỏ qua, slug không đổi; `expected_updated_at` cũ → 409 `STALE_WRITE`, DB không đổi (Review Focus 1).
  - `PUT` thay `tool_ids`, `deck_photo_ids` → bảng nối đúng thứ tự; `audit_log.after_json` chứa `tool_ids` và `deck_photo_ids`.
  - `display_name` 81 ký tự → 400 `too_long`; `specialties.vi` có 21 phần tử → 400.
  - `DELETE` Reader đang bật → 409 `ACTIVE_CANNOT_DELETE`; Reader tắt → 204, offering bị xoá theo, media còn nguyên.
  - Người dùng `reader` gắn `meo` sửa hồ sơ `jane` → 200 (Q-A21, không chặn).
  - `getReaderForEdit` sau một lần lưu → `last_saved.actor_display_name` là tên hiển thị của người lưu.
- **Acceptance criteria:** [ ] test xanh + AC chung M4; [ ] lưu xong, loader T4.2 trả nội dung mới ngay (không cache trong Worker).
- **Yêu cầu:** F-AD02, F-A03–F-A05, F-P04, VAL-13, VAL-16, VAL-19, CON-14, CON-17, BR-16, BR-18, Q-A05, Q-A14, Q-A21, UF-08, UF-09, api-specification.md mục 6.3, D-20.

#### T4.10 · Gói: tạo, sửa, xoá, Reader nhận gói

- **Mục tiêu:** chủ dự án cập nhật giá, phạm vi, kết quả nhận được, mô tả và Reader nhận gói.
- **Phụ thuộc:** T4.3 (loader cho test), T4.5 (`lastSaved`), T4.9, D-11, D-20.
- **File:** Tạo `src/shared/schemas/package.ts`, `src/server/modules/packages/repository.ts`, `service.ts`, `src/pages/api/admin/packages/index.ts`, `[id].ts`, `tests/workers/packages-api.test.ts`. Sửa `src/shared/readiness.ts` (`packageMissingFields`), `src/shared/api-types.ts` (`PackageRecord`, `PackageEditView`).
- **Interface:** `packageCreateSchema`, `packageUpdateSchema` (api-specification.md mục 6.4; `id = 'new'` → `invalid_format`, D-20); `packageMissingFields(p): ('summary' | 'description' | 'deliverables')[]`; `createPackage(ctx, input): Promise<PackageRecord>`, `updatePackage`, `deletePackage`, `listPackagesForAdmin(db)` (nhóm theo `categories`, kèm Reader đang nhận, `missingCount`, `hasNoReaders`), `getPackageForEdit(db, id): Promise<PackageEditView | null>`.
  - `src/shared/api-types.ts` thêm (wire type, snake_case): `PackageRecord` (dạng trả về ở api-specification.md mục 6.4, gồm `offerings`) và `PackageEditView = { record: PackageRecord; last_saved: LastSaved | null }` (dữ liệu ban đầu của `PackageForm`, T5.11).
- **Test cases:**
  - `price_vnd: 0` hoặc `-1` hoặc `99.5` → 400 (VAL-14); `null` → hợp lệ ("Liên hệ", EX-11).
  - `turnaround_days_min: 5, max: 3` → 400 `out_of_range` (VAL-21); thiếu → mặc định 3 và 5 (Q-A09).
  - `max_questions: 0` → 400 (VAL-22).
  - `deliverables: ['audio','audio']` → 400 `duplicate`; `['video']` → 400.
  - `method: 'i_ching'` → 400 (Q-C11).
  - `id: 'new'` → 400 `invalid_format` (D-20).
  - `offerings` trùng `reader_id` → 400 `duplicate` (VAL-20); `reader_id` không tồn tại → 400 `not_found`.
  - Bật gói thiếu `description` → 400 (D-11).
  - Bỏ chọn một Reader → offering `is_active = false`, Reader biến mất khỏi loader T4.3.
  - `follow_up_scope` 601 ký tự → 400.
  - `DELETE` gói đang bật → 409; gói tắt → 204, offering bị xoá theo.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD03, F-S02, F-S03, VAL-14, VAL-20–VAL-22, BR-02, EX-10, EX-11, Q-C05, Q-A09, Q-M03, Q-M14, Q-C11, A-03, api-specification.md mục 6.4, D-20.

#### T4.11 · Sắp lại thứ tự

- **Mục tiêu:** đổi thứ tự Reader, gói, nhóm, dòng chảy, công cụ, chủ đề bằng một request, không gây 409 giả cho người đang sửa.
- **Phụ thuộc:** T4.2 (loader cho test), T4.7–T4.10.
- **File:** Tạo `src/shared/schemas/sort-order.ts`, `src/server/modules/sort-order/service.ts`, `src/pages/api/admin/sort-order/[collection].ts`, `tests/workers/sort-order-api.test.ts`.
- **Interface:** `reorder(ctx, collection: SortableCollection, ids: string[]): Promise<void>` với `SortableCollection = 'readers' | 'packages' | 'categories' | 'lineages' | 'tools' | 'topics'`.
  - `sort_order` = vị trí trong `ids`, đếm từ 0. Một lệnh UPDATE cho cả danh sách: `ids` gửi thành một tham số mảng JSON, mỗi dòng nhận `sort_order` bằng vị trí id của nó trong mảng (đọc mảng bằng `json_each` của SQLite), nên số câu lệnh không tăng theo số id. **Không** đổi `updated_at` (ngoại lệ của database-design.md dòng 23, ghi ở api-specification.md mục 6.7 qua T0.1).
  - Audit: một dòng `update` cho mỗi id trong request, `before`/`after` = `{ sort_order }`; `commitWrite` nhận mảng `AuditEntry` (T2.5 gộp INSERT nhiều dòng).
- **Test cases:**
  - `PUT /sort-order/readers` `{ ids: ['lan-uyen','meo','jane'] }` → 200; loader T4.2 trả đúng thứ tự mới; đúng 3 dòng `audit_log` `action = update`; `updated_at` của 3 Reader không đổi.
  - 40 chủ đề trong một request → 200, tổng số câu lệnh của batch < 50.
  - Thiếu một id hoặc thừa id lạ → 400; collection `media` → 404.
  - Không cần `expected_updated_at` (ngoại lệ đã ghi trong AC chung M4 và Global Constraints).
- **Acceptance criteria:** [ ] test xanh + AC chung M4 (một batch cho cả thao tác; số dòng audit theo ngoại lệ ở trên; không áp điều kiện `expected_updated_at`).
- **Yêu cầu:** F-AD02, F-AD03, F-AD05, api-specification.md mục 6.7, PG-11, PG-13.

#### T4.12 · Hướng dẫn trải bài và nội dung chung

- **Mục tiêu:** chủ dự án sửa ba hướng dẫn (kèm infographic) và 10 khoá nội dung chung; để trống là ẩn phần đó trên web (trừ `scope_disclaimer`).
- **Phụ thuộc:** T4.2 (loader cho test), T4.5 (`lastSaved`), T4.6, T2.8.
- **File:** Tạo `src/shared/schemas/guide.ts`, `src/shared/schemas/site-content.ts`, `src/server/modules/guides/{repository,service}.ts`, `src/server/modules/site-content/{repository,service}.ts`, `src/pages/api/admin/draw-guides/[method].ts`, `src/pages/api/admin/site-content/[key].ts`, `tests/workers/guides-api.test.ts`, `tests/workers/site-content-api.test.ts`, `tests/unit/guide-slugs.test.ts`. Sửa `src/shared/routes.ts`, `src/shared/api-types.ts` (`DrawGuideRecord`, `GuideEditView`, `SiteContentRecord`, `SiteContentEditView`).
- **Interface:** `drawGuideUpdateSchema`, `siteContentUpdateSchema`; `updateDrawGuide(ctx, method: GuideMethod, input)`, `listGuidesForAdmin(db)`, `getGuideForEdit(db, cfg, method): Promise<GuideEditView>`; `updateSiteContent(ctx, key: SiteContentKey, input)`, `listSiteContentForAdmin(db)`, `getSiteContentForEdit(db, key): Promise<SiteContentEditView | null>` (`null` khi khoá không thuộc 10 khoá).
  - `src/shared/api-types.ts` thêm (wire type, snake_case): `DrawGuideRecord`, `SiteContentRecord` (dạng trả về ở api-specification.md mục 6.6); `GuideEditView = { record: DrawGuideRecord; infographics: MediaRef[]; last_saved: LastSaved | null }` (dữ liệu ban đầu của `GuideForm`, T5.13); `SiteContentEditView = { record: SiteContentRecord; last_saved: LastSaved | null }` (dữ liệu ban đầu của `ContentBlockForm`, T5.14).
  - `GUIDE_ADMIN_SLUGS: Record<'tarot' | 'ban-do-sao' | 'kinh-dich', GuideMethod>` trong `src/shared/routes.ts`, **dựng bằng cách đảo `GUIDE_ANCHORS`** (không khai báo bảng thứ hai, D-04). Link quản trị tới hướng dẫn luôn dựng bằng `GUIDE_ANCHORS[method]`.
- **Test cases:**
  - `GUIDE_ADMIN_SLUGS[GUIDE_ANCHORS[m]] === m` với mọi `GuideMethod`; `GUIDE_ADMIN_SLUGS['ban-do-sao'] === 'astrology'`.
  - `PUT /draw-guides/kinh_dich` → 404; `/draw-guides/i_ching` thiếu `title` → 400.
  - `infographic_ids` trỏ tới audio → 400; 21 ảnh → 400.
  - `PUT /site-content/mission` `value: null` → 200; loader trang Về chúng tôi trả `missionHtml = null`.
  - `PUT /site-content/khong-co` → 404.
  - `value.vi` 20.001 ký tự → 400 `too_long`.
  - `PUT /site-content/scope_disclaimer` `value: null` → 200; `/dich-vu` vẫn hiện câu ranh giới mặc định (kiểm ở T5.3).
- **Acceptance criteria:** [ ] test xanh + AC chung M4; [ ] không có API tạo hay xoá hướng dẫn, khoá nội dung.
- **Yêu cầu:** F-AD05, F-AD06, F-D01–F-D04, F-D06, F-H06, F-A01, F-A02, F-P01–F-P05, F-G11, Q-M05, Q-M06, Q-C02 (quy ước `author`), api-specification.md mục 6.6, D-04.

#### T4.13 · Cài đặt chung (chỉ chủ dự án)

- **Mục tiêu:** chủ dự án đổi link Google Form chung, fanpage, Messenger, email; mọi nút "Đặt lịch" đổi theo ngay, không deploy lại.
- **Phụ thuộc:** T2.7, T3.3, T2.5.
- **File:** Tạo `src/shared/schemas/site-settings.ts`, `src/server/modules/settings/service.ts`, `src/pages/api/admin/site-settings.ts`, `tests/workers/site-settings-api.test.ts`. Sửa `src/server/modules/settings/repository.ts` (`updateSiteSettingsStatement`), `src/shared/api-types.ts` (`SiteSettingsRecord`).
- **Interface:**
  - `siteSettingsUpdateSchema` (`booking_form_url` bắt buộc `https://`; ba trường còn lại `https://` / email hoặc `null`).
  - `updateSiteSettingsStatement(db, input, now: string): BatchItem<'sqlite'>` trong `settings/repository.ts` (chỉ file này truy vấn bảng `site_settings`).
  - `updateSiteSettings(ctx, input): Promise<SiteSettingsRecord>` — đọc bản trước bằng `getSiteSettings`, `assertFresh`, `commitWrite`.
  - `SiteSettingsRecord = { booking_form_url; fanpage_url; messenger_url; contact_email; updated_at }` (wire type, snake_case) trong `api-types.ts`.
- **Test cases** (test bắt buộc 1, phần API):
  - Owner `PUT` `booking_form_url = 'https://forms.gle/new'` → 200; `getSiteSettings` trả link mới; `purge` được gọi.
  - Người dùng `reader` `PUT` → 403 `FORBIDDEN`, DB không đổi.
  - `booking_form_url` rỗng, `null`, `http://forms.gle/x`, `forms.gle/x` → 400; ghi thẳng vào D1 `http://…` → D1 từ chối (CHECK).
  - `messenger_url: null` → hợp lệ; `contact_email: 'abc'` → 400.
- **Acceptance criteria:** [ ] test xanh + AC chung M4; [ ] `grep` như T2.7: chỉ `settings/repository.ts` truy vấn bảng `site_settings`.
- **Yêu cầu:** F-AD10, VAL-23, INT-03, EX-20, Q-M22, TD-17, api-specification.md mục 2.2, 6.6; CLAUDE.md test bắt buộc 1.

#### T4.14 · Thông điệp vũ trụ (quản trị)

- **Mục tiêu:** chủ dự án thêm, sửa, bật/tắt, xoá thông điệp; luôn còn ít nhất một thông điệp đang bật, kể cả khi hai request chạy cùng lúc.
- **Phụ thuộc:** T4.1, T2.5.
- **File:** Tạo `src/shared/schemas/blessing.ts`, `src/server/modules/blessings/repository.ts`, `src/pages/api/admin/blessings/index.ts`, `[id].ts`, `tests/workers/blessings-api.test.ts`. Sửa `src/server/modules/blessings/service.ts` (chuyển truy vấn đọc của T4.1 sang `repository.ts`; test T4.1 giữ nguyên, vẫn xanh), `src/shared/api-types.ts` (`BlessingAdminItem`, `BlessingAdminPage`).
- **Interface:** `blessingCreateSchema`, `blessingUpdateSchema`; `createBlessing(ctx, input): Promise<BlessingAdminItem>`, `updateBlessing`, `deleteBlessing`; `listBlessingsForAdmin(db, { filter: 'all' | 'active' | 'inactive', page, pageSize }): Promise<BlessingAdminPage>` (mới nhất trước; `total` là số dòng khớp bộ lọc, dùng cho phân trang; `all_count`, `active_count` không phụ thuộc bộ lọc, dùng cho đầu trang PG-20).
  - `src/shared/api-types.ts` thêm (wire type, snake_case): `BlessingAdminItem` (dạng trả về ở api-specification.md mục 6.8) và `BlessingAdminPage = Paged<BlessingAdminItem> & { all_count: number; active_count: number }` (dữ liệu ban đầu của `BlessingList`, T5.15).
  - Tắt hoặc xoá: lệnh UPDATE/DELETE, khi thông điệp đang bật, chỉ khớp dòng nếu lúc chạy vẫn còn hơn một thông điệp đang bật (điều kiện đếm nằm ngay trong câu lệnh, không đọc trước rồi mới ghi) và gọi `commitWrite(ctx, stmts, audit, { guard: { index, error: new ApiError(409, 'LAST_ACTIVE_BLESSING') } })` (T2.5).
- **Test cases:**
  - `POST` text 1.000 ký tự → 201; 1.001 → 400; chỉ khoảng trắng → 400.
  - Tắt thông điệp đang bật cuối cùng → 409 `LAST_ACTIVE_BLESSING`; xoá nó → 409; có hai cái thì tắt một → 200.
  - Hai request tắt hai thông điệp cuối gần như cùng lúc → đúng một thành công, cái còn lại 409, không có dòng `audit_log` cho request thua, vẫn còn đúng một thông điệp đang bật (điều kiện nằm trong câu lệnh của batch, không chỉ đọc trước).
  - 3 thông điệp, 2 đang bật, lọc `inactive` → `total = 1`, `all_count = 3`, `active_count = 2`.
  - Thêm thông điệp mới → `getTodayBlessing` chọn trong danh sách id mới ngay (không cache phía server). Việc người xem đã lưu thông điệp hôm nay trong localStorage giữ thông điệp cũ tới hết ngày được kiểm ở T5.5 (test 2) và T6.2.
- **Acceptance criteria:** [ ] test xanh + AC chung M4.
- **Yêu cầu:** F-AD07, F-U01, VAL-17, EX-13, Q-M07, api-specification.md mục 6.8.

### M5 · Frontend

Cấu tạo HTML, lớp CSS, câu chữ và trạng thái của component lấy theo component-library.md (CMP-), page-specifications.md (PG-) và bản mẫu trong `docs/design/prototype/`; phần chỉ thuộc bản mẫu (design-system.md mục 16.4) không mang sang. Script trình duyệt viết theo kiểu của KH1: logic là hàm thuần nhận phụ thuộc qua tham số (storage, fetch, now), test trong Node; phần gắn DOM mỏng. Island quản trị cũng vậy: trạng thái form là reducer thuần có unit test; hành vi trên trình duyệt kiểm ở E2E (T6.2).

**Phần công khai**

#### T5.1 · Layout công khai và component dùng chung

- **Mục tiêu:** khung trang công khai (đầu trang, menu điện thoại, chân trang) và các component nhỏ mà mọi trang dùng.
- **Phụ thuộc:** T1.3, T1.4, T2.7, T2.8, D-06, D-18.
- **Chi tiết:** KH1 Task 11, trừ `t.ts`, `i18n.test.ts`, `ui.vi.json`, `tokens.css`, `global.css`, font: các file này thuộc T1.3/T1.4, **không tạo lại** (chỉ thêm khoá còn thiếu vào `ui.vi.json`). **Khác KH1:** AudioPlayer theo D-06 (`kind` bắt buộc, không có mặc định); `SiteHeader` 5 mục (F52); không có `VideoEmbed.astro`: markup video do `renderMarkdown`/`videoEmbedHtml` (T2.8) sinh, T5.1 chỉ thêm script `video.ts` và CSS `.video*`; script mở `<details>` theo anchor (D-18); đổi màu symbol `art-*` của sprite (DS-16, chuyển từ T1.4).
- **File:** Tạo trong `src/components/public/` (đường dẫn theo component-library.md): `PublicLayout.astro`, `SiteHeader.astro`, `SiteFooter.astro`, `BookingButton.astro`, `ReaderListLink.astro`, `PriceTag.astro`, `AudioPlayer.astro`, `Icon.astro`, `TarotFrame.astro`, `CardBack.astro`, `MiniCard.astro`, `Breadcrumb.astro`, `NextLinks.astro`, `PageIntro.astro`, `Prose.astro`, `InlineList.astro`, `FactList.astro`, `MoreDetails.astro`, `ComingSoon.astro`, `EmptyState.astro`, `RuleNote.astro`; `src/scripts/audio.ts`, `src/scripts/details-anchor.ts`, `src/scripts/nav.ts`, `src/scripts/video.ts`; `tests/unit/basic-components.test.ts`, `tests/unit/shared-components.test.ts`, `tests/unit/audio.test.ts`, `tests/unit/details-anchor.test.ts`, `tests/unit/nav.test.ts`, `tests/unit/video.test.ts`. Sửa `src/i18n/ui.vi.json` (chỉ khoá còn thiếu). `AskMessenger.astro` (CMP-41) làm ở T5.4.
- **Interface (thêm so với KH1):**
  - `PublicLayout { title: string; description: string; links: SiteLinks; current?: string; noindex?: boolean }`; `SiteHeader { current?: string; messengerUrl: string | null }`; `SiteFooter { current?: string; links: SiteLinks }`; `ReaderListLink { variant?: 'button' | 'link' }` (mặc định `'button'`, `href = READER_LIST_HREF`).
  - Điều hướng 5 mục theo page-specifications.md mục 2.1, 2.3 và bản mẫu; wordmark dẫn về `/`; khoá `site.nav.process` = "Cách đăng ký". `current` khớp đúng đường dẫn → `aria-current="page"`; là trang con (vd. `/dich-vu/x` dưới `/dich-vu`) → `aria-current="true"`; áp cho đầu trang, menu điện thoại và chân trang.
  - `PriceTag { priceVnd: number | null; messengerUrl: string | null }` (phần CMP-30 mà T5.1 làm; T5.3 thêm `maxQuestions`, `size`).
  - `AudioPlayer { src: string; label: string; kind: 'intro' | 'connect' | 'both'; readerName: string }` — HTML server có `<audio controls preload="none">` và `data-kind`; script `enhanceAudio(root, deps)` thay bằng nút tự dựng, mỗi lúc một file phát.
  - `audioController(players: AudioLike[]): { play(i: number): void }` (hàm thuần: phát cái này thì dừng cái khác).
  - `detailsToOpen(hash: string, detailsIds: string[], containerOf: (id: string) => string | null): string | null` — trả id của `<details>` có id trùng hash, hoặc chứa phần tử có id đó; không có thì `null` (D-18: `#reader-<id>` chỉ cuộn).
  - `menuReducer(state, event)` trong `nav.ts` (thuần): `open`, `close`, `escape` (đóng, trả focus về nút menu).
  - `videoReducer(state, event)` trong `video.ts` (thuần): `idle` → `loading` (bấm, chèn iframe `youtube-nocookie` với `?autoplay=1`) → `ready` | `error`. Tách URL vẫn ở T2.8.
- **Các bước:** test → component → script → sprite trong `PublicLayout`: nét của symbol `art-*` dùng `var(--gold-700)` hoặc `currentColor` (DS-16) → preload font → đo tổng font tải mỗi trang trên `npm run build` và ghi vào mô tả commit. Ghi chú: `nav.ts`, `video.ts` là JS trình duyệt ngoài danh sách ở component-library.md mục 9; báo người bảo trì để cập nhật mục 9 (không tự sửa).
- **Test cases** (KH1 Task 11, thêm):
  - `BookingButton { href: 'https://forms.gle/abc', readerName: 'Mèo' }` → `<a href="https://forms.gle/abc" target="_blank" rel="noopener">`, `aria-label` chứa "Mèo", nhãn "Đặt lịch", không có dòng chữ phụ.
  - `ReaderListLink` → `href="/ve-chung-toi#reader"`, nhãn "Chọn Reader và đặt lịch" (test bắt buộc 2, phần component); `variant="link"` → phần tử có lớp `.link`.
  - `AudioPlayer` không JS → có `<audio controls preload="none" src=…>`; `label` truyền vào xuất hiện đúng nguyên văn và `data-kind` bằng `kind` truyền vào (ánh xạ nhãn theo `kind` đã test ở KH1 Task 12, 13).
  - `audioController`: phát người 2 khi người 1 đang phát → người 1 `pause()` được gọi.
  - `detailsToOpen('#kinh-dich', ['tarot','ban-do-sao','kinh-dich'], …)` → `'kinh-dich'`; hash là phần tử con nằm trong `tarot` → `'tarot'`; `#reader-meo` (không nằm trong `<details>` nào) → `null`.
  - Đầu trang: đúng 5 mục, wordmark `href="/"`, mục quy trình "Cách đăng ký"; `current='/dich-vu'` → mục Gói dịch vụ `aria-current="page"`; `current='/dich-vu/x'` → `aria-current="true"` (đầu trang, menu, chân trang); không có `current` → không mục nào được đánh dấu. `messengerUrl = null` → không có phần chân của menu điện thoại.
  - `PublicLayout { noindex: true }` → có `<meta name="robots" content="noindex">`.
  - `SiteFooter` với `fanpageUrl = null` → không có link fanpage; `messengerUrl` có → nút Messenger tới link đó.
  - `PriceTag { priceVnd: null, messengerUrl: null }` → chữ "Liên hệ", không có `<a href="null">`.
  - Component dùng chung: `Breadcrumb` mục cuối có `aria-current="page"`; `ComingSoon` hiện đúng câu; `EmptyState` có và không có `messengerUrl` (có nút Messenger / không có); `Prose` với `html = null` → không render gì; `MoreDetails` nhãn "Chi tiết"/"Thu gọn".
  - `menuReducer`: `escape` khi mở → đóng, yêu cầu trả focus về nút menu. `videoReducer`: `idle` + bấm → `loading`; lỗi tải → `error`.
  - Sprite: không còn mã hex thô trong các symbol `art-*`.
- **Acceptance criteria:** [ ] test xanh; [ ] trang tạm dùng `PublicLayout` dùng được bằng bàn phím (Tab qua menu, Esc đóng menu); [ ] tổng font tải mỗi trang ghi trong mô tả commit.
- **Yêu cầu:** F-G01–F-G08, NFR-01, NFR-03 (không API mới), NFR-04, INT-07, INT-09, INT-10, CON-03 (chỗ chèn script), DS-16, DS-122, DS-125, DS-126 (bỏ), D-18, CMP-01, CMP-03–CMP-16, CMP-20–CMP-24, CMP-30 (phần giá và "Liên hệ"), CMP-31, CMP-48, CMP-51 (script và CSS), CMP-87, CMP-88 (phần công khai). CMP-02, CMP-17–CMP-19 là của quản trị (T5.7).

#### T5.2 · Thẻ Reader và trang Về chúng tôi (PG-02)

- **Mục tiêu:** trang `/ve-chung-toi` với sứ mệnh, triết lý và mọi Reader đang hiện; trạng thái lúc ra mắt chưa có Reader nào cũng đúng thiết kế.
- **Phụ thuộc:** T4.2, T5.1.
- **Chi tiết:** KH1 Task 12. **Khác KH1:** `AboutContent` nhận thêm `messengerUrl`; KH1 Step 5 (kiểm tay) thêm trạng thái 0 Reader và RuleNote.
- **File:** như KH1 Task 12.
- **Các bước:** theo KH1 Task 12; thêm RuleNote trong Chi tiết khi `introIsConnection`; thêm trạng thái 0 Reader (EmptyState, có/không Messenger).
- **Test cases** (KH1 Task 12, nhấn mạnh — test bắt buộc 1, phần thẻ Reader):
  - Đặt `booking_form_url` giả, render trang với 3 Reader → mọi nút "Đặt lịch" có `href` đúng bằng giá trị đó; đổi giá trị rồi render lại → `href` đổi theo.
  - Thẻ hiện Công cụ, Sở trường, Phù hợp với ngoài phần Chi tiết (DS-127); Chi tiết có mô tả dài, ảnh bộ bài, audio kết nối; nhãn "Chi tiết"/"Thu gọn".
  - `introIsConnection = true` → trong Chi tiết có `RuleNote`, chỉ một `AudioPlayer` cho Reader đó.
  - Có `id="reader"` trên danh sách và `id="reader-meo"` trên thẻ; `detailsToOpen('#reader-meo', …)` trên HTML trang → `null` (chỉ cuộn, D-18).
  - `readers = []` → vẫn có h2 "Các Reader", `EmptyState` "Các Reader đang chuẩn bị hồ sơ.", không có nút "Đặt lịch"; có `messengerUrl` → nút Messenger; `messengerUrl = null` → câu "Trong lúc chờ…" và link tới `/dich-vu`.
  - `mission` NULL → không có tiêu đề "Mục đích phục vụ".
  - Không có chuỗi "Minh Thư", "Hiền Minh".
- **Acceptance criteria:** [ ] test xanh; [ ] ở 360 px không cuộn ngang (kiểm tay trên `npm run dev`).
- **Yêu cầu:** F-A01–F-A06, F-P04, F-G05, F-G06, BR-13, Q-C01, Q-C02, PG-02, D-18, CMP-27, CMP-28, CMP-49, CMP-87; UF-02; CLAUDE.md test bắt buộc 1.

#### T5.3 · Danh mục gói và trang gói (PG-03, PG-04)

- **Mục tiêu:** `/dich-vu` và `/dich-vu/[id]` đủ khối theo thiết kế, gồm các props KH1 còn thiếu và các trạng thái trống.
- **Phụ thuộc:** T4.3, T5.1.
- **Chi tiết:** KH1 Task 13. **Khác KH1:** gọi loader có `cfg` (T4.3). **Thêm:** `PackageCard` nhận `maxQuestions`, `deliverables`, `readers` (dạng của T4.3), `variant: 'compact' | 'entry'` (CMP-29); `PriceTag` nhận `maxQuestions`, `size`; `PackageDetail` hiện `summary` (chữ thường), chủ đề và ranh giới (khối 5 của PG-04), PackageNext từ `energyConnectionHtml` (NULL → câu dự phòng i18n; ẩn khi EX-10). Nhóm chỉ có một gói theo DS-124. Gói không có hoặc đang tắt: route chỉ `Astro.rewrite('/404')` khi loader trả `null`; biến thể 404 của gói do T5.6 làm và test.
- **File:** như KH1 Task 13. Sửa `src/components/public/PriceTag.astro`, `tests/unit/basic-components.test.ts`.
- **Interface:** `PriceTag { priceVnd: number | null; messengerUrl: string | null; maxQuestions?: number | null; size?: 'row' | 'page' }` (`size` mặc định `'row'`, ghi ở CMP-30 qua T0.1).
- **Test cases** (KH1 Task 13, thêm; render bằng Container trong Node):
  - Trang gói có 3 Reader → 3 nút "Đặt lịch", cả 3 `href` = `booking_form_url` (test bắt buộc 1, phần trang gói).
  - Gói không có Reader (EX-10) → "Gói này sắp ra mắt.", không có nút "Đặt lịch"; có Messenger → nút Messenger, không có → "Xem các gói đang nhận"; không có hàng link nhảy mục, không có PackageNext.
  - Gói `price_vnd = null` → "Liên hệ" dẫn tới `messenger_url` (EX-11).
  - `PriceTag`: `maxQuestions = 3` → "Tối đa 3 câu hỏi"; `null` → không có dòng này; `priceVnd = null` vẫn hiện dòng số câu hỏi dưới "Liên hệ"; `size = 'page'` với giá `null` → có lớp `.price-contact`.
  - `scope_disclaimer` NULL → vẫn hiện câu ranh giới mặc định (gia đình, bạn bè, đồng nghiệp được xem; người yêu, hẹn hò không) trên `/dich-vu` và trang gói (F-G11).
  - PG-03 không có gói → "Các gói đang được cập nhật." kèm nút Messenger, hoặc "Xem cách đăng ký" khi không có Messenger; PG-03 khối 4 có `ReaderListLink`.
  - Không kiểm "không có chữ hẹn hò/tình cảm" trên cả trang (câu ranh giới chứa các chữ này); lọc chủ đề tình cảm đã kiểm ở T4.3 và T6.1.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-S01–F-S03, F-S05, F-G11, F-P03, F-P05, EX-10, EX-11, BR-12, CON-12, Q-C07, DS-124 (nhóm một gói), PG-03, PG-04, CMP-29–CMP-37; UF-01; CLAUDE.md test bắt buộc 1.

#### T5.4 · Trang chủ, Quy trình, Hướng dẫn trải bài (PG-01, PG-05, PG-06)

- **Mục tiêu:** ba trang nội dung; nút ở Trang chủ và Quy trình dẫn tới danh sách Reader.
- **Phụ thuộc:** T4.4, T5.2, T5.3, D-07.
- **Chi tiết:** KH1 Task 14. **Khác KH1:** loader có `cfg` (T4.4); thứ tự khối `/quy-trinh` theo PG-05: PageIntro → `#cac-buoc` → `#ket-noi` (1) → `#thanh-toan` (3) → `#nhan-ket-qua` (5) → `#bat-dau` StartBlock (luôn hiện). **Thêm:** render `processSteps` (T4.4) thành `.steps` + `.steps-after`, `reader_choice_guidance` thành `figure.intuition`, `topicCounts` thành `TopicCountList` theo D-07; `GuideSection` hiện `author` nếu có. CMP-45 GuideAside là ĐX, không làm.
- **File:** như KH1 Task 14, cộng `src/components/public/TopicCountList.astro`, `src/components/public/AskMessenger.astro` (CMP-41).
- **Test cases** (KH1 Task 14, thêm — test bắt buộc 2):
  - Trang chủ và `/quy-trinh`: mọi nút đặt lịch có `href="/ve-chung-toi#reader"`, nhãn "Chọn Reader và đặt lịch", HTML không chứa `booking_form_url`.
  - `/quy-trinh` bước 1 đúng "Chọn gói trải nghiệm, reader và điền form đăng ký." (BR-17), không lặp chữ "Bước 1:"; có quy định huỷ và hoàn tiền (Q-M08); khối thanh toán đứng trước khối nhận kết quả; có `#bat-dau`.
  - `/quy-trinh` khi mọi khoá nội dung NULL → chỉ còn PageIntro và StartBlock (nút tới `/ve-chung-toi#reader`); `processSteps = null` → không có thẻ bước; `messengerUrl = null` → không có `AskMessenger`.
  - `/huong-dan-trai-bai` có ba `<details>` với `id` `tarot`, `ban-do-sao`, `kinh-dich`; hướng dẫn chưa có nội dung thì không có `<details>` đó; còn dưới 2 mục thì không có hàng link nhảy mục.
  - Tarot có `TopicCountList` 4/5/7 và câu "0–77", "không chọn trùng số".
  - Trang chủ: `reading_principles` NULL → không có tiêu đề "Nguyên tắc trải bài"; có thẻ dẫn tới từng gói đang bật (Q-C07); không có Reader nào → `EmptyState`.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-H01–F-H06, F-P01–F-P05, F-D01–F-D04, F-D06, F-G06, BR-03–BR-05, BR-17, Q-C03, Q-M22, DS-121–DS-123, PG-01, PG-05, PG-06, CMP-25, CMP-26, CMP-38–CMP-44; UF-03, UF-04, UF-05; CLAUDE.md test bắt buộc 2.

#### T5.5 · Khối thông điệp và trang Thông điệp vũ trụ (PG-07)

- **Mục tiêu:** người xem nhận một thông điệp mỗi ngày, mở lại trong ngày không đổi; Trang chủ ẩn khối khi trống, trang riêng hiện lá trống.
- **Phụ thuộc:** T4.1, T5.4.
- **Chi tiết:** KH1 Task 15 (phần `src/scripts/blessing.ts`, `BlessingBlock`, `thong-diep-vu-tru.astro`). **Thêm:** khối 2 của PG-07 là `NextLinks` (tới `/dich-vu` và `/ve-chung-toi#reader`, chữ từ i18n).
- **File:** như KH1 Task 15 (phần giao diện).
- **Interface:** `blessingLength(text: string): 'short' | 'medium' | 'long'` (thuần, export từ `blessing.ts`; đếm code point; ≤ 160 `short`, ≤ 420 `medium`, còn lại `long`) → giá trị `data-length`.
- **Test cases** (KH1 Task 15, nhấn mạnh — Review Focus 4):
  - Storage ném lỗi ở cả `getItem` và `setItem` → gọi API không kèm seed, vẫn trả thông điệp, không ném lỗi.
  - Đã có thông điệp của hôm nay (ngày VN) trong storage → không gọi API.
  - Thông điệp lưu từ hôm qua → gọi API kèm seed đã lưu.
  - `blessingState`: Trang chủ: `empty` → `hidden` (EX-13); `error` → câu báo lỗi kèm nút Thử lại (PG-01); trang riêng → `empty`/`error`.
  - `blessingLength`: 160 ký tự → `short`, 161 → `medium`, 420 → `medium`, 421 → `long`.
  - `/thong-diep-vu-tru` có `NextLinks` với hai link trên.
- **Acceptance criteria:** [ ] test xanh; [ ] JS trang `/thong-diep-vu-tru` ≤ 20 KB gzip: đo tay trên `dist/` (vd. `gzip -c <file> | wc -c`) và ghi vào mô tả commit; T6.3 sẽ chặn tự động.
- **Yêu cầu:** F-U01, F-H05, BR-15, EX-13, INT-11, Q-A08, Q-A22, DS-133, PG-07, CMP-46; UF-06; CLAUDE.md test bắt buộc 3.

#### T5.6 · Trang lỗi công khai, robots, SEO cơ bản

- **Mục tiêu:** 404 (chung và biến thể gói) và 500 thân thiện, đúng status; mỗi trang có `<title>` và mô tả tiếng Việt.
- **Phụ thuộc:** T2.6, T4.4, T5.1–T5.5, D-09.
- **Chi tiết:** KH1 Task 16 (phần `404.astro`, `500.astro`, `robots.txt`). **Thêm:** biến thể 404 của gói (CMP-47, PG-08, DS-132): `404.astro` chọn `kind='package'` khi đường dẫn gốc (`Astro.originPathname`, hoặc truyền qua rewrite) bắt đầu bằng `/dich-vu/`; không bao giờ in lại đường dẫn. `500.astro` đọc `locals.requestId`, không đọc D1 (ẩn link liên hệ, D-09).
- **File:** `src/pages/404.astro`, `src/pages/500.astro`, `src/components/public/ErrorPage.astro`, `public/robots.txt`, `tests/unit/error-page.test.ts`, `tests/flows/error-pages.test.ts`, `tests/flows/page-meta.test.ts`.
- **Interface:** `ErrorPage { kind: 'not_found' | 'package' | 'server'; links: SiteLinks | null; requestId?: string }`.
- **Test cases:**
  - Unit (`ErrorPage` riêng): 404 chung và biến thể gói (h1 "Gói này hiện không có trên website", link Gói dịch vụ đứng đầu); 500 có nút tải lại và mã sự cố bằng `requestId`; `links = null` → không có link liên hệ; có `noindex`.
  - Flows (`SELF`): `/dich-vu/khong-co` và gói đang tắt → status 404, h1 biến thể gói; `/khong-co` → 404 tiêu đề chung; status 404 không cache lâu (header theo T2.6).
  - Flows: làm loader lỗi (vd. `DROP TABLE site_content` trên D1 của test rồi mở `/`) → status 500, không lộ chi tiết, không có link liên hệ (D-09), mã sự cố trên trang = header `X-Request-Id`, log `error` có stack.
  - Flows: `<title>` Trang chủ là "The Masters Tarot"; trang khác "{Tên trang} | The Masters Tarot"; `<meta name="description">` tiếng Việt từ i18n, riêng trang gói lấy `packages.summary` cắt khoảng 160 ký tự.
  - `robots.txt` chặn `/admin` và `/api/`.
- **Acceptance criteria:** [ ] test xanh (`npm test`, `npm run test:flows`).
- **Yêu cầu:** page-specifications.md mục 3 (SEO) và dòng SEO của từng PG (GĐ); system-architecture.md mục 9.4, 9.6; PG-08, CMP-47, DS-132, D-09. Phần tiêu đề và mô tả trùng với một phần NFR-12 (ĐX); Open Graph không làm.

**Phần quản trị**

#### T5.7 · Khung quản trị và trang đầu (PG-10)

- **Mục tiêu:** khung trang quản trị ưu tiên điện thoại, menu theo quyền, trang đầu có lối tắt "Hồ sơ của tôi"; các phần dùng chung mà mọi màn hình quản trị sau cần (snackbar, thông báo, dạng hiển thị "lần lưu cuối").
- **Phụ thuộc:** T3.3, T3.5, T4.5 (`LastSaved`), T4.9 (`getReaderForEdit` cho thẻ "Hồ sơ của tôi").
- **Quy ước cho mọi trang quản trị (T5.7–T5.18):** dữ liệu đọc trong frontmatter của trang Astro (lỗi ở component con sau khi đã stream không bắt được, T5.18); kiểm quyền qua `can()`, không so `role` trực tiếp; 404 trong khung dùng `AccessGate kind={404}` (status 404); island chỉ import theo Global Constraints.
- **File:** Tạo `src/layouts/AdminLayout.astro`, `src/components/admin/AdminNav.astro` (link render phía server, lọc theo quyền), `src/components/admin/AdminNavMenu.tsx` (island nhỏ cho nút Menu), `src/components/admin/lib/nav-sheet.ts`, `AdminPageHead.astro`, `AdminSectionList.astro`, `MyProfileCard.astro`, `Snackbar.tsx`, `src/components/admin/lib/snackbar.ts`, `FormNotice.tsx` (gồm biến thể `LoadError`), `src/shared/last-saved.ts`, `src/pages/admin/index.astro`, `src/pages/admin/[...rest].astro` (404 trong khung), `src/server/admin/home.ts`, `tests/unit/admin-layout.test.ts`, `tests/unit/nav-sheet.test.ts`, `tests/unit/snackbar.test.ts`, `tests/unit/last-saved.test.ts`, `tests/workers/admin-home.test.ts`. Sửa `src/styles/admin.css` (tạo ở T3.5). Xoá `src/components/admin/CspProbe.tsx` và `src/pages/csp-probe.astro` (file tạm của T2.6): từ task này, việc kiểm island hydrate dưới CSP production chuyển sang island quản trị thật (AC cuối của task); `tests/flows/csp.test.ts` (T2.6) đọc `/` nên không phải sửa.
- **Interface:**
  - `AdminLayout { title: string; user: AdminUser; current: AdminNavKey }` — gắn `Snackbar` đúng một lần.
  - `AdminNav`: link render phía server; mục "Cài đặt chung" chỉ hiện khi `can(user, 'update', 'site_settings')`; "Hồ sơ của tôi" chỉ khi `user.readerId`; link đăng xuất `LOGOUT_HREF`. `AdminNavMenu.tsx` chỉ mở/đóng sheet; trạng thái là hàm thuần `navSheetReducer` trong `lib/nav-sheet.ts` (`aria-expanded`, Esc đóng, khoá cuộn, trả focus).
  - `showSnackbar(message: string): void` trong `lib/snackbar.ts` phát `CustomEvent('admin:snackbar')`; `Snackbar.tsx` (`role="status"`) hiện 4,2 giây, tin mới thay tin cũ, reducer thuần `snackbarReducer`; không có tham số kiểu lỗi (lỗi đi qua `FormNotice`). T5.8–T5.16 dùng `showSnackbar`, không tự dựng toast.
  - `FormNotice.tsx` (island-safe): biến thể theo CMP-84, gồm `LoadError` (mất mạng, lỗi máy chủ có mã request, hết phiên, không tìm thấy); T5.8 thêm `ConflictNotice`.
  - `toLastSavedView(ls: LastSaved | null): { at: string; by: string } | null` trong `src/shared/last-saved.ts` (`LastSaved` từ `api-types.ts`, T4.5; cùng dạng với `last_saved` của mọi `…EditView`) — `at` theo giờ VN dd/mm/yyyy HH:mm, `by = actor_display_name ?? actor_email` (CMP-18; `{email}` trong PG-12 là dữ liệu ví dụ). Mọi đầu trang quản trị gọi hàm này trên `last_saved` lấy thẳng từ `get…ForEdit`, không tự đổi dạng.
  - `loadAdminHome(db, cfg, user): Promise<AdminHomeView>` trong `src/server/admin/home.ts` — `myProfile` (ảnh, tên, trạng thái hiện/ẩn của Reader gắn với tài khoản) khi `user.readerId`, đọc bằng `getReaderForEdit(db, cfg, user.readerId)` (T4.9), kèm `lastSaved = toLastSavedView(view.last_saved)`; Reader gắn đã bị xoá (`null`) thì coi như chưa gắn hồ sơ. Không có SQL riêng (F48).
- **Test cases:**
  - Owner: có mục "Cài đặt chung" (thẻ "Chỉ chủ dự án"), không có thẻ hồ sơ.
  - Reader gắn `meo`: có `MyProfileCard` (ảnh, tên, trạng thái, "Sửa hồ sơ của tôi" → `/admin/readers/meo`), không có mục "Cài đặt chung"; có lời nhắc thoả thuận Q-A21.
  - Reader chưa gắn hồ sơ: thông báo info "Tài khoản của bạn chưa gắn với hồ sơ Reader nào".
  - Menu có link đăng xuất tới `/cdn-cgi/access/logout`; link render được khi không có JS.
  - `/admin/khong-co` → `AccessGate kind={404}`, status 404 trong khung, link "Về trang đầu quản trị".
  - Mọi trang admin có `<meta name="robots" content="noindex">`.
  - `navSheetReducer`: mở → `aria-expanded = true`, khoá cuộn; Esc → đóng, trả focus về nút Menu.
  - `snackbarReducer`: tin thứ hai thay tin đầu; hết 4.200 ms → ẩn.
  - `toLastSavedView({ at: '2026-12-01T17:30:00.000Z', actor_email: 'a@x', actor_display_name: null })` → `{ at: '02/12/2026 00:30', by: 'a@x' }`; có tên → `by` là tên; `null` → `null`.
  - `loadAdminHome` (workers): Reader gắn `meo` đã lưu hồ sơ một lần → `myProfile.lastSaved.by` là tên hiển thị của người lưu.
- **Acceptance criteria:** [ ] test xanh; [ ] ở 360 px menu thu gọn, vùng chạm ≥ 44 px; [ ] một island quản trị (Snackbar hoặc `AdminNavMenu`) hydrate dưới header production (`npm run build` + `wrangler dev`, không lỗi CSP): tự động ở T6.2 nếu D-02 được duyệt, không thì là mục kiểm tay bắt buộc ghi ở T6.3.
- **Yêu cầu:** F-AD01, TD-12, NFR-01, NFR-07, PG-10, PG-12 (đầu trang), PG-24 (404), CMP-02, CMP-17–CMP-19, CMP-76, CMP-83, CMP-84, CMP-85, design-system.md mục 15.

#### T5.8 · Bộ form quản trị dùng chung

- **Mục tiêu:** một bộ island và reducer xử lý mọi trạng thái lưu chung (đang lưu, đã lưu, lỗi dữ liệu, 409, mất mạng, lỗi máy chủ, hết phiên, không tìm thấy) cho mọi màn hình sửa; các phần dùng chung cho danh sách (xem thêm, bộ lọc, trống, khung xương, đổi thứ tự).
- **Phụ thuộc:** T5.7, T2.4 (`api-types.ts`), D-17, D-19.
- **File:** Tạo `src/components/admin/lib/api.ts`, `lib/form-state.ts`, `lib/use-entity-form.ts`, `lib/reorder.ts`, `lib/url-field.ts`, `src/components/admin/{EntityForm,SaveBar,TextField,CharCounter,SelectField,NumberField,MoneyField,RangeField,UrlField,ChoiceList,EnglishFieldDisclosure,ListEditor,ActiveToggle,ReadinessChecklist,ConfirmDialog,DangerZone,LoadMore,SegmentedFilter,AdminEmptyState,Skeleton}.tsx`, `tests/unit/admin-api-client.test.ts`, `tests/unit/form-state.test.ts`, `tests/unit/reorder.test.ts`, `tests/unit/url-field.test.ts`, `tests/unit/admin-kit.test.ts`. Sửa `src/components/admin/FormNotice.tsx` (thêm `ConflictNotice`), cấu hình ESLint.
- **Interface:**
  - `adminFetch<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown | FormData, deps?: { fetch: typeof fetch }): Promise<ApiResult<T>>` với `ApiResult<T> = { ok: true; data: T } | { ok: false; kind: 'validation' | 'stale' | 'conflict' | 'forbidden' | 'auth' | 'not_found' | 'network' | 'server'; error: ApiErrorBody | null; requestId: string | null }`. Ánh xạ: 400, 413, 415 → `validation` (giữ `error.code`; không có `fields` thì là một thông báo chung); 409 `STALE_WRITE` → `stale`; 409 `ID_TAKEN` → `validation` với lỗi trường `path = 'id'`; 409 khác → `conflict` giữ `code` và `usages` (D-17); 401 → `auth`; 403 (`FORBIDDEN`, `ORIGIN_MISMATCH`) → `forbidden`; 404 → `not_found`; `fetch` ném lỗi → `network`; còn lại → `server`.
  - `formReducer(state: FormState, action: FormAction): FormState` — trạng thái `idle | dirty | saving | saved | invalid | stale | failed`; `failed` mang `{ reason: 'network' | 'server' | 'session' | 'not_found'; requestId: string | null }` để `FormNotice` chọn biến thể CMP-84; `stale` giữ bản đã sửa (`draftSnapshot`) và khoá Lưu. Action `hydrate(value)` nạp giá trị từ props server hoặc kết quả `POST`/`PUT`.
  - `reloadLatest(deps: { disableUnloadGuard: () => void; reload: () => void }): void` — "Tải lại bản mới nhất" / "Tải lại danh sách": tắt chặn `beforeunload` rồi `location.reload()` (D-19; không có API GET); khung xương chỉ là tuỳ chọn.
  - `useEntityForm<T>({ initial: T; schema: ZodType; save: (v: T) => Promise<ApiResult<T>> })`.
  - `moveItem(ids: string[], index: number, dir: -1 | 1): string[]` trong `lib/reorder.ts` (thuần, dùng chung cho mọi danh sách đổi thứ tự).
  - `urlFieldState(value: string, opts: { required: boolean; saving?: boolean }): { canTry: boolean; error: 'required' | 'http' | 'not_https' | 'invalid' | null }` trong `lib/url-field.ts` (dùng cho `UrlField`, T5.17).
  - `LoadMore` có hai chế độ: `href` (link tới trang kế, không JS) và `fetch` (gọi API); `SegmentedFilter` cho phép chế độ link; `AdminEmptyState` (khác `EmptyState.astro` công khai của T5.1; biến thể `ListBlank` `.list-blank`, lọc không khớp có "Xem tất cả", `.list-empty`, `.ent-group-empty`); `Skeleton` (`FormSkeleton`, `ListSkeleton`, `aria-hidden`, tôn trọng giảm chuyển động).
  - Trường dùng giới hạn từ `LIMITS`; `MoneyField` chỉ nhận chữ số, hiện xem trước bằng `formatVnd`.
  - Luật ESLint `no-restricted-imports` cho `src/components/admin/**`: chặn `src/server/`, `src/config/`, `cloudflare:workers`.
- **Test cases:**
  - `adminFetch`: 409 `STALE_WRITE` → `stale`; 409 `IN_USE` → `conflict` có `error.error.usages`; 409 `ID_TAKEN` → `validation`, lỗi gắn `path = 'id'`; 401 → `auth`; 403 `ORIGIN_MISMATCH` → `forbidden`; 404 → `not_found`; 400 → `validation` có `fields`; 413 và 415 → `validation` giữ `code`; `fetch` ném lỗi → `network`; 500 → `server` có `requestId` từ header; luôn gửi `Content-Type: application/json` với body object (trình duyệt tự gửi `Origin`).
  - `formReducer`: `save` khi `invalid` → không đổi trạng thái; nhận `stale` → `draftSnapshot` bằng giá trị đang sửa, `canSave = false`; `hydrate` → giá trị mới, `canSave = false` tới khi sửa tiếp; mỗi `reason` của `failed` (`network`, `server`, `session`, `not_found`) giữ đúng `requestId`.
  - `reloadLatest` gọi `disableUnloadGuard` trước `reload`.
  - Lỗi `fields` của server gắn đúng vào trường theo `path` (`short_bio.vi`).
  - `MoneyField` nhập "99k" → lỗi "Chỉ nhập chữ số…"; nhập trống → `null`.
  - `moveItem(['a','b','c'], 0, -1)` → không đổi; `(…, 0, 1)` → `['b','a','c']`.
  - `urlFieldState('', { required: true })` → `{ canTry: false, error: 'required' }`; `'http://forms.gle/x'` → `error: 'http'`; `'forms.gle/x'` → `not_https`; `'https://forms.gle/x'` → `{ canTry: true, error: null }`.
  - Render tĩnh: `LoadMore` chế độ `href` là thẻ `<a>`; `AdminEmptyState` biến thể lọc có "Xem tất cả"; `Skeleton` có `aria-hidden="true"`.
- **Acceptance criteria:** [ ] test xanh; [ ] không file nào trong `src/components/admin/` import từ `src/server/`, `src/config/`, `cloudflare:workers` (luật ESLint trên báo lỗi nếu có).
- **Yêu cầu:** NFR-07, TR-10, api-specification.md mục 3.3, 3.4, DS-137, D-17, D-19, CMP-56–CMP-63, CMP-65–CMP-69, CMP-73, CMP-81, CMP-84, CMP-86, CMP-87 (phần quản trị); Review Focus 1. (CMP-74 RuleMessage thuộc T5.12.)

#### T5.9 · Trình soạn Markdown và bộ chọn media

- **Mục tiêu:** người không rành kỹ thuật soạn nội dung dài có xem trước, tải ảnh và audio từ điện thoại, chọn lại file đã có.
- **Phụ thuộc:** T5.8 (`LoadMore`), T4.6, T2.8, D-10.
- **File:** Tạo `src/components/admin/{MarkdownEditor,MediaPicker,MediaChooserDialog,UploadQueue,PhotoRows}.tsx`, `src/components/admin/lib/upload.ts`, `src/components/admin/lib/markdown-toolbar.ts`, `tests/unit/markdown-toolbar.test.ts`, `tests/unit/upload.test.ts`. Sửa `src/styles/admin.css` (lớp thẻ media chung `.mf-*`, T5.16 dùng lại).
- **Interface:**
  - `applyToolbar(text: string, selStart: number, selEnd: number, cmd: 'bold' | 'italic' | 'list' | 'link' | 'heading'): { text: string; selStart: number; selEnd: number }`.
  - `MarkdownEditor { value; onChange; maxLength; hint? }` — tab "Soạn" / "Xem trước"; xem trước gọi `renderMarkdown(v, { videoMode: 'placeholder' })` (DS-139).
  - `type UploadResult = ApiResult<MediaRecord> | { ok: false; kind: 'cancelled' } | { ok: false; kind: 'rejected'; message: string }` trong `upload.ts`.
  - `uploadFile(file: File, kind: MediaKind, deps: { xhr?: …; onProgress(p: number): void }): { promise: Promise<UploadResult>; cancel(): void }` — kiểm tra trước khi gửi: đuôi và `file.type` thuộc loại nhận, ≤ `LIMITS.uploadBytes`, sai thì `rejected` và không gửi request; đọc `width`, `height` của ảnh. Response lỗi của server ánh xạ như `adminFetch` (T5.8): 413 `FILE_TOO_LARGE`, 415 `UNSUPPORTED_FILE_TYPE`, 400 → `{ ok: false, kind: 'validation', error }` giữ `error.code`.
  - `uploadRejectMessage(code: 'UNSUPPORTED_FILE_TYPE' | 'FILE_TOO_LARGE', ctx: { kind: MediaKind; sizeBytes: number }): string` trong `upload.ts` — **một nguồn** cho câu báo sai loại, quá dung lượng (chữ lấy từ `errors.vi.json`, D-15; câu dung lượng nêu dung lượng thật và giới hạn). `uploadFile` dùng nó cho `rejected` phía trình duyệt.
  - `uploadNotice(result: UploadResult, ctx: { kind: MediaKind; sizeBytes: number }): { message: string; snackbar: boolean } | null` trong `upload.ts` (thuần, `UploadQueue` gọi): `rejected` và `validation` có `error.code` là `UNSUPPORTED_FILE_TYPE` hoặc `FILE_TOO_LARGE` (vd. HEIC đổi đuôi `.jpg` qua được kiểm tra phía trình duyệt nhưng server trả 415) → cùng câu của `uploadRejectMessage`, hiện tại dòng của file trong `UploadQueue`, `snackbar: false`; `validation` khác → `error.message` của server, `snackbar: false`; `network`, `server` → `snackbar: true`; `cancelled` → `null`.
  - `MediaPicker { kind; value: MediaRef | null; onChange(v: MediaRef | null) }` (`MediaRef` từ `api-types.ts`, T4.6; payload chỉ gửi `id`); `MediaChooserDialog { kind; onPick }` (D-10: `GET /api/admin/media?kind=`, `LoadMore` chế độ fetch, `ConfirmDialog`, lớp `.mf-*`).
- **Test cases:**
  - `applyToolbar('abc', 0, 3, 'bold')` → `**abc**`, vùng chọn giữ chữ `abc`; `link` khi không chọn chữ → chèn `[chữ](https://)`.
  - `uploadFile` với file `.heic` → `rejected` "Chỉ nhận JPG, PNG hoặc WebP", không gửi request; file 21 MB → `rejected` nêu dung lượng thật và giới hạn, không gửi request.
  - `cancel()` → `{ ok: false, kind: 'cancelled' }`, không gọi `showSnackbar`; lỗi mạng thật → `kind: 'network'`, có gọi `showSnackbar`.
  - `uploadFile` với `xhr` giả trả 415 `UNSUPPORTED_FILE_TYPE` (file `.jpg` qua kiểm tra phía trình duyệt) → `{ ok: false, kind: 'validation' }` có `error.error.code === 'UNSUPPORTED_FILE_TYPE'`; `uploadNotice` của kết quả đó → đúng câu của ca `.heic` bị `rejected` ở trên, `snackbar: false`. `xhr` giả trả 413 `FILE_TOO_LARGE` → câu dung lượng giống ca 21 MB, `snackbar: false`.
- **Acceptance criteria:** [ ] test xanh; [ ] trên điện thoại (thử `npm run dev` qua mạng LAN) chọn được ảnh từ thư viện ảnh và file ghi âm M4A.
- **Yêu cầu:** F-AD02, F-G07 (gợi ý dán link video), VAL-16, TD-10, TD-14, DS-139, D-10, CMP-52–CMP-55, CMP-64, PG-21 (phần tải lên); Review Focus 2.

#### T5.10 · Quản lý Reader (PG-11, PG-12)

- **Mục tiêu:** danh sách Reader (đổi thứ tự, thấy mục còn thiếu) và form sửa, thêm hồ sơ theo PG-12.
- **Phụ thuộc:** T4.9, T4.11, T5.8, T5.9.
- **File:** Tạo `src/pages/admin/readers/index.astro`, `new.astro`, `[id].astro`, `src/components/admin/{EntityList,ReorderMode,ReaderForm,DeckPhotoList}.tsx`, `src/components/admin/lib/reader-form.ts`, `src/server/admin/readers.ts`, `tests/workers/admin-readers-pages.test.ts`, `tests/unit/reader-form.test.ts`.
- **Interface:**
  - `ReaderForm { initial: ReaderEditView | null; lineages: LineageRecord[]; tools: ToolRecord[]; mode: 'create' | 'edit'; viewer: AdminUser }` (mọi kiểu từ `src/shared/api-types.ts`: `ReaderEditView` T4.9, `LineageRecord`/`ToolRecord` T4.7, `AdminUser` T2.4).
  - `buildReaderPayload(state: ReaderFormState, opts: { connectionSameAsIntro: boolean }): ReaderPayload` (thuần, `lib/reader-form.ts`).
  - `src/server/admin/readers.ts`: loader mỏng ghép `listReadersForAdmin`, `getReaderForEdit` (T4.9) với danh sách dòng chảy, công cụ (`listCatalogForAdmin`, T4.7) thành `ReaderListPageView`, `ReaderEditPageView`; không có SQL riêng.
  - Đổi thứ tự dùng `moveItem` (T5.8).
- **Các bước:** trang Astro gọi loader trong frontmatter → truyền dữ liệu ban đầu vào island (không gọi API khi mở form, system-architecture.md mục 6) → island lưu qua `POST`/`PUT /api/admin/readers`; đầu trang hiện "lần lưu cuối" bằng `toLastSavedView(view.last_saved)` (T5.7), `last_saved` lấy thẳng từ `getReaderForEdit` (kiểu `LastSaved`, T4.5), không đổi dạng.
- **Test cases:**
  - `buildReaderPayload(…, { connectionSameAsIntro: true })` → `connection_audio_id === intro_audio_id`; `false` → giữ file kết nối riêng.
  - `/admin/readers` render đủ Reader theo `sort_order`, hồ sơ thiếu có "Còn thiếu N mục" đúng bằng `readerMissingFields(...).length`.
  - Với mỗi `path` của lỗi thiếu trường (T4.9: `short_bio.vi`, `full_bio.vi`, `specialties.vi`, `thumbnail_id`, `intro_audio_id`, `tool_ids`, `deck_photo_ids`), form có đúng một trường mang `path` đó để gắn lỗi.
  - `/admin/readers/khong-co` → `AccessGate kind={404}` trong khung.
  - `/admin/readers/new` có ô "Đường dẫn hồ sơ", không có khối Xoá; `/admin/readers/meo` không có ô đường dẫn.
  - Reader `jane` mở hồ sơ `meo` → có lời nhắc Q-A21, form vẫn sửa được.
  - `getReaderForEdit` → `toLastSavedView(view.last_saved)` (workers, `admin-readers-pages.test.ts`): sau một lần lưu bởi người có tên hiển thị → `by` là tên hiển thị; người lưu đã bị xoá khỏi `admin_users` → `by` là email; đầu trang `/admin/readers/meo` hiện đúng chuỗi đó.
- **Acceptance criteria:** [ ] test xanh; [ ] kiểm tay trên điện thoại: sửa mô tả ngắn của Mèo → "Đã lưu" → `/ve-chung-toi` hiện mô tả mới. (Kịch bản E2E "Reader sửa hồ sơ" thuộc T6.2, không phải AC của task này.)
- **Yêu cầu:** F-AD02, F-A03–F-A05, F-P04, VAL-13, CON-14, CON-17, Q-A05, Q-A14, Q-A21, DS-136, D-20, PG-11, PG-12, CMP-70; UF-08, UF-09.

#### T5.11 · Quản lý gói (PG-13, PG-14)

- **Mục tiêu:** chủ dự án thấy gói theo nhóm như trên website, sửa giá, phạm vi, kết quả, mô tả, Reader nhận gói.
- **Phụ thuộc:** T4.10, T4.11, T5.9, T5.10 (`EntityList`).
- **File:** Tạo `src/pages/admin/packages/index.astro`, `new.astro`, `[id].astro`, `src/components/admin/{GroupedEntityList,PackageForm,DeliverablesChoice,OfferingChoice}.tsx`, `src/server/admin/packages.ts` (loader mỏng, không SQL), `tests/workers/admin-packages-pages.test.ts`, `tests/unit/package-form.test.ts`. Sửa `src/components/admin/lib/reorder.ts`.
- **Interface:**
  - `reorderInGroup(groups: { categoryId: string; ids: string[] }[], categoryId: string, index: number, dir: -1 | 1): string[]` (thuần, dùng `moveItem`; trả mọi id, nối theo thứ tự nhóm).
  - `PackageForm { initial: PackageEditView | null; categories; readers; mode: 'create' | 'edit'; defaultCategoryId?: string }` (`PackageEditView` từ `src/shared/api-types.ts`, T4.10; đầu trang hiện `toLastSavedView(view.last_saved)`, T5.7). Xem trước giá dùng `formatVnd`, không có hàm riêng.
- **Test cases:**
  - `reorderInGroup` đổi thứ tự trong một nhóm → trả đủ mọi id, nhóm khác giữ nguyên, nối theo thứ tự nhóm.
  - Render tĩnh `PackageForm`: giá 99000 → "Website hiện: 99.000đ"; không chọn Reader nào → ghi chú "Trang gói sẽ ghi Sắp ra mắt và không có nút Đặt lịch"; `method` không có lựa chọn Kinh Dịch.
  - Danh sách (workers): mỗi nhóm một `h2` theo `sort_order`; gói chưa giá hiện "Chưa có giá" kèm chữ ẩn "website hiện Liên hệ"; gói không có Reader có thẻ "Website hiện Sắp ra mắt"; nhóm không có gói có link `/admin/packages/new?category=<id>`.
  - `/admin/packages/new?category=vong-lap-tam-thuc` → select nhóm chọn sẵn.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD03, F-S02, F-S03, VAL-14, VAL-20–VAL-22, EX-10, EX-11, Q-C05, Q-C11, D-20, PG-13, PG-14.

#### T5.12 · Danh mục và chủ đề (PG-15, PG-16)

- **Mục tiêu:** sửa dòng chảy, công cụ (kèm ảnh bộ bài), nhóm dịch vụ và chủ đề tại chỗ; chặn chủ đề tình cảm ngay khi gõ; nói rõ mục nào chưa xoá được và vì sao.
- **Phụ thuộc:** T4.7, T4.8, T4.11, T5.8 (`moveItem`, `SegmentedFilter`), T5.9, D-17.
- **File:** Tạo `src/pages/admin/catalog.astro`, `src/pages/admin/topics.astro`, `src/components/admin/{CatalogList,InUseDialog,RuleMessage}.tsx`, `src/components/admin/BoundaryNote.astro`, `src/components/admin/lib/catalog-tabs.ts`, `src/server/admin/catalog.ts` (loader mỏng), `tests/workers/admin-catalog-pages.test.ts`, `tests/unit/topic-rule.test.ts`, `tests/unit/catalog-tabs.test.ts`.
- **Interface:** `tabFromHash(hash: string): 'dong-chay' | 'cong-cu' | 'nhom-dich-vu'` (thuần; hash lạ → tab đầu). `InUseDialog { usages: Usage[]; race?: boolean }` — link từng mục bằng `mediaUsageHref` (T4.6). `CatalogList` nhận `CatalogAdminView` (T4.7), island chủ đề nhận `TopicRecord[]` (T4.8), đều import từ `src/shared/api-types.ts`.
- **Các bước:** mục đang dùng (theo `usages` của `listCatalogForAdmin`) mở `InUseDialog` ngay, không gọi DELETE; nếu DELETE vẫn gặp 409 `IN_USE` (vừa được gắn ở nơi khác) thì mở hộp với dòng "vừa được dùng" và danh sách từ `usages` của lỗi.
- **Test cases:**
  - `tabFromHash('#cong-cu')` → `'cong-cu'`; `''` → tab đầu.
  - Trang (SSR): mỗi dòng chảy có "Dùng trong hồ sơ: …"; công cụ đang dùng có dữ liệu `usages` để mở "Chưa xoá được".
  - Chủ đề: gõ "hẹn hò" (trễ 250 ms) → `RuleMessage` "Nhóm không nhận xem về tình cảm", viền gold-700, Lưu bị chặn; API trả `romance_topic` cũng hiện cùng thông báo (logic thuần trong `topic-rule.test.ts`).
  - `BoundaryNote` cố định có ranh giới và link tới nội dung chung `scope_disclaimer`.
  - Mở tab theo hash trên trình duyệt kiểm ở T6.2.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD02, F-AD03, F-AD05, VAL-13, VAL-15, BR-01, F-G11, D-17, PG-15, PG-16, CMP-72, CMP-74, CMP-75 (CMP-73 SegmentedFilter làm ở T5.8).

#### T5.13 · Hướng dẫn trải bài (PG-17, PG-18)

- **Mục tiêu:** chủ dự án (và Mèo cho Kinh Dịch) sửa ba hướng dẫn và infographic.
- **Phụ thuộc:** T4.12, T5.9, D-04.
- **File:** Tạo `src/pages/admin/guides/index.astro`, `src/pages/admin/guides/[method].astro`, `src/components/admin/BlockList.astro`, `src/components/admin/GuideForm.tsx`, `src/server/admin/guides.ts` (loader mỏng), `tests/workers/admin-guides-pages.test.ts`.
- **Interface:** link tới từng hướng dẫn dựng bằng `GUIDE_ANCHORS[method]` (không dùng `method` thô); route `[method]` tra `GUIDE_ADMIN_SLUGS` (T4.12). Hướng dẫn "trống" khi `option_reader_draws` NULL (DS-134: website ẩn mục, không ghi "đang cập nhật"). `GuideForm { initial: GuideEditView }` (`GuideEditView` từ `src/shared/api-types.ts`, T4.12); đầu trang hiện `toLastSavedView(view.last_saved)` (T5.7).
- **Test cases:**
  - `/admin/guides` có đúng 3 hàng, link `/admin/guides/tarot`, `/admin/guides/ban-do-sao`, `/admin/guides/kinh-dich`; hướng dẫn chưa có nội dung có nhãn "Đang trống, website ẩn mục này"; HTML không có chữ "đang cập nhật".
  - Lưu khi trống → thông báo nói website ẩn mục này.
  - `/admin/guides/ban-do-sao` mở hướng dẫn `astrology`; `/admin/guides/i_ching` → 404.
  - Form Tarot có hộp mẹo định dạng dòng `- {chủ đề}: N số` và nhắc Kinh doanh, Gia đình chưa có số lá (Q-C04).
  - Người viết Kinh Dịch gợi ý "Mèo", không có chữ "Hiền Minh".
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD06, F-D01–F-D04, F-D06, Q-M05, Q-C02, Q-C04, DS-134, PG-17, PG-18, CMP-71.

#### T5.14 · Nội dung chung (PG-19)

- **Mục tiêu:** sửa 10 khoá nội dung chung, mỗi màn hình một khoá, biết rõ khoá hiện ở trang nào.
- **Phụ thuộc:** T4.12, T5.9, T5.13 (`BlockList`), D-04.
- **File:** Tạo `src/pages/admin/content/index.astro`, `src/pages/admin/content/[key].astro`, `src/components/admin/ContentBlockForm.tsx`, `src/server/admin/content.ts` (loader mỏng), `tests/workers/admin-content-pages.test.ts`.
- **Interface:** `ContentBlockForm { initial: SiteContentEditView }` (`SiteContentEditView` từ `src/shared/api-types.ts`, T4.12); đầu trang hiện `toLastSavedView(view.last_saved)` (T5.7).
- **Test cases:**
  - Danh sách 4 nhóm, 10 dòng; mỗi dòng có "Hiện ở: …" đúng bảng PG-19 (vd. `payment_summary` → Quy trình, Trang chủ, Gói dịch vụ).
  - `process_steps` và `reader_choice_guidance` có thông báo "Nội dung nguyên văn đã chốt với khách" (không khoá ô).
  - Khoá trống theo ba cách (PG-19, `CONTENT_EMPTY`): `tagline`, `scope_disclaimer` → "Đang trống, website dùng câu mặc định" kèm thông báo vàng chép câu mặc định; `energy_connection` → "Đang trống: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định"; các khoá khác → "Đang trống, website ẩn phần này".
  - `payment_summary` có gợi ý không ghi số tài khoản (Q-M13).
  - `/admin/content/khong-co` → 404.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD05, F-H01, F-H06, F-A01, F-A02, F-P01–F-P05, F-G11, BR-17, Q-M13, PG-19.

#### T5.15 · Thông điệp vũ trụ (PG-20)

- **Mục tiêu:** thêm từng thông điệp hoặc nhiều thông điệp một lúc, sửa, bật/tắt, xoá; không tắt được thông điệp cuối; lọc và xem thêm không cần API đọc mới.
- **Phụ thuộc:** T4.14, T5.8.
- **File:** Tạo `src/pages/admin/blessings.astro`, `src/components/admin/{BlessingList,BulkBlessingAdd}.tsx`, `src/components/admin/lib/bulk-blessing.ts`, `src/server/admin/blessings.ts` (loader mỏng), `tests/unit/bulk-blessing.test.ts`, `tests/workers/admin-blessings-page.test.ts`. Sửa `src/styles/admin.css` (lớp `.list-sec`, `.list-head`, `.list-title`, `.list-order` thay cho component `ListSection`).
- **Interface:**
  - `splitBlessings(text: string): { items: string[]; tooLong: number[] }` (ngăn bằng dòng trống, bỏ khoảng trắng thừa, `tooLong` là số thứ tự từ 1); `runBulkAdd(items, post, onProgress): Promise<{ added: number; remaining: string[] }>` (dừng ở lỗi đầu tiên, trả phần chưa thêm).
  - `BlessingList { initial: BlessingAdminPage }` (`BlessingAdminPage`, `BlessingAdminItem` từ `src/shared/api-types.ts`, T4.14).
  - Trang đọc query `?filter=all|active|inactive&page=N` phía server, gọi `listBlessingsForAdmin` với `page: 1, pageSize: N × 30` (cộng dồn, để "Đang hiện x/y" đúng); `SegmentedFilter` chế độ link; `LoadMore` chế độ `href` tới `?filter=…&page=N+1#b-<id mục mới đầu tiên>` (mục đó `tabindex="-1"`). Danh sách trống dùng `AdminEmptyState` biến thể `ListBlank` (T5.8).
- **Test cases:**
  - `splitBlessings('A\n\nB\n\n\n C ')` → `['A','B','C']`; đoạn thứ 2 dài 1.001 ký tự → `tooLong = [2]`.
  - `runBulkAdd` lỗi ở mục 3/5 → `added = 2`, `remaining` là mục 3–5, không gửi lặp mục 1–2.
  - Trang: chỉ còn một thông điệp đang bật → công tắc và nút Xoá của nó bị tắt, có dòng giải thích.
  - Đầu trang (dùng `all_count`, `active_count` của `BlessingAdminPage`) giống nhau ở cả ba bộ lọc.
  - `?page=2` → hiện mục 1–60; link "Xem thêm" trỏ `page=3` và giữ `filter`.
  - Bộ lọc "Đang tắt" khi không có → `AdminEmptyState` biến thể `ListBlank` + "Xem tất cả".
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD07, F-U01, VAL-17, EX-13, Q-M07, PG-20, CMP-77, CMP-78, CMP-80, CMP-81.

#### T5.16 · Thư viện ảnh và audio (PG-21)

- **Mục tiêu:** tải nhiều file lên một lúc, xem file đang dùng ở đâu và ai tải lên, xoá file không dùng.
- **Phụ thuộc:** T4.6, T5.8 (`LoadMore`, `SegmentedFilter`), T5.9, D-08, D-17.
- **File:** Tạo `src/pages/admin/media.astro`, `src/components/admin/{MediaLibrary,MediaFileCard}.tsx`, `src/components/admin/lib/media-list.ts`, `tests/unit/media-list.test.ts`, `tests/workers/admin-media-page.test.ts`. Dùng lại lớp `.mf-*` của T5.9.
- **Interface:** reducer thuần `mediaListReducer` với action `removeItem`, `appendPage`, `setFilter`; `mediaListUrl(kind: MediaKind | null, page: number): string`; `inUseNotice(usages: Usage[]): { message: string; links: { label: string; href: string }[] }` (href bằng `mediaUsageHref`, T4.6).
- **Test cases:**
  - Unit: `removeItem` bỏ đúng file; `appendPage` nối trang kế không trùng; `setFilter('audio')` reset trang; `mediaListUrl('image', 2)` → `/api/admin/media?kind=image&page=2`; `inUseNotice` với `draw_guide` `astrology` → link `/admin/guides/ban-do-sao`.
  - Trang (SSR): file có `used_in` → nút Xoá tắt kèm "Gỡ file khỏi nơi đang dùng thì mới xoá được." và link nơi dùng đúng `mediaUsageHref`; mỗi file hiện người tải lên (`uploaded_by`).
  - Xoá gặp 409 `IN_USE` (vừa được gắn ở nơi khác) → thông báo vàng nêu nơi vừa gắn (dữ liệu từ `usages`, logic ở `inUseNotice`).
  - Xoá, lọc, "Xem thêm" trên trình duyệt kiểm ở T6.2.
- **Acceptance criteria:** [ ] test xanh.
- **Yêu cầu:** F-AD02, VAL-16, TD-14, D-08, D-17, PG-21, CMP-54, CMP-55.

#### T5.17 · Cài đặt chung (PG-22)

- **Mục tiêu:** chủ dự án đổi link form chung và các link liên hệ, thử link ngay sau khi lưu; Reader thấy thẻ chặn.
- **Phụ thuộc:** T4.13, T5.8.
- **File:** Tạo `src/pages/admin/settings.astro`, `src/components/admin/SettingsForm.tsx`, `src/components/admin/lib/settings-form.ts`, `tests/unit/settings-form.test.ts`, `tests/workers/admin-settings-page.test.ts`.
- **Interface:** trang kiểm `can(user, 'update', 'site_settings')`; không được thì render `AccessGate kind="owner_only"` (status 200) trong khung. `bookingLinkChanged(prev: string, saved: string): boolean` (thuần, quyết định có hiện lời nhắc sau khi lưu). `UrlField` dùng `urlFieldState` (T5.8).
- **Test cases:**
  - Unit: `bookingLinkChanged('https://a', 'https://b')` → `true`; giống nhau → `false`. Lỗi `http://` và trạng thái "Mở thử" đã test qua `urlFieldState` (T5.8).
  - Owner (SSR): form có 4 trường với giá trị hiện tại.
  - Reader: status 200 với `AccessGate kind="owner_only"` trong khung, form **không có trong DOM**, không lộ giá trị link.
  - Lưu xong khi link form vừa đổi → nhắc thử lại các nút Đặt lịch và tự sửa danh sách Reader/gói trong Google Form (EX-20, TR-02): logic ở `bookingLinkChanged`; lỗi `http://` trên trình duyệt kiểm ở T6.2.
- **Acceptance criteria:** [ ] test xanh; [ ] kiểm quyền qua `can()`, không so `role` trực tiếp.
- **Yêu cầu:** F-AD10, VAL-23, EX-20, TR-02, Q-M22, PG-22, CMP-61.

#### T5.18 · Nhật ký thay đổi (PG-23) và trang 500 quản trị

- **Mục tiêu:** xem ai sửa gì, lúc nào, trước và sau; chép lại nội dung cũ khi sửa nhầm. Lỗi render trang quản trị hiện trang 500 có mã request.
- **Phụ thuộc:** T4.5, T5.7, T5.8 (`LoadMore`, `SegmentedFilter`).
- **File:** Tạo `src/pages/admin/history.astro`, `src/components/admin/AuditLog.astro`, `src/shared/audit-diff.ts`, `src/server/admin/history.ts`, `tests/unit/audit-diff.test.ts`, `tests/workers/admin-history-page.test.ts`, `tests/workers/admin-error-boundary.test.ts`. Tạo thêm `src/server/lib/admin-boundary.ts`. Sửa `src/middleware.ts`.
- **Interface:**
  - `diffFields(before: unknown, after: unknown): { path: string; before: string | null; after: string | null }[]` (chỉ trường đổi; mảng so theo toàn bộ giá trị).
  - `auditEntityHref(row: AuditRow, viewer: AdminUser): string | null` trong `src/server/admin/history.ts` — `null` khi `entityExists = false`, và với `site_settings` khi `!can(viewer, 'update', 'site_settings')`; hướng dẫn dùng `GUIDE_ANCHORS`.
  - Trang dùng `listAuditLog`, `listAuditActors` (T4.5); "Xem thêm" là `LoadMore` chế độ `href`, giữ `entity_type`, `actor_email`, `action` trong query (không có API).
  - `adminErrorBoundary(run: () => Promise<Response>, deps: { requestId: string; log; toGate: (gate: { kind: 500; requestId: string }) => Promise<Response> }): Promise<Response>` trong `src/server/lib/admin-boundary.ts` — middleware bọc `await next()` của `/admin*`: lỗi → log `error` có stack, chuyển tới gate `kind=500` có `requestId`, `no-store`; khi `locals.gate` đã có thì không xác thực lại.
- **Test cases:**
  - `diffFields({ a: 1, b: { vi: 'x' } }, { a: 1, b: { vi: 'y' } })` → `[{ path: 'b.vi', before: 'x', after: 'y' }]`.
  - Nhóm theo ngày giờ VN: dòng `2026-12-01T17:30:00Z` nằm dưới ngày 02/12/2026.
  - Lọc theo `entity_type=reader` qua query string giữ khi bấm "Xem thêm"; bộ lọc người làm có cả người đã bị xoá.
  - `auditEntityHref`: Reader đã xoá → `null`; `site_settings` với viewer reader → `null`, với owner → `/admin/settings`.
  - `adminErrorBoundary`: `run` ném lỗi đồng bộ (giả lập lỗi frontmatter) và `run` trả promise bị reject (giả lập loader ném lỗi) → response từ `toGate` với `kind: 500` và đúng `requestId`, có `no-store`, log `error` có stack, body không lộ stack. Kiểm trọn route (trang 500 quản trị qua `SELF`) ở T6.1.
- **Acceptance criteria:** [ ] test xanh; [ ] không có nút khôi phục (ĐX).
- **Yêu cầu:** TR-18, AR-07, PG-23, PG-24 (500), CMP-79, NFR-05 (ngày dd/mm/yyyy).

### M6 · Testing

Unit và integration của từng chức năng đã nằm trong M1–M5. M6 kiểm tra những gì chỉ thấy được khi ghép các phần lại.

#### T6.1 · Test tích hợp xuyên luồng

- **Mục tiêu:** chứng minh các luồng UF chạy đúng từ API ghi tới HTML công khai, trong Worker đã build (workerd, D1/R2 local), qua đúng đường request thật (middleware, Access JWT).
- **Phụ thuộc:** M4, M5; project flows của T1.1.
- **File:** Tạo `tests/flows/helpers/access.ts`, `tests/flows/booking-link.test.ts`, `content-update.test.ts`, `add-reader.test.ts`, `topics-never-romance.test.ts`, `blessing.test.ts`, `admin-errors.test.ts`, `harness.test.ts`. Sửa `wrangler.flows.jsonc` nếu cần: vars đã có từ T1.2 (`ACCESS_TEAM_DOMAIN = https://test.cloudflareaccess.com`, `ACCESS_AUD` giả, không có `DEV_ADMIN_EMAIL`); task này chỉ kiểm `ACCESS_AUD` khớp `aud` mà `signAccess` ký, chỉnh nếu khác.
- **Interface:**
  - `tests/flows/helpers/access.ts`: cặp khoá RS256 sinh bằng `jose`; JWKS trả cho `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` (dùng `fetchMock` nếu `@cloudflare/vitest-plugin` có, không thì outbound của Miniflare hoặc spy `fetch`; không cách nào chạy được thì dừng và báo); `signAccess(email): Promise<string>` có `iss`, `aud`, `exp`; gửi qua header `Cf-Access-Jwt-Assertion`.
  - `adminRequest(user, method, path, body?)`: thêm `Origin` cho request ghi, đọc `updated_at` hiện tại từ D1 của test để điền `expected_updated_at`.
  - Mỗi test tạo dữ liệu riêng bằng fixture của `tests/workers/fixtures.ts` (`addAdminUser` cho owner và reader gắn `meo`, `addActiveReader`, `addActivePackage` với id mới như `pkg-flow`); dữ liệu seed vẫn tắt.
- **Test cases:**
  - **Khung test:** `GET /api/admin/me` không token → 401; token owner → `role: 'owner'`; token reader → `role: 'reader'`, `reader_id: 'meo'`.
  - **Test bắt buộc 1 (trọn luồng):** tạo 3 Reader đang hiện và gói `pkg-flow` có 3 offering → `/ve-chung-toi` có đúng 3 nút "Đặt lịch", `/dich-vu/pkg-flow` đúng 3 nút; owner `PUT /api/admin/site-settings` link mới → mọi nút trên hai trang có `href` mới; reader gọi cùng API → 403, HTML không đổi.
  - **Test bắt buộc 2:** `/` và `/quy-trinh` → nút đặt lịch `href="/ve-chung-toi#reader"` (đếm đúng số nút), không chứa link form.
  - **Test bắt buộc 3 (`blessing.test.ts`):** `/api/blessing/today?seed=s1` hai lần cùng ngày → cùng `id`; tắt mọi thông điệp trừ một → luôn ra id đó.
  - **Test bắt buộc 4 (trọn luồng):** `POST /api/admin/topics` "Tình cảm" → 400; chèn thẳng D1 chủ đề "Hẹn hò XYZ" → `/`, `/dich-vu`, `/dich-vu/pkg-flow` không chứa chuỗi "Hẹn hò XYZ", không mục nào trong danh sách chủ đề khớp `isRomanceTopic`; câu ranh giới mặc định vẫn có. Không tìm "hẹn hò"/"tình cảm" trên cả trang (câu ranh giới chứa các chữ này).
  - **UF-08:** reader `PUT` hồ sơ `meo` → `audit_log` có dòng mới; `/ve-chung-toi` hiện mô tả mới ngay. (Việc gọi `purge` đã kiểm ở mức service, T2.5 và AC chung M4; purge thật kiểm ở T7.4.)
  - **UF-09 / CON-14:** owner tạo Reader thứ tư, gắn media, bật hiện, thêm vào offering của `pkg-flow` → Reader xuất hiện ở `/ve-chung-toi` (4 thẻ) và `/dich-vu/pkg-flow` (4 nút), không sửa code.
  - **Trang 500 quản trị (`admin-errors.test.ts`):** làm loader của `/admin/history` lỗi (vd. `DROP TABLE audit_log`) → status 500, trang chặn `kind=500` có mã request bằng `X-Request-Id`, không lộ stack.
  - **Trang 403 (`admin-errors.test.ts`, F28, F32):** `GET /admin` với `signAccess('la@example.com')` (JWT hợp lệ, email không có trong `admin_users`) → status 403, HTML trang chặn 403 có đúng `la@example.com` (đường middleware → `locals.gate` → `gate.astro`), có link `LOGOUT_HREF`; `GET /api/admin/me` với cùng token → 403 JSON `FORBIDDEN`, body không chứa email.
- **Acceptance criteria:** [ ] mọi test xanh trong `npm run test:flows` (đã có trong CI từ T1.1).
- **Yêu cầu:** CLAUDE.md bốn test bắt buộc; UF-01, UF-02, UF-06, UF-08, UF-09; CON-14; NFR-07; PG-24 (403, 500).

#### T6.2 · E2E trên khung hình điện thoại (chờ D-02)

- **Mục tiêu:** kiểm hành vi trên trình duyệt thật mà test Node không thấy: menu, `<details>`, audio, localStorage, island quản trị, 409 giữa hai tab.
- **Phụ thuộc:** M5, D-02.
- **File:** Tạo `playwright.config.ts`, `tests/e2e/fixtures/seed-e2e.sql`, `tests/e2e/fixtures/media/` (một JPEG nhỏ, một MP3 ngắn), `tests/e2e/public.spec.ts`, `tests/e2e/admin.spec.ts`. Sửa `package.json` (script `test:e2e`), `.github/workflows/ci.yml` (job E2E chạy sau test).
- **Môi trường:**
  - Project `mobile-chromium` (390×844) và `mobile-webkit`; `workers: 1`, không chạy song song toàn phần; test đổi dữ liệu dùng chữ duy nhất hoặc so số lượng tương đối (hoặc chỉ chạy ở chromium).
  - CI và local ghi `.dev.vars` (không commit) với `DEV_ADMIN_EMAIL=e2e-owner@example.test`, `MEDIA_BASE_URL=https://media.test`. `page.route('https://media.test/**')` trả file mẫu theo tiền tố (`images/` → JPEG, `audio/` → MP3).
  - `webServer.command`: xoá thư mục D1 local → `npm run db:migrate:local` → nạp `seed-e2e.sql` → `npm run dev`.
  - `seed-e2e.sql`: 3 Reader đang hiện đủ nội dung (media trỏ `https://media.test/...`), `tarot-basic` đang bật có mô tả và offering, nội dung hướng dẫn Kinh Dịch, ≥ 1 thông điệp đang bật, `booking_form_url`, dòng `admin_users` owner `e2e-owner@example.test`. Vai trò reader đã kiểm ở T5.17, T6.1.
- **Test cases:**
  - **UF-01:** Trang chủ → thẻ gói Tarot basic → trang gói → nút "Đặt lịch" của Mèo có `href` = link form, `target="_blank"` (không mở tab thật).
  - **UF-02:** Trang chủ → "Chọn Reader và đặt lịch" → cuộn tới `#reader`; bấm "Chi tiết" của Lan Uyên → mở; bấm lại → "Thu gọn".
  - `/huong-dan-trai-bai#kinh-dich` mở sẵn mục Kinh Dịch.
  - Audio (stub `play()`/`pause()` hoặc kiểm thuộc tính `paused`): bấm phát Mèo rồi phát Jane → chỉ Jane đang phát.
  - **UF-06:** `/thong-diep-vu-tru` hiện thông điệp; tải lại → cùng chữ; xoá localStorage, chặn localStorage bằng `addInitScript` → vẫn hiện thông điệp; thông điệp mới thêm trong ngày không thay thông điệp đã lưu.
  - Menu điện thoại: mở, Esc đóng, focus trở về nút menu.
  - **Reader sửa hồ sơ (UF-08, UF-09):** sửa mô tả ngắn của Mèo → Lưu → "Đã lưu" → mở `/ve-chung-toi` thấy mô tả mới.
  - **Review Focus 1:** mở hồ sơ Mèo ở hai tab, lưu tab 1, lưu tab 2 → tab 2 hiện thông báo 409, phần đã sửa ở ô chỉ đọc, Lưu tắt tới khi "Tải lại bản mới nhất" (tải lại trang, D-19).
  - Upload ảnh JPEG nhỏ ở PG-12 → thanh tiến độ → ảnh mới hiện, "Ảnh mới sẽ lên website khi bạn bấm Lưu".
  - Thêm 3 thông điệp bằng "Thêm nhiều thông điệp một lúc" → danh sách tăng 3.
  - Chủ đề "Hẹn hò" → không lưu được.
  - `/admin/catalog#cong-cu` mở đúng tab (T5.12).
  - Thư viện media: lọc Audio, "Xem thêm", xoá file không dùng → biến mất (T5.16).
  - Cài đặt chung: nhập `http://…` vào link form → câu lỗi riêng cho `http://`, "Mở thử" tắt (T5.17).
  - Island quản trị hydrate, console không có lỗi CSP (T5.7, F24): chạy trên bản build + `wrangler dev` nếu `npm run dev` không phát header production; không làm được thì giữ là mục kiểm tay của T6.3.
- **Acceptance criteria:** [ ] `npm run test:e2e` xanh ở local và CI; [ ] chạy dưới 5 phút.
- **Yêu cầu:** NFR-01, NFR-03 (một phần), F-G05, F-G06, F-U01, F-AD02, F-AD05, F-AD07, DS-137, UF-01, UF-02, UF-06, UF-08; system-architecture.md mục 10 (E2E).

#### T6.3 · Kiểm thử phi chức năng và trên thiết bị thật

- **Mục tiêu:** đo và ghi lại hiệu năng, ngân sách, khả năng tiếp cận, tương thích trình duyệt trong ứng dụng trước khi ra mắt.
- **Phụ thuộc:** M5; phần đo trên production thuộc T7.4.
- **File:** Tạo `scripts/check-budgets.mjs`, `tests/unit/check-budgets.test.ts`, `tests/unit/fixtures/budgets/` (HTML và asset mẫu), `docs/implementation/test-report.md`. Sửa `.github/workflows/ci.yml`. Dữ liệu cho bước đo dùng `tests/e2e/fixtures/seed-e2e.sql` của T6.2; nếu D-02 không được duyệt thì T6.3 tạo file này với đúng nội dung mô tả ở T6.2.
- **Interface:** `measureBudgets(pages: { page: string; html: string }[], clientDir: string): { page: string; jsGzip: number; cssGzip: number }[]` — đọc `<script src>` và `<link rel="stylesheet">` cùng origin trong HTML, lấy file từ `dist/client`, cộng `<script>`/`<style>` inline; mỗi file chỉ tính một lần mỗi trang; bỏ qua URL ngoài; gzip bằng `node:zlib`. `checkBudgets(rows, { js: 20480, css: 30720 }): string[]` (danh sách vi phạm).
- **Các bước:**
  1. Viết và nối `check-budgets` vào CI: sau `build`, migrate + nạp seed vào D1 local, chạy `wrangler dev` trên bản build, chờ `/api/health` = 200, tải HTML của 7 trang công khai (`/`, `/ve-chung-toi`, `/dich-vu`, `/dich-vu/tarot-basic`, `/quy-trinh`, `/huong-dan-trai-bai`, `/thong-diep-vu-tru`); trang nào khác 200 hoặc vượt ngân sách thì CI đỏ.
  2. Chạy kiểm tra tay theo bảng dưới, ghi kết quả vào `test-report.md` (thiết bị, phiên bản, đạt/không, ảnh chụp nếu lỗi).

  | Hạng mục | Cách kiểm | Đạt khi |
  |---|---|---|
  | NFR-03 | Mở 7 trang công khai và `/admin` trong trình duyệt của Zalo, Facebook, Messenger trên iOS và Android; iOS Safari; Android Chrome | Hiển thị đúng, audio phát được, thông điệp hiện, nút Đặt lịch mở Google Form |
  | NFR-04 (chỉ phần XN và phần trong system-architecture.md mục 9.6, design-system.md mục 4.2, DS-70, mục 13) | Bàn phím (Tab, Enter, Esc) qua mọi trang; VoiceOver hoặc TalkBack trên thẻ Reader, `<details>`, audio; kiểm độ tương phản các cặp màu mới phát sinh so với design-system.md mục 4.2 | Dùng được không cần chuột; tương phản chữ ≥ 4,5:1 |
  | NFR-01 | Mọi trang ở 360, 390, 430 px | Không cuộn ngang; vùng chạm ≥ 44 px |
  | NFR-02 (ĐX: chỉ biện pháp ở system-architecture.md mục 9.2 và ngân sách design-system.md mục 16.2), AR-02 | Lighthouse mobile trên bản `npm run build` + `wrangler dev`; đo lại trên production ở T7.4 | LCP Trang chủ chỉ ghi số đo (mục tiêu ĐX ≤ 2,5 s); CPU render Trang chủ dưới 10 ms |
  | CSP và island (F24, nếu T6.2 không tự động được) | `npm run build` + `wrangler dev`, mở `/admin` | Island quản trị hydrate, console không có lỗi CSP |
- **Test cases:** `checkBudgets` với trang JS 21.000 byte → trả một vi phạm nêu tên trang; dưới ngưỡng → mảng rỗng. `measureBudgets` với HTML mẫu có script ngoài cùng origin, script inline, một file được tham chiếu hai lần và một URL ngoài → cộng đúng, không tính trùng, bỏ URL ngoài.
- **Acceptance criteria:** [ ] CI chặn khi vượt ngân sách hoặc trang không trả 200; [ ] `test-report.md` có đủ các dòng của bảng trên; lỗi tìm được ghi thành task sửa trước T7.5.
- **Yêu cầu:** NFR-01, NFR-03, NFR-02 và NFR-04 (theo ghi chú ở mục 7.1), AR-02, design-system.md mục 13, 16.2, TR-06 (trình duyệt trong ứng dụng).

#### T6.4 · Nâng Astro 7 (D-21)

- **Mục tiêu:** ra mắt trên phiên bản Astro còn nhận bản vá bảo mật. Đóng các advisory của `npm audit --omit=dev` thuộc `astro`, `sharp`, `esbuild` mà không đổi hành vi của website.
- **Nguồn:** người bảo trì kỹ thuật chọn "Nâng lên Astro 7" ngày 08/12/2026 (câu hỏi của controller trước T7.2). Đây là quyết định D-21 mới.
- **Phụ thuộc:** M6 (bộ test đầy đủ làm lưới an toàn: unit, workers, flows, e2e, check:budgets).
- **Phạm vi:**
  - Nâng `astro` lên `^7.4.14` (hoặc bản 7.x mới nhất), `@astrojs/cloudflare` lên `^14.4.10`, và nâng `@astrojs/preact`, `@astrojs/check` lên bản tương thích Astro 7 theo peer dependency.
  - Không thêm dependency mới.
  - Không đổi `wrangler` hay `@cloudflare/vitest-plugin`, trừ khi peer dependency bắt buộc. Nếu bắt buộc thì nêu rõ lý do.
  - Theo hướng dẫn nâng cấp chính thức của Astro 7 và changelog của `@astrojs/cloudflare` 14. Sửa mọi breaking change ảnh hưởng tới code, như API Container, cấu hình adapter, `imageService`, cách đọc env và `cloudflare:workers`, `Astro.locals`, middleware, CSP/hash script, `checkOrigin`, i18n routing, island hydration.
  - Giữ nguyên hành vi:
    - mọi route và status;
    - header bảo mật và CSP (`script-src` vẫn là `'self'` cộng hash, không có `'unsafe-inline'`);
    - mã request được giữ qua trang lỗi;
    - biên lỗi quản trị (T5.18);
    - cache HTML công khai;
    - ngân sách JS/CSS.
- **File:** `package.json`, `package-lock.json`, `astro.config.*`, và các file `src/` hoặc `tests/` mà breaking change buộc phải sửa.
- **Tài liệu, cập nhật cùng lần thay đổi theo CLAUDE.md "Cập nhật tài liệu":**
  - CLAUDE.md: dòng Stack đổi "Astro 6" thành "Astro 7", ghi phiên bản `@astrojs/cloudflare` nếu có nêu.
  - `docs/architecture/system-architecture.md` mục 3.1.
  - `docs/architecture/technical-decisions.md`: TD có nói về Astro/phiên bản. Thêm một dòng hệ quả ghi D-21.
  - `docs/implementation/implementation-plan.md`:
    - thêm dòng D-21 vào bảng mục 3, nguồn "theo quyết định của người bảo trì kỹ thuật, 08/12/2026", lý do là các advisory;
    - thêm T6.4 vào M6;
    - sửa dòng Tech Stack.
  - Không sửa yêu cầu nghiệp vụ.
- **Test cases:**
  - Toàn bộ test hiện có xanh, không làm yếu test nào: `npm run cf-typegen && npm test && npm run check && npm run lint && npm run format:check && npm run build && npm run test:flows && npm run test:e2e -- --project=mobile-chromium && npm run check:budgets`.
  - `npm audit --omit=dev` không còn advisory nào thuộc `astro`, `sharp`, `esbuild`. Nếu còn advisory nào chưa có bản vá thì liệt kê kèm lý do.
  - Ghi vào báo cáo kích thước JS/CSS (gzip) của 7 trang trước và sau khi nâng.
- **Acceptance criteria:**
  - [ ] Mọi bước kiểm tra trên đều xanh.
  - [ ] Không còn advisory của Astro trong `npm audit --omit=dev`.
  - [ ] Tài liệu đã cập nhật.
  - [ ] Không có thay đổi hành vi ngoài ý muốn.
- **Yêu cầu:** CLAUDE.md "Kiến trúc" (Stack); system-architecture.md 3.1; D-21.

### M7 · Triển khai và vận hành

#### T7.1a · Tài nguyên Cloudflare và deploy đầu trước khi có tên miền

- **Mục tiêu:** Worker production chạy ở `*.workers.dev` với D1, R2 thật; Access bảo vệ toàn bộ hostname; media đọc được qua URL `r2.dev` tạm.
- **Phụ thuộc:** M2; **Q-M23** (tài khoản Cloudflare đứng tên ai) phải chốt trước.
- **File:** Sửa `wrangler.jsonc` (`database_id` thật, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `MEDIA_BASE_URL` là URL `r2.dev` tạm). Tạo `docs/operations/runbook.md` (mục "Dựng môi trường").
- **Các bước:**
  1. Trên tài khoản giữ lâu dài: tạo D1 `tmt-content` (location hint `apac`), R2 `tmt-media`, `tmt-backups`; bật Workers Observability.
  2. Bật truy cập công khai `r2.dev` cho bucket `tmt-media`; lấy URL làm `MEDIA_BASE_URL` tạm.
  3. Đặt một lần lifecycle rule cho `tmt-backups`: xoá object tiền tố `d1/` sau 26 tuần (~182 ngày). Kiểm cú pháp lệnh bằng `wrangler r2 bucket lifecycle --help`; kiểm kết quả bằng `wrangler r2 bucket lifecycle list tmt-backups`.
  4. Tạo ứng dụng Access cho hostname `workers.dev` của Worker, chính sách chỉ các email được cấp, OTP qua email, phiên 30 ngày (GĐ). Ghi `ACCESS_TEAM_DOMAIN` đúng dạng `https://<team>.cloudflareaccess.com` (có `https://`, không path, không `/` cuối) và `ACCESS_AUD` vào `wrangler.jsonc`.
  5. `wrangler d1 migrations apply DB --remote`; deploy tay lần đầu.
- **Test cases (kiểm tay):** mở `https://<worker>.workers.dev/` khi chưa đăng nhập → trang đăng nhập Access (khách truy cập không thấy site); một ảnh tải lên R2 bằng tay đọc được qua `MEDIA_BASE_URL`; `curl /api/admin/me` không cookie → bị Access chặn.
- **Acceptance criteria:** [ ] các bước trên ghi trong runbook đủ để làm lại; [ ] không token nào nằm trong repo; [ ] test đọc vars đã commit của T1.2 vẫn xanh sau khi điền giá trị thật; [ ] lifecycle rule hiện trong `lifecycle list`.
- **Yêu cầu:** system-architecture.md mục 3, 8; TD-01, TD-11, TD-23, AR-08; NFR-08, NFR-09, NFR-11, CON-05.

#### T7.1b · Cấp quyền đầu tiên và kiểm tra trang quản trị trên production

- **Mục tiêu:** chủ dự án và Reader đăng nhập được trang quản trị trên `workers.dev` để bắt đầu nhập nội dung.
- **Phụ thuộc:** T7.1a, T3.4, T3.5, T5.7.
- **File:** Sửa `docs/operations/runbook.md` (mục "Cấp quyền đầu tiên").
- **Các bước:** deploy bản có trang quản trị → cấp quyền owner đầu tiên bằng `npm run admin-user -- add … --remote` → thêm email vào chính sách Access → kiểm tra.
- **Test cases (kiểm tay):** đăng nhập email được cấp → vào `/admin`; email có trong Access nhưng không có trong `admin_users` → trang 403 có email; `/api/admin/me` sau khi đăng nhập → đúng vai trò.
- **Acceptance criteria:** [ ] các kiểm tra trên đạt và ghi trong runbook.
- **Yêu cầu:** F-AD01, NFR-09, system-architecture.md mục 5.2, 8; UF-09.

#### T7.2 · Triển khai tự động (CD)

- **Mục tiêu:** push vào `main` thì kiểm tra, áp migration, deploy, smoke test; hỏng thì quay lui được.
- **Phụ thuộc:** T7.1a, T1.1, T4.1 (`/api/health`). (Không cần T5.4: trang tạm ở `/` trả 200.)
- **File:** Tạo `scripts/smoke.sh`. Sửa `.github/workflows/ci.yml` (job `deploy` chỉ cho `main`), `docs/operations/runbook.md` (mục "Deploy và quay lui").
- **Interface:** `scripts/smoke.sh <base-url>` — `GET /` và `GET /api/health`; gửi `CF-Access-Client-Id`, `CF-Access-Client-Secret` khi có biến môi trường (service token Access trong GitHub Secrets); thoát mã khác 0 nếu một route không trả 200.
- **Các bước:** job `deploy` cần job kiểm tra xanh → `wrangler d1 migrations apply DB --remote` → `wrangler deploy` → `scripts/smoke.sh <url production>`. Token Cloudflare quyền tối thiểu (Workers, D1, R2) trong GitHub Secrets.
- **Test cases (kiểm tay):** chạy `scripts/smoke.sh` ở local với URL hoặc đường dẫn sai → mã thoát khác 0; với URL `workers.dev` (kèm service token) → 0; một commit nhỏ vào `main` → deploy xanh; `wrangler rollback` về bản trước chạy được.
- **Acceptance criteria:** [ ] migration luôn chạy trước deploy; [ ] smoke test kiểm cả `/` và `/api/health`; [ ] runbook có lệnh quay lui code và Time Travel.
- **Yêu cầu:** TD-22, system-architecture.md mục 8, NFR-11.

#### T7.3 · Sao lưu hằng tuần và quy trình khôi phục

- **Mục tiêu:** có bản xuất D1 hằng tuần trong `tmt-backups` (giữ 26 tuần nhờ lifecycle rule đặt ở T7.1a) và quy trình khôi phục đã thử.
- **Phụ thuộc:** T7.1a.
- **File:** Tạo `.github/workflows/backup.yml`. Sửa `docs/operations/runbook.md` (mục "Sao lưu và khôi phục").
- **Các bước:** workflow lịch hằng tuần: `wrangler d1 export tmt-content --remote --output backup-<ngày>.sql` → `wrangler r2 object put tmt-backups/d1/backup-<ngày>.sql --file backup-<ngày>.sql --remote` (thiếu `--remote` sẽ ghi vào Miniflare local). Workflow không đặt lifecycle rule. Viết quy trình: Time Travel (`wrangler d1 time-travel restore`), khôi phục từ file SQL vào database mới, khôi phục một bản ghi từ `audit_log`.
- **Test cases (kiểm tay):** chạy workflow bằng `workflow_dispatch` → có file trong bucket thật (`wrangler r2 object get … --remote` hoặc dashboard); nhập file đó vào một D1 thử → số dòng các bảng khớp; Time Travel về 5 phút trước trên D1 thử chạy được.
- **Acceptance criteria:** [ ] một lần khôi phục thử thành công, ghi thời gian thực hiện (RTO mục tiêu ≤ 1 giờ).
- **Yêu cầu:** TD-23, NFR-11, system-architecture.md mục 9.5, AR-07.

#### T7.4 · Chuyển sang tên miền riêng và bật cache

- **Mục tiêu:** website công khai chạy trên tên miền riêng, cache HTML ở edge, Access chỉ bảo vệ `/admin*` và `/api/admin/*`, `workers.dev` tắt.
- **Phụ thuộc:** T7.1b, T7.2; tên miền đã trỏ nameserver về Cloudflare (Q-M23).
- **File:** Sửa `wrangler.jsonc` (route tên miền, `MEDIA_BASE_URL = https://media.<tên-miền>`, `ACCESS_AUD` mới, `workers_dev: false`, tắt preview URL). Sửa `docs/operations/runbook.md` (mục "Chuyển tên miền").
- **Các bước:** theo system-architecture.md mục 8 ("Nhập nội dung trước khi có tên miền", bước 1–4); bật Workers Cache; kiểm tra giới hạn hiện hành của Workers Cache (AR-03), nếu không phù hợp thì dùng phương án dự phòng của TD-15 và báo lại trước khi làm.
- **Test cases (kiểm tay):**
  - `curl -I https://<tên-miền>/` hai lần → lần hai phục vụ từ cache; sửa mô tả một Reader trong admin → tải lại `/ve-chung-toi` thấy ngay (purge theo tag).
  - `https://<tên-miền>/admin` → trang đăng nhập Access; `https://<worker>.workers.dev/` → không truy cập được.
  - Ảnh, audio tải từ `media.<tên-miền>` với `Cache-Control: immutable`; audio tua được (Range).
  - Đo lại LCP Trang chủ, CPU (T6.3).
- **Acceptance criteria:** [ ] các kiểm tra trên đạt; [ ] dữ liệu Reader đã nhập trước đó còn nguyên (cùng database, bucket); [ ] test vars đã commit của T1.2 vẫn xanh.
- **Yêu cầu:** TD-13, TD-15, AR-03, AR-08, NFR-02 (chỉ ghi số đo), NFR-07, system-architecture.md mục 8, 9.1.

#### T7.5 · Tài liệu vận hành, hướng dẫn sử dụng và kiểm tra trước ra mắt

- **Mục tiêu:** người bảo trì và Reader tự vận hành được; ra mắt khi đủ điều kiện.
- **Phụ thuộc:** T7.3 (đã có bản sao lưu tuần đầu), T7.4, T6.3; nội dung thật (Q-M06, TR-15).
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
| **Test bắt buộc 4** (không có chủ đề tình cảm) | T2.2, T2.3, T4.3, T4.8, T5.12, T6.1 (T5.3 chỉ kiểm câu ranh giới, không kiểm lọc chủ đề) |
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
| F-AD01, NFR-09 | T3.1–T3.5, T5.7, T7.1a, T7.1b |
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
| UF-09, CON-14 | T3.4, T4.9, T5.10, T6.1, T7.1b, T7.5 |
| NFR-02 (ĐX: chỉ biện pháp ở system-architecture.md mục 9.2 và ngân sách design-system.md mục 16.2; LCP chỉ ghi số đo) | T5.1, T6.3, T7.4 |
| NFR-03, TR-06 | T5.5, T6.3 |
| NFR-04 (ĐX · màu chữ XN: chỉ phần ở system-architecture.md mục 9.6, design-system.md mục 4.2, DS-70, mục 13; alt riêng là F-AD14, mục 7.2) | T5.1, T6.3 |
| NFR-05 | T2.2, T5.18 |
| NFR-07 | T2.5, T6.1, T7.4 |
| NFR-08, CON-05, CON-16 | T7.1a, T7.5 |
| NFR-11 | T7.1a (lifecycle sao lưu), T7.2, T7.3, T7.5 |
| SEO/meta theo page-specifications.md mục 3 và dòng SEO của từng PG (GĐ; trùng phần tiêu đề, mô tả của NFR-12, ĐX) | T5.6 |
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
| AR-08 | T7.1a, T7.4 |
| AR-09, NFR-13, F-AD08 (chừa chỗ) | T4.6 (trần 20 MB đọc từ `LIMITS`) |
| TD-01 đến TD-26 | T1.1 (TD-03–05, 21, 22, 25), T1.2 (TD-17), T1.4 (TD-06), T2.1 (TD-07–09), T2.5 (TD-15, 24), T2.8 (TD-10, 26), T3.1–T3.3 (TD-11, 12), T4.1 (TD-16), T4.6 (TD-13, 14), T4.x (TD-18, 19), T7.1a–T7.4 (TD-01, 22, 23); TD-02, TD-20 là nguyên tắc chung |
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

- **Độ phủ:** mọi mã F-, BR-, VAL-, EX-, UF-, NFR-, CON-, INT- trong `docs/requirements/` có mặt ở 7.1 hoặc 7.2; bốn test bắt buộc của CLAUDE.md có test ở task sở hữu code và ở T6.1. NFR-02, NFR-04 là ĐX: 7.1 ghi rõ chỉ phần nào được làm.
- **Nhất quán tên:** định nghĩa một lần và dùng đúng tên ở task sau: `AppConfig`, `BlessingMode` (T1.2); `Locale`, `ERROR_CODES`, `FIELD_ERROR_CODES` (T1.3); `ENTITY_TYPES` và các enum (T2.1); `LIMITS`, `suggestSlug`, `READER_LIST_HREF` (T2.2); `ApiError`, `errorResponse(err, requestId)`, `FieldError`, `Usage`, `ApiErrorBody`, `Paged`, `AdminUser` (T2.4); `AdminContext`, `AuditActor`, `createAdminContext`, `commitWrite` (có `guard`), `assertFresh`, `purgeSiteHtml`, fixture `testCfg`, `db()` (T2.5); `requestIdFrom`, `CspProbe` tạm (T2.6, T5.7 xoá); `SiteSettings`, `SiteLinks`, `siteSettingsQuery`, `toSiteSettings`, `getSiteSettings`, fixture `setSettings` (T2.7); `renderMarkdown`, `videoEmbedHtml` (T2.8); `AuthError`, `adminGate`, `addAdminUser` (T3.2); `can`, `assertCan`, `handleMe` (T3.3); `AccessGate` (T3.5); `parseTopicCounts`, `parseSteps` (T4.4); `lastSaved`, `LastSaved`, `AuditPage`, `listAuditActors`, `auditEntityLabel` (T4.5); `MediaRecord`, `MediaRef`, `mediaUsageHref`, `mediaUsagesStatement`, `toMediaUsages` (T4.6); `LineageRecord`, `ToolRecord`, `CategoryRecord`, `CatalogAdminView` (T4.7); `TopicRecord` (T4.8); `readerMissingFields`, `ReaderRecord`, `ReaderEditView` (T4.9); `PackageRecord`, `PackageEditView` (T4.10); `DrawGuideRecord`, `GuideEditView`, `SiteContentRecord`, `SiteContentEditView` (T4.12); `SiteSettingsRecord` (T4.13); `BlessingAdminItem`, `BlessingAdminPage` (T4.14); `showSnackbar`, `toLastSavedView` (T5.7); `adminFetch`, `ApiResult`, `moveItem`, `urlFieldState`, `LoadMore`, `SegmentedFilter`, `AdminEmptyState` (`src/components/admin/AdminEmptyState.tsx`), `Skeleton` (T5.8); `uploadRejectMessage`, `uploadNotice` (T5.9). `EmptyState` không kèm tiền tố luôn là component công khai `src/components/public/EmptyState.astro` (T5.1). Tên của KH1 (`pickBlessing`, `loadPackagePage`, `ReaderView`…) giữ nguyên trừ các chỗ đổi ở dưới.
- **Khác với KH1:** schema có thêm `admin_users`, `audit_log` (T2.1); `display_name` ≤ 80 (D-03); AudioPlayer nâng cấp dần, `kind` bắt buộc (D-06); `PackageCardView`, `PackagePageView`, `GuideView` thêm trường (T4.3, T4.4); loader `loadPackagesIndex`, `loadPackagePage`, `toCategoryViews`, `loadHomePage`, `loadGuidesPage` nhận thêm `cfg` (T4.3, T4.4); i18n và token tách ra M1 (T1.3, T1.4), T5.1 không tạo lại; `errorResponse(err, requestId)` (T2.4); `handleBlessingToday` nhận `now: () => Date` và `requestId`, fixture `addBlessings(items: { text; isActive? }[])` (T4.1); fixture `tests/workers/fixtures.ts` tạo ở T2.5; tên cài đặt chung `siteSettingsQuery`, `toSiteSettings` (T2.7); `isRomanceTopic` so khớp chuỗi con (T2.2); video không render iframe phía server (T2.8); `SiteHeader` 5 mục (T5.1); thứ tự khối `/quy-trinh` theo PG-05 (T5.4); dữ liệu khởi tạo ở migration `0001` (D-13). T0.1 ghi các điểm này vào KH1.
- **Hạ tầng test:** ba project Vitest: `unit` (Node), `workers` (workerd + D1/R2, gọi hàm và handler trực tiếp), `flows` (Worker đã build, gọi qua `SELF`; dựng ở T1.1). Test cần đi qua middleware hoặc route thật nằm ở `flows`.
- **Rủi ro thực hiện:** API Container của Astro 6, cách lấy `ExecutionContext`/`ctx.cache.purge` qua adapter, việc chạy Worker đã build trong pool test (T1.1) và JWKS giả trong flows (T6.1) có thể khác mô tả; gặp khác biệt thì dừng và báo, không đổi cách test (KH1 Task 1 Step 4). Workers Cache là sản phẩm mới (AR-03): T7.4 kiểm lại trước khi bật. CSP và island (T2.6): nếu cả hai cách phát CSP đều chặn hydrate thì dừng và báo.
- **Việc cần báo người bảo trì:** `nav.ts`, `video.ts` là JS trình duyệt ngoài danh sách ở component-library.md mục 9 (T5.1).

## 9. Lịch sử thay đổi

### 9.1. v1.1: rà soát trước triển khai (F1–F80)

v1.1 (02/12/2026) sửa theo rà soát trước triển khai. Mỗi dòng là một phát hiện (F) và cách đã áp dụng vào kế hoạch.

| Phát hiện | Phán quyết (một dòng) | Task, mục đã sửa |
|---|---|---|
| F1 | T0.1 phủ thêm page-spec 5.3 #1 (D-11), CMP-38/39/44/48, api-spec 6.6 (ánh xạ slug); dòng Trạng thái cập nhật | Mục 3 (D-04, D-11), T0.1, dòng Trạng thái |
| F2 | D-13: dữ liệu khởi tạo là migration `0001`, `seed/` chỉ có script cấp quyền | Mục 3 (D-13), mục 5, T0.1, T2.3, T3.4 |
| F3 | D-14: ghi `@cloudflare/vitest-plugin`, `zod@^4` trực tiếp, `@playwright/test`, công cụ phát triển; grep AC | Tech Stack, mục 2, mục 3 (D-14), T0.1, T1.1 |
| F4 | D-15: thông báo lỗi API ở `errors.vi.json` | Mục 2, mục 3 (D-15), mục 5, T0.1, T1.3, T2.4, T4.7 |
| F5 | Island được import `src/shared/`, `src/i18n/`, `src/components/admin/**`, npm trình duyệt; cấm `src/server/`, `src/config/`, `cloudflare:workers` | Mục 2, T0.1, T1.3, T5.8 |
| F6 | `Counter.tsx`, ca smoke Preact, `jsx` Preact, `integrations: [preact()]`, renderer Preact trong `render.ts` | T1.1, mục 5 |
| F7 | Hàm gate thuần cho T3.2/T3.3; project `flows` (Worker đã build qua `SELF`) dựng ở T1.1 | T1.1, T3.2, T3.3, T3.5, T5.6, T6.1, mục 1, mục 5, mục 8 |
| F8 | T2.6 tạo `env.d.ts` và `requestIdFrom`; `locals.requestId` dùng cho header, log, `errorResponse` | Mục 2, T2.6, T3.2, T3.5, T4.1, mục 5 |
| F9 | AC env, test vars đã commit, kiểm `ACCESS_TEAM_DOMAIN` là origin, `mediaUrl(Pick)`, `BlessingMode` ở `config.ts` | T0.1, T1.2, T3.1, T4.1, T7.1a, T7.4 |
| F10 | T1.3 tạo `api-types.ts` với `ERROR_CODES`, `FIELD_ERROR_CODES`; T2.4 bổ sung | T1.3, T2.4, mục 5 |
| F11 | Khoá `reader.thumbnailAlt`; T5.1 không tạo lại file của T1.3/T1.4 | T0.1, T1.3, T1.4, T5.1 |
| F12 | `Locale` khai báo một lần ở `src/i18n/routes.ts`; `READER_LIST_HREF` từ `localizedPath`; `GUIDE_ADMIN_SLUGS` đảo từ `GUIDE_ANCHORS`; thêm "Sửa routes.ts" | T0.1, T1.3, T2.2, T3.5, T4.12, T5.13, mục 5 |
| F13 | DS-16 chuyển sang T5.1; T1.4 ghi dung lượng font; test token cụ thể | T1.4, T5.1 |
| F14 | Enum dùng chung ở `enums.ts`; wire type snake_case ở `api-types.ts`; `AdminUser` chuyển sang `api-types.ts` | Mục 2, mục 5, T2.1, T2.4, T3.2, T4.5, T4.6, T4.9, T4.13, T5.10 |
| F15 | Quy tắc `suggestSlug` (cắt 64 rồi bỏ `-` cuối); Sửa `enums.ts`, `schema.ts` | T2.2, T0.1 |
| F16 | `isRomanceTopic` so khớp chuỗi con; bỏ ca ranh giới từ của KH1 | T0.1, T2.2 |
| F17 | Parser chịu được dữ liệu nguyên văn (`parseTopicCounts` mở rộng, `parseSteps`); test trên dữ liệu khởi tạo thật | Mục 3 (D-07), T0.1, T2.3, T4.4, T5.4 |
| F18 | `parsePaging(new URL(...))`; `readJson` dùng `LIMITS.jsonBodyBytes`; thêm T2.2 vào phụ thuộc | T2.4 |
| F19 | `errorResponse(err, requestId)` thắng KH1; `handleBlessingToday` nhận `requestId` | T0.1, T2.4, T4.1 |
| F20 | Thử lại xoá cache trong ngân sách ≤ 25 giây (`[5000, 15000]`), `warn` mỗi lần lỗi | T2.5, T0.1 |
| F21 | `AdminContext` có `cfg`, `user: AuditActor`; `createAdminContext` là chỗ duy nhất nối purge; khuôn route M4 | T2.5, M4 (đoạn mở đầu), T4.6, T4.9, mục 5, mục 8 |
| F22 | `commitWrite` có `guard` (0 dòng đổi → 409, không audit, không purge) | T2.5, T4.14, mục 5 |
| F23 | D-16: thêm `https://i.ytimg.com` vào `img-src` | Mục 3 (D-16), T0.1, T2.6, T2.8 |
| F24 | Bật CSP hash của Astro hoặc bỏ `script-src` khỏi header middleware; kiểm island hydrate | T2.6, T5.7, T6.2, T6.3, mục 8 |
| F25 | Tên repository của kế hoạch (`siteSettingsQuery`, `toSiteSettings`, `SiteLinks`); fixture `testCfg`, `db()`, `setSettings`; `updateSiteSettingsStatement` | T0.1, T2.7, T4.2, T4.13, mục 8 |
| F26 | `markdown.ts` là nguồn duy nhất của markup video (`videoEmbedHtml`, không iframe); bỏ `VideoEmbed.astro` | T0.1, T2.8, T5.1, mục 5 |
| F27 | Fixture `addAdminUser` dùng chung | T3.2, T6.1, mục 5 |
| F28 | `AuthError` mang email cho trang 403, không vào JSON | T3.2, T3.5 |
| F29 | Sửa `middleware.ts`; thứ tự xác thực → Origin → handler; test ở mức gate | T3.3 |
| F30 | Giữ `can()` theo api-spec 2.2; giao diện ẩn cài đặt chung theo `can(user,'update','site_settings')` | Mục 2, T3.3, T5.7, T5.17 |
| F31 | Test `link`/unlink của CLI; phụ thuộc "T2.1 (code); T3.3 (AC kiểm tay)" | T3.4 |
| F32 | Bỏ `_gate.ts`; `gate.astro` + `locals.gate`; `AccessGate.kind` gồm 404, `owner_only`; T3.5 tạo `admin.css` | T3.5, T5.7, T5.10, T5.17, T5.18, mục 5 |
| F33 | Fixture `addBlessings`; seed cố định `seed-0`…`seed-999`; T4.14 chuyển truy vấn đọc sang repository | T4.1, T4.14 |
| F34 | Test Reader thứ 4 dùng `addActiveReader` | T4.2 |
| F35 | Loader nhận `cfg`; `loadBasicPage` được liệt kê; T5.6 phụ thuộc T4.4 | T0.1, T4.3, T4.4, T5.3, T5.4, T5.6, mục 8 |
| F36 | `PackagePageView` thêm `energyConnectionHtml`; `summary` là chữ thường; dạng Reader của thẻ gói | T4.3, T5.3 |
| F37 | Bỏ ca `ban-do-sao-co-ban` phụ thuộc dữ liệu seed tắt | T4.3 |
| F38 | Thứ tự audit ổn định; `lastSaved` có tên hiển thị; `AuditRow` có nhãn và cờ tồn tại; `listAuditActors`; `toLastSavedView`; `auditEntityHref` | T0.1, T4.5, T4.9, T4.10, T4.12, T5.7, T5.18, mục 5 |
| F39 | Kiểm `width`, `height`, tên file trước khi ghi R2 | T4.6 |
| F40 | Tính nơi dùng media theo tập (≤ 10 câu lệnh mỗi request) | Mục 3 (D-08), T0.1, T4.6 |
| F41 | `uploaded_by` trong `MediaRecord`; `mediaUsageHref` thuần | Mục 3 (D-08), T0.1, T4.6, T5.16 |
| F42 | D-17: body 409 `IN_USE` có `usages`; kiểu `Usage` dùng chung | Mục 3 (D-17), T0.1, T2.4, T4.6, T4.7, T5.8, T5.12, T5.16 |
| F43 | T4.9–T4.12 phụ thuộc loader M4a và `lastSaved`; cạnh M4a → M4b | Mục 1.2, M4 (đoạn mở đầu), T4.9, T4.10, T4.11, T4.12 |
| F44 | `deck_photo_ids` thay `deck_photos`; ánh xạ `path`/`code` của trường thiếu | T4.9, T5.10 |
| F45 | Sắp thứ tự: chỉ số từ 0, một dòng audit mỗi id, không đổi `updated_at`, một lệnh UPDATE `json_each` | Mục 2, T0.1, T2.5, T4.11, M4 (AC chung) |
| F46 | Bỏ ý localStorage khỏi test workers của T4.14; trỏ tới T5.5, T6.2 | T4.14, T6.2 |
| F47 | `listBlessingsForAdmin` trả `total` (đã lọc), `allCount`, `activeCount` | T4.14, T5.15 |
| F48 | `db.batch` ngoài `write.ts` chỉ trong hàm chỉ đọc; loader quản trị không có SQL | Mục 2, T2.5, M4 (AC chung), mục 5 |
| F49 | Phạm vi CMP của T5.1; component công khai dùng chung có chủ; test `nav.ts`, `video.ts`; báo mục 9 | T5.1, mục 8 |
| F50 | AudioPlayer `kind` bắt buộc; test nhãn và `data-kind` truyền vào; sửa CMP-48, CMP-26 | Mục 3 (D-06), T0.1, T5.1 |
| F51 | D-18: `#reader-<id>` chỉ cuộn, không mở Chi tiết | Mục 3 (D-18), T0.1, T5.1, T5.2 |
| F52 | 5 mục điều hướng, wordmark về `/`, "Cách đăng ký"; thêm props `current`, `noindex`, `messengerUrl`, `variant` | T0.1, T5.1 |
| F53 | `PriceTag` thêm `maxQuestions`, `size` ở T5.3 (Sửa); mặc định `size` ghi vào CMP-30 | T0.1, T5.1, T5.3 |
| F54 | Test RuleNote và trạng thái 0 Reader (có/không Messenger) | T0.1, T5.2 |
| F55 | Test 404 chuyển sang flows (T5.6); bỏ test lọc tình cảm ở T5.3; `variant` `'compact' \| 'entry'`; test trạng thái trống | T5.3, T5.6 |
| F56 | Thứ tự khối `/quy-trinh` theo PG-05; CMP-45 không làm; `AskMessenger.astro`; test trạng thái | T0.1, T5.4 |
| F57 | Biến thể 404 của gói thuộc T5.6, test qua route thật | T5.3, T5.6 |
| F58 | `blessingLength` thuần; NextLinks của PG-07; đo gzip tay | T5.5 |
| F59 | Test `ErrorPage` riêng ở unit, route và meta ở flows; phụ thuộc; truy vết SEO không viện dẫn NFR-12 (ĐX) | T5.6, mục 7.1 |
| F60 | `showSnackbar` qua `CustomEvent`; `Snackbar` gắn một lần; `AdminNav` render server + island Menu | T5.7, mục 5 |
| F61 | `ApiResult` thêm `not_found`; 413/415 → `validation`; `ID_TAKEN` → lỗi trường `id`; `failed.reason` | T5.8 |
| F62 | D-19: "Tải lại bản mới nhất" = tắt chặn rời trang rồi `location.reload()`; action `hydrate` | Mục 3 (D-19), T0.1, T5.8, T6.2 |
| F63 | Bộ phần dùng chung đặt ở T5.7/T5.8 (`FormNotice.tsx`, `LoadMore`, `SegmentedFilter`, `EmptyState`, `Skeleton`, `moveItem`); `BlockList.astro`, `BoundaryNote.astro`; lớp `.list-*`, `.mf-*`; phụ thuộc | Mục 3 (D-10), T5.7–T5.16, T5.18, mục 5 |
| F64 | `UploadResult` có `cancelled`, `rejected`; `MediaRef` định nghĩa ở `api-types.ts` | T4.6, T5.9 |
| F65 | D-20: giữ chỗ slug `new`; `buildReaderPayload` thuần; `readers.ts` là loader mỏng | Mục 3 (D-20), T0.1, T2.2, T4.9, T4.10, T5.10 |
| F66 | `reorderInGroup` thuần; test render tĩnh `PackageForm` | T5.11 |
| F67 | Hành vi trình duyệt tách thành hàm thuần (`tabFromHash`, reducer media, `urlFieldState`, `bookingLinkChanged`); kiểm trình duyệt ở T6.2 | T5.8, T5.12, T5.16, T5.17, T6.2 |
| F68 | Theo DS-134: "Đang trống, website ẩn mục này"; T0.1 sửa câu chữ PG-17/PG-18, bản mẫu, CMP-87 | T0.1, T5.13 |
| F69 | Lọc và xem thêm thông điệp qua query string phía server, cộng dồn; `ListBlank` từ T5.8 | T5.15 |
| F70 | Test lỗi không dựa vào T5.10; `adminErrorBoundary` bọc `/admin*`; dữ liệu đọc trong frontmatter | T5.7, T5.18, T6.1, mục 5 |
| F71 | Flow tự tạo dữ liệu đang bật và đếm nút; test tình cảm bằng chuỗi riêng; thêm `blessing.test.ts`; bỏ "purge được gọi" | T5.3, T6.1, mục 7.1 |
| F72 | Helper Access cho flows (khoá RS256, JWKS giả, `signAccess`) | T6.1, mục 5 |
| F73 | Môi trường E2E: `.dev.vars`, media giả, reset D1, nội dung `seed-e2e.sql`, `workers: 1` | T6.2, T6.3 |
| F74 | Bỏ AC E2E khỏi T5.10, thay bằng kiểm tay trên điện thoại | T5.10, T6.2 |
| F75 | `measureBudgets(pages, clientDir)` đo từ HTML lấy qua `wrangler dev` | T6.3, mục 5 |
| F76 | Tách T7.1 thành T7.1a (tài nguyên, r2.dev, Access, lifecycle) và T7.1b (cấp quyền, kiểm admin) | Mục 1.2, mục 3, T7.1a, T7.1b, T7.2, T7.3, T7.4, mục 7.1 |
| F77 | `scripts/smoke.sh` kiểm `/` và `/api/health`; kiểm đỏ ở local; phụ thuộc T4.1 | T7.2, mục 1.2, mục 5 |
| F78 | `r2 object put --remote`; lifecycle đặt một lần ở T7.1a | T7.1a, T7.3 |
| F79 | T7.5 phụ thuộc T7.3; thêm `launch-checklist.md`, `test-report.md` vào mục 5 | T7.5, mục 5 |
| F80 | Ghi chú NFR-02, NFR-04 là ĐX, chỉ làm phần đã nêu | Mục 7.1, T6.3 |

### 9.2. v1.1: bổ sung sau kiểm tra (K1–K21)

Kiểm tra kế hoạch v1.1 (02/12/2026) tìm thêm các chỗ hở dưới đây; mã K mới, không trùng F. Cột "Liên quan" ghi phát hiện F hoặc task gốc. K3, K5, K15 cùng một vấn đề, sửa một lần.

| Mã | Liên quan | Cách sửa (một dòng) | Task, mục đã sửa |
|---|---|---|---|
| K1 | F24 | Kiểm tay CSP có trang để mở: `CspProbe.tsx` trong `src/components/admin/` (được Preact biên dịch) gắn `client:load` trên trang tạm `/csp-probe`; T5.7 xoá cả hai khi island quản trị thật nhận việc kiểm | T2.6, T5.7, mục 5 |
| K2 | F24 | Tách test CSP theo cách phát: (a) kiểm `script-src` trên header; (b) header không có `script-src`/`default-src` nhưng giữ `frame-ancestors`, `img-src`, `frame-src`, `media-src`; chính sách thực thi kiểm ở `tests/flows/csp.test.ts` (header hoặc meta của `/`) | T2.6, mục 5 |
| K3 | F14 | Một dạng duy nhất cho "lần lưu cuối": wire type `LastSaved` (snake_case) ở `api-types.ts` do T4.5 thêm; `lastSaved()` trả thẳng dạng này; `…EditView.last_saved` và `toLastSavedView` dùng chung | Mục 2, T4.5, T4.9, T4.10, T4.12, T5.7, T5.10, mục 5, mục 8 |
| K4 | F7 | T3.3 ghi "Sửa `tests/workers/authenticate.test.ts`" cho các ca `adminGate` về thứ tự xác thực → Origin | T3.3 |
| K5 | F38 | Như K3: `toLastSavedView(ls: LastSaved \| null)`; test T5.7 đổi đầu vào sang snake_case; thêm test T5.10 `getReaderForEdit` → `toLastSavedView` → `by` là tên hiển thị | T5.7, T5.10 |
| K6 | F45 | AC chung M4 ghi "(trừ `sort-order`, T4.11)" ở điều kiện `expected_updated_at`, khớp Global Constraints | M4 (AC chung), T4.11 |
| K7 | F40, F48 | Chọn phương án một truy vấn `UNION ALL` của D-08: `mediaUsagesStatement` chỉ dựng câu lệnh, `toMediaUsages` thuần; `listMedia` gộp vào batch đọc, `deleteMedia` chạy một truy vấn đơn, không `db.batch`; bỏ phương án ≤ 6 truy vấn `IN` | T2.5 (AC), M4 (AC chung), T4.6, mục 8 |
| K8 | F32 | Test status theo `kind` của `gate.astro` (Container API có `locals`, gồm 403 có email); T6.1 thêm ca 403 trọn đường middleware → trang bằng `signAccess` với email lạ | T3.5, T6.1 |
| K9 | F68 | T0.1 liệt kê đủ năm chỗ trong bản mẫu (`guides.html` dòng 160, 223; `guide-edit.html` dòng 200, 429, 605); grep thêm mẫu `là đang cập nhật` và grep "đang cập nhật" trên hai file bản mẫu | T0.1 |
| K10 | F61 | Lỗi 413/415 của server trong `UploadQueue`: `uploadRejectMessage` là một nguồn câu báo, `uploadNotice` cho `validation` có `UNSUPPORTED_FILE_TYPE`/`FILE_TOO_LARGE` hiện cùng câu với `rejected`, không snackbar; test `xhr` giả trả 415 và 413 | T5.9, mục 8 |
| K11 | F76 | Biểu đồ mục 1.2: thay cạnh `M4a → M7b1` bằng `M5b → M7b1` (nhãn T5.7), khớp phụ thuộc T7.1a, T3.4, T3.5, T5.7 của T7.1b | Mục 1.2 |
| K12 | T4.1 | Ghi rõ chỗ khác KH1 Task 15: `handleBlessingToday` nhận `now: () => Date`, `getTodayBlessing` giữ `now: Date`; fixture `addBlessings(items: { text; isActive? }[])` | T4.1, T0.1 (bước 3), mục 8 |
| K13 | T1.2 | `wrangler.flows.jsonc` có vars (Access giả, không `DEV_ADMIN_EMAIL`) từ T1.2, để flows của T2.6, T3.5, T5.6 chạy được trước T6.1; T6.1 chỉ kiểm, chỉnh; mục 5 ghi "T1.1 tạo; T1.2, T6.1 sửa" | T1.2, T2.6, T6.1, mục 5 |
| K14 | T5.7 | T5.7 phụ thuộc T4.9; `myProfile` đọc bằng `getReaderForEdit`; câu ở mục 1.2 nói rõ đường tới T7.1b đi qua M4b → T5.7 | T5.7, mục 1.2 |
| K15 | T4.9, T5.7, T5.10 | Như K3 (phương án 1: `toLastSavedView` nhận dạng wire `LastSaved`) | Như K3 |
| K16 | T4.7, T4.10, T4.12, T4.14 | Kiểu mà island nhận khai báo trong `api-types.ts` (Sửa) bởi task giới thiệu: `LineageRecord`, `ToolRecord`, `CategoryRecord`, `CatalogAdminView` (T4.7), `TopicRecord` (T4.8), `PackageRecord`, `PackageEditView` (T4.10), `DrawGuideRecord`, `GuideEditView`, `SiteContentRecord`, `SiteContentEditView` (T4.12), `BlessingAdminItem`, `BlessingAdminPage` (T4.14); island T5.10–T5.15 ghi rõ kiểu props | T4.7, T4.8, T4.10, T4.12, T4.14, T5.10–T5.15, mục 2, mục 5, mục 8 |
| K17 | Mục 3 | Nguồn của D-13 đến D-20 và đoạn dẫn mục 3 đổi "người bảo trì xác nhận sau" thành "người bảo trì kỹ thuật đã duyệt 02/12/2026", khớp T0.1 bước 1 | Mục 3 |
| K18 | T2.5 | T2.5 tạo `tests/workers/fixtures.ts` với `testCfg`, `db()` cho `write.test.ts`; T2.7 chỉ "Sửa" để thêm `setSettings` và phụ thuộc T2.5 | T2.5, T2.7, T0.1 (bước 3), mục 5, mục 8 |
| K19 | Mục 8, T5.1, T5.8 | Đổi tên component trống của quản trị thành `AdminEmptyState.tsx`; `EmptyState` không tiền tố luôn là `src/components/public/EmptyState.astro` | T5.8, T5.15, mục 5, mục 8 |
| K20 | T2.4, mục 2 | Mục 2 ghi ngoại lệ `AdminUser` (camelCase, kiểu dùng chung server và island, không phải JSON); `listAuditLog` trả `AuditPage` phía server (không `Paged`); `listBlessingsForAdmin` trả wire type `BlessingAdminPage` (`all_count`, `active_count`) | Mục 2, T4.5, T4.14, T5.15, mục 8 |
| K21 | T2.5, T4.11, T4.14 | Bỏ câu SQL khỏi kế hoạch, thay bằng mô tả hành vi (UPDATE một lệnh đọc mảng id bằng `json_each`; điều kiện đếm nằm trong câu lệnh; lệnh audit chỉ chèn khi lệnh trước đổi dòng); ràng buộc giữ ở test (< 50 câu lệnh, không đổi `updated_at`, không audit khi thua) | T2.5, T4.11, T4.14 |
