# Quyết định kỹ thuật

**Trạng thái:** v1.0 · đã duyệt 30/11/2026 (người bảo trì kỹ thuật) · cập nhật 02/12/2026 theo thiết kế giao diện duyệt nội bộ ([docs/design/](../design/))
**Liên quan:** [system-architecture.md](system-architecture.md) · [database-design.md](database-design.md) · [api-specification.md](api-specification.md)

Mỗi quyết định có mã `TD-` (mã mới, không trùng mã trong `docs/requirements/`). Cách ghi:
- **Trạng thái:** *Đã chốt* là người bảo trì kỹ thuật chọn ngày 30/11/2026. *Đề xuất* là kiến trúc sư đề xuất, được duyệt cùng bộ tài liệu này.
- **Phương án thay thế:** các phương án đã cân nhắc và vì sao không chọn.
- **Hệ quả:** điều phải chấp nhận hoặc phải làm thêm khi chọn phương án này.

Tiêu chí chung, theo thứ tự ưu tiên:
1. Đúng yêu cầu đã xác nhận.
2. Chi phí $0 (CON-05).
3. Người không biết kỹ thuật tự sửa được nội dung (CON-06, CON-17).
4. Một người bảo trì giữ được.
5. Nhanh trên điện thoại (CON-01).
6. Không over-engineering.

## Tổng hợp

| Mã | Quyết định | Trạng thái |
|---|---|---|
| TD-01 | Nền tảng Cloudflare: Workers, D1, R2 | Đã chốt |
| TD-02 | Một ứng dụng gồm cả frontend và backend trên một Worker | Đã chốt |
| TD-03 | Framework Astro (bản 7 từ D-21) với adapter Cloudflare | Đã chốt (cùng TD-02) |
| TD-04 | TypeScript chạy trên workerd; Node.js chỉ dùng cho công cụ | Đã chốt (TypeScript) · Đề xuất (cách hiểu "NodeJS") |
| TD-05 | Preact cho phần tương tác của trang quản trị; trang công khai không dùng framework phía trình duyệt | Đề xuất |
| TD-06 | CSS thuần với biến và style theo component | Đề xuất |
| TD-07 | Cơ sở dữ liệu D1 | Đã chốt |
| TD-08 | Drizzle ORM và migration của wrangler | Đề xuất |
| TD-09 | Trường đa ngôn ngữ lưu JSON trong cột | Đề xuất |
| TD-10 | Nội dung dài viết bằng Markdown | Đề xuất |
| TD-11 | Đăng nhập quản trị bằng Cloudflare Access (OTP qua email) | Đề xuất |
| TD-12 | Hai vai trò, không chặn quyền theo Reader | Đề xuất (theo Q-A21) |
| TD-13 | Media trên R2, phục vụ qua tên miền con riêng | Đề xuất |
| TD-14 | Không xử lý ảnh phía server; nén ảnh ở trình duyệt khi F-AD08 được duyệt | Đề xuất |
| TD-15 | Cache HTML bằng Workers Cache, xoá theo tag khi lưu | Đề xuất |
| TD-16 | Chọn thông điệp vũ trụ bằng hàm tất định ở server | Đề xuất |
| TD-17 | Cài đặt chung lưu trong D1, sửa trên trang quản trị; cấu hình kỹ thuật là biến môi trường | Đã chốt |
| TD-18 | Kiểm tra dữ liệu bằng zod dùng chung và ràng buộc D1 | Đề xuất |
| TD-19 | Phân lớp route → service → repository, không DI container | Đề xuất |
| TD-20 | Không dùng cache server riêng, hàng đợi, công cụ tìm kiếm | Đề xuất |
| TD-21 | Vitest với pool Workers và Astro Container API | Đề xuất |
| TD-22 | CI/CD bằng GitHub Actions và wrangler | Đề xuất |
| TD-23 | Sao lưu bằng D1 Time Travel và bản xuất hằng tuần | Đề xuất |
| TD-24 | Log có cấu trúc qua Workers Observability, cùng bảng `audit_log` | Đề xuất |
| TD-25 | ESLint, Prettier, `astro check`, npm | Đề xuất |
| TD-26 | Nhúng video qua link trong Markdown | Đề xuất |

---

## TD-01. Nền tảng Cloudflare: Workers, D1, R2

**Trạng thái:** Đã chốt (người bảo trì kỹ thuật, 30/11/2026).

**Bối cảnh:** Phương án A trong [requirements-analysis.md](../requirements/requirements-analysis.md) mục 6 (website tĩnh và CMS dựa trên Git) bắt mỗi Reader tạo tài khoản GitHub. Reader không rành kỹ thuật và không có tài khoản GitHub.

**Quyết định:** Chạy toàn bộ trên Cloudflare, gói miễn phí: Workers (chạy code), D1 (cơ sở dữ liệu), R2 (file), Access (đăng nhập), Static Assets (CSS, JS).

**Lý do:**
- $0/tháng ở quy mô của website (CON-05); giới hạn gói Free ở system-architecture.md mục 3.
- Không có server phải tự quản lý (NFR-11).
- Edge gần Việt Nam, phù hợp người xem dùng 4G (NFR-02).
- Một nhà cung cấp cho mọi thành phần nên ít tài khoản phải quản lý (TR-14).
- Người bảo trì đã quen và muốn dùng.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| A. Website tĩnh + CMS dựa trên Git (Decap, Sveltia) | Mỗi người sửa phải có tài khoản GitHub; sửa xong chờ vài phút; không chặn quyền theo Reader được |
| Vercel hoặc Netlify + Postgres miễn phí (Supabase, Neon) | Thêm nhà cung cấp; database gói free có thể tạm dừng khi ít truy cập; giới hạn function khó đoán hơn |
| VPS tự quản lý | Có phí hằng tháng (trái CON-05); phải tự vá, tự sao lưu |
| Trình dựng web có phí, Google Sites | Đã loại ở requirements-analysis.md mục 6 (phương án C, D) |

**Hệ quả:** Phụ thuộc Cloudflare (AR-04). Tên miền phải dùng DNS của Cloudflare (AR-08). Tài liệu yêu cầu cần cập nhật (system-architecture.md mục 12).

## TD-02. Một ứng dụng gồm cả frontend và backend trên một Worker

**Trạng thái:** Đã chốt (người bảo trì kỹ thuật chọn "phương án A" trong buổi trao đổi, 30/11/2026).

**Quyết định:** Một dự án Astro, deploy thành một Worker. Worker vừa tạo HTML công khai, vừa phục vụ trang quản trị, vừa cung cấp API quản trị.

**Lý do:** Một codebase, một lần deploy, một bộ kiểu dữ liệu. Trang công khai đọc D1 trực tiếp, không cần API trung gian. Hợp với một người bảo trì.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Hai Worker: frontend Astro và backend Hono (REST JSON) nối bằng Service Binding; admin là ứng dụng React | Hai lần deploy; phải giữ hợp đồng API và kiểu dữ liệu chung giữa hai bên; nhiều code hơn cho cùng tính năng. Lợi ích chính (API dùng lại cho bên khác) chưa có ai cần |
| Ứng dụng React chạy trong trình duyệt (SPA) + Hono API | Link chia sẻ trên Zalo, Facebook không có tiêu đề và ảnh riêng của từng trang (bot xem trước không chạy JS); tải chậm trên điện thoại yếu (NFR-02) |
| Build lại website tĩnh mỗi lần admin lưu | Lại phải chờ vài phút; phải dựng thêm luồng build đọc từ D1 |

**Hệ quả:** Frontend và backend không tách thành hai service. Nếu sau này cần API cho bên ngoài (chatbot), tách một nhóm endpoint công khai có phiên bản (api-specification.md mục 8).

## TD-03. Framework Astro (bản 7 từ D-21) với adapter Cloudflare

**Trạng thái:** Đã chốt (cùng TD-02).

**Quyết định:** Astro 6 (từ 08/12/2026: Astro 7, xem hệ quả D-21), render phía server (`output: 'server'`), adapter `@astrojs/cloudflare`. Đọc binding qua `env` của `cloudflare:workers`. Static Assets phục vụ CSS, JS, font.

**Lý do:**
- Thiết kế cho website nội dung: mặc định không gửi JavaScript xuống trình duyệt; chỉ phần cần tương tác mới tải JS (island).
- Có sẵn định tuyến đa ngôn ngữ (NFR-06), style theo component, kiểm tra `Origin` (`security.checkOrigin`).
- Cloudflare mua Astro tháng 01/2026; `astro dev` chạy trên workerd như production, nên chạy thử ở máy giống thật.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Hono + JSX tự render | Nhẹ, nhưng phải tự dựng layout, i18n, pipeline asset, island cho admin. Nhiều code tự viết hơn |
| Next.js qua OpenNext | Bundle dễ vượt giới hạn 3 MiB của Worker gói Free; nặng so với nhu cầu |
| SvelteKit, React Router v7 | Chạy được trên Workers, nhưng mặc định gửi nhiều JS xuống trình duyệt hơn; ít hợp với website nội dung |

**Hệ quả:**
- Theo convention của Astro.
- Render phía server phải nằm trong 10 ms CPU, nên cần cache (TD-15, AR-02).
- Không dùng dịch vụ ảnh `sharp` của Astro (không chạy trên Workers), xem TD-14.
- D-21 (theo quyết định của người bảo trì kỹ thuật (08/12/2026)): nâng lên Astro 7 (`astro` ^7.4.14, `@astrojs/cloudflare` ^14.4.10, `@astrojs/preact` ^6.1.6) trước khi ra mắt, vì Astro 6 có advisory bảo mật chưa vá (`npm audit --omit=dev`: `astro` mức critical, `sharp` high, `esbuild`) và không còn nhận bản vá. Hệ quả: Vite 8; Node ≥ 22.23.4 cho công cụ; đặt `compressHTML: true` để giữ khoảng trắng giữa các phần tử inline (mặc định mới `'jsx'` làm dính chữ; trong thân biểu thức Astro 7 vẫn để một dấu cách nơi Astro 6 không để); router định tuyến theo đường dẫn đã giải mã hết, trùng đường dẫn middleware dùng để xác thực.

## TD-04. TypeScript chạy trên workerd; Node.js chỉ dùng cho công cụ

**Trạng thái:** Đã chốt (TypeScript) · Đề xuất (cách hiểu "Backend: NodeJS").

**Quyết định:**
- Code backend viết bằng TypeScript (`strict`), chạy trên runtime workerd của Cloudflare với cờ `nodejs_compat`.
- Node.js (bản LTS hiện hành, ≥ 22.23.4 từ D-21) chỉ dùng để build, chạy test, chạy wrangler ở máy và trong CI.

**Lý do:** Workers không phải Node.js. Code TypeScript chạy bình thường, `nodejs_compat` cung cấp phần lớn API Node phổ biến. Thư viện dùng `fs`, module native hay tiến trình con thì không chạy.

**Phương án thay thế:** Chạy Node.js thật thì phải có server hoặc container, trái TD-01 và CON-05.

**Hệ quả:** Trước khi thêm thư viện, phải kiểm tra thư viện đó chạy được trên Workers. Ví dụ không dùng `bcrypt` native, `sharp`, hay các ORM cần engine native.

## TD-05. Preact cho phần tương tác của trang quản trị; trang công khai không dùng framework phía trình duyệt

**Trạng thái:** Đề xuất.

**Quyết định:**
- Trang công khai chỉ dùng HTML và CSS. Phần tương tác dùng tính năng gốc của trình duyệt: `<details>` cho "chi tiết", `<audio>` cho nút play. Script nhỏ viết bằng TypeScript thuần (khối thông điệp vũ trụ).
- Trang quản trị dùng island Preact cho form, bộ chọn media, trình soạn Markdown, danh sách có thể thêm hoặc bớt.

**Lý do:** Trang công khai phải nhẹ trên điện thoại (NFR-02). Form quản trị có trạng thái phức tạp (danh sách, upload, báo lỗi theo trường), cần một thư viện component. Preact khoảng 4 KB, cú pháp như React.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| React | Nặng hơn nhiều lần mà không thêm gì cần thiết ở đây |
| Svelte, Solid | Tốt, nhưng ít người biết hơn React/Preact, khó tìm người bảo trì thay |
| HTML form thuần + script thuần | Đủ cho form đơn giản, nhưng danh sách động, upload và báo lỗi theo trường sẽ thành nhiều code tự viết |

**Hệ quả:** Island chỉ được import `src/shared/`, `src/i18n/`, `src/components/admin/**` và thư viện npm chạy ở trình duyệt; không import `src/server/`, `src/config/` hay `cloudflare:workers` (system-architecture.md mục 4.1).

## TD-06. CSS thuần với biến và style theo component

**Trạng thái:** Đề xuất.

**Quyết định:** Màu, font, khoảng cách khai báo thành biến CSS trong `src/styles/tokens.css`. Mỗi component Astro có style riêng của nó. Không dùng thư viện CSS.

**Lý do:**
- Website ít trang, ít component.
- Biến CSS đủ để nhóm làm website đề xuất bộ màu tím pastel, vàng kim, trắng (CON-04, Q-M15) và đổi theo góp ý của khách ở một chỗ.
- Bớt một dependency (CLAUDE.md: không thêm thư viện khi chưa cần).

**Phương án thay thế:** Tailwind CSS. Nhanh khi dựng giao diện, nhưng thêm một bước build và một cú pháp phải học. Với số trang ít, lợi ích không đáng kể.

**Hệ quả:** Cần tự giữ kỷ luật đặt tên lớp CSS. Màu chữ nội dung đen (CON-15); vàng kim và tím pastel chỉ làm điểm nhấn (TR-11).

## TD-07. Cơ sở dữ liệu D1

**Trạng thái:** Đã chốt (người bảo trì kỹ thuật).

**Quyết định:** Một database D1 `tmt-content` (SQLite), tạo với location hint `apac`. Mọi truy vấn của một trang gom vào một `batch`. Mọi thao tác ghi của một request gom vào một `batch` (chạy như một giao dịch).

**Lý do:** Có trong gói Free, dùng qua binding (không có chuỗi kết nối hay mật khẩu), có sẵn Time Travel. Dữ liệu nhỏ và có quan hệ (Reader – gói – công cụ), hợp với SQL.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Workers KV | Không có quan hệ, không có giao dịch; nhất quán sau tối đa khoảng 60 giây, nên lưu xong chưa chắc thấy ngay |
| Turso, Supabase, Neon | Thêm nhà cung cấp và tài khoản; phải giữ bí mật kết nối |
| Lưu JSON trong R2 | Không có truy vấn, không có ràng buộc, dễ ghi đè lẫn nhau |

**Hệ quả:**
- Dưới 50 truy vấn mỗi request, dưới 100 tham số mỗi câu lệnh (database-design.md mục 8, 9).
- D1 không cho `BEGIN`/`COMMIT` từ Worker; giao dịch chỉ có qua `batch`.

## TD-08. Drizzle ORM và migration của wrangler

**Trạng thái:** Đề xuất.

**Quyết định:**
- Schema và truy vấn viết bằng Drizzle ORM (`drizzle-orm/d1`).
- `drizzle-kit generate` sinh file SQL migration; `wrangler d1 migrations apply` áp dụng.
- Ràng buộc `CHECK` dùng hàm JSON mà Drizzle chưa sinh được thì viết tay trong file migration.

**Lý do:**
- Truy vấn có kiểu TypeScript, bắt lỗi tên cột lúc build.
- Thư viện nhẹ, không cần engine native.
- Migration là file SQL đọc được, lưu trong Git.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| SQL thuần qua D1 client | Không có kiểu; dễ lệch giữa schema và code |
| Kysely | Tốt, nhưng phải tự viết kiểu cho schema và tự lo migration |
| Prisma | Nặng hơn; trên D1 cần adapter riêng; quy trình migration khác với wrangler |

**Hệ quả:** Người bảo trì cần biết cú pháp Drizzle. Không sửa migration đã áp dụng.

## TD-09. Trường đa ngôn ngữ lưu JSON trong cột

**Trạng thái:** Đề xuất.

**Quyết định:** Mỗi trường cần dịch là một cột `TEXT` chứa JSON `{"vi": "...", "en": "..."}`. Có `CHECK` bắt buộc khoá `vi` (database-design.md mục 2.1).

**Lý do:**
- Thêm tiếng Anh chỉ là điền khoá `en`, không đổi schema (NFR-06, TR-17).
- Mỗi bản ghi đọc trong một dòng, không cần join.
- Form quản trị sửa một bản ghi duy nhất.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Bảng dịch riêng (`reader_translations(reader_id, locale, …)`) | Chuẩn hoá hơn và thêm ngôn ngữ thứ ba dễ, nhưng gấp đôi số bảng, mọi truy vấn phải join, form phải ghi nhiều bảng. Chỉ có hai ngôn ngữ nên không đáng |
| Cột riêng theo ngôn ngữ (`short_bio_vi`, `short_bio_en`) | Thêm tiếng Anh vẫn phải viết migration thêm cột, trái mục tiêu "không đổi cấu trúc" |

**Hệ quả:** D1 không đánh index được theo từng ngôn ngữ (không cần). Ứng dụng kiểm tra cấu trúc JSON bằng zod.

## TD-10. Nội dung dài viết bằng Markdown

**Trạng thái:** Đề xuất.

**Quyết định:**
- Mô tả Reader, mô tả gói, hướng dẫn trải bài và nội dung chung lưu dạng Markdown.
- Worker chuyển sang HTML bằng `markdown-it`, **tắt HTML thô**, bật `breaks: true` (xuống dòng trong ô soạn thành xuống dòng trên trang, vì người sửa không rành Markdown; D-05, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).
- Trình soạn trong trang quản trị là ô văn bản kèm các nút đậm, nghiêng, danh sách, link, tiêu đề, cùng hai tab "Soạn" và "Xem trước" trong mỗi ô (theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Tab "Xem trước" dùng chính hàm render của Worker (hàm thuần trong `src/shared/`, cùng cấu hình `markdown-it` tắt HTML thô), nên hiện đúng như trên website. Đây không phải F-AD09 (xem trước khi xuất bản, vẫn là ĐX).

**Lý do:**
- An toàn mặc định: người sửa không chèn được script, nên không cần thư viện lọc HTML.
- Văn bản thuần dễ sao lưu, dễ so sánh trong `audit_log`.
- Người sửa chủ yếu viết đoạn văn; các nút trên thanh công cụ che phần cú pháp.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Trình soạn WYSIWYG (Tiptap) lưu HTML | Dễ dùng nhất, nhưng phải lọc HTML ở server (thêm thư viện, dễ sót), và trình soạn nặng |
| Tiptap lưu JSON, server render | Render JSON ở server cần thêm thư viện, có thể làm phình bundle Worker |

**Hệ quả:** Nếu Reader thấy khó dùng, đổi sang WYSIWYG mà vẫn lưu Markdown (thư viện soạn thảo xuất Markdown). Dữ liệu không phải chuyển đổi.

## TD-11. Đăng nhập quản trị bằng Cloudflare Access (OTP qua email)

**Trạng thái:** Đề xuất.

**Quyết định:**
- Một ứng dụng Access (self-hosted) bảo vệ `/admin*` và `/api/admin/*` trên tên miền production. Đăng nhập bằng mã OTP gửi về email. Chính sách chỉ cho phép danh sách email cụ thể. Phiên 30 ngày (GĐ).
- Worker tự xác minh JWT `Cf-Access-Jwt-Assertion` bằng `jose` (chữ ký, `aud`, `iss`, `exp`), rồi tra `admin_users` (api-specification.md mục 2.1).

**Lý do:**
- Không có mật khẩu để quên, để lộ hay phải làm luồng đặt lại. Reader chỉ cần email.
- Không phải tự viết phần đăng nhập. Gói Free cho tới 50 người.
- Băm mật khẩu (bcrypt, scrypt) dễ vượt giới hạn 10 ms CPU của gói Free.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Tự làm email + mật khẩu, phiên lưu trong D1 | Phải làm đặt lại mật khẩu (cần gửi email), chống dò mật khẩu; băm mật khẩu tốn CPU |
| Link đăng nhập qua email (magic link) tự làm | Cần dịch vụ gửi email (thêm nhà cung cấp, thêm bí mật), tự quản lý token và phiên |
| Đăng nhập Google tự làm (Auth.js, better-auth) | Phải đăng ký OAuth client, giữ client secret, quản lý phiên; nhiều code hơn |
| Access + đăng nhập Google | Dùng được thêm sau: Access hỗ trợ Google làm nhà cung cấp danh tính miễn phí. Bản đầu chỉ dùng OTP cho đơn giản |

**Hệ quả:**
- Cấp quyền gồm hai bước: thêm email vào Access và thêm dòng `admin_users` (system-architecture.md mục 5.2).
- Phải tắt `workers.dev` và preview URL ở production.
- Email OTP có thể vào thư rác (AR-06).

## TD-12. Hai vai trò, không chặn quyền theo Reader

**Trạng thái:** Đề xuất (theo Q-A21).

**Quyết định:**
- `admin_users.role` có hai giá trị: `owner` (chủ dự án, người bảo trì) và `reader` (gắn với một hồ sơ Reader).
- Mọi người dùng đang hoạt động gọi được mọi API quản trị, trừ việc sửa cài đặt chung chỉ dành cho `owner` (TD-17). Ngoài ngoại lệ đó, vai trò chỉ dùng cho giao diện (lối tắt "Hồ sơ của tôi").
- Kiểm tra quyền gói trong một hàm `can()`.

**Lý do:** Q-A21: khách chọn không chặn quyền theo Reader; mỗi Reader chỉ sửa phần của mình theo thoả thuận. `audit_log` ghi lại ai sửa gì (TR-18).

**Phương án thay thế:** Chặn để Reader chỉ sửa được hồ sơ của mình. Với kiến trúc này, việc đó chỉ là sửa hàm `can()`, nhưng nó đi ngược quyết định đã chốt. Ghi thành **F-AD13 (ĐX)**, hỏi lại khách (system-architecture.md mục 12).

**Hệ quả:** Rủi ro sửa nhầm vẫn như TR-18; giảm nhờ nhật ký và khả năng khôi phục.

## TD-13. Media trên R2, phục vụ qua tên miền con riêng

**Trạng thái:** Đề xuất.

**Quyết định:**
- Bucket `tmt-media` công khai qua tên miền con `media.<tên-miền>`.
- Upload đi qua Worker (`POST /api/admin/media`), Worker kiểm tra rồi ghi R2.
- Key là UUID, không bao giờ ghi đè; object có `Cache-Control: immutable`.
- URL media không lưu trong D1; ghép từ `MEDIA_BASE_URL` lúc đọc.
- Audio nhận **MP3 và M4A**. VAL-16 (GĐ) giả định chỉ MP3, nhưng ghi âm trên iPhone và phần lớn điện thoại Android ra file M4A (AAC). Chỉ nhận MP3 thì Reader phải nhờ người khác đổi định dạng. Các trình duyệt trong NFR-03 đều phát được AAC.

**Lý do:**
- Phục vụ thẳng từ R2 qua CDN: không tốn request Worker, không tính phí băng thông, hỗ trợ Range (tua audio).
- Upload qua Worker để kiểm tra loại file và quyền ở một chỗ. File ≤ 20 MB, dưới giới hạn body 100 MB của gói Free.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Phục vụ media qua route của Worker | Mỗi ảnh, mỗi đoạn audio tốn một request Worker; phải tự xử lý Range |
| Trình duyệt upload thẳng lên R2 bằng URL ký sẵn | Bớt tải cho Worker, nhưng phải kiểm tra file sau khi đã lên R2, cần thêm khoá API S3. Chưa cần với file nhỏ |
| Cloudflare Images | Gói miễn phí giới hạn; thêm sản phẩm phải quản lý |

**Hệ quả:**
- Mọi file trong bucket đều công khai nếu biết URL. Chấp nhận được vì media là nội dung để hiển thị công khai.
- Cần tên miền dùng DNS Cloudflare (AR-08).
- Giới hạn đã chấp nhận: điện thoại ghi file M4A với brand `isom` hoặc `mp42`, cùng brand với video MP4, nên Worker (chỉ đọc 16 byte đầu) nhận cả video MP4 làm audio. File vẫn phát được phần tiếng, chỉ nặng hơn, và vẫn chịu giới hạn 20 MB. Không quét hộp `moov` tìm track video; xem lại cùng Q-M24 và F-AD08 (phán quyết của controller khi review toàn nhánh, 08/12/2026).

## TD-14. Không xử lý ảnh phía server; nén ảnh ở trình duyệt khi F-AD08 được duyệt

**Trạng thái:** Đề xuất.

**Quyết định:**
- Worker không đổi kích thước hay định dạng ảnh. Worker chỉ kiểm tra loại file theo magic bytes (VAL-16) và dung lượng.
- **Khi F-AD08 và NFR-13 được duyệt:** bộ chọn media nén ảnh trong trình duyệt (canvas): cạnh dài ≤ 1.600 px, WebP nếu trình duyệt hỗ trợ, nếu không thì JPEG, hạ chất lượng dần tới ≤ 300 KB. Worker áp giới hạn ảnh 300 KB, audio 10 MB.
- **Khi chưa duyệt:** chỉ áp trần kỹ thuật 20 MB mỗi file.

**Lý do:**
- Thư viện xử lý ảnh (`sharp`) không chạy trên Workers.
- Xử lý ảnh trong Worker tốn CPU, vượt 10 ms.
- Trình duyệt trên điện thoại của người sửa nén nhanh và miễn phí.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Cloudflare Image Transformations | Gói Free có 5.000 biến đổi khác nhau mỗi tháng, đủ dùng. Nhưng phải bật trên zone và thêm một giới hạn phải theo dõi. Để dành nếu sau khi đo thấy cần nhiều kích thước ảnh |
| Không nén | Ảnh chụp từ điện thoại vài MB làm trang chậm (AR-09) |

**Hệ quả:** Nén ảnh và giới hạn dung lượng là đề xuất của khách hàng (ĐX), không phải quyết định kỹ thuật thuần. Nên xin khách duyệt trước khi Reader bắt đầu nhập nội dung.

## TD-15. Cache HTML bằng Workers Cache, xoá theo tag khi lưu

**Trạng thái:** Đề xuất.

**Quyết định:**
- Bật Workers Cache cho Worker. HTML công khai trả `Cache-Control: public, max-age=0, s-maxage=86400` và `Cache-Tag: site-html`.
- Mọi thao tác ghi thành công trong API quản trị gọi `ctx.cache.purge({ tags: ['site-html'] })` qua `ctx.waitUntil`; bị giới hạn tần suất thì thử lại: chờ 5 giây rồi 15 giây (`[5000, 15000]`), tổng không quá 25 giây để nằm dưới cửa sổ 30 giây của `waitUntil`; ghi log `warn` mỗi lần lỗi, hết lượt thì thôi, không ném lỗi (T2.5).
- Trang quản trị, API và `/api/blessing/today` không cache ở edge.

**Lý do:**
- Phần lớn lượt xem không phải chạy Worker, nên giảm rủi ro vượt 10 ms CPU (AR-02) và giảm dòng đọc D1.
- Xoá theo tag có hiệu lực toàn cầu, nên sửa xong hiện ngay ở mọi nơi.
- Nội dung nhỏ và ít khi đổi, nên xoá toàn bộ HTML mỗi lần lưu là đủ, không cần tag theo từng trang.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Không cache, render mọi request | Đơn giản nhất và vẫn chạy được ở lượng truy cập thấp. Nhưng mỗi lượt xem tốn CPU và một lượt đi về D1, rủi ro AR-02 cao hơn. Đây là trạng thái dự phòng: website vẫn chạy nếu cache tắt |
| Cache API (`caches.default`) với khoá kèm "phiên bản nội dung" lưu trong D1 | `cache.delete` chỉ xoá ở một trung tâm dữ liệu, nên phải đổi khoá theo phiên bản. Mỗi request vẫn tốn một truy vấn D1 để đọc phiên bản. **Phương án dự phòng** nếu Workers Cache chưa phù hợp lúc triển khai (AR-03) |
| Cache trong KV | Thêm sản phẩm; nhất quán chậm khoảng 60 giây |

**Hệ quả:**
- Workers Cache là sản phẩm mới (2026). Kiểm tra giới hạn lúc triển khai (AR-03).
- Request phục vụ từ cache vẫn tính vào hạn mức 100.000 request/ngày.

## TD-16. Chọn thông điệp vũ trụ bằng hàm tất định ở server

**Trạng thái:** Đề xuất.

**Quyết định:**
- `GET /api/blessing/today` gọi hàm thuần `pickBlessing(activeIds, date, seed)`:
  1. Băm chuỗi `date + ':' + seed` (hoặc chỉ `date` ở chế độ `global`).
  2. Chia lấy dư cho số thông điệp đang bật.
- Trình duyệt tạo `seed` ngẫu nhiên một lần, lưu trong localStorage, và nhớ thông điệp của ngày hôm đó.
- Biến `BLESSING_MODE` (`per_visitor` mặc định, hoặc `global`) chọn cách hiểu của Q-A22.
- Ngày tính theo `Asia/Ho_Chi_Minh`.

**Lý do:**
- Đáp ứng cả hai câu trả lời có thể có của Q-A22 mà không đổi code.
- Hàm thuần nên test được đúng hai yêu cầu của CLAUDE.md: luôn trả về một thông điệp hợp lệ, và cùng ngày thì cùng kết quả.
- HTML trang vẫn cache được, vì thông điệp tải riêng.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Chọn ngẫu nhiên hoàn toàn trong trình duyệt | Phải tải cả danh sách thông điệp xuống (có thể hàng trăm); không làm được chế độ "mọi người cùng một thông điệp" |
| Cron chọn sẵn thông điệp mỗi ngày và lưu D1 | Thêm bảng và cron, chỉ phục vụ chế độ `global` |
| Nhúng cả danh sách vào HTML | Trang nặng thêm theo số thông điệp |

**Hệ quả:**
- Nếu admin thêm hoặc tắt thông điệp giữa ngày, người chưa mở trang hôm đó có thể nhận thông điệp khác so với nếu mở trước. Người đã mở thì giữ nguyên nhờ localStorage.
- Trình duyệt chặn localStorage thì dùng chế độ `global` cho trình duyệt đó.

## TD-17. Cài đặt chung lưu trong D1, sửa trên trang quản trị; cấu hình kỹ thuật là biến môi trường

**Trạng thái:** Đã chốt (người bảo trì kỹ thuật, 30/11/2026). Theo quyết định này, F-AD10 (trước đây là ĐX) được làm ở lần xây dựng này.

**Quyết định:**
- **Cài đặt chung** gồm link Google Form chung (`booking_form_url`), link fanpage, link Messenger và email liên hệ, nằm trong bảng `site_settings` (một dòng) của D1. Chủ dự án (vai trò `owner`) sửa ở `/admin/settings`; lưu xong có hiệu lực ngay.
- Kiểm tra theo VAL-23 ở cả zod lẫn `CHECK` của D1: `booking_form_url` bắt buộc và phải là `https://`; các link khác là `https://` hoặc để trống.
- Module `settings` là nơi duy nhất cung cấp các link này; `BookingButton`, nút Messenger và chân trang đều đọc qua module.
- **Cấu hình kỹ thuật** (`SITE_NAME`, `MEDIA_BASE_URL`, `BLESSING_MODE`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`) vẫn là biến môi trường trong `wrangler.jsonc`. Module `config` kiểm tra bằng zod; sai thì Worker từ chối request và CI báo lỗi. Người bảo trì sửa.

**Lý do:**
- Khi khách đổi hoặc làm lại Google Form, chủ dự án tự đổi link, không phải nhờ người bảo trì deploy lại (EX-20, TR-02).
- Link form vẫn chỉ lưu một chỗ (Q-M22).
- Cấu hình kỹ thuật ít khi đổi, và đổi sai thì hỏng cả site, nên vẫn do người bảo trì giữ.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Mọi link là biến môi trường (bản nháp trước) | Mỗi lần đổi link phải nhờ người bảo trì sửa và deploy lại |
| Gộp vào bảng khoá – giá trị `site_content` | Mất kiểu dữ liệu và ràng buộc riêng của từng link (`https://`, email) |

**Hệ quả:**
- Chỉ `owner` sửa được. Đây là ngoại lệ duy nhất của TD-12, vì một link sai làm hỏng mọi nút "Đặt lịch".
- Mọi trang công khai đọc thêm một dòng `site_settings` trong cùng batch.
- F-AD10 là đề xuất ngoài brief (ĐX), chưa được khách duyệt trực tiếp. Khi cập nhật tài liệu yêu cầu, ghi nguồn là quyết định của người bảo trì kỹ thuật.

## TD-18. Kiểm tra dữ liệu bằng zod dùng chung và ràng buộc D1

**Trạng thái:** Đề xuất.

**Quyết định:**
- Schema zod cho mọi dữ liệu ghi nằm trong `src/shared/`. Island dùng để báo lỗi ngay trên form; Worker dùng lại để kiểm tra lần cuối.
- D1 có `CHECK`, `FOREIGN KEY`, `UNIQUE` làm lớp chặn cuối.
- Quy tắc không biểu diễn được bằng SQL nằm ở service (database-design.md mục 6).

**Lý do:** Quy tắc VAL- viết một lần, dùng hai nơi. Có ràng buộc ở D1 nên dữ liệu vẫn đúng kể cả khi có lỗi trong code.

**Phương án thay thế:** Chỉ kiểm tra ở server (form báo lỗi chậm, không thân thiện với người không rành kỹ thuật). Chỉ kiểm tra ở D1 (thông báo lỗi khó hiểu).

**Hệ quả:** Không có.

## TD-19. Phân lớp route → service → repository, không DI container

**Trạng thái:** Đề xuất.

**Quyết định:**
- Trang và endpoint gọi service.
- Service chứa quy tắc nghiệp vụ, batch ghi, audit, xoá cache.
- Repository là các hàm truy vấn Drizzle.
- Mỗi module một thư mục. Không dùng class, không dùng DI container; phụ thuộc truyền qua tham số (vd. `db`).

**Lý do:** Đủ tách để test service với D1 thật (pool Workers) và để route mỏng. Không thêm lớp trừu tượng chưa cần.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Gọi Drizzle thẳng trong trang và endpoint | Ít file hơn, nhưng quy tắc nghiệp vụ và audit bị rải nhiều nơi, dễ sót |
| Clean Architecture đầy đủ (entity, use case, port, adapter) | Quá nặng cho khoảng 10 bảng nội dung và một người bảo trì |

**Hệ quả:** Không có.

## TD-20. Không dùng cache server riêng, hàng đợi, công cụ tìm kiếm

**Trạng thái:** Đề xuất.

**Quyết định:** Không dùng Redis hay KV làm cache dữ liệu, không dùng Queues, Durable Objects, Cron Triggers (ngoài việc sao lưu chạy trên GitHub Actions), không dùng công cụ tìm kiếm.

**Lý do:**
- Cache HTML ở edge (TD-15) đã đủ.
- Không có việc nào chạy nền hay xử lý lâu.
- Không có tính năng tìm kiếm trong yêu cầu.

**Hệ quả:** Thêm khi có yêu cầu cụ thể, vd. chatbot (CON-03) hoặc lượng truy cập tăng mạnh.

## TD-21. Vitest với pool Workers và Astro Container API

**Trạng thái:** Đề xuất.

**Quyết định:**
- Unit test hàm thuần bằng Vitest.
- Integration test service và endpoint bằng `@cloudflare/vitest-plugin` (tên mới sau khi npm đổi tên gói, không phải dependency mới; D-14, theo quyết định của người bảo trì kỹ thuật (02/12/2026)): chạy trên workerd, D1 và R2 local, áp migration trước mỗi bộ test.
- Test render component bằng Astro Container API.
- Test end-to-end bằng `@playwright/test` trên khung hình điện thoại, chạy ở local và CI (D-02, theo quyết định của người bảo trì kỹ thuật (02/12/2026); đây là devDependency mới, đã được duyệt).
- Danh sách test bắt buộc ở system-architecture.md mục 10.

**Lý do:** Test chạy trên cùng runtime với production. Không cần mock D1.

**Phương án thay thế:** Mock D1 bằng SQLite trong Node (khác hành vi D1, dễ lọt lỗi). Playwright cho mọi thứ (chậm, khó chạy trong CI miễn phí): vì vậy Playwright chỉ dùng cho E2E trên khung hình điện thoại (D-02), không thay unit và integration test.

**Hệ quả:** Không có.

## TD-22. CI/CD bằng GitHub Actions và wrangler

**Trạng thái:** Đề xuất.

**Quyết định:**
- Pull request và mọi push: job `check` (ShellCheck `npm run lint:sh`, schema Drizzle khớp migration `npm run db:check`, `astro check`, ESLint, Prettier, Vitest `unit` và `workers`, sao lưu rồi khôi phục trên D1/R2 local `npm run test:backup`, build rồi `npm run test:flows`); sau đó hai job chạy song song: `e2e` (Playwright, Chromium và WebKit) và `budgets` (ngân sách JS/CSS).
- Push vào `main`: job `deploy` chạy khi ba job trên xanh **và** repository variable `DEPLOY_ENABLED = 'true'` (bật sau khi dựng môi trường; trước đó job bị bỏ qua, CI không đỏ). Thứ tự: kiểm `wrangler.jsonc` không còn giá trị giữ chỗ, build, áp migration D1, `wrangler deploy`, smoke test.
- Hai API token Cloudflare quyền tối thiểu, lưu trong GitHub Secrets: `CLOUDFLARE_API_TOKEN` cho deploy và `CLOUDFLARE_BACKUP_API_TOKEN` riêng cho sao lưu theo lịch (TD-23). Tách để token chạy theo lịch không deploy được Worker. Quyền cụ thể, secret và variable: [runbook](../operations/runbook.md) mục 2.2, 3.2.

**Lý do:** Một chỗ cho kiểm tra, deploy và sao lưu định kỳ (TD-23). Kiểm soát được thứ tự "migration trước, deploy sau".

**Phương án thay thế:** Workers Builds (CI có sẵn của Cloudflare). Đơn giản để deploy, nhưng vẫn cần nơi chạy sao lưu định kỳ và kiểm soát thứ tự migration. Dùng GitHub Actions cho tất cả thì gọn hơn.

**Hệ quả:** Repository nằm trên GitHub (riêng tư). Đây là tài khoản của người bảo trì, không phải của Reader.

## TD-23. Sao lưu bằng D1 Time Travel và bản xuất hằng tuần

**Trạng thái:** Đề xuất.

**Quyết định:**
- Dựa vào D1 Time Travel (khôi phục về bất kỳ phút nào trong 7 ngày, gói Free, không phí).
- Thêm một job GitHub Actions hằng tuần (`.github/workflows/backup.yml`, `scripts/backup.sh --remote`): chạy `wrangler d1 export --remote`, đẩy file SQL vào bucket riêng tư `tmt-backups`, đọc lại để kiểm, giữ 26 tuần bằng lifecycle rule. Job chỉ chạy khi repository variable `BACKUP_ENABLED = 'true'` và dùng token riêng `CLOUDFLARE_BACKUP_API_TOKEN` (quyền D1 và R2 tối thiểu), không dùng token deploy ([runbook](../operations/runbook.md) mục 3.1, 3.2).
- Media không sao lưu riêng: key không ghi đè, chỉ xoá được file không còn dùng.

**Lý do:** Time Travel không cần cấu hình nhưng chỉ giữ 7 ngày. Bản xuất hằng tuần che phần còn lại, ở dạng SQL đọc được, khôi phục được vào D1 mới hoặc SQLite bất kỳ.

**Phương án thay thế:**

| Phương án | Vì sao không chọn |
|---|---|
| Chỉ dùng Time Travel | Sai sót phát hiện sau 7 ngày thì không khôi phục được |
| Xuất bằng Cron Trigger trong Worker | Worker không có lệnh xuất D1 sẵn; phải gọi REST API kèm token, tức phải giữ bí mật trong Worker |
| Sao chép media sang bucket khác | Gấp đôi dung lượng; rủi ro mất media thấp |

**Hệ quả:** Quy trình khôi phục viết thành tài liệu vận hành (system-architecture.md mục 9.5).

## TD-24. Log có cấu trúc qua Workers Observability, cùng bảng `audit_log`

**Trạng thái:** Đề xuất.

**Quyết định:**
- Bật Workers Observability. Log ứng dụng dạng JSON một dòng, có `request_id`, không ghi dữ liệu nhạy cảm.
- Nhật ký nghiệp vụ (ai sửa gì) nằm trong bảng `audit_log`, lưu lâu dài.

**Lý do:**
- Có sẵn, miễn phí. Từ 01/12/2026, gói Free nhận 0,5 GB log/ngày, giữ 7 ngày.
- Nhật ký thay đổi cần lưu lâu hơn 7 ngày và phải xem được trong trang quản trị, nên đặt trong D1.

**Phương án thay thế:** Sentry hoặc công cụ APM khác (thêm nhà cung cấp, thêm script; chưa cần với lượng truy cập này). Gửi log sang R2 bằng Logpush (không có ở gói Free).

**Hệ quả:** Không có cảnh báo lỗi tự động; người bảo trì xem dashboard định kỳ. Giám sát uptime bên ngoài là tuỳ chọn.

## TD-25. ESLint, Prettier, `astro check`, npm

**Trạng thái:** Đề xuất.

**Quyết định:**
- TypeScript `strict`.
- ESLint với `typescript-eslint` và `eslint-plugin-astro`.
- Prettier với `prettier-plugin-astro`.
- `astro check` để kiểm tra kiểu cả file `.astro`.
- npm làm trình quản lý gói; lockfile được commit.

**Lý do:** Bộ công cụ mặc định của hệ sinh thái Astro và TypeScript (CLAUDE.md: dùng linter, formatter mặc định của hệ sinh thái).

**Phương án thay thế:** Biome (nhanh, một công cụ thay cả hai, nhưng hỗ trợ file `.astro` còn hạn chế). pnpm (nhanh hơn, nhưng thêm một công cụ phải cài).

**Hệ quả:** Lệnh build, lint, test cụ thể bổ sung vào CLAUDE.md khi bắt đầu triển khai.

## TD-26. Nhúng video qua link trong Markdown

**Trạng thái:** Đề xuất.

**Quyết định:** Trong trường Markdown, một dòng chỉ chứa link YouTube hoặc Facebook video được render thành khung video:
- Hiện ảnh xem trước; bấm mới tải trình phát.
- YouTube dùng `youtube-nocookie.com`.
- Chỉ nhận đúng hai tên miền này.

**Lý do:** Đáp ứng "nền tảng chèn được link video" (CON-03, F-G07, INT-09) mà không thêm trường mới; vị trí đặt video chưa rõ (Q-A18) và `video_url` là ĐX.

**Phương án thay thế:** Trường `video_url` riêng cho gói hoặc Reader: đợi Q-A18 và duyệt ĐX.

**Hệ quả:** CSP phải cho phép iframe từ hai tên miền này, và `img-src` phải thêm đúng `https://i.ytimg.com` để hiện ảnh chờ YouTube (`i.ytimg.com/vi/<id>/hqdefault.jpg`); đây là máy chủ ảnh chỉ đọc, không dùng `*` (D-16, theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Nếu phải bỏ, khung 16:9 để trống.

---

## Nguồn tham khảo

Giới hạn gói miễn phí kiểm tra ngày 30/11/2026. Cần kiểm tra lại khi bắt đầu triển khai, vì các giới hạn này hay thay đổi.

- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Workers Cache](https://developers.cloudflare.com/workers/cache/), [Purge and invalidate](https://developers.cloudflare.com/workers/cache/purge/), [Cache API: phạm vi một trung tâm dữ liệu](https://developers.cloudflare.com/workers/reference/how-the-cache-works/)
- [Cloudflare Access](https://www.cloudflare.com/products/zero-trust/access/), [One-time PIN](https://developers.cloudflare.com/cloudflare-one/identity/one-time-pin/)
- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), [Observability pricing](https://developers.cloudflare.com/observability/pricing/)
- [Astro: adapter Cloudflare](https://docs.astro.build/en/guides/integrations-guide/cloudflare/), [Cloudflare mua Astro (01/2026)](https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/)
- [OpenNext trên Cloudflare: giới hạn kích thước Worker](https://opennext.js.org/cloudflare/troubleshooting)
