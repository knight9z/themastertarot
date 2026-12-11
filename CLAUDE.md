# CLAUDE.md

Hướng dẫn cho Claude Code (claude.ai/code) khi làm việc trong repository này.

## Tình trạng dự án

Đang triển khai. Đã chọn tech stack và kiến trúc (v1.0, đã duyệt 30/11/2026, xem mục "Kiến trúc" bên dưới). Đã xong thiết kế giao diện (v1.0, duyệt nội bộ 02/12/2026, chờ khách góp ý theo Q-M15). Đã có kế hoạch triển khai tại [docs/implementation/implementation-plan.md](docs/implementation/implementation-plan.md) (v1.1, người bảo trì kỹ thuật duyệt 02/12/2026; 20 quyết định D-01 đến D-20 ở mục 3 của kế hoạch đã ghi vào các tài liệu kiến trúc và thiết kế). Xem lệnh build/lint/test ở mục "Kiến trúc".

- **Đã làm:**
  - milestone M0 đến M6, gồm T6.4 (nâng Astro 7, D-21);
  - phần trong repo của T7.2 (deploy tự động), T7.3 (sao lưu, khôi phục) và T7.5 (tài liệu vận hành).
- **Tài liệu vận hành:**
  - sổ tay cho người bảo trì: [docs/operations/runbook.md](docs/operations/runbook.md);
  - hướng dẫn dùng trang quản trị cho Reader và chủ dự án: [docs/operations/admin-guide.md](docs/operations/admin-guide.md);
  - kiểm tra trước ra mắt: [docs/implementation/launch-checklist.md](docs/implementation/launch-checklist.md), mọi ô còn trống.
- **Đang chờ:**
  - T7.1a, T7.1b, T7.4 và các bước kiểm tay trên tài khoản thật của T7.2, T7.3: chờ tài khoản Cloudflare và tên miền (Q-M23);
  - nội dung thật (Q-M06, TR-15);
  - chủ dự án xác nhận ra mắt.

**Chỉ viết code ứng dụng theo kế hoạch triển khai đã được người dùng duyệt.**

Nguồn yêu cầu gốc (source of truth): brief của khách hàng tại [docs/website-spec.md](docs/website-spec.md). Bộ phân tích dựa trên brief nằm trong [docs/requirements/](docs/requirements/), bản v0.5 cập nhật ngày 30/11/2026 theo câu trả lời vòng 2 của khách hàng và kiến trúc đã duyệt. Các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng:

- [requirements-analysis.md](docs/requirements/requirements-analysis.md): bối cảnh, mục tiêu, phạm vi, ràng buộc, yêu cầu phi chức năng, tích hợp và API, phương án giải pháp (mục 6), rủi ro kỹ thuật, giả định, ma trận truy vết brief
- [user-roles.md](docs/requirements/user-roles.md): nhóm người dùng, người có tên trong brief, phân quyền
- [feature-list.md](docs/requirements/feature-list.md): tính năng theo từng trang, đề xuất ngoài brief (mục 11)
- [user-flows.md](docs/requirements/user-flows.md): luồng người dùng, quy tắc nghiệp vụ, trường hợp ngoại lệ
- [data-model.md](docs/requirements/data-model.md): mô hình dữ liệu và quy tắc validation
- [open-questions.md](docs/requirements/open-questions.md): câu hỏi còn mở

Thiết kế kỹ thuật nằm trong [docs/architecture/](docs/architecture/) (v1.0, đã duyệt 30/11/2026):

- [system-architecture.md](docs/architecture/system-architecture.md): thành phần, module, cấu trúc thư mục, các luồng chính, bảo mật, hiệu năng, sao lưu, kiểm thử, rủi ro kiến trúc
- [database-design.md](docs/architecture/database-design.md): ERD, bảng, khoá, index, ràng buộc
- [api-specification.md](docs/architecture/api-specification.md): định tuyến trang, API công khai, API quản trị, mã lỗi
- [technical-decisions.md](docs/architecture/technical-decisions.md): các quyết định kỹ thuật, lý do và phương án thay thế

Thiết kế giao diện nằm trong [docs/design/](docs/design/) (v1.0, duyệt nội bộ 02/12/2026, chờ khách góp ý Q-M15). Quyết định thiết kế đã duyệt mang nhãn "GĐ · đã duyệt nội bộ 02/12/2026", chưa phải XN:

- [design-summary.md](docs/design/design-summary.md): bản tóm tắt cho khách
- [design-system.md](docs/design/design-system.md): màu, font, khoảng cách, nguyên tắc giao diện, quyết định thiết kế (mục 17)
- [component-library.md](docs/design/component-library.md): component của trang công khai và trang quản trị
- [page-specifications.md](docs/design/page-specifications.md): đặc tả từng trang, trạng thái, nguồn dữ liệu
- [prototype/](docs/design/prototype/): bản mẫu HTML của các trang

Mỗi mục trong các tài liệu trên có mã (BO-, CON-, NFR-, INT-, TR-, A-, F-, UF-, BR-, EX-, VAL-, Q-; tài liệu kiến trúc dùng thêm TD- cho quyết định kỹ thuật và AR- cho rủi ro kiến trúc; tài liệu thiết kế dùng DS-, CMP-, PG-; kế hoạch triển khai dùng `T<milestone>.<số>` cho task, D-<số> cho quyết định cần chốt, F<số> và K<số> (không có dấu gạch ngang, khác mã yêu cầu F- của brief) cho điểm sửa của rà soát). Giữ nguyên các mã này vì các tài liệu tham chiếu chéo lẫn nhau. Mục mới thì cấp mã mới, không tái sử dụng mã đã có.

Mỗi mục cũng mang một nhãn: **XN** (có trong brief hoặc khách hàng đã chốt), **GĐ** (giả định, chờ xác nhận), **ĐX** (đề xuất ngoài brief, không triển khai khi chưa được duyệt). Khi khách hàng duyệt một mục ĐX hoặc xác nhận một mục GĐ, đổi nhãn thành XN. Quyết định của người bảo trì kỹ thuật làm thay đổi điều kiện khách đã chấp nhận (vd. phương án F, F-AD10) ghi nguồn "theo quyết định của người bảo trì kỹ thuật"; khi khách xác nhận thì đổi nhãn thành XN.

Có thêm ba dấu đặt cạnh nhãn: **Khách tự làm** (yêu cầu vẫn đúng nhưng khách tự thực hiện ngoài website, không thuộc phạm vi xây dựng), **Bỏ** (khách quyết không làm hoặc không còn áp dụng) và **Chưa làm** (yêu cầu vẫn đúng nhưng không làm ở lần xây dựng này, khách sẽ quyết sau). Mục mang các dấu này vẫn giữ mã để truy vết; không xoá.

## Kiến trúc

Chi tiết và lý do: [docs/architecture/](docs/architecture/).

- **Stack:**
  - Ứng dụng: Astro 7 (render phía server) với adapter `@astrojs/cloudflare` 14, TypeScript `strict` (D-21).
  - Runtime: Cloudflare Workers (workerd, cờ `nodejs_compat`). Đây **không phải Node.js**: trước khi thêm thư viện phải kiểm tra thư viện chạy được trên Workers (không `fs`, không module native). Node.js chỉ dùng cho công cụ build và test.
  - Dữ liệu: D1 (nội dung), R2 (ảnh, audio).
  - Đăng nhập và cache: Cloudflare Access (đăng nhập trang quản trị bằng email và mã OTP), Workers Cache (cache HTML công khai).
  - Thư viện: Preact chỉ cho island của trang quản trị; trang công khai không dùng framework phía trình duyệt. Drizzle ORM và migration của wrangler; zod; `markdown-it` với HTML thô tắt.
  - Test: Vitest với `@cloudflare/vitest-plugin` (tên mới sau khi npm đổi tên gói; D-14); end-to-end bằng `@playwright/test` (D-02).
- **Một Worker** phục vụ: trang công khai, `/admin*`, `/api/admin/*`, `/api/blessing/today`, `/api/health`. Trang công khai đọc D1 trực tiếp lúc render, không qua API.
- **Phân lớp:** `src/pages` (trang, endpoint) → service → repository (Drizzle). `src/shared/` chứa zod schema và hàm thuần dùng chung cho trình duyệt và server; island chỉ được import `src/shared/`, `src/i18n/`, `src/components/admin/**` và thư viện npm chạy ở trình duyệt; không bao giờ import `src/server/`, `src/config/` hay `cloudflare:workers`.
- **Ghi dữ liệu:** mỗi thao tác là một `batch` D1, có ghi `audit_log` và xoá cache tag `site-html`. Mọi `PUT` kiểm tra đụng độ bằng `expected_updated_at`.
- **Phân quyền:** không chặn quyền theo Reader (Q-A21). Ngoại lệ duy nhất là cài đặt chung (`site_settings`): chỉ vai trò `owner` sửa được.
- **Cấu hình:** cài đặt chung (link Google Form chung, fanpage, Messenger, email liên hệ) nằm trong bảng `site_settings` của D1. Cấu hình kỹ thuật (`SITE_NAME`, `MEDIA_BASE_URL`, `BLESSING_MODE`, thông tin Access) là biến môi trường trong `wrangler.jsonc`.
- **Conventions:** ESLint (`typescript-eslint`, `eslint-plugin-astro`), Prettier (`prettier-plugin-astro`), `astro check`, npm. Bảng và cột D1 dùng snake_case tiếng Anh. Chuỗi hiển thị nằm trong `src/i18n/*.json`.
- **Lệnh build, lint, test:** cần Node ≥ 22.23.4 (`.nvmrc`). Sau khi clone: `npm ci` rồi `npm run cf-typegen`. Để chạy `npm run dev`: `cp .dev.vars.example .dev.vars`, điền `DEV_ADMIN_EMAIL` (email dùng thay đăng nhập Access khi dev), `npm run db:migrate:local`, rồi `npm run admin-user -- add --email <cùng email> --name "<tên>" --role owner`; thiếu bước nào thì trang không có bảng D1 hoặc `/admin` trả 401/403.

  | Lệnh | Việc làm |
  |---|---|
  | `npm run dev` | Chạy `astro dev` trên workerd, D1/R2 local. Astro 7: khi chạy dưới AI agent, `astro dev` tự chạy nền rồi thoát (xem bằng `npx astro dev logs`, dừng bằng `npx astro dev stop`) và không khởi động khi đã có dev server giữ file khoá; muốn chạy tiền cảnh thì thêm `-- --ignore-lock` |
  | `npm run build` | Build Worker ra `dist/` |
  | `npm run check` | `astro check`: kiểm kiểu TypeScript và file `.astro` |
  | `npm run lint` | ESLint |
  | `npm run lint:sh` | ShellCheck cho `scripts/*.sh`; báo lỗi rõ khi máy chưa cài `shellcheck` (CI dùng bản có sẵn của ubuntu) |
  | `npm run format`, `npm run format:check` | Prettier: sửa định dạng, chỉ kiểm |
  | `npm test` | Chạy hai project `unit` và `workers` |
  | `npm run test:unit` | Project `unit` (Node): hàm thuần, component Astro, island Preact, `tests/unit/` |
  | `npm run test:workers` | Project `workers` (workerd, D1/R2 local, `wrangler.test.jsonc`): `tests/workers/` |
  | `npm run test:flows` | Build rồi chạy project `flows` trên Worker đã build (`wrangler.flows.jsonc`): `tests/flows/` |
  | `npm run test:backup` | Project `backup` (Node, `vitest.backup.config.ts`): `scripts/backup.sh --local` rồi khôi phục vào D1 mới bằng wrangler trên D1/R2 local trong thư mục tạm (không đụng `.wrangler/state`, không `--remote`): `tests/backup/`. Khoảng 30 giây |
  | `npm run test:e2e` | Playwright trên khung hình điện thoại (`mobile-chromium`, `mobile-webkit`): `tests/e2e/`. **Xoá D1 local** (`.wrangler/state/v3/d1`) rồi dựng lại từ migration và `tests/e2e/fixtures/seed-e2e.sql`, chạy `astro dev` (đọc `.dev.vars.e2e`, không đụng `.dev.vars`) và bản build qua `wrangler dev`; tự chạy `npm run build` (ghi đè `dist/`) và cần `openssl` trong PATH. Lần đầu: `npx playwright install chromium webkit` |
  | `npm run check:budgets` | Ngân sách JS ≤ 20 KB, CSS ≤ 30 KB sau nén cho 7 trang công khai (design-system.md mục 16.2): chạy bản build qua `wrangler dev` như `test:e2e` (build lại `dist/`, cần `openssl`, cùng cổng nên không chạy song song với `test:e2e`), tải 7 trang, đo; trang khác 200 hoặc vượt ngân sách thì lỗi |
  | `npm run docs:screenshots` | Chụp lại ảnh điện thoại của `docs/operations/admin-guide.md` vào `docs/operations/images/` (`tests/screenshots/`, `playwright.screenshots.config.ts`; không chạy trong `test:e2e`). Dùng máy chủ `astro dev` của E2E nên **xoá D1 local** (`.wrangler/state/v3/d1`) rồi dựng lại từ migration và `tests/e2e/fixtures/seed-e2e.sql`, đọc `.dev.vars.e2e`, không đụng `.dev.vars`; ảnh tải lên trong lúc chụp nằm lại ở R2 local. Cùng cổng nên không chạy song song với `test:e2e`. Lần đầu: `npx playwright install chromium` |
  | `npm run docs:guide` | Tạo bản hướng dẫn gửi Reader từ `docs/operations/admin-guide.md` (`scripts/render-guide.mjs`, markdown-it, HTML thô tắt): `guide-out/huong-dan-quan-tri.html` (ảnh nhúng sẵn) và `.pdf` (Chromium của Playwright). `guide-out/` không commit; runbook mục 4.1 bước 4 |
  | `npm run db:generate` | Sinh migration từ schema Drizzle vào `migrations/` |
  | `npm run db:check` | `drizzle-kit generate` rồi so `migrations/` trước và sau: có file mới hay file đổi (schema Drizzle khác migration) thì lỗi; file vừa sinh để lại để xem và commit. Không bao giờ chờ bàn phím (stdin không phải TTY, timeout 120 giây): khi drizzle-kit cần hỏi (đổi tên cột hoặc bảng) lệnh lỗi ngay, khi đó chạy `npm run db:generate` trên máy local, trả lời rồi commit migration |
  | `npm run db:migrate:local` | Áp migration vào D1 local |
  | `npm run admin-user` | Thêm, tắt, gắn Reader cho người dùng quản trị (`admin_users`) trên D1 local; thêm `--remote` cho production. Cách dùng: `docs/operations/runbook.md` mục 4 |
  | `npm run cf-typegen` | Sinh `worker-configuration.d.ts` (kiểu binding, không commit); chạy lại sau khi sửa `wrangler.jsonc` |

  Kiểm tra đầy đủ như CI (cần `shellcheck`): `npm run cf-typegen && npm run lint:sh && npm run db:check && npm test && npm run test:backup && npm run check && npm run lint && npm run format:check && npm run test:flows && npm run test:e2e && npm run check:budgets`. `test:flows`, `test:e2e`, `check:budgets` tự build.

  Chạy một test đơn lẻ (bỏ `-t` để chạy cả file):
  - unit: `npx vitest run --project unit tests/unit/smoke.test.ts -t "tên test"`
  - workers: `npx vitest run --project workers tests/workers/smoke.test.ts -t "tên test"`
  - flows: `npm run build && npx vitest run --config vitest.flows.config.ts tests/flows/smoke.test.ts -t "tên test"` (project này chạy bản build, nên build lại sau mỗi lần sửa `src/`)
  - backup: `npx vitest run --config vitest.backup.config.ts tests/backup/backup-restore.test.ts`
  - e2e: `npx playwright test --project=mobile-chromium tests/e2e/public.spec.ts -g "tên test"`

## Quy tắc làm việc

### Ngôn ngữ

- Toàn bộ trao đổi với người dùng và tài liệu dự án (docs, mô tả kế hoạch, ghi chú) viết bằng **tiếng Việt**.
- Tên biến, hàm, class, file code, bảng/collection và trường database viết bằng **tiếng Anh**. Ví dụ: `Reader`, `Package`, `Topic`, `lineage`, `intro_audio`. Tài liệu dùng snake_case cho tên trường; khi đã chọn stack thì theo convention của framework.
- Nội dung hiển thị cho người dùng cuối không viết cứng trong code mà đặt trong file nội dung/bản dịch (xem i18n ở dưới).

### Phạm vi và nghiệp vụ

- **Không tự ý thay đổi yêu cầu nghiệp vụ đã xác nhận** trong brief và trong `docs/`. Nếu thấy yêu cầu có vấn đề, nêu ra và chờ quyết định.
- **Không tự ý thêm chức năng ngoài phạm vi.** Ý tưởng mở rộng thì ghi thành đề xuất, không triển khai.
- Gặp điểm brief chưa rõ: tra [open-questions.md](docs/requirements/open-questions.md) trước. Nếu chưa có, thêm câu hỏi mới (kèm phương án mặc định đề xuất) rồi hỏi, không tự giả định.
- Khi khách hàng chốt một câu hỏi, thay phương án mặc định trong `open-questions.md` bằng quyết định đó và cập nhật các tài liệu liên quan.

### Kế hoạch trước khi thay đổi lớn

Trước khi thực hiện thay đổi lớn, trình bày kế hoạch (mục tiêu, file bị ảnh hưởng, các bước, rủi ro) và **chờ người dùng xác nhận**. Thay đổi lớn gồm:

- Chọn hoặc đổi tech stack, nền tảng hosting, CMS, thêm dependency mới.
- Thay đổi kiến trúc, cấu trúc thư mục, mô hình dữ liệu.
- Sửa nội dung nghiệp vụ trong brief hoặc `docs/`.
- Xoá, đổi tên hoặc viết lại nhiều file cùng lúc.

Sửa lỗi chính tả, sửa link hỏng, chỉnh câu chữ nhỏ thì làm ngay và báo lại.

### Chất lượng code (áp dụng khi bắt đầu triển khai)

- Tuân thủ clean code và coding conventions chính thức của framework được chọn; dùng linter/formatter mặc định của hệ sinh thái đó.
- Ưu tiên giải pháp đơn giản, dễ bảo trì và dễ mở rộng. Không thêm lớp trừu tượng hay thư viện khi chưa cần.
- Nội dung do admin quản lý (ảnh, mô tả, audio, giá của Reader và gói, cài đặt chung) phải đọc từ D1/R2, không viết cứng trong template.
- Cấu trúc nội dung cho i18n ngay từ đầu (tiếng Việt trước, tiếng Anh sau) để thêm tiếng Anh không phải sửa cấu trúc.

### Test

Viết test cho các chức năng quan trọng, tối thiểu:

- Nút "Đặt lịch" trên thẻ Reader và trang gói mở đúng link Google Form chung lấy từ cài đặt chung (`site_settings.booking_form_url`, VAL-23); nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader (Q-M22).
- Thông điệp vũ trụ: luôn trả về một thông điệp hợp lệ từ danh sách; trong cùng một ngày trả về cùng một thông điệp (Q-A22).
- Danh sách chủ đề không bao giờ chứa chủ đề tình cảm.

### Bảo mật

- Không hardcode thông tin nhạy cảm: mật khẩu, token (kể cả API token Cloudflare dùng cho CI), API key, thông tin tài khoản Gmail, thông tin tài khoản ngân hàng.
- Dùng biến môi trường hoặc secret của nền tảng hosting. Không commit file `.env` hay file chứa credential; chỉ commit file mẫu (vd. `.env.example`) không có giá trị thật.

### Cập nhật tài liệu

Khi thay đổi kiến trúc hoặc nghiệp vụ, cập nhật tài liệu tương ứng trong `docs/` và file CLAUDE.md này trong cùng lần thay đổi.

## Bối cảnh dự án

Website/landing page cho **The Masters Tarot**, nhóm nhỏ Tarot Reader nhận trải bài từ xa có thu phí. Brief có nhắc trang https://instabio.cc/tramdonghanh, nhưng khách cho biết đó chỉ để nội bộ biết nội dung, không phải mẫu giao diện (Q-A15).

### Thuật ngữ

- **Querent**: khách hàng xem bài. **Reader**: người trải bài.
- **Trải bài**: một lần xem/rút bài. **SPDV / gói dịch vụ**: gói dịch vụ.
- **Dòng chảy (năng lượng)**: dòng huyền học của Reader: Hy Lạp, Ai Cập hoặc Trung Hoa.
- **UP**: người đứng tên tài khoản nhận phí và chịu trách nhiệm; viết hướng dẫn bản đồ sao.

### Ràng buộc chi phối quyết định kỹ thuật

- **Mobile-first.** Làm bản mobile trước; bản desktop có thể có hoặc không.
- **Tiếng Việt trước, tiếng Anh sau.**
- **Website chỉ giới thiệu thông tin.** Backend chỉ phục vụ nội dung và trang quản trị; không xử lý đăng ký, thanh toán hay dữ liệu Querent (CON-13). Nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng một Google Form chung (Querent tự chọn Reader trong form), không nhúng form, không điền sẵn; link lưu một chỗ trong cài đặt chung. Nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader (Q-M22).
- **Khách tự làm phần đăng ký và vận hành**, không thuộc codebase này: Google Form, Gmail chung (tên/mã Reader trong tiêu đề email thông báo để gắn label theo từng Reader), đồng ý và quyền riêng tư, thanh toán, gửi kết quả.
- **Ưu tiên nền tảng miễn phí**, kể cả không phí duy trì hằng tháng. Ngoại lệ đã chốt: có mua tên miền riêng; phí tên miền và việc đứng tên các tài khoản do khách tự lo (Q-M10). Nếu buộc phải dùng nền tảng có phí khác, trình bày các phương án để khách hàng chọn, không tự quyết.
- **Có trang admin cho người không biết kỹ thuật** để thay ảnh, mô tả, file audio và giá; dùng tốt trên điện thoại.
  - Đăng nhập bằng email và mã OTP (Cloudflare Access), không mật khẩu, không cần GitHub. Người bảo trì cấp quyền bằng email.
  - Mỗi Reader tự sửa hồ sơ của mình; không chặn quyền theo Reader, chỉ theo thoả thuận (Q-A21).
  - Chủ dự án sửa phần chung: gói, giá, các trang chung, thông điệp vũ trụ (Q-A21), và cài đặt chung (link form, fanpage, Messenger, email liên hệ) trên trang quản trị. Chỉ chủ dự án sửa được cài đặt chung (F-AD10).
  - Sửa xong hiện lên website ngay.
- **Số Reader mở rộng được.** Hiện có 3 Reader; thêm hoặc bớt Reader không cần sửa code.
- **Media:** text, ảnh, file audio (có nút play), link video. Chưa làm chatbot trên website, chỉ có nút mở Messenger của fanpage (một fanpage, một link m.me; Q-A02, Q-A03); nền tảng vẫn phải chèn được chatbot về sau (CON-03).
- **Theme:** tím pastel, vàng kim, trắng. Chữ nội dung màu đen; giao diện dễ nhìn. Nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ (không làm logo đồ hoạ), khách góp ý sau (Q-M15).
- **Không có cổng thanh toán.** Thanh toán bằng chuyển khoản, UP xử lý thủ công qua email, ngoài website.
- **Trao đổi trước khi đặt lịch qua Facebook Messenger**, link về fanpage. Fanpage và kịch bản trả lời tự động do Đức phụ trách, không thuộc codebase này.
- **Không xem về tình cảm.** Không bao giờ đưa vào làm chủ đề. Gia đình, bạn bè, đồng nghiệp thì được xem; người yêu và hẹn hò thì không; website ghi rõ ranh giới này. Quan hệ vợ chồng: còn mở (Q-A01).
- **Mục tiêu:** đủ thông tin để Querent tự quyết định mà không phải nhắn hỏi Reader.

Phương án nền tảng: xem [requirements-analysis.md mục 6](docs/requirements/requirements-analysis.md). Khách đã chấp nhận các điều kiện của phương án A (website riêng + trang quản trị dựa trên Git; Q-M19, Q-A21). Ở bước chọn tech stack (30/11/2026), người bảo trì kỹ thuật thay A bằng **phương án F** (website và trang quản trị riêng trên Cloudflare), vì Reader không rành kỹ thuật và không có tài khoản GitHub. Tên miền phải dùng DNS của Cloudflare (Q-M23). Người bảo trì kỹ thuật: Việt Anh (Q-M19). Pháp lý và thuế do khách tự lo (Q-M20).

### Cấu trúc thông tin

1. **Home**: tổng hợp nội dung các mục 2–5, kèm "Nguyên tắc trải bài" (Q-C03). Mỗi gói hiện một thẻ dẫn sang trang con của gói (Q-C07). Nút đặt lịch ở đây dẫn tới danh sách Reader.
2. **Who we are / About readers**: sứ mệnh và triết lý trải bài của nhóm, sau đó mỗi Reader một thẻ gồm:
   - ảnh thumbnail thay được, thể hiện dòng chảy của Reader
   - mô tả ngắn, nút "chi tiết" để mở nội dung đầy đủ
   - file audio giới thiệu có nút play (file hướng dẫn kết nối là trường riêng, có thể dùng cùng file; Q-A14)
   - nút CTA **"Đặt lịch"**, mở Google Form chung
   - ảnh các bộ bài Reader dùng, trong phần chi tiết
3. **Các gói dịch vụ**: 3 nhóm gói (nhóm Chữa lành đã bỏ); Kinh Dịch là công cụ của Mèo, không phải gói riêng. Mỗi gói một trang con, có mục ghi khách nhận được gì. Dưới mỗi gói liệt kê các Reader kèm dòng chảy, sở trường/chủ đề, công cụ và đối tượng phù hợp. Dịch vụ riêng của Reader (trải bài trực tiếp, Reiki, Coaching) chưa làm ở lần này (Q-A13).
4. **Process / Cách thức đăng ký**: chọn gói và chủ đề, chọn Reader bằng trực giác (giữ nguyên văn đoạn hướng dẫn trong brief), nhận kết quả qua email sau 3–5 ngày kể từ ngày hoàn thành thanh toán (Q-A09), dưới dạng audio hoặc PDF tuỳ gói, kèm ảnh trải bài. Trang này đăng quy định: huỷ nếu sau 3 ngày chưa thanh toán, không hoàn tiền khi Reader đã bắt đầu trải bài (Q-M08). Nút đặt lịch ở trang này dẫn tới danh sách Reader. Có hướng dẫn bốc bài online cho Tarot, bản đồ sao và Kinh Dịch trên **một trang, mỗi mục mở rộng được**. Option 1: Reader rút bài cho Querent. Option 2: Querent tự bốc. Website chỉ hiển thị hướng dẫn; Reader tự làm việc với Querent về việc bốc bài, website không nhận hay kiểm tra số.
5. **Thông điệp vũ trụ**: mỗi ngày người xem nhận một thông điệp blessing, chỉ có chữ, do 3 Reader viết (Q-A08, Q-M07). Mặc định mỗi người bốc ngẫu nhiên và giữ nguyên tới hết ngày; mọi người cùng một thông điệp hay không: Q-A22.

Mục "CÁCH THỨC ĐĂNG KÝ CHO QUERENT" (5 bước) trong brief là nội dung chốt, dùng nguyên văn, trừ một ngoại lệ khách sửa ở vòng 2: bước 1 bỏ chữ "trên website", thành "Chọn gói trải nghiệm, reader và điền form đăng ký." (website-spec.md không sửa). Mục "DÀNH CHO READER" là quy trình nội bộ, không hiển thị trên website (Q-A20).

### Mô hình nội dung

- **Reader**: tên, dòng chảy, bộ bài/công cụ, sở trường, đối tượng phù hợp, thumbnail, audio giới thiệu, file hướng dẫn kết nối, ảnh bộ bài, mô tả dài. Dịch vụ riêng: chưa làm (Q-A13). Không có link đặt lịch riêng hay mã Reader (Q-M22).
- **Package**: tên, giá, số câu hỏi/phạm vi, định dạng kết quả (audio/PDF), các Reader nhận gói.
- **Topic**: phát triển bản thân, công việc, kinh doanh, gia đình, các mối quan hệ, tài chính. Dùng cho mọi gói; chỉ là nội dung, không có logic riêng (Q-A16). Không bao giờ có chủ đề tình cảm.
- **Cài đặt chung**: link Google Form chung (bắt buộc), link fanpage, link Messenger, email liên hệ. Chủ dự án sửa trên trang quản trị (F-AD10).

Chi tiết: [data-model.md](docs/requirements/data-model.md) (mô hình logic), [database-design.md](docs/architecture/database-design.md) (bảng D1).

### Quy tắc tự bốc bài Tarot

Đây là nội dung hướng dẫn hiển thị trên website; website không kiểm tra số.

- 78 lá tương ứng các số **0–77**.
- Công việc – tài chính: 4 số. Mối quan hệ: 5 số. Phát triển bản thân: 7 số.
- **Không chọn trùng số** trong cùng một chủ đề.

### Reader (theo brief)

| Reader | Dòng chảy | Công cụ | Gói nhận |
|---|---|---|---|
| Mèo | Trung Hoa: Đạo Trương Quả Lão | Tarot Kinh Dịch, bộ Buddha; hợp nhóm leader/công sở (cùng Jane) | Tarot basic, Tarot chuyên sâu, Gọi tên vòng lặp tâm thức, Giải mã sứ mệnh và bài học linh hồn |
| Lan Uyên | Hy Lạp: Athena | Tarot kết hợp chiêm tinh/bản đồ sao; hợp Querent trẻ | Như Mèo, thêm Bản đồ sao cơ bản |
| Jane | Ai Cập: Isis | Tarot Rider kết hợp Isis Oracle; hợp nhóm leader/công sở | Như Mèo |
| Minh Thư ("X-Factor") | — | Trụ năng lượng; hỗ trợ và truyền kinh nghiệm cho các Reader | Không nhận trải bài, không hiển thị trên website |

"Hiền Minh" trong brief là Mèo (khách chốt ở vòng 1, xác nhận lại ở vòng 2). Không đưa tên Hiền Minh lên website. Mèo viết hướng dẫn Kinh Dịch, UP viết hướng dẫn bản đồ sao (Q-M05).

### Câu hỏi còn mở chính

Xem đầy đủ trong [open-questions.md](docs/requirements/open-questions.md).

Không còn câu P1 nào mở; có thể bắt đầu giai đoạn thiết kế. Các điểm chính còn chờ:

- Giá và mô tả các gói trừ Tarot basic (99K), số lá cho chủ đề kinh doanh và gia đình: chờ file mô tả gói của khách (Q-M01, Q-M02, Q-C04, Q-A19, Q-A10).
- Ai chuẩn bị các nội dung còn thiếu, khi nào xong (Q-M06); ai làm infographic (Q-M05).
- Thông điệp vũ trụ trong ngày giống nhau cho mọi người hay riêng từng người (Q-A22).
- Quan hệ vợ chồng có được xem không (Q-A01).
- Tài khoản Cloudflare đứng tên ai, tên miền trỏ nameserver về Cloudflare (Q-M23); duyệt nén ảnh và giới hạn dung lượng media (Q-M24). Cả hai nên chốt trước khi Reader bắt đầu nhập nội dung.
- Có bật chặn quyền theo Reader không (Q-A23, F-AD13).
