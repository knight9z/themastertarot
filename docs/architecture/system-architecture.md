# Kiến trúc hệ thống

**Dự án:** The Masters Tarot, website giới thiệu dịch vụ trải bài
**Trạng thái:** v1.0 · đã duyệt 30/11/2026 (người bảo trì kỹ thuật) · cập nhật 02/12/2026 theo thiết kế giao diện duyệt nội bộ ([docs/design/](../design/))
**Nguồn yêu cầu:** bộ tài liệu v0.4 trong [docs/requirements/](../requirements/)
**Tài liệu cùng bộ:** [database-design.md](database-design.md) · [api-specification.md](api-specification.md) · [technical-decisions.md](technical-decisions.md)

## Cách đọc

- Mỗi quyết định kỹ thuật có mã `TD-` và nằm ở [technical-decisions.md](technical-decisions.md), kèm lý do và phương án thay thế. Rủi ro kiến trúc có mã `AR-` (mục 11). Hai tiền tố này mới; các mã yêu cầu (CON-, NFR-, INT-, F-, VAL-, Q-, TR-...) giữ nguyên nghĩa như trong `docs/requirements/`.
- Trạng thái quyết định:
  - **Đã chốt**: người bảo trì kỹ thuật chọn ngày 30/11/2026. Gồm nền tảng Cloudflare (Workers, D1, R2), TypeScript, cách dựng "một ứng dụng Astro gồm cả frontend và backend trên một Worker", và việc cài đặt chung sửa được trên trang quản trị (TD-17).
  - **Đề xuất**: kiến trúc sư đề xuất, được duyệt cùng bộ tài liệu này ngày 30/11/2026.
- Nhãn XN / GĐ / ĐX của yêu cầu vẫn áp dụng. Kiến trúc **không triển khai mục ĐX**; chỉ chừa chỗ để thêm khi khách duyệt. Chỗ nào phụ thuộc một mục ĐX đều ghi rõ.

## 1. Tóm tắt

Website là **một ứng dụng Astro chạy trên một Cloudflare Worker**. Worker làm ba việc: tạo HTML cho các trang công khai, phục vụ trang quản trị `/admin`, và cung cấp API quản trị `/api/admin/*`. Nội dung có cấu trúc lưu trong **D1** (SQLite). Ảnh và audio lưu trong **R2**. Người sửa nội dung đăng nhập qua **Cloudflare Access** bằng email và mã OTP; Reader không cần tài khoản GitHub. Mọi thành phần nằm trong gói miễn phí của Cloudflare (CON-05, NFR-08); khoản phí duy nhất là tên miền (CON-16).

Website vẫn **chỉ giới thiệu thông tin** (CON-13). Backend chỉ phục vụ nội dung và trang quản trị: không thu dữ liệu của Querent, không xử lý đăng ký, thanh toán hay gửi kết quả. Nút "Đặt lịch" vẫn mở Google Form chung của khách (INT-03, Q-M22).

### 1.1. Khác gì so với phương án A trong tài liệu yêu cầu

[requirements-analysis.md](../requirements/requirements-analysis.md) mục 6 chốt phương án A: website tĩnh và CMS dựa trên Git. Khách đã chấp nhận các điều kiện của A (Q-A21). Ngày 30/11/2026, người bảo trì kỹ thuật đổi sang kiến trúc trong tài liệu này vì **Reader không rành kỹ thuật và không có tài khoản GitHub**.

| Điểm | Phương án A (Q-A21) | Kiến trúc này |
|---|---|---|
| Nơi lưu nội dung | File Markdown/JSON trong Git | D1 (nội dung) và R2 (ảnh, audio) |
| Trang quản trị | CMS mã nguồn mở dựa trên Git | Trang quản trị viết riêng, cùng ứng dụng |
| Đăng nhập | Mỗi người một tài khoản GitHub | Email và mã OTP qua Cloudflare Access |
| Sửa xong hiện lên web sau | Vài phút (build lại site) | Ngay sau khi lưu |
| Chặn quyền theo Reader | Công cụ không hỗ trợ | Làm được, nhưng vẫn **không chặn** theo Q-A21. Chặn theo Reader là đề xuất F-AD13 (TD-12) |
| Ai sửa gì, khôi phục | Lịch sử Git | Bảng `audit_log`, D1 Time Travel và bản xuất D1 hằng tuần (mục 9.5) |
| Chi phí | $0 + tên miền | $0 + tên miền |
| Khối lượng code phải bảo trì | Ít | Nhiều hơn: giao diện quản trị, xác thực, upload, sao lưu |

Các điều kiện khách đã chấp nhận ở Q-A21 thay đổi theo hướng có lợi cho khách: không cần GitHub, sửa xong hiện ngay. Tài liệu yêu cầu cần cập nhật theo (mục 12). Báo khách về thay đổi này hay không là việc của người bảo trì.

## 2. Bối cảnh hệ thống

```mermaid
flowchart LR
    Q["Querent / khách truy cập<br/>điện thoại, trình duyệt trong Zalo, Facebook"]
    AD["Người sửa nội dung<br/>Reader, chủ dự án"]
    MT["Người bảo trì kỹ thuật"]

    subgraph CF["Cloudflare (gói miễn phí)"]
        ACC["Cloudflare Access<br/>OTP qua email"]
        WC["Workers Cache<br/>cache HTML công khai"]
        W["Worker tmt-web<br/>Astro SSR + API"]
        SA["Static Assets<br/>CSS, JS, font"]
        D1[("D1 tmt-content")]
        R2M[("R2 tmt-media<br/>media.&lt;tên-miền&gt;")]
        R2B[("R2 tmt-backups<br/>riêng tư")]
    end

    subgraph EXT["Bên ngoài, khách tự làm hoặc dịch vụ công khai"]
        GF["Google Form chung"]
        MS["Messenger m.me"]
        VID["YouTube / Facebook video"]
    end

    subgraph GH["GitHub"]
        REPO["Repository mã nguồn"]
        GA["GitHub Actions<br/>CI, deploy, sao lưu"]
    end

    Q -->|"HTTPS"| WC --> W
    Q --> SA
    Q -->|"ảnh, audio"| R2M
    AD -->|"/admin, /api/admin"| ACC --> W
    W --> D1
    W --> R2M
    Q -.->|"nút Đặt lịch"| GF
    Q -.->|"nút Messenger"| MS
    Q -.->|"video nhúng"| VID
    MT --> REPO --> GA
    GA -->|"wrangler deploy, migrations"| W
    GA -->|"xuất D1 hằng tuần"| R2B
```

Website không gọi Google Form, Gmail hay Messenger qua API. Nó chỉ dẫn link ra ngoài (INT-03, INT-07). Phần form, email, thanh toán và gửi kết quả nằm ngoài hệ thống (CON-13).

## 3. Thành phần

| Thành phần | Công nghệ | Vai trò | Giới hạn gói miễn phí liên quan (kiểm tra 30/11/2026) | TD |
|---|---|---|---|---|
| Worker `tmt-web` | Astro 7 với adapter `@astrojs/cloudflare` 14, TypeScript, runtime workerd có cờ `nodejs_compat` | Tạo HTML công khai, trang quản trị, API | 100.000 request/ngày; 10 ms CPU mỗi request; bundle Worker ≤ 3 MiB sau nén; 50 truy vấn D1 mỗi request | TD-01 đến TD-04 |
| Static Assets | Workers Static Assets | CSS, JS, font, icon, có hash trong tên file | Request tới static asset miễn phí, không giới hạn | TD-03 |
| Workers Cache | Cache đặt trước Worker | Cache HTML công khai; xoá theo tag khi nội dung đổi | Request phục vụ từ cache vẫn tính vào 100.000 request/ngày. Xoá theo tag: 5 lần/phút, gom tối đa 25 | TD-15 |
| D1 `tmt-content` | SQLite có quản lý | Nội dung có cấu trúc, người dùng quản trị, nhật ký thay đổi | Mỗi database 500 MB; 5 triệu dòng đọc/ngày; 100.000 dòng ghi/ngày; Time Travel 7 ngày | TD-07, TD-08 |
| R2 `tmt-media` | Object storage, công khai qua tên miền con `media.<tên-miền>` | Ảnh và audio | 10 GB; 1 triệu thao tác ghi, 10 triệu thao tác đọc/tháng; không tính phí băng thông | TD-13 |
| R2 `tmt-backups` | Object storage, riêng tư | Bản xuất D1 hằng tuần | Dùng chung hạn mức 10 GB | TD-23 |
| Cloudflare Access | Zero Trust, gói Free | Xác thực mọi request tới `/admin*` và `/api/admin/*` | Tối đa 50 người dùng | TD-11 |
| GitHub, GitHub Actions | | Mã nguồn, kiểm tra tự động, deploy, sao lưu định kỳ | Số phút miễn phí hằng tháng của GitHub | TD-22, TD-23 |

**Điều kiện về tên miền:** Workers Cache, Access theo đường dẫn, và R2 qua tên miền riêng đều cần tên miền được quản lý DNS trên Cloudflare (đổi nameserver sang Cloudflare, gói DNS miễn phí), trong cùng tài khoản với Worker. Khách mua tên miền ở đâu cũng được (CON-16, Q-M10), nhưng phải trỏ nameserver về Cloudflare. Chưa có tên miền thì Reader vẫn nhập nội dung được (mục 8, "Production trước khi có tên miền").

**Tài khoản Cloudflare:** theo Q-M10, khách tự quyết ai đứng tên tài khoản. Nên tạo mọi tài nguyên (Worker, D1, R2, Access) ngay trên tài khoản sẽ giữ lâu dài, rồi mời người bảo trì làm thành viên. Nếu phải chuyển tài khoản về sau thì phải xuất rồi nhập lại D1, chép R2, dựng lại ứng dụng Access và cấp quyền lại cho từng người sửa.

### 3.1. Thư viện

Chỉ thêm thư viện khi cần (CLAUDE.md). Danh sách đầy đủ cho bản đầu:

| Thư viện | Dùng cho | Chạy ở | TD |
|---|---|---|---|
| `astro` 7, `@astrojs/cloudflare` 14 | Framework, adapter Workers | Build, Worker | TD-03, D-21 (theo quyết định của người bảo trì kỹ thuật (08/12/2026)) |
| `@astrojs/preact` 6, `preact` | Component tương tác trong trang quản trị | Trình duyệt (trang admin) | TD-05 |
| `drizzle-orm`, `drizzle-kit` (dev) | Truy vấn D1 có kiểu, sinh migration | Worker, công cụ | TD-08 |
| `zod` (`zod@^4`, cài trực tiếp; island không phụ thuộc `astro/zod`) | Kiểm tra dữ liệu vào | Worker, trình duyệt | TD-18, D-14 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `markdown-it` | Chuyển Markdown thành HTML, tắt HTML thô | Worker; trình duyệt (tab "Xem trước" của trình soạn Markdown, chỉ trang admin) | TD-10 |
| `jose` | Xác minh JWT của Cloudflare Access | Worker | TD-11 |
| `wrangler` (dev) | Chạy thử, migration, deploy | Công cụ | TD-22 |
| `vitest`, `@cloudflare/vitest-plugin` (dev; tên mới sau khi npm đổi tên gói, không phải dependency mới) | Unit test và integration test trên workerd | Công cụ | TD-21, D-14 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `@playwright/test` (dev) | Test end-to-end trên khung hình điện thoại, chạy ở local và CI | Công cụ | TD-21, D-02 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `eslint`, `typescript-eslint`, `eslint-plugin-astro`, `prettier`, `prettier-plugin-astro` (dev) | Lint và format | Công cụ | TD-25 |

`typescript`, `@astrojs/check`, `@types/markdown-it` và các plugin ESLint, Prettier là công cụ phát triển, nằm ngoài danh sách thư viện runtime ở trên (D-14, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).

Không dùng thư viện UI, thư viện CSS, thư viện nén ảnh hay thư viện state management. Phiên bản: bản ổn định mới nhất khi bắt đầu triển khai, khoá trong lockfile.

**Astro 7 (D-21, theo quyết định của người bảo trì kỹ thuật (08/12/2026)):** trước khi ra mắt, nâng `astro` 6 lên 7, `@astrojs/cloudflare` 13 lên 14 và `@astrojs/preact` 5 lên 6 để đóng các advisory của `npm audit --omit=dev` (`astro`, `sharp`, `esbuild`); Astro 6 không còn nhận bản vá. Astro 7 build bằng Vite 8 và cần Node ≥ 22.23.4 cho công cụ (`.nvmrc`). Cấu hình giữ hành vi cũ:
- `compressHTML: true`: mặc định mới `'jsx'` bỏ khoảng trắng giữa các phần tử inline, làm dính chữ và sai tên đọc cho trình đọc màn hình (vd. "MèoTrung Hoa"). `true` giữ khoảng trắng giữa các phần tử inline; khác Astro 6 ở chỗ trình biên dịch mới để một dấu cách trong thân biểu thức (`.map`, `&&`, ternary) nơi Astro 6 không để. Rà soát T6.4 không thấy thay đổi nhìn thấy được; markup inline mới đặt trong biểu thức cần xem bằng mắt.
- `devToolbar: { enabled: false }`: chỉ ảnh hưởng `astro dev`.
- `imageService: 'passthrough'`, CSP ghép hash, `checkOrigin`, i18n, cache tag giữ nguyên.

Router của Astro 7 định tuyến theo đường dẫn đã giải mã hết, trùng `url.pathname` mà middleware dùng để xác thực (astro#17111), nên một đường dẫn mã hoá nhiều lần như `/admin/%2572eaders` tới đúng trang tương ứng sau khi đã qua cổng xác thực (mục 9.1).

## 4. Tổ chức module

### 4.1. Phân lớp

```mermaid
flowchart TD
    P["src/pages: trang Astro<br/>công khai và quản trị"] --> L["src/server/pages, src/server/admin:<br/>loader dựng dữ liệu trang"]
    A["src/pages/api: endpoint REST"] --> H["src/server/api: handler HTTP<br/>(withAdmin, đọc body, gọi service)"]
    L --> S
    H --> S
    MW["src/middleware.ts<br/>xác thực, header, log"] --> A
    MW --> P
    S["service: quy tắc nghiệp vụ,<br/>ghi audit, xoá cache"] --> R["repository: truy vấn Drizzle"]
    R --> DB[("D1")]
    S --> R2[("R2")]
    SH["src/shared: zod schema, hằng số,<br/>hàm thuần"] -.-> S
    SH -.-> ISL["island Preact (trình duyệt)"]
    ISL -->|"fetch JSON"| A
```

- **Trang và endpoint** (`src/pages/`) rất mỏng: trang gọi một loader, endpoint chỉ gọi `withAdmin` hoặc handler. Không chứa quy tắc nghiệp vụ, không gọi Drizzle trực tiếp.
- **Handler** (`src/server/api/`) đọc tham số và body (zod), gọi service, trả JSON hoặc JSON lỗi (api-specification.md mục 3.4). **Loader** dựng dữ liệu cho trang: `src/server/pages/` cho trang công khai (đọc D1 trực tiếp lúc render qua repository, không qua API), `src/server/admin/` cho trang quản trị (gọi hàm đọc của service).
- **Service** chứa quy tắc: kiểm tra VAL-, ghép các lệnh ghi thành một `batch` D1, ghi `audit_log`, xoá cache HTML. Service của module này chỉ gọi hàm đọc của module khác, không gọi repository của module khác.
- **Repository** gồm các hàm truy vấn thuần, nhóm theo module. Không dùng class, không dùng DI container (TD-19).
- **`src/shared/`** chứa thứ dùng được cả ở Worker lẫn trình duyệt: zod schema, enum, hàm thuần như `isRomanceTopic`. Island trong trang quản trị chỉ được import `src/shared/`, `src/i18n/`, `src/components/admin/**` và thư viện npm chạy ở trình duyệt; không bao giờ import `src/server/`, `src/config/` hay `cloudflare:workers` (TD-05).

### 4.2. Module

| Module | Phụ trách | Bảng D1 | Yêu cầu |
|---|---|---|---|
| `readers` | Hồ sơ Reader, công cụ của Reader, ảnh bộ bài, audio giới thiệu và audio hướng dẫn kết nối | `readers`, `reader_tools`, `reader_deck_photos` | F-A03 đến F-A06, F-P04, F-AD02, VAL-13, CON-14 |
| `packages` | Gói, Reader nhận gói | `packages`, `offerings` | F-S01 đến F-S03, F-AD03, VAL-14, VAL-20 đến VAL-22 |
| `catalog` | Dòng chảy, công cụ, nhóm dịch vụ | `lineages`, `tools`, `tool_photos`, `categories` | F-AD02, F-AD03 |
| `topics` | Danh sách chủ đề, chặn chủ đề tình cảm | `topics` | F-S01, F-G11, VAL-15 |
| `guides` | Hướng dẫn trải bài Tarot, bản đồ sao, Kinh Dịch | `draw_guides`, `draw_guide_infographics` | F-D01 đến F-D04, F-D06, F-AD06 |
| `blessings` | Thông điệp vũ trụ, chọn thông điệp trong ngày | `blessings` | F-U01, F-AD07, VAL-17, Q-A22 |
| `site-content` | Nội dung chung: sứ mệnh, triết lý, nguyên tắc trải bài, các bước, quy định | `site_content` | F-A01, F-A02, F-H06, F-P01 đến F-P05, F-AD05 |
| `media` | Upload, danh sách, xoá ảnh và audio | `media` | F-AD02, VAL-16 |
| `auth` | Xác minh JWT Access, tra người dùng quản trị | `admin_users` | F-AD01, NFR-09 |
| `audit` | Ghi và xem nhật ký thay đổi | `audit_log` | TR-18 (thay lịch sử Git) |
| `settings` | Cài đặt chung sửa được trên trang quản trị: link Google Form chung, fanpage, Messenger, email liên hệ. Là nơi duy nhất cung cấp các link này cho component | `site_settings` | F-AD10, INT-03, VAL-23, TD-17 |
| `config` (trong `src/config/`) | Đọc và kiểm tra cấu hình kỹ thuật từ biến môi trường: tên site, tên miền media, Access, `BLESSING_MODE` | — | TD-17 |

### 4.3. Cấu trúc thư mục

```
masterTarot/
├─ astro.config.mjs          # adapter Cloudflare, i18n, island Preact, security.checkOrigin
├─ wrangler.jsonc            # binding D1, R2; biến môi trường; route tên miền
├─ drizzle.config.ts
├─ migrations/               # SQL migration do drizzle-kit sinh, wrangler áp dụng; 0001_initial_content.sql là dữ liệu khởi tạo theo data-model.md mục 7 (D-13)
├─ seed/                     # chỉ script cấp quyền quản trị (mục 5.2); dữ liệu khởi tạo nằm ở migrations/0001_initial_content.sql (D-13, theo quyết định của người bảo trì kỹ thuật (02/12/2026))
├─ public/                   # favicon.svg (DS-140), robots.txt, _headers
├─ src/
│  ├─ middleware.ts          # request id, xác thực admin, header bảo mật, header cache
│  ├─ pages/
│  │  ├─ index.astro                 # Trang chủ
│  │  ├─ ve-chung-toi.astro          # Về chúng tôi, danh sách Reader
│  │  ├─ dich-vu/index.astro         # Danh mục gói
│  │  ├─ dich-vu/[id].astro          # Trang gói (`/dich-vu/{id}`, api-specification.md mục 4)
│  │  ├─ quy-trinh.astro
│  │  ├─ huong-dan-trai-bai.astro
│  │  ├─ thong-diep-vu-tru.astro
│  │  ├─ 404.astro, 500.astro
│  │  ├─ admin/…                     # trang quản trị (mục 4.4), gồm gate.astro và [...rest].astro
│  │  └─ api/
│  │     ├─ blessing/today.ts
│  │     ├─ health.ts
│  │     └─ admin/…                  # API quản trị: mỗi route chỉ gọi withAdmin và handler
│  ├─ layouts/               # PublicLayout, AdminLayout
│  ├─ components/
│  │  ├─ public/             # ReaderCard, PackageCard, BookingButton, ReaderListLink, AudioPlayer, BlessingBlock…
│  │  └─ admin/              # component quản trị (.astro) và island Preact: EntityForm, MediaPicker, MarkdownEditor, ListEditor…
│  ├─ scripts/               # script trình duyệt của trang công khai, không dùng framework: audio, blessing, details-anchor, nav, video (CMP mục 9)
│  ├─ server/                # chỉ chạy trên Worker
│  │  ├─ api/                # handler HTTP của API (đọc body, gọi service, trả JSON)
│  │  ├─ pages/              # loader của trang công khai
│  │  ├─ admin/              # loader của trang quản trị
│  │  ├─ db/                 # schema Drizzle, tạo client
│  │  ├─ modules/<module>/   # repository.ts, service.ts
│  │  └─ lib/                # errors, http, http-headers, origin, cache, logger, write (commitWrite)
│  ├─ shared/                # zod schema, enum, hằng số, hàm thuần dùng chung (cả render Markdown, mục 7.3; localize() trong localized.ts)
│  ├─ config/                # đọc, kiểm tra biến môi trường
│  ├─ i18n/                  # ui.vi.json, admin.vi.json, errors.vi.json (thông báo lỗi API, D-15, theo quyết định của người bảo trì kỹ thuật (02/12/2026)), routes.ts, t.ts (t(), ta(), te()); ui.en.json thêm ở giai đoạn 2 (tiếng Anh)
│  ├─ assets/fonts/          # font tự host
│  └─ styles/                # tokens.css (màu, font), fonts.css, global.css, public.css, admin.css
├─ scripts/                  # công cụ Node/bash, không phải code của Worker: backup.sh, smoke.sh, prepare-restore.mjs, check-budgets.mjs, check-deploy-config.mjs, check-migrations.mjs, render-guide.mjs
└─ tests/
   ├─ unit/                  # project unit (Node): hàm thuần, component Astro, island Preact
   ├─ workers/               # project workers (workerd, D1/R2 local): service, handler, loader
   ├─ flows/                 # project flows: Worker đã build
   ├─ e2e/                   # Playwright, khung hình điện thoại
   ├─ backup/                # sao lưu rồi khôi phục trên D1/R2 local
   └─ screenshots/           # chụp ảnh cho docs/operations/admin-guide.md
```

Lệnh chạy từng project test: bảng lệnh trong CLAUDE.md.

Mọi chuỗi hiển thị cho người dùng cuối, kể cả nhãn nút và thông báo lỗi trong trang quản trị, nằm trong `src/i18n/*.json`, không viết cứng trong component (CLAUDE.md, NFR-06).

### 4.4. Trang quản trị

Thiết kế cho điện thoại trước (NFR-01), viết bằng tiếng Việt, mỗi màn hình một việc. Mọi trang và API dưới `/admin` và `/api/admin` đi qua Cloudflare Access.

| Đường dẫn | Việc | Yêu cầu |
|---|---|---|
| `/admin` | Trang đầu: lối tắt "Hồ sơ của tôi" nếu người dùng là Reader; danh sách các mục quản trị | F-AD01 |
| `/admin/readers`, `/admin/readers/new`, `/admin/readers/[id]` | Danh sách, tạo, sửa hồ sơ Reader | F-AD02 |
| `/admin/packages`, `/admin/packages/new`, `/admin/packages/[id]` | Gói, giá, Reader nhận gói | F-AD03 |
| `/admin/catalog` | Dòng chảy, công cụ, nhóm dịch vụ | F-AD02, F-AD03 |
| `/admin/topics` | Chủ đề | F-AD05, VAL-15 |
| `/admin/guides`, `/admin/guides/[method]` | Danh sách ba hướng dẫn; sửa hướng dẫn trải bài và infographic. `[method]` ∈ `tarot`, `ban-do-sao`, `kinh-dich` (ánh xạ sang `method` của API: `tarot`, `astrology`, `i_ching`; api-specification.md mục 6.6) | F-AD06 |
| `/admin/content`, `/admin/content/[key]` | Danh sách các khoá nội dung chung; sửa từng khoá | F-AD05 |
| `/admin/blessings` | Thông điệp vũ trụ | F-AD07, VAL-17 |
| `/admin/media` | Thư viện ảnh và audio | F-AD02 |
| `/admin/settings` | Cài đặt chung: link Google Form chung, fanpage, Messenger, email liên hệ. Chỉ vai trò `owner` thấy và sửa được | F-AD10 |
| `/admin/history` | Nhật ký thay đổi, chỉ xem | TR-18 |
| `/admin/gate` | Route nội bộ, không mở trực tiếp (mở thẳng thì 404): middleware `rewrite` tới đây để render trang chặn 401, 403 và trang 500 quản trị (PG-24) | F-AD01, NFR-09 |
| `/admin/[...rest]` | Route bắt mọi đường dẫn `/admin/*` không có trang: 404 trong khung quản trị (PG-24) | |

- **Không có bản nháp và không có trang xem trước khi xuất bản.** Bấm lưu là nội dung lên web ngay (F-AD09 xem trước là ĐX). Sau khi lưu, trang hiện link "Xem trên website". Tab "Xem trước" trong ô Markdown (mục 7.3) chỉ cho xem chữ sẽ hiện thế nào, không phải F-AD09.
- Reader và gói có cờ `is_active`. Khi tạo mới, cờ này mặc định tắt, nên tạo một Reader hay gói chưa đủ nội dung không làm nó hiện trên web. Chỉ bật được `is_active` khi dữ liệu đủ theo VAL-13.
- Đăng xuất qua `/cdn-cgi/access/logout`.
- Các route `/admin/guides`, `/admin/guides/[method]`, `/admin/content/[key]` và quy ước slug quản trị ghi theo quyết định của người bảo trì kỹ thuật (02/12/2026) (D-04). Route quản trị chỉ ghi ở mục này, không thêm vào api-specification.md mục 4.

## 5. Luồng chính

### 5.1. Xem trang công khai

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant C as Workers Cache
    participant W as Worker (Astro)
    participant D as D1
    B->>C: GET /dich-vu/tarot-basic
    alt có trong cache
        C-->>B: HTML (không chạy Worker)
    else chưa có
        C->>W: chuyển request
        W->>D: một batch truy vấn đọc
        D-->>W: dữ liệu gói, Reader, cài đặt
        W->>W: render Astro, Markdown thành HTML
        W-->>C: HTML + Cache-Tag: site-html, s-maxage
        C-->>B: HTML
    end
    B->>B: tải CSS/JS từ Static Assets, ảnh từ media.<tên-miền>
```

- Mỗi trang gom mọi truy vấn đọc vào **một `batch` D1**, tức một lượt đi về (TD-07).
- HTML công khai trả `Cache-Tag: site-html` và `s-maxage` dài (đề xuất 1 ngày). Trình duyệt luôn hỏi lại (`max-age=0`) nên không giữ bản cũ.
- Trang 404 không cache lâu: `s-maxage=60` (60 giây) kèm `Cache-Tag: site-html`; status khác 200 và 404 (vd. 500) là `no-store` (api-specification.md mục 3.7).

### 5.2. Đăng nhập quản trị

```mermaid
sequenceDiagram
    participant U as Reader / chủ dự án
    participant A as Cloudflare Access
    participant W as Worker
    participant D as D1
    U->>A: mở /admin
    A-->>U: trang đăng nhập (nhập email)
    U->>A: email nằm trong danh sách được phép
    A-->>U: gửi mã OTP 6 số qua email (hết hạn sau 10 phút)
    U->>A: nhập mã
    A-->>U: đặt cookie phiên CF_Authorization
    U->>A: GET /admin (kèm cookie)
    A->>W: chuyển request + header Cf-Access-Jwt-Assertion
    W->>W: xác minh chữ ký JWT (JWKS của Access), aud, iss, exp
    W->>D: tìm admin_users theo email, is_active = 1
    W-->>U: trang quản trị (hoặc 403 nếu email chưa được cấp quyền)
```

- Access chặn từ ngoài Worker. Worker **vẫn tự xác minh JWT** cho mọi request admin. Có hai lớp kiểm tra nên kể cả khi cấu hình Access sai, request không có JWT hợp lệ vẫn bị từ chối.
- Thời hạn phiên Access đề xuất 30 ngày (GĐ), để Reader không phải nhập mã thường xuyên. Người bảo trì rút ngắn được trong dashboard.
- **Cấp quyền cho người mới** (người bảo trì làm, hiếm khi cần): (1) thêm email vào nhóm được phép trong chính sách Access; (2) thêm một dòng `admin_users` với vai trò `owner` hoặc `reader`, gắn với hồ sơ Reader nếu có, bằng script trong `seed/`. Khi Reader nghỉ: tắt `admin_users.is_active`, gỡ email khỏi Access, tắt `readers.is_active`.

### 5.3. Lưu nội dung

```mermaid
sequenceDiagram
    participant I as Island Preact
    participant W as Worker
    participant D as D1
    participant C as Workers Cache
    I->>W: PUT /api/admin/readers/meo (JSON + expected_updated_at)
    W->>W: middleware: xác minh JWT, tải người dùng
    W->>W: kiểm tra Origin, zod schema (VAL-)
    W->>D: đọc bản ghi hiện tại
    alt updated_at khác expected_updated_at
        W-->>I: 409 STALE_WRITE
    else hợp lệ
        W->>D: batch: cập nhật reader, thay reader_tools, thay reader_deck_photos, ghi audit_log
        D-->>W: ok (cả batch là một giao dịch)
        W->>C: ctx.waitUntil(purge tag site-html)
        W-->>I: 200 + bản ghi mới
    end
```

- Mọi thay đổi của một thao tác nằm trong **một `batch` D1**. D1 chạy batch như một giao dịch: lỗi một lệnh thì cả batch huỷ.
- Kiểm tra đụng độ dựa trên `updated_at`. Hai người cùng sửa một bản ghi thì người lưu sau nhận thông báo nội dung vừa được lưu ở nơi khác, thay vì âm thầm ghi đè. Phần đã sửa được giữ trong ô chỉ đọc để sao chép; nút Lưu khoá cho tới khi bấm "Tải lại bản mới nhất" (api-specification.md mục 3.3, DS-137). Việc đọc trước rồi ghi sau để lại một khe tranh chấp rất nhỏ; với khoảng 5 người sửa, mức này chấp nhận được.
- Xoá cache bị giới hạn tần suất (TD-15). Nếu bị giới hạn, Worker thử lại sau. HTML công khai có hạn cache 1 ngày làm lưới an toàn cuối cùng.

### 5.4. Upload ảnh và audio

```mermaid
sequenceDiagram
    participant I as Island MediaPicker
    participant W as Worker
    participant R as R2 tmt-media
    participant D as D1
    I->>I: (nếu F-AD08 được duyệt) nén, thu nhỏ ảnh trong trình duyệt
    I->>W: POST /api/admin/media (multipart: file, kind)
    W->>W: xác thực; kiểm tra kích thước, loại file theo magic bytes (VAL-16)
    W->>R: put images/<uuid>.webp, Content-Type, Cache-Control immutable
    W->>D: batch: insert media, insert audit_log
    W-->>I: 201 {id, url, kind, width, height}
    I->>I: gắn media id vào trường của form (chưa lưu form)
```

- Mỗi file có key ngẫu nhiên và không bao giờ bị ghi đè. Thay ảnh nghĩa là upload file mới rồi trỏ trường sang file đó. Vì vậy media cache được vĩnh viễn và không bao giờ cần xoá cache media.
- Không nhận SVG, vì SVG có thể chứa script.
- Nén ảnh trong trình duyệt và giới hạn dung lượng theo NFR-13 thuộc **F-AD08 (ĐX)**. Khi chưa được duyệt, Worker chỉ kiểm tra loại file (VAL-16) và một trần kỹ thuật 20 MB mỗi file để bảo vệ Worker (TD-14).

### 5.5. Thông điệp vũ trụ

```mermaid
sequenceDiagram
    participant B as Script trên trang
    participant L as localStorage
    participant W as Worker
    participant D as D1
    B->>L: đọc {date, id, text}
    alt có bản ghi của hôm nay (giờ Việt Nam)
        B->>B: hiện thông điệp đã lưu
    else chưa có
        B->>L: đọc hoặc tạo seed ngẫu nhiên của trình duyệt
        B->>W: GET /api/blessing/today?seed=...
        W->>D: danh sách id thông điệp đang bật
        W->>W: pickBlessing(ids, ngày VN, seed) → một id
        W->>D: đọc nội dung thông điệp đó
        W-->>B: {date, blessing: {id, text}}
        B->>L: lưu {date, id, text}
        B->>B: hiện thông điệp
    end
```

- `pickBlessing` là hàm thuần và tất định: cùng danh sách, cùng ngày, cùng seed thì luôn ra cùng một thông điệp. Đây là chỗ đặt test bắt buộc trong CLAUDE.md.
- Q-A22 còn mở, nên biến môi trường `BLESSING_MODE` chọn chế độ:
  - `per_visitor` (mặc định, GĐ): mỗi trình duyệt có seed riêng, nên mỗi người xem có thông điệp riêng trong ngày.
  - `global`: bỏ qua seed, nên mọi người thấy cùng một thông điệp.

  Khi khách trả lời Q-A22, chỉ cần đổi biến này, không sửa code.
- Nếu trình duyệt chặn localStorage (một số trình duyệt trong ứng dụng), script dùng chế độ không seed. Nhờ vậy thông điệp vẫn giữ nguyên trong ngày, chỉ không còn riêng cho từng người.
- "Ngày" tính theo múi giờ `Asia/Ho_Chi_Minh` (GĐ).
- Danh sách trống thì API trả `blessing: null`. Trang chủ ẩn khối thông điệp; trang `/thong-diep-vu-tru` vẫn hiện lá thông điệp trống kèm lời nhắn (EX-13, theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Trang quản trị không cho tắt thông điệp cuối cùng (VAL-17).

### 5.6. Nút "Đặt lịch" và link ra ngoài

| Nơi đặt nút | Đích | Nguồn đích |
|---|---|---|
| Thẻ Reader (F-A06), trang gói (F-S03) | Google Form chung | `site_settings.booking_form_url` trong D1; chủ dự án sửa ở `/admin/settings` (INT-03, VAL-23, F-AD10) |
| Trang chủ (F-H04), trang Quy trình (F-P01) | `/ve-chung-toi#reader` (danh sách Reader). Nhãn "Chọn Reader và đặt lịch" (DS-122) | Định tuyến nội bộ (Q-M22) |
| Gói không có Reader nào nhận (EX-10) | Không hiện nút; hiện "Sắp ra mắt" | — |
| Gói chưa có giá (EX-11) | Hiện "Liên hệ", dẫn tới Messenger | `site_settings.messenger_url` |

- Mọi nút dẫn tới Google Form dùng **một component** `BookingButton`, đọc link qua module `settings`. Nhờ vậy test VAL-23 chỉ cần kiểm tra một chỗ.
- Khi chủ dự án đổi link trên trang quản trị, cache HTML bị xoá như mọi thao tác ghi khác, nên mọi nút đổi theo ngay. Không phải deploy lại (EX-20).
- Link mở ở tab mới (`target="_blank" rel="noopener"`) (GĐ).
- Website không thêm tham số điền sẵn vào link (F-B02 Bỏ).

## 6. Cách frontend giao tiếp với backend

Frontend và backend nằm trong cùng một Worker (TD-02), nên phần lớn "giao tiếp" là gọi hàm, không qua HTTP:

| Nơi | Cách lấy dữ liệu | Ghi chú |
|---|---|---|
| Trang công khai | Trang Astro gọi hàm đọc của service (vd. `getPackagePage(slug, locale)`) ngay lúc render phía server | Không có API đọc công khai cho trang; HTML đã chứa đủ nội dung |
| Script trên trang công khai | `GET /api/blessing/today` | Endpoint công khai duy nhất phục vụ nội dung (cùng `/api/health`) |
| Trang quản trị, tải lần đầu | Trang Astro gọi hàm đọc của service, truyền dữ liệu ban đầu vào island Preact | Không cần gọi API khi mở form |
| Trang quản trị, khi lưu | Island gọi REST JSON `/api/admin/*` | Spec ở [api-specification.md](api-specification.md) |
| Upload | Island gửi `multipart/form-data` tới `/api/admin/media` | |

Zod schema của dữ liệu ghi nằm trong `src/shared/`. Island dùng schema này để báo lỗi ngay trên form; Worker dùng lại đúng schema đó để kiểm tra lần cuối. Nhờ vậy quy tắc VAL- chỉ viết một lần.

## 7. Quản lý dữ liệu

### 7.1. Loại dữ liệu và nơi lưu

| Loại | Ví dụ | Nơi lưu | Ai sửa | Cách sửa |
|---|---|---|---|---|
| Nội dung có cấu trúc | Reader, gói, chủ đề, hướng dẫn, thông điệp, nội dung chung | D1 | Reader (hồ sơ của mình, theo thoả thuận), chủ dự án (phần chung) (Q-A21) | Trang quản trị |
| Media | Ảnh thumbnail, ảnh bộ bài, audio, infographic | R2 `tmt-media`; metadata ở bảng `media` | Như trên | Trang quản trị |
| Cài đặt chung | Link Google Form chung, fanpage, Messenger, email liên hệ | Bảng `site_settings` trong D1 | Chủ dự án (vai trò `owner`) | Trang `/admin/settings`, có hiệu lực ngay (F-AD10, TD-17) |
| Cấu hình kỹ thuật | Tên site, `MEDIA_BASE_URL`, `BLESSING_MODE`, thông tin Access | Biến môi trường của Worker (`wrangler.jsonc`) | Người bảo trì | Sửa cấu hình rồi deploy (TD-17) |
| Chuỗi giao diện | Nhãn nút, tiêu đề mục, thông báo lỗi | `src/i18n/*.json` trong repo | Người bảo trì | Sửa file rồi deploy |
| Người dùng quản trị | Email, vai trò | Chính sách Access + bảng `admin_users` | Người bảo trì | Dashboard Access + script |
| Nhật ký | Ai sửa gì, lúc nào, trước và sau | Bảng `audit_log` | Hệ thống tự ghi | Chỉ xem |
| Dữ liệu vận hành | Đăng ký, thanh toán, kết quả | Google Form, Sheet, Gmail của khách | Khách | Ngoài website (CON-13) |
| Bí mật | Hai API token Cloudflare cho CI: deploy và sao lưu (mục 8) | GitHub Secrets | Người bảo trì | Worker không giữ bí mật nào lúc chạy: D1, R2 là binding; thông tin Access (team domain, AUD) không phải bí mật |

### 7.2. Nội dung đa ngôn ngữ

Mỗi trường cần dịch lưu dạng JSON `{"vi": "...", "en": "..."}`. `vi` bắt buộc; `en` để trống cho tới Giai đoạn 2 (VAL-19). Thêm tiếng Anh chỉ là điền khoá `en`, không đổi schema (NFR-06, TR-17, TD-09). Hàm `localize(field, locale)` lấy bản theo ngôn ngữ, thiếu thì dùng `vi`.

Định tuyến: tiếng Việt ở gốc (`/`), tiếng Anh dưới `/en/` (định tuyến i18n của Astro, `prefixDefaultLocale: false`). Bản đồ đường dẫn theo ngôn ngữ nằm ở `src/i18n/routes.ts`, nên `/ve-chung-toi` ứng với một đường dẫn tiếng Anh riêng. Giai đoạn 1 chưa tạo trang `/en/`.

### 7.3. Nội dung dài

Nội dung dài lưu dạng **Markdown** (TD-10). Worker chuyển sang HTML bằng `markdown-it` với HTML thô bị tắt và `breaks: true` (TD-10, D-05; theo quyết định của người bảo trì kỹ thuật (02/12/2026)), nên người sửa không chèn được script. Trình soạn thảo trong trang quản trị là ô văn bản kèm vài nút: đậm, nghiêng, danh sách, link, tiêu đề. Trong mỗi ô có hai tab "Soạn" và "Xem trước"; tab "Xem trước" hiện Markdown như trên website (theo quyết định của người bảo trì kỹ thuật (02/12/2026); không phải F-AD09). Để xem trước khớp với website và cùng quy tắc an toàn, hàm render (`markdown-it`, HTML thô tắt, nhúng video theo TD-26) là hàm thuần trong `src/shared/`, dùng chung cho Worker và island; ở tab "Xem trước" video chỉ hiện khung chờ, không tải trình phát.

**Nhúng video** (F-G07, INT-09): một dòng chỉ chứa link YouTube hoặc Facebook trong Markdown sẽ hiện thành video nhúng: tải lười, dùng `youtube-nocookie.com`, bấm mới tải trình phát. Cách này đáp ứng "nền tảng chèn được link video" mà không thêm trường mới (`video_url` vẫn là ĐX, Q-A18) (TD-26).

### 7.4. Migration và dữ liệu khởi tạo

- Schema viết bằng Drizzle trong `src/server/db/schema.ts`. `drizzle-kit generate` sinh file SQL vào `migrations/`; `wrangler d1 migrations apply` áp dụng lên D1 local, rồi lên production.
- Migration phải tương thích ngược ("mở rộng trước, thu hẹp sau"). Code cũ phải chạy được với schema mới, vì CI áp migration trước rồi mới deploy code.
- Dữ liệu khởi tạo nằm trong migration `migrations/0001_initial_content.sql` (D-13, theo quyết định của người bảo trì kỹ thuật (02/12/2026)), không có đường nạp thứ hai; thư mục `seed/` chỉ chứa script cấp quyền quản trị. Dữ liệu này theo [data-model.md](../requirements/data-model.md) mục 7: 3 dòng chảy, 3 Reader, 3 nhóm dịch vụ, 5 gói, offering theo Q-M03, 6 chủ đề, 3 hướng dẫn, các khoá nội dung chung kèm câu nguyên văn 5 bước đăng ký (bước 1 theo câu khách sửa, BR-17). Reader và gói trong dữ liệu khởi tạo để `is_active = 0` cho tới khi có đủ nội dung.

## 8. Môi trường, build và triển khai

| Môi trường | Cách chạy | D1, R2 | Đăng nhập admin |
|---|---|---|---|
| Local | `astro dev` chạy trên workerd | Bản local do Miniflare giả lập | Bỏ qua Access bằng biến `DEV_ADMIN_EMAIL`. Biến này chỉ được đọc khi chạy dev; code production bỏ qua nó |
| Production trước khi có tên miền | Chính Worker production, chạy ở `*.workers.dev` | `tmt-content`, `tmt-media` (media tạm phục vụ qua URL `r2.dev` của bucket) | Access bảo vệ **toàn bộ** hostname `workers.dev`, nên chỉ người sửa vào được, khách truy cập không thấy site |
| Production | Worker gắn tên miền riêng; **tắt** `workers.dev` và preview URL | `tmt-content`, `tmt-media`, `tmt-backups` | Cloudflare Access trên `/admin*`, `/api/admin/*` |
| Staging (tuỳ chọn) | Worker thứ hai, deploy từ nhánh `staging` | Database và bucket riêng | Access trên tên miền con |

Tắt `workers.dev` và preview URL để không ai vào được Worker mà không qua Access. Worker vẫn tự xác minh JWT (mục 5.2).

**Nhập nội dung trước khi có tên miền:** Reader nhập nội dung vào chính D1 và R2 của production, qua `workers.dev`. Khi tên miền đã trỏ về Cloudflare:
1. Gắn tên miền cho Worker và tạo tên miền con `media.` cho bucket.
2. Đổi `MEDIA_BASE_URL`.
3. Thu hẹp Access về `/admin*` và `/api/admin/*`.
4. Tắt `workers.dev`.

Không phải chuyển dữ liệu, vì cùng database và bucket, và URL media được ghép lúc đọc (database-design.md mục 5.15). Mã JWT Access đổi `aud` khi tạo ứng dụng Access mới cho tên miền, nên `ACCESS_AUD` cũng phải cập nhật.

**CI/CD với GitHub Actions** (TD-22):

1. Pull request và mọi push (`.github/workflows/ci.yml`): job `check` gồm cài đặt, ShellCheck (`npm run lint:sh`), schema Drizzle khớp migration (`npm run db:check`), `astro check` (kiểm tra kiểu), ESLint, Prettier (`--check`), Vitest (`unit`, `workers`), sao lưu rồi khôi phục trên D1/R2 local (`npm run test:backup`), build rồi `npm run test:flows`. Sau đó hai job song song: `e2e` (Playwright, Chromium và WebKit) và `budgets` (ngân sách JS/CSS, mục 9.2).
2. Push vào `main`, khi ba job trên xanh và repository variable `DEPLOY_ENABLED = 'true'` (trước khi dựng môi trường thì job bị bỏ qua): kiểm `wrangler.jsonc` không còn giá trị giữ chỗ, build, `wrangler d1 migrations apply --remote`, `wrangler deploy`, rồi smoke test: `GET /api/health` và `GET /` phải trả 200.
3. Lịch hằng tuần (`.github/workflows/backup.yml`, khi `BACKUP_ENABLED = 'true'`): xuất D1 sang `tmt-backups` (mục 9.5).

Hai API token Cloudflare quyền tối thiểu: token deploy (`CLOUDFLARE_API_TOKEN`) và token riêng của sao lưu (`CLOUDFLARE_BACKUP_API_TOKEN`), để token chạy theo lịch không deploy được Worker. Chi tiết secret, variable và quyền: [runbook](../operations/runbook.md) mục 2 và 3.

**Quay lui:** `wrangler rollback` để về bản Worker trước. Dữ liệu dùng D1 Time Travel (mục 9.5). Vì migration tương thích ngược, quay lui code không cần quay lui schema.

## 9. Yêu cầu phi chức năng

### 9.1. Bảo mật

| Mối nguy | Biện pháp | Liên quan |
|---|---|---|
| Người ngoài vào trang quản trị | Cloudflare Access ở edge cho `/admin*` và `/api/admin/*`. Worker tự xác minh JWT (chữ ký JWKS, `aud`, `iss`, `exp`) và kiểm tra `admin_users.is_active`. Tắt `workers.dev` và preview URL | NFR-09, F-AD01 |
| Đoán hoặc lộ mật khẩu | Không có mật khẩu: mã OTP dùng một lần, hết hạn sau 10 phút | NFR-09 |
| Giả mạo request (CSRF) | `security.checkOrigin` của Astro cho request ghi; API chỉ nhận JSON hoặc multipart; cookie Access là cookie của Cloudflare | |
| Chèn script (XSS) qua nội dung | Astro tự escape; Markdown render với HTML thô tắt; không nhận SVG; Content-Security-Policy chặt: script chỉ từ chính site, iframe chỉ YouTube và Facebook, ảnh và audio chỉ từ site và `media.<tên-miền>`; `img-src` thêm đúng `https://i.ytimg.com` (máy chủ ảnh chờ YouTube của khung video, TD-26), không dùng `*` (D-16, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | |
| File độc hại | Kiểm tra loại file bằng magic bytes, không tin phần mở rộng hay `Content-Type` của trình duyệt; chỉ nhận JPEG, PNG, WebP, MP3, M4A; tên file trên R2 là UUID | VAL-16 |
| Sửa nhầm hồ sơ của nhau | Không chặn theo Q-A21; mọi thay đổi ghi `audit_log` với email người sửa, bản trước và bản sau; khôi phục được | TR-18 |
| Rò rỉ bí mật | Worker không giữ bí mật lúc chạy; token CI nằm trong GitHub Secrets; không commit `.env` (chỉ `.env.example`) | CLAUDE.md |
| Dữ liệu cá nhân | Website không thu dữ liệu Querent, không có cookie theo dõi. localStorage chỉ lưu seed ngẫu nhiên và thông điệp đã xem. Log không ghi body của request | CON-13, NFR-10 |
| Header | HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` tắt camera, micro, vị trí; `X-Frame-Options: DENY` cho admin. Middleware đặt cho mọi response của Worker. File tĩnh (`/_astro/*`, font, `robots.txt`) do Workers Static Assets phục vụ thẳng, không qua Worker: `public/_headers` (rule `/*`) đặt HSTS, `nosniff`, `Referrer-Policy` cùng giá trị, không đặt CSP (review toàn nhánh, 08/12/2026) | |
| Cách phát CSP | Một chính sách duy nhất, phát bằng header `Content-Security-Policy` (cách (a) của F24, T2.6). `security.csp` của Astro (hash SHA-256) tính hash cho script inline, gồm script hydrate island, và đặt header cho trang SSR; middleware (`src/middleware.ts`) dựng chính sách chung (`default-src 'self'`, `object-src 'none'`, `img-src`, `media-src`, `frame-src`, `style-src 'self' 'unsafe-inline'`, `base-uri`, `form-action`, `frame-ancestors 'none'`) rồi thay `script-src 'self'` bằng `script-src` của Astro. Không có thẻ meta CSP; `script-src` không bao giờ có `'unsafe-inline'` hay `'unsafe-eval'` ở bản build. Response không do Astro render (API) giữ `script-src 'self'`. `astro dev` không sinh hash nên chỉ ở dev middleware nới `script-src` thêm `'unsafe-inline'`. Chatbot sau này (CON-03): thêm tên miền của chatbot vào `security.csp.scriptDirective.resources` trong `astro.config.mjs` (giữ `'self'`), middleware tự lấy theo | F24, CON-03 |
| Lạm dụng API công khai | `/api/blessing/today` chỉ đọc, kiểm tra `seed` (UUID, ≤ 64 ký tự). Nếu bị lạm dụng thì bật rule rate limiting của Cloudflare | |
| Xác thực hai lớp | OTP qua email là một lớp. Khuyên mỗi người bật xác thực hai lớp cho hộp thư của mình | NFR-09 |

### 9.2. Hiệu năng

Mục tiêu theo NFR-02 (ĐX): LCP Trang chủ ≤ 2,5 giây trên điện thoại tầm trung qua 4G. Các biện pháp dưới đây là cách làm chuẩn, không phải tính năng mới.

| Biện pháp | Chi tiết |
|---|---|
| Cache HTML ở edge | Workers Cache; lần xem sau không chạy Worker (TD-15) |
| Ít JavaScript ở trang công khai | Không dùng framework phía trình duyệt. "Chi tiết" dùng `<details>`; audio dùng `<audio preload="none">` nên chỉ tải khi bấm (INT-10); thông điệp vũ trụ một script nhỏ. Ngân sách: JS ≤ 20 KB, CSS ≤ 30 KB sau nén cho mỗi trang công khai |
| Ảnh | `loading="lazy"` trừ ảnh đầu trang; luôn có `width`/`height` để tránh nhảy bố cục. Nén ở trình duyệt khi F-AD08 được duyệt |
| Font | Một font nội dung và một font tiêu đề (DS-22, theo quyết định của người bảo trì kỹ thuật (02/12/2026)), đều có đủ dấu tiếng Việt, tự host trong Static Assets, woff2, chỉ lấy tập ký tự Latin và Vietnamese, chỉ các độ đậm đang dùng, `font-display: swap`. Tiền tải (`preload`) font nội dung. Font tiêu đề làm mỗi trang nặng thêm, ước tính vài chục KB sau nén cho mỗi file (con số ước tính, chưa đo); đo lại khi dựng khung, nếu vượt NFR-02 thì đổi sang các bản tĩnh (DS-22) |
| Truy vấn | Một batch D1 mỗi trang. Đặt D1 gần Việt Nam (location hint `apac`) |
| Media | Phục vụ thẳng từ R2 qua tên miền riêng, cache vĩnh viễn, không chạy Worker. Audio hỗ trợ Range nên tua được |
| CPU 10 ms | Cache HTML giữ phần lớn request khỏi phải render. Theo dõi CPU trong Workers Observability (AR-02) |

### 9.3. Khả năng mở rộng

| Khía cạnh | Thiết kế | Ngưỡng và việc cần làm khi chạm ngưỡng |
|---|---|---|
| Số Reader, gói, chủ đề | Toàn bộ là bản ghi D1; thêm hay bớt không sửa code (CON-14) | Không có ngưỡng thực tế |
| Lượt truy cập | 100.000 request Worker/ngày; static asset và media không tính | Khoảng 1.000 lượt xem/ngày dùng khoảng 2.000 request (trang và API thông điệp), tức 2% hạn mức. Vượt hạn mức thì cần Workers Paid ($5/tháng), phải trình khách theo CON-05 |
| Dữ liệu | Nội dung vài trăm dòng; `audit_log` vài nghìn dòng/năm | Rất xa giới hạn 500 MB |
| Media | 10 GB R2 | Khoảng 1.000 file audio 10 MB. Có thể dọn file không dùng |
| Người quản trị | Access Free 50 người | Hiện khoảng 4–5 người |
| Thêm tiếng Anh | Khoá `en` trong JSON, đường dẫn `/en/` | Không đổi schema (NFR-06) |
| Chatbot sau này (CON-03) | Layout có chỗ chèn script bên thứ ba | Cần nới CSP cho tên miền của chatbot: `script-src` qua `security.csp.scriptDirective.resources` trong `astro.config.mjs` (mục 9.1); các chỉ thị khác chatbot thường cần (`connect-src`, `frame-src`, `img-src`) sửa trong `securityHeaders` ở `src/server/lib/http-headers.ts`, vì middleware chỉ lấy `script-src` từ Astro |
| Dịch vụ riêng của Reader (Q-A13) | Chưa làm | Thêm bảng `special_services` bằng một migration khi khách quyết |

### 9.4. Logging và giám sát

- **Log ứng dụng:** dùng `console.log` dạng JSON một dòng, gồm `level`, `msg`, `request_id` (lấy từ `cf-ray`), `method`, `path`, `status`, `duration_ms`. Request admin ghi thêm `actor` (email). Không ghi body, cookie hay JWT. Thu bằng Workers Observability; theo bảng giá mới từ 01/12/2026, gói Free nhận 0,5 GB log/ngày và giữ 7 ngày.
- **Bị chặn ở trang quản trị:** mỗi lần trả 401/403 ghi một dòng `auth_denied` gồm `request_id`, `path`, `status`, `reason` (vd. tên lỗi của jose khi token hết hạn hoặc sai `aud`), thêm `email` khi là 403; không ghi token. Không tải được JWKS hoặc thiếu cấu hình Access là sự cố hạ tầng nên ghi mức `error`, các trường hợp khác mức `warn`.
- **Lỗi:** mọi lỗi không lường trước được ghi ở mức `error` kèm stack, rồi trả trang 500 hoặc JSON `INTERNAL_ERROR` cho người dùng; người dùng không thấy chi tiết lỗi.
- **Nhật ký nghiệp vụ:** `audit_log` trong D1 (ai, lúc nào, thao tác gì, bản trước và sau). Lưu lâu dài, khác với log ứng dụng chỉ giữ 7 ngày.
- **Theo dõi:** người bảo trì xem dashboard Workers (request, lỗi, CPU) và D1 (dòng đọc, dòng ghi). Một dịch vụ giám sát uptime bên ngoài gọi `/api/health` là tuỳ chọn. Analytics cho lượt truy cập (INT-13) là ĐX, chưa bật.

### 9.5. Sao lưu và khôi phục

| Dữ liệu | Cách sao lưu | Khôi phục | Mục tiêu |
|---|---|---|---|
| D1 | **Time Travel**: luôn bật, khôi phục về bất kỳ phút nào trong 7 ngày gần nhất (gói Free), không tốn phí | `wrangler d1 time-travel restore` | Mất tối đa 1 phút dữ liệu (RPO) nếu phát hiện trong 7 ngày |
| D1 | **Bản xuất hằng tuần**: GitHub Actions chạy `wrangler d1 export --remote`, đẩy file SQL vào `tmt-backups`, giữ 26 tuần bằng lifecycle rule của R2 | Tạo database mới từ file SQL (sắp lại bằng `scripts/prepare-restore.mjs`: bản xuất xếp bảng theo tên, bảng con có thể đứng trước bảng cha), đổi binding, deploy | RPO 7 ngày nếu sự cố phát hiện sau 7 ngày |
| R2 media | Key không bao giờ ghi đè. Trang quản trị chỉ xoá được file không còn dùng. R2 tự lưu nhiều bản | Upload lại từ máy người sửa nếu lỡ xoá | — |
| Mã nguồn, cấu hình | Git trên GitHub | Deploy lại commit cũ | — |
| Một bản ghi bị sửa nhầm | `audit_log` có bản trước | Người bảo trì dựng lại từ bản trước | — |

Mục tiêu khôi phục (RTO) đề xuất: ≤ 1 giờ trong giờ làm việc của người bảo trì. Quy trình sao lưu và khôi phục: [docs/operations/runbook.md](../operations/runbook.md) mục 3 (T7.3).

### 9.6. Các yêu cầu phi chức năng khác

| Mã | Đáp ứng thế nào |
|---|---|
| NFR-01 Ưu tiên mobile | CSS viết cho 360–430 px trước, giãn lên desktop. Trang quản trị cũng ưu tiên điện thoại |
| NFR-03 Tương thích | Không dùng API trình duyệt mới chưa phổ biến. Phải thử trên trình duyệt trong Zalo, Facebook, Messenger ở iOS và Android. Script thông điệp chịu được khi localStorage bị chặn |
| NFR-04 Tiếp cận | HTML ngữ nghĩa, `<details>` và `<audio>` gốc dùng được bằng bàn phím. Alt ảnh tự sinh từ ngữ cảnh (vd. "Ảnh đại diện của Mèo"); trường alt riêng là ĐX. Màu chữ nội dung đen (CON-15) |
| NFR-05 Bản địa hoá | Giá hiển thị bằng `formatVnd` (dùng `formatInteger`) trong `src/shared/format.ts`: tự nhóm chữ số bằng dấu chấm rồi thêm "đ", không dùng `Intl`/dữ liệu ICU, vd. 99000 → `99.000đ`; ngày dạng dd/mm/yyyy |
| NFR-07 Tự chỉnh sửa | Có trang quản trị; nội dung lên web ngay khi lưu |
| NFR-11 Vận hành | Không có server phải tự quản lý; sao lưu theo mục 9.5 |
| NFR-12 Chia sẻ, SEO | Mỗi trang có `<title>` và mô tả tiếng Việt. Thẻ Open Graph (F-G10, INT-12) là ĐX; HTML render phía server nên thêm được ngay khi duyệt |

## 10. Kiểm thử

| Loại | Công cụ | Phạm vi |
|---|---|---|
| Unit | Vitest | Hàm thuần: `pickBlessing`, `isRomanceTopic`, `localize`, đọc cấu hình, định dạng giá, render Markdown và nhúng video |
| Integration | Vitest + `@cloudflare/vitest-plugin` (D-14, theo quyết định của người bảo trì kỹ thuật (02/12/2026); chạy trên workerd, D1 và R2 local, áp migration trước mỗi bộ test) | Service và endpoint: xác thực, kiểm tra dữ liệu, mã lỗi, batch, audit, upload |
| Render component | Astro Container API trong Vitest | `BookingButton`, `ReaderListLink`, thẻ Reader, trang gói |
| End-to-end | `@playwright/test`, khung hình điện thoại | Chạy ở local và CI (D-02, theo quyết định của người bảo trì kỹ thuật (02/12/2026)); trước đây ghi "sau MVP, không bắt buộc" |

**Test bắt buộc theo CLAUDE.md:**

| Test | Cách kiểm |
|---|---|
| Nút "Đặt lịch" trên thẻ Reader và trang gói mở đúng link Google Form chung từ cấu hình (VAL-23) | Ghi một `booking_form_url` giả vào `site_settings`, render thẻ Reader và trang gói: mọi nút "Đặt lịch" có `href` đúng bằng giá trị đó. Đổi giá trị qua `PUT /api/admin/site-settings` rồi render lại: `href` đổi theo. Giá trị rỗng hoặc không phải `https://`: API trả 400 và D1 cũng từ chối. Người dùng vai trò `reader` gọi API này nhận 403 |
| Nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader (Q-M22) | Render hai trang; nút có `href="/ve-chung-toi#reader"` và không chứa link Google Form |
| Thông điệp vũ trụ luôn trả về một thông điệp hợp lệ từ danh sách | `pickBlessing` với danh sách 1 và N phần tử, nhiều seed và ngày: kết quả luôn thuộc danh sách. Danh sách rỗng trả `null` |
| Cùng một ngày trả về cùng một thông điệp (Q-A22) | Gọi `pickBlessing` nhiều lần với cùng ngày và cùng seed: kết quả giống nhau. Ở chế độ `global`, mọi seed ra cùng kết quả. Hai giờ khác nhau trong cùng một ngày giờ Việt Nam ra cùng kết quả |
| Danh sách chủ đề không bao giờ chứa chủ đề tình cảm | (1) `isRomanceTopic` nhận diện "Tình cảm", "tình yêu", "Người yêu", "hẹn hò", "Love", kể cả viết không dấu; (2) API tạo hoặc sửa chủ đề trả 400 với các tên đó; (3) hàm đọc chủ đề công khai lọc bỏ chúng kể cả khi đã nằm trong DB; (4) dữ liệu seed không chứa chủ đề nào như vậy |

## 11. Rủi ro kiến trúc

K = khả năng, Ả = ảnh hưởng (C cao, TB trung bình, T thấp).

| Mã | Rủi ro | K | Ả | Giảm thiểu |
|---|---|---|---|---|
| AR-01 | Cloudflare đổi giới hạn hoặc điều khoản gói miễn phí (cùng loại TR-09) | TB | TB | Theo dõi changelog; schema là SQLite chuẩn, xuất được; R2 tương thích S3; Astro có adapter Node nếu phải chuyển nền tảng |
| AR-02 | Render vượt 10 ms CPU, người xem gặp lỗi 1102 | T | C | Cache HTML; một batch truy vấn mỗi trang; theo dõi CPU sau khi ra mắt; trang nặng nhất (Trang chủ) đo thử trước khi ra mắt |
| AR-03 | Workers Cache là sản phẩm mới (2026), giới hạn có thể thay đổi | TB | T | Phương án dự phòng trong TD-15: Cache API với khoá theo phiên bản nội dung. Không cache thì website vẫn chạy, chỉ chậm hơn |
| AR-04 | Phụ thuộc Cloudflare (D1, R2, Access, Workers Cache) | TB | TB | Đã chấp nhận khi chọn nền tảng. Toàn bộ dữ liệu xuất được dạng SQL và file. Xác thực gói trong module `auth`, thay được bằng cách khác |
| AR-05 | Một người bảo trì giữ nhiều code hơn phương án A | C | TB | Ít thư viện, phân lớp rõ, test cho quy tắc quan trọng, tài liệu vận hành (cấp quyền, khôi phục, đổi link form) |
| AR-06 | Email OTP của Cloudflare vào thư rác, Reader không đăng nhập được | TB | T | Hướng dẫn Reader đánh dấu "không phải thư rác" cho địa chỉ gửi của Cloudflare; phiên 30 ngày để ít phải nhập mã |
| AR-07 | Mất lịch sử Git mà khách dựa vào khi chấp nhận TR-18 | C | T | `audit_log` lưu bản trước và sau; Time Travel 7 ngày; bản xuất hằng tuần |
| AR-08 | Tên miền chưa trỏ nameserver về Cloudflare thì không dùng được Workers Cache, Access theo đường dẫn và R2 qua tên miền riêng | TB | TB | Nêu điều kiện này với khách khi mua tên miền (mục 3). Trong lúc chờ, Reader nhập nội dung qua `workers.dev` có Access bảo vệ, không phải chuyển dữ liệu về sau (mục 8) |
| AR-09 | Ảnh chụp từ điện thoại vài MB làm trang chậm nếu F-AD08 chưa được duyệt | C | TB | Đề nghị khách duyệt F-AD08 và giới hạn NFR-13 trước khi Reader bắt đầu nhập nội dung |
| AR-10 | Kiểm tra VAL-13 chạy trước batch ghi: bỏ ảnh của công cụ cùng lúc với lưu một Reader đang bật chỉ có ảnh từ công cụ đó có thể để Reader đang hiển thị còn 0 ảnh bộ bài (review toàn nhánh 08/12/2026) | T | T | Đã chấp nhận: ít người sửa; trang sửa Reader báo mục còn thiếu ngay lần mở sau (DS-136). Xem lại nếu Q-A23 (F-AD13) đưa tới nhiều người sửa cùng lúc. Ghi ở database-design.md mục 6 |

## 12. Tác động tới tài liệu yêu cầu và CLAUDE.md

Chưa sửa các tài liệu dưới đây. Khi kiến trúc được duyệt, kế hoạch cập nhật được trình riêng theo quy tắc "thay đổi lớn" trong CLAUDE.md.

| Tài liệu | Cần cập nhật |
|---|---|
| [requirements-analysis.md](../requirements/requirements-analysis.md) | Mục 6: thêm phương án mới (website với backend riêng trên Cloudflare), ghi phương án A được thay và lý do. CON-17, NFR-07, NFR-09, NFR-11, INT-01, INT-02, INT-11: bỏ "tài khoản GitHub" và "vài phút"; thêm cách đăng nhập và sao lưu mới. TR-09, TR-18: biện pháp giảm thiểu mới. Thêm rủi ro về giới hạn gói Free và phụ thuộc Cloudflare (AR-01 đến AR-04) |
| [user-roles.md](../requirements/user-roles.md) | Reader đăng nhập bằng email và OTP; người bảo trì cấp quyền (thay cho "chủ kho nội dung cấp quyền GitHub"). Dòng "Sửa cài đặt chung" của ma trận phân quyền: chủ dự án sửa trên trang quản trị |
| [feature-list.md](../requirements/feature-list.md) | F-AD01 (cách đăng nhập), mục 9 (bỏ GitHub, sửa xong hiện ngay). F-AD10: chuyển từ ĐX sang làm ở lần xây dựng này, nguồn là quyết định của người bảo trì kỹ thuật (30/11/2026). Thêm F-AD13 (ĐX): chặn để Reader chỉ sửa được hồ sơ của mình |
| [user-flows.md](../requirements/user-flows.md) | UF-08, UF-09: các bước đăng nhập và cấp quyền mới. UF-08 bước 4 và EX-20: chủ dự án tự đổi link form trên trang quản trị |
| [data-model.md](../requirements/data-model.md) | Mục 1: nơi lưu là D1 và R2; trỏ sang database-design.md. Cài đặt chung: chủ dự án sửa trên trang quản trị (F-AD10) |
| [open-questions.md](../requirements/open-questions.md) | Câu hỏi mới cho khách: tên miền phải dùng DNS của Cloudflare; tài khoản Cloudflare đứng tên ai (nên chốt trước khi tạo tài nguyên); có duyệt F-AD08 và NFR-13 (nén ảnh, giới hạn dung lượng) không, nên chốt trước khi Reader bắt đầu nhập nội dung; có muốn bật F-AD13 không |
| [data-model.md](../requirements/data-model.md) VAL-16 | Audio nhận MP3 và M4A (đề xuất của kiến trúc, vẫn là GĐ) |
| [CLAUDE.md](../../CLAUDE.md) | Tình trạng dự án (đã chọn stack), lệnh build/lint/test, kiến trúc tổng quan, convention; thay các câu về GitHub và "vài phút"; thêm tiền tố mã TD- và AR- |

## 13. Việc để người triển khai tự quyết

- Tên cụ thể của component, hàm, file trong khuôn khổ cấu trúc ở mục 4.
- Cách dựng giao diện trang quản trị, miễn là ưu tiên điện thoại, tiếng Việt, mỗi màn hình một việc.
- Giá trị cụ thể của `s-maxage` (86400 giây). Thời gian thử lại khi xoá cache bị giới hạn: chờ lần lượt 5 giây rồi 15 giây (`[5000, 15000]`), tổng không quá 25 giây để nằm dưới cửa sổ 30 giây của `waitUntil`, ghi log `warn` mỗi lần lỗi (T2.5).
- Hàm băm trong `pickBlessing`, miễn là tất định và phân bố đều (vd. 4 byte đầu của SHA-256).
- Màu, font, phong cách ảnh: nhóm làm website đề xuất trong [docs/design/](../design/) (duyệt nội bộ 02/12/2026), khách góp ý (Q-M15). Kiến trúc chỉ yêu cầu đặt chúng thành biến trong `tokens.css`.
