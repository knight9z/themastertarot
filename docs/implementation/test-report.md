# Báo cáo kiểm thử phi chức năng và trên thiết bị thật (T6.3)

Phiên bản 1.1, ngày 08/12/2026 (1.1: sửa L-01..L-03, đo lại). Bản code đo: nhánh `feat/implementation`, sau commit `5972c89` (hết T6.2). Phần đo trên production làm ở T7.4; lỗi tìm được ghi thành task sửa trước T7.5 (mục 4).

Yêu cầu liên quan: NFR-01, NFR-02 (ĐX: chỉ biện pháp ở system-architecture.md mục 9.2 và ngân sách design-system.md mục 16.2), NFR-03, TR-06, NFR-04 (chỉ phần XN và phần trong system-architecture.md mục 9.6, design-system.md mục 4.2, DS-70, mục 13), AR-02, F24. Ghi chú của từng yêu cầu: implementation-plan.md mục 7.1.

Quy ước trạng thái:

- **Đạt (tự động)** hoặc **Đạt (đo trên máy)**: đã quan sát được, có ghi cách đo và bằng chứng.
- **Không đạt**: đã quan sát được lỗi; lỗi có mã ở mục 4.
- **Chưa kiểm — cần kiểm tay trên thiết bị thật**: cần điện thoại thật, trình duyệt trong ứng dụng hoặc trình đọc màn hình. Người bảo trì làm theo các bước ghi kèm rồi điền cột kết quả, thiết bị, phiên bản, ngày; lỗi thì đính ảnh chụp và thêm vào mục 4.

## 1. Môi trường đo trên máy

| Mục | Giá trị |
|---|---|
| Máy | Linux (WSL2), Node 22 |
| Bản chạy | `npm run build` rồi `wrangler dev -c wrangler.flows.jsonc` (wrangler 4.171.0) với D1 local riêng đã migrate và nạp `tests/e2e/fixtures/seed-e2e.sql`, Access giả trên máy; dựng bằng `tests/e2e/start-build-server.mjs` của T6.2. Header CSP là header production |
| Trình duyệt tự động | Playwright 1.65.2, Chromium 159.0.8154.6. WebKit không chạy được trên máy này (thiếu thư viện hệ thống, cần `sudo npx playwright install-deps`); phần WebKit chờ job `e2e` trên CI |
| Dữ liệu | Migration khởi tạo + seed-e2e.sql: 3 Reader đang hiện, gói `tarot-basic` đang hiện, chủ đề, thông điệp, hướng dẫn Tarot và Kinh Dịch, cài đặt chung; ảnh và audio trỏ `https://media.test` (trình duyệt tự động trả rỗng cho các URL này) |

## 2. Bảng kiểm

| Hạng mục | Cách kiểm | Đạt khi | Trạng thái | Kết quả, bằng chứng | Thiết bị | Phiên bản | Ngày |
|---|---|---|---|---|---|---|---|
| Ngân sách JS/CSS (design-system.md 16.2, system-architecture.md 9.2) | `npm run check:budgets` (mục 3.1); CI job `budgets` | Mỗi trang công khai JS ≤ 20 KB (20.480 B), CSS ≤ 30 KB (30.720 B) sau nén; 7 trang trả 200 | Đạt (đo trên máy) | Lớn nhất: Trang chủ JS 4.560 B, CSS 10.974 B. Bảng số đo ở mục 3.1 | Máy phát triển (mục 1) | Bản build ở commit `1f52ad0` (sau vòng sửa 1) | 08/12/2026 |
| NFR-03, TR-06: trình duyệt trong ứng dụng | Mục 3.6, bước A | Hiển thị đúng, audio phát được, thông điệp hiện, nút Đặt lịch mở Google Form | Chưa kiểm — cần kiểm tay trên thiết bị thật | | | | |
| NFR-04: bàn phím (Tab, Enter, Esc) qua mọi trang | Mục 3.6, bước B | Dùng được không cần chuột; focus luôn nhìn thấy (DS-93) | Chưa kiểm — cần kiểm tay trên thiết bị thật. Phần đã tự động ở T6.2 ghi ở mục 3.5 | | | | |
| NFR-04: VoiceOver hoặc TalkBack trên thẻ Reader, `<details>`, audio | Mục 3.6, bước C | Đọc đúng tên nút (DS-94), trạng thái mở/đóng của `<details>`, trạng thái audio; thông điệp vũ trụ được đọc (DS-98) | Chưa kiểm — cần kiểm tay trên thiết bị thật | | | | |
| NFR-04: tương phản các cặp màu | Tính lại từ `src/styles/tokens.css` (mục 3.3, bảng A) và quét màu chữ thực tế trên mọi trang (mục 3.3, bảng B) | Chữ ≥ 4,5:1 (chữ lớn ≥ 3:1) | Đạt (đo trên máy) | Mọi cặp ở design-system.md 4.2 khớp tới hai chữ số thập phân. Quét 7 trang công khai, trang 404 và 15 trang quản trị: 11 cặp chữ/nền, thấp nhất 6,64:1; một cặp mới so với 4.2 (`--lilac-200` trên `--ink`, 15,16:1) | Chromium 390 px (mục 1) | Chromium 159 | 08/12/2026 |
| NFR-01: không cuộn ngang ở 360, 390, 430 px | Playwright, mục 3.4 | `scrollWidth` của trang không lớn hơn chiều rộng khung hình | Đạt (tự động, Chromium) | 7 trang công khai, trang 404 và 15 trang quản trị, mọi `<details>` mở: không trang nào cuộn ngang ở cả 3 chiều rộng. WebKit và máy thật: xem dòng NFR-03 | Chromium giả lập điện thoại | Chromium 159 | 08/12/2026 |
| NFR-01: vùng chạm ≥ 44 px (DS-70, DS-71) | Playwright, mục 3.4 | Mọi vùng bấm ≥ 44 × 44 px, trừ ngoại lệ của DS-71 | Đạt (tự động, Chromium) sau khi sửa L-01, L-02, L-03 ở commit `1f52ad0`; các trạng thái chưa đo ở mục 3.4 thuộc bước B | Lần đo đầu: wordmark cao 43 px, link nhảy "Tarot" rộng 41 px, skip link cao 42 px (quản trị 41,6 px). Đo lại sau khi sửa: 165 × 44, 44 × 44, 225 × 44. Mọi vùng bấm khác đạt hoặc thuộc ngoại lệ (mục 3.4). E2E kiểm ba vùng này ở `public.spec.ts`, `admin.spec.ts` | Chromium giả lập điện thoại | Chromium 159 | 08/12/2026 |
| NFR-02, AR-02: Lighthouse mobile, LCP Trang chủ | Mục 3.6, bước D (Chrome DevTools, không thêm phụ thuộc); đo lại trên production ở T7.4 | LCP Trang chủ chỉ ghi số đo (mục tiêu ĐX ≤ 2,5 s) | Chưa kiểm — cần kiểm tay (Chrome DevTools trên máy có giao diện) | | | | |
| NFR-02, AR-02: CPU render Trang chủ | Log `request` (`duration_ms`) dưới `wrangler dev` (mục 3.2); CPU thật đọc ở Workers Observability ở T7.4 | CPU render Trang chủ dưới 10 ms | Chưa kết luận: chỉ có số đo gián tiếp | `duration_ms` của `/` qua 12 lần: lần đầu 30 ms (Worker vừa khởi động), 11 lần sau 6–16 ms, trung vị 8 ms. Đây không phải CPU time (mục 3.2) | Máy phát triển (mục 1) | wrangler 4.171.0 | 08/12/2026 |
| CSP và island (F24) | Tự động ở T6.2: `tests/e2e/csp.spec.ts` trên bản build + `wrangler dev` | Island quản trị hydrate, console không có lỗi CSP | Đạt (tự động, Chromium); WebKit chờ CI | `mobile-chromium` 2/2 test của csp.spec.ts đạt: 8 trang quản trị có `script-src` với hash, không `'unsafe-inline'`, không còn `astro-island[ssr]`, gõ vào form thì thanh lưu đổi trạng thái; 4 trang công khai chạy script, console sạch | Chromium giả lập Pixel 7, 390 × 844 | Chromium 159 | 08/12/2026 |

## 3. Chi tiết

### 3.1. Ngân sách JS và CSS

Cách đo (`scripts/check-budgets.mjs`, test ở `tests/unit/check-budgets.test.ts`):

- JS của trang: `<script src>` và `<link rel="modulepreload">` cùng origin, cộng mọi file chúng import tĩnh (đệ quy), cộng `<script>` inline kiểu JavaScript. Import tĩnh được tính vì script của Astro tách code dùng chung thành chunk (vd. script của `GuideSection` chỉ 121 B, import `details-anchor` 946 B); chỉ đọc `<script src>` sẽ đo thiếu. Import động không tính. Khối dữ liệu (JSON-LD) không tính.
- CSS của trang: `<link rel="stylesheet">` cùng origin và `<style>` inline.
- Mỗi file tính một lần mỗi trang; URL khác origin bỏ qua; file lấy từ `dist/client`. Mỗi file, mỗi khối inline nén gzip riêng (node:zlib, mức 9, cùng cách đo bản mẫu ở design-system.md 16.2) rồi cộng lại.
- Font không thuộc ngân sách JS/CSS nên không đo ở đây (Lighthouse ghi tổng dung lượng, mục 3.6 bước D).

Số đo ngày 08/12/2026 (`npm run check:budgets`, dữ liệu seed-e2e.sql), bản build ở commit `1f52ad0` (đã sửa L-01..L-03, CSS mỗi trang tăng 17 B so với lần đo đầu):

| Trang | JS (B gzip) | CSS (B gzip) | Ngân sách JS / CSS | Kết quả |
|---|---|---|---|---|
| `/` | 4.560 | 10.974 | 20.480 / 30.720 | Đạt |
| `/ve-chung-toi` | 2.903 | 7.714 | 20.480 / 30.720 | Đạt |
| `/dich-vu` | 1.398 | 6.802 | 20.480 / 30.720 | Đạt |
| `/dich-vu/tarot-basic` | 2.252 | 8.031 | 20.480 / 30.720 | Đạt |
| `/quy-trinh` | 1.398 | 5.846 | 20.480 / 30.720 | Đạt |
| `/huong-dan-trai-bai` | 2.049 | 6.933 | 20.480 / 30.720 | Đạt |
| `/thong-diep-vu-tru` | 2.321 | 5.635 | 20.480 / 30.720 | Đạt |

Ngân sách trong design-system.md 16.2 ("≤ 20 KB", "≤ 30 KB" sau nén) trùng với số của brief T6.3 (20.480 B, 30.720 B, 1 KB = 1.024 B). CI chặn khi vượt: job `budgets` trong `.github/workflows/ci.yml` chạy `npm run check:budgets`; trang khác 200 hoặc vượt ngân sách thì thoát mã 1 (đã thử bằng cách tạm hạ ngân sách JS xuống 2.048 B và thêm một trang không có: lệnh báo 404 và 5 trang vượt, thoát mã 1).

### 3.2. CPU render Trang chủ

Chạy thêm một `wrangler dev` trên cùng bản build và D1 của mục 1 nhưng không tắt log (máy chủ E2E đặt `WRANGLER_LOG=error` nên không in log `request`), gọi `/` 12 lần bằng `curl`. HTML không được cache trong Worker (cache ở edge theo header), nên lần nào Worker cũng render. Trường `duration_ms` của log `request` (src/middleware.ts): 30, 10, 10, 8, 7, 8, 6, 8, 7, 6, 16, 6 ms.

Giới hạn của số đo này: `duration_ms` là hiệu hai lần gọi `Date.now()`. Trên workerd, `Date.now()` chỉ tiến khi Worker chờ I/O, nên số này gồm thời gian chờ D1 local và không gồm phần CPU chạy sau lần I/O cuối. Nó không phải CPU time và không dùng để kết luận tiêu chí "dưới 10 ms". CPU time thật đọc ở Workers Observability (trường CPU time) trên production ở T7.4. Số đo chỉ cho thấy lần render bình thường không có chỗ chờ bất thường.

### 3.3. Độ tương phản

**Bảng A.** Tính bằng công thức độ chói tương đối WCAG 2.x trên mã hex đọc từ `src/styles/tokens.css` (script tạm, không commit). Mọi giá trị khớp design-system.md 4.2.

| Chữ / nền | Tỉ lệ | Ghi chú |
|---|---|---|
| `--ink` trên `--paper`, `--lilac-50`, `--lilac-100`, `--lilac-200`, `--gold-50` | 21,00; 19,18; 17,58; 15,16; 19,46 | |
| `--ink-soft` trên `--paper`, `--lilac-50`, `--lilac-100`, `--lilac-200` | 7,93; 7,24; 6,64; 5,72 | |
| `--gold-700` trên `--paper`, `--lilac-50`, `--lilac-100`, `--lilac-200`, `--gold-50` | 5,05; 4,61; 4,22; 3,64; 4,68 | Hai cặp dưới 4,5 chỉ đạt cho thành phần không phải chữ (icon, chevron; ≥ 3:1). Chữ màu `--gold-700` có ở số trong lá bài nhỏ (`MiniCard.astro`, `aria-hidden`) và marker của danh sách đánh số (`Prose.astro`, `ol ::marker`); các phần này nằm trên `--paper` (5,05:1) hoặc `--lilac-50` (4,61:1) nên đạt 4,5:1. Quét ở bảng B không gồm hai loại này (xem ghi chú bảng B) |
| `--danger-700` trên `--paper`, `--lilac-50`, `--danger-50` | 7,26; 6,63; 6,48 | |
| `--success-700` trên `--paper`, `--lilac-50`, `--success-50` | 6,50; 5,94; 5,91 | |
| `--ink` trên `--gold-500`, `--gold-400`, `--gold-600` | 8,75; 9,96; 7,02 | Nút vàng: thường, rê chuột, nhấn |
| `--paper` trên `--ink`, `--ink-soft` | 21,00; 7,93 | |
| `--lilac-200` trên `--ink` | 15,16 | Cặp mới, không có trong 4.2 (bảng B) |
| `--line-strong` trên `--paper` | 3,96 | Viền ô nhập, không phải chữ (≥ 3:1) |

**Bảng B.** Quét bằng Playwright (Chromium, 390 px; cùng lượt với mục 3.4): mọi nút chữ đang hiện trên 7 trang công khai, trang 404 và 15 trang quản trị, mọi `<details>` mở; màu nền lấy theo phần tử tổ tiên đầu tiên có nền (trộn nếu nền trong suốt một phần). Không gặp chữ nào nằm trên ảnh hoặc gradient. Phạm vi quét: chỉ nút chữ trong DOM, bỏ chữ trong vùng `aria-hidden`; vì vậy không có `::marker` (marker danh sách) và số trong lá bài nhỏ (`MiniCard`, `aria-hidden`), hai chỗ dùng chữ `--gold-700` (bảng A).

| Màu chữ trên nền (giá trị render) | Token | Tỉ lệ | Ví dụ |
|---|---|---|---|
| #554E61 trên #EFE8F9 | `--ink-soft` / `--lilac-100` | 6,64 | "Xem trước" (quản trị) |
| #554E61 trên #F7F3FC | `--ink-soft` / `--lilac-50` | 7,24 | Câu mở đầu thông điệp vũ trụ |
| #A4262C trên #FFFFFF | `--danger-700` / `--paper` | 7,26 | Nút "Xoá" (thư viện media) |
| #554E61 trên #FFFFFF | `--ink-soft` / `--paper` | 7,93 | "Trung Hoa" (dòng chảy) |
| #000000 trên #C9A24B | `--ink` / `--gold-500` | 8,75 | "Chọn Reader và đặt lịch" |
| #E2D6F4 trên #000000 | `--lilac-200` / `--ink` | 15,16 | Số đếm trong mục đang chọn của bộ lọc (`.seg-n`, danh sách thông điệp quản trị) |
| #000000 trên #EFE8F9 | `--ink` / `--lilac-100` | 17,58 | Trình phát audio |
| #000000 trên #F7F3FC | `--ink` / `--lilac-50` | 19,18 | Tiêu đề "Thông điệp vũ trụ" |
| #000000 trên #FBF6E9 | `--ink` / `--gold-50` | 19,46 | "Còn thiếu 1 mục" (quản trị) |
| #FFFFFF trên #000000 | `--paper` / `--ink` | 21,00 | Skip link |
| #000000 trên #FFFFFF | `--ink` / `--paper` | 21,00 | Chữ nội dung |

Ngoài token, mã nguồn chỉ có các màu thô sau, không cái nào là màu chữ: `#FFFFFF` của thẻ `meta theme-color`, nền đầu trang trắng 95% (`SiteHeader`), lớp ánh sáng trên nút vàng (`public.css`, `admin.css`). Chưa quét: trạng thái hover, focus, nút bị tắt, thông báo lỗi và thành công chỉ hiện sau thao tác; các cặp đó nằm trong bảng A.

### 3.4. Cuộn ngang và vùng chạm (NFR-01, DS-70, DS-71)

Cách đo: Playwright Chromium, khung hình 360 × 800, 390 × 800, 430 × 800 (`isMobile`, `hasTouch`, tỉ lệ điểm ảnh 2) trên bản build của mục 1. Trang: 7 trang công khai, một trang 404, 15 trang quản trị (`/admin`, `/admin/readers`, `/admin/readers/meo`, `/admin/readers/new`, `/admin/packages`, `/admin/packages/tarot-basic`, `/admin/packages/new`, `/admin/blessings`, `/admin/topics`, `/admin/catalog`, `/admin/media`, `/admin/settings`, `/admin/content`, `/admin/guides`, `/admin/history`). Sau khi tải xong, mở mọi `<details>` rồi đo. Script đo tạm, không commit.

- Cuộn ngang: so `document.documentElement.scrollWidth` với `clientWidth` và tìm phần tử có cạnh ra ngoài khung hình. Kết quả: 23 trang × 3 chiều rộng đều không cuộn ngang, không phần tử nào tràn.
- Vùng chạm: đo hộp của mọi `a[href]`, `button`, `summary`, ô nhập, `[role=button]`, phần tử có `tabindex`; checkbox và radio có `label` bọc ngoài thì tính theo nhãn. Kết quả dưới 44 px ở lần đo đầu (commit `3b41a8b`):

| Phần tử | Kích thước | Trang | Đánh giá |
|---|---|---|---|
| Wordmark "The Masters Tarot" ở đầu trang công khai | 165 × 43 | Mọi trang công khai, cả 3 chiều rộng | **Lỗi L-01** (DS-70). Đã sửa: 165 × 44 |
| Link nhảy "Tarot" ở đầu trang (`.page-intro-links`) | 41 × 44 | `/huong-dan-trai-bai`, cả 3 chiều rộng | **Lỗi L-02** (DS-70; DS-71: link đứng riêng không được miễn). Đã sửa: 44 × 44 |
| Skip link "Bỏ qua tới nội dung chính" | 225 × 42 (quản trị 225 × 41,6) | Mọi trang công khai và quản trị | **Lỗi L-03** (DS-70), mức thấp: chỉ hiện khi focus bằng bàn phím. Đã sửa: 225 × 44 cả hai |
| Link tên gói `.pkg-link` | 109 × 26 (chữ) | `/`, `/dich-vu` | Đạt: `::after` phủ cả hàng gói (`inset: 0`), vùng bấm là cả hàng |
| Công tắc `input.switch` | 52 × 32 | Form Reader, form gói | Đạt theo CMP-66 và DS-71: nhãn bấm được cao 44 px |
| Link trong câu chữ ("Xem các gói" ở đoạn kết quả `/quy-trinh`, "Danh mục", "Chọn Reader", "Nội dung chung, mục Ranh giới chủ đề" trong gợi ý quản trị) | cao 18–39 | | Đạt: ngoại lệ link trong dòng chữ (DS-71, WCAG 2.5.8) |

Cả ba lỗi vẫn đạt mức tối thiểu 24 px của WCAG 2.2 AA (2.5.8); chỉ chưa đạt quy tắc 44 px của dự án (DS-70). Đã sửa ở vòng sửa 1 (commit `1f52ad0`, mục 4). Đo lại cùng cách trên bản build mới, ngày 08/12/2026: 23 trang × 3 chiều rộng vẫn không cuộn ngang; danh sách dưới 44 px chỉ còn `.pkg-link`, `.switch` và link trong câu chữ (đều đạt theo bảng trên); wordmark 165 × 44, link "Tarot" 44 × 44 (link "Kinh Dịch" bên cạnh 73 × 44), skip link khi nhận focus 225 × 44 ở trang công khai và quản trị, ở cả 360, 390, 430 px; chiều cao đầu trang không đổi.

Trạng thái chưa đo (chỉ hiện sau thao tác; bước B ở mục 3.6 kiểm tay):

- Menu điện thoại của trang công khai đang mở (sheet `#nav-sheet`). T6.2 đã kiểm menu mở, Esc đóng, focus trở về nút Menu, nhưng chưa đo vùng chạm khi menu mở.
- Menu quản trị đang mở (sheet điều hướng quản trị dưới 1024 px).
- Hộp thoại xác nhận (`ConfirmDialog`: nút an toàn, nút xoá).
- Snackbar (`.toast`, `Snackbar.tsx`): hiện chỉ có chữ, không có nút; kiểm lại nếu sau này thêm nút hành động.
- Thông báo lỗi, thông báo 409 và các nút bên trong chúng.

### 3.5. Phần NFR-04 đã tự động ở T6.2 (Chromium)

Không thay cho kiểm tay ở mục 3.6 bước B, C; chỉ ghi để người kiểm biết phần nào đã có test:

- Menu điện thoại: mở, Esc đóng, focus trở về nút Menu (`public.spec.ts`).
- `<details>` mở theo anchor (`/huong-dan-trai-bai#kinh-dich`), Chi tiết của Reader mở rồi thu gọn (`public.spec.ts`).
- Quản trị: lưu xong focus ở lại nút Lưu hoặc đúng ô vừa nhập; xoá lỗi thì focus tới thông báo (`admin.spec.ts`).
- Vùng chạm của wordmark, skip link (công khai, quản trị) và link nhảy "Tarot" ≥ 44 px (thêm ở vòng sửa 1 của T6.3).
- Chạy lại ngày 08/12/2026: `npx playwright test --project=mobile-chromium` 21/21 đạt; sau vòng sửa 1 (`1f52ad0`) 23/23 đạt.

### 3.6. Các bước kiểm tay cho người bảo trì

Chuẩn bị: bản đã deploy (staging hoặc production ở T7.4) có đủ dữ liệu thật, hoặc bản build chạy trên máy (`node tests/e2e/start-build-server.mjs` rồi mở `http://<IP máy>:4330` từ điện thoại cùng mạng; cổng mặc định chỉ nghe `localhost`, nên với điện thoại thật dùng bản deploy là dễ nhất). Mỗi lần kiểm ghi một dòng vào bảng mục 5.

**Bước A. NFR-03, TR-06: trình duyệt trong ứng dụng và trình duyệt điện thoại.** Môi trường: Zalo, Facebook, Messenger trên iOS và trên Android; Safari trên iOS; Chrome trên Android (8 tổ hợp).

1. Gửi link Trang chủ vào một cuộc trò chuyện (Zalo, Messenger) hoặc một bài đăng (Facebook), bấm link để mở bằng trình duyệt trong ứng dụng.
2. Mở lần lượt 7 trang công khai: `/`, `/ve-chung-toi`, `/dich-vu`, `/dich-vu/tarot-basic`, `/quy-trinh`, `/huong-dan-trai-bai`, `/thong-diep-vu-tru`. Mỗi trang: chữ tiếng Việt có dấu đúng, font tiêu đề và font nội dung tải được, không cuộn ngang, ảnh hiện.
3. Mở menu, chuyển trang bằng menu, đóng menu.
4. `/ve-chung-toi`: bấm phát audio của một Reader, nghe vài giây; bấm phát Reader khác thì Reader trước dừng. Mở "Chi tiết" của một Reader.
5. `/thong-diep-vu-tru` và Trang chủ: thông điệp vũ trụ hiện (không kẹt ở trạng thái đang tải). Tải lại trang: vẫn là thông điệp đó.
6. Thẻ Reader và trang gói: bấm "Đặt lịch" → Google Form chung mở (tab mới hoặc trình duyệt ngoài, tuỳ ứng dụng). Ghi lại ứng dụng mở form theo cách nào.
7. Trang chủ và `/quy-trinh`: nút đặt lịch dẫn tới danh sách Reader.
8. Nút Messenger mở được Messenger của fanpage.
9. Mở `/admin`: trang đăng nhập Cloudflare Access hiện; nhập email được cấp, nhận mã OTP, đăng nhập được, island quản trị dùng được (sửa một ô thì thanh lưu báo "Có thay đổi chưa lưu"; không cần bấm Lưu). Ghi rõ nếu trình duyệt trong ứng dụng không giữ được phiên đăng nhập.
10. Đạt khi mọi bước trên đúng. Lỗi thì chụp màn hình, ghi ứng dụng, phiên bản ứng dụng, hệ điều hành.

**Bước B. NFR-04: bàn phím.** Môi trường: máy tính, Chrome và Safari hoặc Firefox, không dùng chuột.

1. Mở từng trang công khai; Tab đầu tiên hiện skip link "Bỏ qua tới nội dung chính", Enter thì focus nhảy vào nội dung chính.
2. Tab qua toàn trang: thứ tự focus theo thứ tự đọc, viền focus 2 px màu đen luôn nhìn thấy (DS-93), không có phần tử ẩn nhận focus.
3. Thu cửa sổ dưới 768 px: Tab tới nút Menu, Enter mở, Tab qua các mục, Esc đóng, focus về nút Menu (DS-100).
4. `<details>`: Enter hoặc Space mở và đóng. Audio: Enter phát và dừng.
5. Nút "Đặt lịch": Enter mở form ở tab mới.
6. Quản trị: Tab qua form Reader, sửa một ô, Tab tới nút Lưu, Enter lưu; hộp thoại xoá mở bằng Enter, Esc đóng, focus trở về nút đã mở (DS-99).
7. Vùng chạm ở các trạng thái mục 3.4 chưa đo (trên điện thoại hoặc DevTools khung hình 360 px, công cụ đo hộp phần tử): menu điện thoại công khai đang mở, menu quản trị đang mở, hộp thoại xác nhận, Snackbar (nếu có nút), thông báo lỗi và 409. Mỗi vùng bấm ≥ 44 × 44 px (DS-70), trừ link trong câu chữ (DS-71).
8. Đạt khi làm được mọi việc trên chỉ bằng bàn phím và mọi vùng bấm ở bước 7 đạt.

**Bước C. NFR-04: trình đọc màn hình.** Môi trường: VoiceOver trên iPhone (Safari) và TalkBack trên Android (Chrome).

1. `/ve-chung-toi`: vuốt qua một thẻ Reader. Nghe đúng: tên Reader là tiêu đề, ảnh có alt "Ảnh đại diện của …", nút đọc là "Đặt lịch với … (mở form đăng ký ở tab mới)", "Chi tiết về …", nút audio có tên riêng của Reader (DS-94, DS-97).
2. Kích hoạt "Chi tiết": trình đọc báo trạng thái mở/đóng.
3. Phát audio: nút đổi tên (phát/dừng); khi lỗi có thông báo (DS-98).
4. `/huong-dan-trai-bai`: các mục `<details>` báo mở/đóng.
5. `/thong-diep-vu-tru`: thông điệp được đọc khi hiện (`aria-live="polite"`).
6. Đạt khi mọi tên và trạng thái trên được đọc đúng, không có nút không tên.

**Bước D. NFR-02, AR-02: Lighthouse mobile.** Không thêm phụ thuộc: dùng Lighthouse có sẵn trong Chrome DevTools.

1. Chạy bản build: `node tests/e2e/start-build-server.mjs`, chờ `http://localhost:4330/api/health` trả 200.
2. Mở `http://localhost:4330/` trong Chrome ở cửa sổ ẩn danh (tránh tiện ích làm sai số), DevTools → Lighthouse → chế độ Navigation, thiết bị Mobile, chọn Performance và Accessibility → Analyze.
3. Ghi LCP, tổng dung lượng tải (font gồm trong đó), điểm Performance và Accessibility vào mục 5. Mục tiêu ĐX: LCP ≤ 2,5 s; ở đây chỉ ghi số. Số trên máy local không phản ánh mạng 4G thật; T7.4 đo lại trên production bằng cùng cách.
4. CPU render: trên production (T7.4), Cloudflare dashboard → Workers → Observability, lọc đường dẫn `/`, ghi CPU time trung vị và p99 (tiêu chí: dưới 10 ms).

## 4. Lỗi tìm được

Cả ba lỗi là CSS, mức thấp (vẫn đạt WCAG 2.5.8 AA). Đã sửa ở vòng sửa 1 của T6.3 (commit `1f52ad0`), trước T7.5. E2E giữ không tái phát: `tests/e2e/public.spec.ts` (wordmark, skip link, link nhảy "Tarot") và `tests/e2e/admin.spec.ts` (skip link quản trị).

| Mã | Lỗi | Bằng chứng | Cách sửa | Trạng thái |
|---|---|---|---|---|
| L-01 | Wordmark ở đầu trang công khai cao 43 px, dưới 44 px (DS-70) | Mục 3.4: 165 × 43 ở 360, 390, 430 px. `SiteHeader.astro`: `padding-block: 12px` với `line-height: 1` và cỡ chữ 19 px | `.wordmark` thêm `display: flex; align-items: center; min-height: 44px` (`SiteHeader.astro`) | Đã sửa (`1f52ad0`): 165 × 44 |
| L-02 | Link nhảy "Tarot" đầu trang `/huong-dan-trai-bai` rộng 41 px, dưới 44 px (DS-70, DS-71) | Mục 3.4: 41 × 44; chữ ngắn và `.link--standalone` chỉ có `min-height` | `.link--standalone` thêm `min-width: 44px; justify-content: center` (`public.css`) | Đã sửa (`1f52ad0`): 44 × 44 |
| L-03 | Skip link cao 42 px, dưới 44 px (DS-70) | Mục 3.4: 225 × 42 ở mọi trang; `.skip-link` padding 8 px | `.skip-link` thêm `display: inline-flex; align-items: center; min-height: 44px` (`public.css`, `admin.css`) | Đã sửa (`1f52ad0`): 225 × 44 |

## 5. Nhật ký kiểm tay

Người kiểm điền mỗi lần kiểm một dòng. Lỗi thì đính ảnh chụp và thêm mã lỗi mới vào mục 4.

| Ngày | Người kiểm | Bước (mục 3.6) | Thiết bị | Hệ điều hành, phiên bản | Ứng dụng hoặc trình duyệt, phiên bản | Đạt / Không | Ghi chú, ảnh chụp |
|---|---|---|---|---|---|---|---|
| | | A: Zalo trên iOS | | | | | |
| | | A: Facebook trên iOS | | | | | |
| | | A: Messenger trên iOS | | | | | |
| | | A: Safari trên iOS | | | | | |
| | | A: Zalo trên Android | | | | | |
| | | A: Facebook trên Android | | | | | |
| | | A: Messenger trên Android | | | | | |
| | | A: Chrome trên Android | | | | | |
| | | B: bàn phím | | | | | |
| | | C: VoiceOver | | | | | |
| | | C: TalkBack | | | | | |
| | | D: Lighthouse (bản build trên máy) | | | | | |
