# Đặc tả trang

**Trạng thái:** v1.0 · đã duyệt nội bộ 02/12/2026 · chờ khách góp ý (Q-M15)
**Liên quan:** [design-summary.md](design-summary.md) (bản tóm tắt cho khách) · [design-system.md](design-system.md) (quy tắc thiết kế, mã DS-) · [component-library.md](component-library.md) (component, mã CMP-) · [bản mẫu giao diện](prototype/home.html) (HTML tĩnh, thư mục [prototype/](prototype/))
**Nguồn:** [feature-list.md](../requirements/feature-list.md) (F-) · [user-flows.md](../requirements/user-flows.md) (UF-, BR-, EX-) · [data-model.md](../requirements/data-model.md) (VAL-) · [open-questions.md](../requirements/open-questions.md) (Q-) · [system-architecture.md](../architecture/system-architecture.md) · [api-specification.md](../architecture/api-specification.md) · [database-design.md](../architecture/database-design.md)

## Cách đọc

- Tài liệu này mô tả từng trang: đường dẫn, việc chính của người dùng, khối nội dung theo thứ tự và nguồn dữ liệu, bố cục theo cỡ màn hình, component dùng, các trạng thái, ghi chú SEO và câu hỏi mở. Người đọc là lập trình viên dựng ứng dụng Astro và chủ dự án duyệt thiết kế.
- Mỗi trang có mã **PG-xx**. Tên component (vd. `ReaderCard`) khớp tên trong [component-library.md](component-library.md) (mã CMP-) và tên component trong kế hoạch Foundation ([2026-11-30-public-site-foundation.md](../superpowers/plans/2026-11-30-public-site-foundation.md)). Quy tắc màu, chữ, khoảng cách, điểm ngắt nằm ở [design-system.md](design-system.md) (mã DS-).
- Nhãn: **XN** (có trong brief hoặc khách đã chốt), **GĐ** (giả định của thiết kế, chờ duyệt), **ĐX** (đề xuất ngoài brief, không làm khi chưa được duyệt). Quyết định thiết kế không ghi nhãn là chi tiết trình bày, không đổi nghiệp vụ. Ngày 02/12/2026 người bảo trì kỹ thuật duyệt nội bộ bộ tài liệu này; quyết định đã duyệt ghi **GĐ · đã duyệt nội bộ 02/12/2026** (khách còn góp ý, Q-M15), quyết định không được duyệt giữ mã và mang dấu **Bỏ** ([design-system.md](design-system.md) mục 17).
- Bản mẫu là HTML tĩnh, không phải code ứng dụng. Nội dung tạm mang thuộc tính `data-ph`; bật "Đánh dấu nội dung tạm" trong bảng "Bản mẫu" (góc dưới mỗi trang) để thấy. Mọi trạng thái nêu trong tài liệu này mở được từ bảng đó. Khi bản mẫu và tài liệu khác nhau, bản mẫu và [prototype/assets/public.css](prototype/assets/public.css), [prototype/assets/admin.css](prototype/assets/admin.css) là chuẩn.
- Nguồn dữ liệu ghi theo dạng `bảng.cột` (D1, [database-design.md](../architecture/database-design.md)), `site_content.<khoá>`, `site_settings.<cột>`, hoặc **i18n** (chuỗi cố định trong `src/i18n/*.json`, không phải nội dung admin sửa).
- Điểm ngắt: điện thoại < 600px, máy tính bảng 600–1023px, máy tính ≥ 1024px (có thêm mốc 768px ở một số chỗ). Thiết kế cho 360px trước; không cuộn ngang ở 360px.

## 1. Sơ đồ trang

### 1.1. Bảng trang

| Mã | Trang | Đường dẫn thật | Bản mẫu | Tính năng chính |
|---|---|---|---|---|
| PG-01 | Trang chủ | `/` | [home.html](prototype/home.html) | F-H01 đến F-H06 |
| PG-02 | Về chúng tôi | `/ve-chung-toi` (anchor `#reader`, `#reader-<id>`) | [ve-chung-toi.html](prototype/ve-chung-toi.html) | F-A01 đến F-A06, F-P04 |
| PG-03 | Gói dịch vụ | `/dich-vu` | [dich-vu.html](prototype/dich-vu.html) | F-S01, F-S05, F-G11 |
| PG-04 | Trang gói | `/dich-vu/{id}` | [dich-vu-goi.html?goi=tarot-basic](prototype/dich-vu-goi.html) | F-S02, F-S03, F-P04 |
| PG-05 | Cách đăng ký | `/quy-trinh` | [quy-trinh.html](prototype/quy-trinh.html) | F-P01 đến F-P05 |
| PG-06 | Hướng dẫn trải bài | `/huong-dan-trai-bai` (anchor `#tarot`, `#ban-do-sao`, `#kinh-dich`) | [huong-dan-trai-bai.html](prototype/huong-dan-trai-bai.html) | F-D01 đến F-D04, F-D06 |
| PG-07 | Thông điệp vũ trụ | `/thong-diep-vu-tru` | [thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html) | F-U01 |
| PG-08 | Trang lỗi công khai | `404.astro`, `500.astro` (mọi đường dẫn không có; `/dich-vu/{id}` sai hoặc đang tắt) | [loi.html?ma=404](prototype/loi.html), `?ma=404&loai=goi`, `?ma=500` | — |
| PG-10 | Trang đầu quản trị | `/admin` | [admin/index.html](prototype/admin/index.html) | F-AD01 |
| PG-11 | Danh sách Reader | `/admin/readers` | [admin/readers.html](prototype/admin/readers.html) | F-AD02 |
| PG-12 | Sửa và thêm Reader | `/admin/readers/[id]`, `/admin/readers/new` | [admin/reader-edit.html?id=meo](prototype/admin/reader-edit.html), `?new=1` | F-AD02, F-P04 |
| PG-13 | Danh sách gói | `/admin/packages` | [admin/packages.html](prototype/admin/packages.html) | F-AD03 |
| PG-14 | Sửa và thêm gói | `/admin/packages/[id]`, `/admin/packages/new` | [admin/package-edit.html?id=tarot-basic](prototype/admin/package-edit.html), `?new=1` | F-AD03 |
| PG-15 | Danh mục | `/admin/catalog` (`#dong-chay`, `#cong-cu`, `#nhom-dich-vu`) | [admin/catalog.html](prototype/admin/catalog.html) | F-AD02, F-AD03 |
| PG-16 | Chủ đề | `/admin/topics` | [admin/topics.html](prototype/admin/topics.html) | F-AD05, F-G11 |
| PG-17 | Danh sách hướng dẫn | `/admin/guides` (GĐ, route mới) | [admin/guides.html](prototype/admin/guides.html) | F-AD06 |
| PG-18 | Sửa hướng dẫn | `/admin/guides/[method]` | [admin/guide-edit.html?method=tarot](prototype/admin/guide-edit.html) | F-AD06, F-D01 đến F-D06 |
| PG-19 | Nội dung chung | `/admin/content` và màn hình sửa từng khoá | [admin/content.html](prototype/admin/content.html), `?key=mission` | F-AD05 |
| PG-20 | Thông điệp vũ trụ (quản trị) | `/admin/blessings` | [admin/blessings.html](prototype/admin/blessings.html) | F-AD07 |
| PG-21 | Thư viện ảnh và audio | `/admin/media` | [admin/media.html](prototype/admin/media.html) | F-AD02 |
| PG-22 | Cài đặt chung | `/admin/settings` | [admin/settings.html](prototype/admin/settings.html) | F-AD10 |
| PG-23 | Nhật ký thay đổi | `/admin/history` | [admin/history.html](prototype/admin/history.html) | TR-18 |
| PG-24 | Trang chặn và trang lỗi quản trị | 401, 403, 404, 500 dưới `/admin*` | [admin/loi.html?ma=401](prototype/admin/loi.html), `?ma=403`, `?ma=404`, `?ma=500` | F-AD01 |

Mã PG-09 để trống, dành cho trang công khai thêm sau.

Bên ngoài website (không thiết kế, chỉ là đích của link): Google Form chung (`site_settings.booking_form_url`), Messenger (`site_settings.messenger_url`), fanpage (`site_settings.fanpage_url`), email (`site_settings.contact_email`), đăng nhập và đăng xuất của Cloudflare Access.

### 1.2. Sơ đồ

```mermaid
flowchart TD
    subgraph PUB["Trang công khai"]
        H["PG-01 Trang chủ /"]
        A["PG-02 Về chúng tôi /ve-chung-toi"]
        S["PG-03 Gói dịch vụ /dich-vu"]
        P["PG-04 Trang gói /dich-vu/id"]
        Q["PG-05 Cách đăng ký /quy-trinh"]
        G["PG-06 Hướng dẫn trải bài"]
        U["PG-07 Thông điệp vũ trụ"]
        E["PG-08 Trang lỗi 404/500"]
    end
    subgraph EXT["Ngoài website"]
        F["Google Form chung"]
        M["Messenger m.me"]
    end
    subgraph ADM["Trang quản trị /admin (Cloudflare Access)"]
        AD["PG-10 Trang đầu"]
        AR["PG-11 Reader"] --> ARE["PG-12 Sửa Reader"]
        AP["PG-13 Gói"] --> APE["PG-14 Sửa gói"]
        AC["PG-15 Danh mục"]
        AT["PG-16 Chủ đề"]
        AG["PG-17 Hướng dẫn"] --> AGE["PG-18 Sửa hướng dẫn"]
        ACO["PG-19 Nội dung chung"]
        AB["PG-20 Thông điệp"]
        AM["PG-21 Thư viện"]
        AS["PG-22 Cài đặt chung (owner)"]
        AH["PG-23 Nhật ký"]
        AE["PG-24 Chặn và lỗi"]
        AD --> AR & AP & AC & AT & AG & ACO & AB & AM & AS & AH
    end
    H -->|"Chọn Reader và đặt lịch"| A
    H -->|"thẻ gói"| P
    H --> S & Q & G & U
    S -->|"dòng gói"| P
    S -->|"Chọn Reader và đặt lịch"| A
    Q -->|"Chọn Reader và đặt lịch"| A
    Q --> G
    G -->|"Xem cách đăng ký"| Q
    U --> S & A
    P -->|"Xem hồ sơ đầy đủ"| A
    A -->|"Đặt lịch"| F
    P -->|"Đặt lịch"| F
    P -->|"Liên hệ (EX-11)"| M
    PUB -.->|"Nhắn qua Messenger"| M
    P -.->|"id sai hoặc gói tắt"| E
```

## 2. Điều hướng

### 2.1. Đầu trang công khai (`SiteHeader`)

- Dính đầu trang, cao `--header-h` (56px), nền trắng, kẻ dưới lilac-100.
- Trái: wordmark "The Masters Tarot" (logo dạng chữ, F-G02, Q-M15), link về `/`. Bản mẫu Trang chủ trỏ `#top`; bản thật dùng `/` ở mọi trang.
- Từ 1024px: menu ngang (`nav-desktop`) 5 mục theo thứ tự: Về chúng tôi, Gói dịch vụ, Cách đăng ký, Hướng dẫn trải bài, Thông điệp vũ trụ (F-G03). Mục hiện tại gạch chân vàng.
- Dưới 1024px: nút "Menu" (viên tròn, icon, cao 44px, `aria-expanded`, `aria-controls="nav-sheet"`) mở NavSheet.
- Mục hiện tại: `aria-current="page"` ở đúng trang; `aria-current="true"` ở trang con (trang gói đánh dấu "Gói dịch vụ") (GĐ). Đánh dấu ở cả ba vùng điều hướng (menu ngang, sheet, chân trang). Trang lỗi không đánh dấu mục nào.
- Skip link "Bỏ qua tới nội dung chính" tới `#main` là phần tử đầu tiên của trang.

### 2.2. Menu điện thoại (`NavSheet`)

- Sheet toàn màn hình dưới thanh đầu trang. Mỗi mục một hàng cao, chevron phải; mục hiện tại có vạch vàng trái.
- Chân sheet: "Còn câu hỏi trước khi đặt lịch?" + nút viền "Nhắn qua Messenger" (`site_settings.messenger_url`, tab mới, F-G08). Link Messenger NULL thì ẩn cả chân sheet.
- Esc đóng sheet, focus trả về nút Menu. Hiệu ứng mở tắt khi `prefers-reduced-motion`.

### 2.3. Chân trang (`SiteFooter`)

| Khối | Nội dung | Nguồn |
|---|---|---|
| Thương hiệu | Wordmark + một dòng giới thiệu | i18n (GĐ) |
| Hỏi Messenger | "Chưa tìm thấy câu trả lời bạn cần?" + nút "Nhắn qua Messenger" | `site_settings.messenger_url`; NULL thì ẩn khối (F-G04, F-G08) |
| Điều hướng chân trang | 5 mục như menu, mục hiện tại chữ đậm | Định tuyến |
| Liên hệ | Fanpage, Email chung | `site_settings.fanpage_url`, `site_settings.contact_email`; NULL thì ẩn từng dòng (F-G04) |
| Dòng cuối | "© 2026 The Masters Tarot" | i18n |

Bố cục: một cột dưới 768px; 3 cột từ 768px (khối Messenger xuống hàng riêng); 4 cột từ 1024px. Mép trên có hai đường mạ vàng.

### 2.4. Khung quản trị (`AdminLayout`)

- Thanh trên 56px, dính: wordmark + nhãn "Quản trị"; từ 768px hiện email và vai trò người đăng nhập; từ 1024px thêm "Đăng xuất" (`/cdn-cgi/access/logout`). Dưới 390px wordmark nhỏ lại để vừa 360px.
- Menu là một `<nav id="admin-nav">` duy nhất: sheet toàn màn hình dưới 1024px (nút Menu/Đóng, Esc đóng, khoá cuộn trang khi mở, focus vào link đầu), sidebar trắng 264px dính từ 1024px (cột nội dung nền lilac-50).
- Thứ tự menu (system-architecture.md mục 4.4):
  - Trang đầu; Hồ sơ của tôi (chỉ vai trò `reader`, TD-12)
  - **Reader và gói:** Reader, Gói dịch vụ, Danh mục
  - **Nội dung trang:** Chủ đề, Hướng dẫn trải bài, Nội dung chung, Thông điệp vũ trụ
  - **Tệp và hệ thống:** Thư viện ảnh và audio, Cài đặt chung (chỉ `owner`, F-AD10), Nhật ký thay đổi
  - Chân menu: email + vai trò (chỉ dưới 768px), Xem website (tab mới), Đăng xuất
- Mục hiện tại: nền lilac-100 + vạch vàng trái, `aria-current="page"`.
- Vùng nội dung: `.page` rộng tối đa 46rem (form, danh sách); `.page--wide` 52rem (thư viện, nhật ký).

### 2.5. Breadcrumb và link quay lại

| Trang | Kiểu | Nội dung |
|---|---|---|
| PG-04 Trang gói | `Breadcrumb` | "Gói dịch vụ > {tên gói}", mục cuối `aria-current="page"`, link cao 44px |
| PG-12 Sửa Reader | Link quay lại | "Danh sách Reader" → `/admin/readers` |
| PG-14 Sửa gói | Link quay lại | "Danh sách gói" → `/admin/packages` |
| PG-18 Sửa hướng dẫn | Link quay lại | "Hướng dẫn trải bài" → `/admin/guides` |
| PG-19 Sửa một mục nội dung | Link quay lại | "Nội dung chung" → `/admin/content` |

Các trang công khai khác là trang cấp một, không có breadcrumb. Nhãn link quay lại trong quản trị chưa thống nhất một kiểu ("Danh sách …" và tên mục); chờ chốt quy ước (mục 5.3).

### 2.6. Quy tắc nút đặt lịch và link ra ngoài (Q-M22)

Quy tắc chung (XN, Q-M22; system-architecture.md mục 5.6):
- Chỉ nút mở Google Form mang nhãn đúng **"Đặt lịch"**, dùng một component `BookingButton`, `href = site_settings.booking_form_url`, `target="_blank" rel="noopener"`, không thêm tham số điền sẵn (F-B02 Bỏ). Nút này chỉ có trên thẻ Reader và trang gói.
- Nút đặt lịch ở trang không gắn Reader là `ReaderListLink`, nhãn **"Chọn Reader và đặt lịch"**, dẫn tới `/ve-chung-toi#reader` (DS-122, GĐ · đã duyệt nội bộ 02/12/2026; kế hoạch Foundation đã sửa test theo nhãn này).
- Nút "Đặt lịch" chỉ có nút, không có dòng chữ phụ bên dưới (DS-126, GĐ · Bỏ 02/12/2026).
- Nút vàng (`.btn-gold`) dành cho hành động đặt lịch chính của trang. Trang lỗi không dùng nút vàng.

| Trang | Vị trí | Nhãn | Đích | Component | Mã |
|---|---|---|---|---|---|
| PG-01 | Khối mở đầu | Chọn Reader và đặt lịch | `/ve-chung-toi#reader` | `ReaderListLink` | F-H04, Q-M22 |
| PG-01 | Ba lá bài khối mở đầu | (tên Reader) | `/ve-chung-toi#reader-<id>` | `TarotFrame` | F-H02 |
| PG-01 | Tóm tắt Reader | Xem hồ sơ và đặt lịch | `/ve-chung-toi#reader-<id>` | `ReaderSummary` | F-H02 |
| PG-01 | Khối Cách đăng ký | Chọn Reader và đặt lịch | `/ve-chung-toi#reader` | `ReaderListLink` | F-H04 |
| PG-01 | Dòng gói | (tên gói phủ cả dòng) | `/dich-vu/<id>` | `PackageCard` | F-H03, Q-C07 |
| PG-02 | Mỗi thẻ Reader | Đặt lịch | Google Form chung, tab mới | `BookingButton` | F-A06, VAL-23 |
| PG-03 | Dòng gói | (tên gói phủ cả dòng) | `/dich-vu/<id>` | `PackageCard` | F-S01 |
| PG-03 | Dòng gói | (tên Reader) | `/ve-chung-toi#reader-<id>` | `ReaderChips` | F-S03 |
| PG-03 | Khối cuối | Chọn Reader và đặt lịch | `/ve-chung-toi#reader` | `ReaderListLink` | F-S05, Q-M22 |
| PG-04 | Mỗi khối Reader | Đặt lịch | Google Form chung, tab mới | `BookingButton` | F-S03, VAL-23 |
| PG-04 | Mỗi khối Reader | Xem hồ sơ đầy đủ | `/ve-chung-toi#reader-<id>` | `PackageReaderBlock` | F-S03 |
| PG-01, PG-03, PG-04 | Ô giá gói chưa có giá | Liên hệ | Messenger, tab mới; NULL thì chữ thường, không có link | `PriceTag` | EX-11 |
| PG-04 | Gói không có Reader | (không có nút Đặt lịch) Nhắn qua Messenger; NULL thì "Xem các gói đang nhận" → `/dich-vu` | Messenger hoặc `/dich-vu` | `ComingSoon` | EX-10 |
| PG-05 | Khối các bước và khối cuối trang | Chọn Reader và đặt lịch | `/ve-chung-toi#reader` | `ReaderListLink` | F-P01, Q-M22 |
| PG-06 | Cột "Trước và sau khi bốc bài" (ĐX, mặc định không có) | Xem cách đăng ký (nút vàng); Chọn Reader và đặt lịch (link) | `/quy-trinh`; `/ve-chung-toi#reader` | `GuideAside` | ĐX |
| PG-07 | Khối đi tiếp | Các gói trải bài; Các Reader | `/dich-vu`; `/ve-chung-toi#reader` | `NextLinks` | — |
| Mọi trang | Menu điện thoại, chân trang, trạng thái trống | Nhắn qua Messenger | `site_settings.messenger_url`, tab mới; NULL thì ẩn | — | F-G08, BR-08 |

Ghi chú: "Liên hệ" của gói chưa có giá là link Messenger riêng ở cả ba trang (EX-11, api-specification mục 4). Ở dòng gói (PG-01, PG-03), tên gói là link phủ cả dòng bằng lớp `::after`, còn "Liên hệ" nằm trên lớp phủ, nên không lồng `<a>`. Mọi link mở tab mới báo "(mở ở tab mới)" trong tên truy cập (CMP-05).

## 3. Đặc tả từng trang

Các mục chung cho mọi trang công khai, không nhắc lại ở từng trang:
- Trang render phía server (đọc D1 lúc render, cache HTML theo TD-15), nên **không có trạng thái đang tải toàn trang**. Lỗi đọc D1 trả trang 500 (PG-08).
- Chỉ hiện bản ghi `is_active = 1`. Khoá `site_content` NULL thì ẩn cả phần đó (kể cả tiêu đề phần) và link nhảy tới phần đó.
- Link Messenger NULL thì ẩn mọi nút Messenger (menu điện thoại, chân trang, `AskMessenger`, khối trống); câu trong khối trống có biến thể không nhắc Messenger và thao tác là một link nội bộ (DS-80). Fanpage hoặc email NULL thì ẩn dòng đó ở chân trang.
- Ngoại lệ của "khoá NULL thì ẩn": `scope_disclaimer` NULL thì dùng câu ranh giới mặc định trong i18n (F-G11 luôn hiện; api-specification.md mục 4, mục 5.3 #21).
- Hướng dẫn trải bài chưa có nội dung (`option_reader_draws` NULL) thì không render mục đó, ở cả PG-06 lẫn bản gọn ở PG-01 (database-design.md 5.11). Không có nhãn "Đang cập nhật" cho mục chưa viết (DS-134, ĐX · Bỏ 02/12/2026).
- Danh sách thông điệp trống (EX-13): Trang chủ ẩn khối, trang riêng PG-07 hiện lá trống kèm lời nhắn (DS-133).
- Video (F-G07, TD-26): trong mọi trường Markdown, một dòng chỉ chứa link YouTube hoặc Facebook video hiện thành `VideoEmbed` (khung 16:9, ảnh xem trước, bấm mới tải trình phát, link dự phòng). Bản mẫu đặt ở mục "Về gói này" của PG-04.
- Audio chỉ tải khi bấm phát; mỗi lúc phát một file (F-G05, GĐ). `AudioPlayer` có trạng thái idle, loading, playing, paused, error; lỗi hiện dòng "Chưa phát được. Kiểm tra kết nối rồi bấm phát lại." (`role="alert"`). Link mở file trực tiếp khi lỗi (EX-12) là ĐX, chưa thiết kế.
- SEO: `<html lang="vi">`; `<title>` dạng "{Tên trang} | The Masters Tarot"; `<meta name="description">` là chuỗi i18n tiếng Việt (GĐ; NFR-12 là ĐX). Ảnh Open Graph (F-G10) là ĐX, chưa thiết kế.

Các mục chung cho mọi trang quản trị:
- Đi qua Cloudflare Access; `Cache-Control: no-store`; `<meta name="robots" content="noindex">`; `<title>` dạng "{Tên trang} | Quản trị The Masters Tarot".
- Danh sách và form render phía server lần đầu; khung xương (`ListSkeleton`, `FormSkeleton`) chỉ hiện khi island tải lại dữ liệu (sau "Tải lại", "Thử lại", "Tải lại bản mới nhất"). "Tải lại bản mới nhất" và "Tải lại danh sách" là tắt chặn `beforeunload` rồi `location.reload()`, không thêm API GET từng bản ghi cho quản trị; muốn có `GET /api/admin/{entity}/{id}` sau này phải duyệt (D-19, theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Lỗi lần tải đầu là trang 500 của quản trị (PG-24).
- Mọi ô Markdown (`MarkdownEditor`, ở PG-12, PG-14, PG-18, PG-19) có hai tab "Soạn" / "Xem trước" ngay trong ô; Xem trước hiện chữ như trên website, cùng quy tắc render an toàn (`markdown-it`, HTML thô tắt), ô trống hiện "Chưa có nội dung để xem trước." (DS-139, CMP-64).
- Form dùng `EntityForm`: không có bản nháp, không có trang xem trước khi xuất bản (F-AD09 ĐX); bấm Lưu là lên website. Các trạng thái lưu dùng chung:

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Chưa sửa | Vừa mở form | Nút Lưu tắt, thanh lưu ghi "Chưa có thay đổi" |
| Có thay đổi | Sửa bất kỳ trường | Chấm vàng + "Có thay đổi chưa lưu", Lưu bật; rời trang thì trình duyệt cảnh báo (`beforeunload`) |
| Đang lưu | Bấm Lưu | Nút "Đang lưu" có vòng quay (`aria-busy`), cả form tắt |
| Đã lưu | API 200 | Đầu form: "Đã lưu. Nội dung đã lên website." + "Xem trên website" (biến thể khi bản ghi đang ẩn: "chưa hiện trên website"); thanh lưu: "Đã lưu lúc HH:MM" + "Xem trên website". Không kéo người dùng lên đầu form, không lấy focus |
| Lỗi dữ liệu | API 400 `VALIDATION_FAILED` hoặc kiểm tra phía trình duyệt | Tóm tắt đầu form đếm số chỗ lỗi, mỗi lỗi là link nhảy tới trường; lỗi đỏ ngay dưới ô (`aria-invalid`, `aria-describedby`); tóm tắt nhận focus |
| Đụng độ | API 409 `STALE_WRITE` | Thông báo vàng: "vừa được lưu ở nơi khác (một người khác hoặc chính bạn ở tab khác)"; ô chỉ đọc "Phần bạn đã sửa" + "Sao chép phần đã sửa"; "Tải lại bản mới nhất" (tắt chặn `beforeunload` rồi `location.reload()`; trang render lại bản mới, D-19, theo quyết định của người bảo trì kỹ thuật (02/12/2026)); Lưu tắt cho tới khi tải lại (GĐ) |
| Mất mạng | Request không tới được | Thông báo đỏ, nội dung giữ nguyên, nút "Lưu lại" |
| Lỗi máy chủ | API 500 | Thông báo đỏ kèm mã `X-Request-Id` để gửi người bảo trì |
| Hết phiên | API 401 | Thông báo, nội dung giữ nguyên, nút "Đăng nhập lại ở tab mới" rồi quay lại bấm Lưu (GĐ) |
| Không tìm thấy | Bản ghi, `method` hay `key` không có (404) | Thẻ 404 trong khung quản trị (PG-24) |

- Vai trò `reader` mở trang của phần chung (gói, nội dung chung, chủ đề, hướng dẫn trừ Kinh Dịch, nhóm dịch vụ) hoặc hồ sơ Reader khác: chỉ thấy lời nhắc thoả thuận Q-A21, không bị chặn. Ngoại lệ duy nhất là Cài đặt chung (PG-22).
- Trường tiếng Anh (F-AD11, P2) dùng `EnglishFieldDisclosure` "Thêm bản tiếng Anh (không bắt buộc)" dưới ô tiếng Việt; bảng Bản mẫu có công tắc ẩn toàn bộ khi chưa làm Giai đoạn 2. Tiếng Anh cho trường danh sách (LocList) chưa thiết kế.
- Giới hạn độ dài theo api-specification.md mục 3.8, hiện bằng bộ đếm ký tự (`CharCounter`).

---

### 3.1. PG-01 Trang chủ

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/` |
| Bản mẫu | [prototype/home.html](prototype/home.html) (đã duyệt hướng thiết kế) |
| Mục đích | Tổng hợp mục 2–5 của brief và Nguyên tắc trải bài (Q-C03), đủ để Querent hiểu nhóm làm gì và đi tiếp tới Reader hoặc gói |
| Người dùng và việc chính | Querent vào từ link chia sẻ: nhận thông điệp trong ngày, nghe Reader giới thiệu, chọn gói hoặc chọn Reader |
| Tính năng | F-H01, F-H02, F-H03, F-H04, F-H05, F-H06, F-G11, F-U01 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | Khối mở đầu: h1 câu tagline chia 3 dòng; một câu dẫn; bộ ba lá bài Reader xoè ra; nút "Chọn Reader và đặt lịch", link "Xem các gói" (`#goi`) | `site_content.tagline` (F-H01); câu dẫn: i18n (GĐ); lá bài: `readers` đang bật theo `sort_order` (`thumbnail_id`, `display_name`, `lineages.name`) | Khoảnh khắc nổi bật duy nhất của site: lá bài chia ra (deal), tắt khi `prefers-reduced-motion`. Câu tagline in thường theo sentence case, không viết hoa toàn bộ như brief |
| 2 | Thông điệp vũ trụ (`#thong-diep`, dải lilac): h2, lá thông điệp `BlessingBlock`, dòng "Mỗi ngày bạn nhận một thông điệp…" | `GET /api/blessing/today` (F-H05, F-U01); dòng chú thích: i18n | `data-blessing="hide-empty"`: danh sách trống thì ẩn cả khối (EX-13) |
| 3 | Về chúng tôi (`#ve-chung-toi`): h2, câu dẫn; danh sách tóm tắt Reader (ảnh lá bài, tên, Dòng chảy, Công cụ, audio giới thiệu, link "Xem hồ sơ và đặt lịch"); link "Đọc về sứ mệnh và triết lý của nhóm" | Câu dẫn: `site_content.mission` (F-H02, rút gọn GĐ); Reader: `readers`, `lineages` (name, figure), `reader_tools`→`tools.name`, `intro_audio_id` | Nội dung tạm `data-ph`. `mission` NULL thì bỏ câu dẫn. Không có Reader thì khối trống "Các Reader đang chuẩn bị hồ sơ." |
| 4 | Gói dịch vụ (`#goi`, dải lilac): h2 + câu dẫn; "Chủ đề bạn có thể hỏi" + ranh giới "Không xem về tình cảm"; các nhóm gói, mỗi gói một dòng bảng giá dẫn tới trang gói | Câu dẫn: i18n; `topics` (lọc `isRomanceTopic`), `site_content.scope_disclaimer` (F-G11, NULL thì câu mặc định i18n); `categories`, `packages` (name, price_vnd, summary), `offerings` đang bật → tên Reader (F-H03, Q-C07); `site_settings.messenger_url` | Tên nhóm chỉ hiện khi nhóm có từ 2 gói (DS-124, GĐ · đã duyệt nội bộ 02/12/2026). Mỗi dòng: tên gói là link phủ cả dòng tới trang gói. Giá NULL: "Liên hệ" là link Messenger riêng (EX-11). Không có Reader: "Sắp ra mắt" (EX-10) |
| 5 | Cách đăng ký (`#quy-trinh`): 5 bước nguyên văn + câu "Bạn có thể nghe lại…"; đoạn chọn Reader bằng trực giác; nút "Chọn Reader và đặt lịch"; kết quả và quy định (`.terms`: đoạn nhận kết quả + sổ quy định thanh toán, huỷ, hoàn tiền); "Hướng dẫn bốc bài online": câu kết nối năng lượng + chỉ các phương pháp có nội dung (bản gọn; Bản đồ sao, Kinh Dịch đang NULL nên không render) + link "Mở trang hướng dẫn trải bài" | `site_content.process_steps` (F-H04, BR-17); `site_content.reader_choice_guidance` (F-P02); kết quả và quy định: `site_content.result_delivery` (Prose) và `payment_summary` (Prose `.policy`), cùng khoá với PG-03 và PG-05 (Q-M08; api-specification.md mục 4, database-design.md mục 8); câu kết nối: `site_content.energy_connection`; mục hướng dẫn: `draw_guides` | Bước 1 dùng câu khách sửa: "Chọn gói trải nghiệm, reader và điền form đăng ký." |
| 6 | Nguyên tắc trải bài (`#nguyen-tac`, dải lilac): h2 + Prose | `site_content.reading_principles` (F-H06) | Đang NULL (Q-M06) nên mặc định ẩn cả khối; bật "Có nguyên tắc trải bài" trong bảng Bản mẫu để xem bố cục có nội dung (`data-ph`) |
| 7 | Chân trang | `site_settings` | Mục 2.3 |

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Một cột. Khối mở đầu: chữ, rồi bộ bài (lá rộng 29vw, 98–196px), rồi nút vàng rộng hết cột. Tóm tắt Reader: lá bài 92px trái, chữ phải. Chủ đề đứng trước các gói. Các bước rồi khối chọn Reader xếp dọc |
| 600–1023px | Lá bài tóm tắt Reader 120px; nút về độ rộng tự nhiên; sổ thông tin thành cột nhãn 9,5rem + nội dung; chân trang 3 cột từ 768px |
| ≥ 1024px | Menu ngang. Khối mở đầu 2 cột 13fr/11fr (chữ và nút trái, bộ bài phải). Tóm tắt Reader 3 cột (lá 140px phía trên). Gói 5fr/7fr (chủ đề trái, gói phải). Cách đăng ký 6fr/5fr |

**Component:** `SiteHeader`, `NavSheet`, `TarotFrame`, `ReaderListLink`, `BlessingBlock`, `ReaderSummary`, `AudioPlayer`, `TopicList` + `Boundary`, `PackageCard` (bản gọn), `PriceTag` (`.pkg-price`, `.pkg-contact`), `ComingSoon`, `Steps`, `Intuition`, `Prose` (`.terms`, `.policy`), `GuideSection` (bản gọn, `.option`), `RuleNote`, `Empty`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Thông điệp đang tải | Trang vừa mở, đang gọi API | Lá thông điệp với 3 vạch khung xương + "Đang mở thông điệp hôm nay" |
| Thông điệp sẵn sàng | API trả `blessing` | Chữ thông điệp hiện dần (tắt khi giảm chuyển động), chân lá "Thông điệp ngày dd/mm/yyyy" |
| Thông điệp lỗi | API lỗi hoặc mất mạng | "Chưa tải được thông điệp hôm nay. Kiểm tra kết nối mạng rồi thử lại." + nút viền "Thử lại" |
| Thông điệp trống | `blessing = null` (EX-13) | Ẩn cả khối thông điệp |
| Audio | Bấm phát | idle → loading → playing / paused; lỗi: nút xám + dòng báo lỗi |
| Nguyên tắc trải bài NULL | Q-M06 chưa có nội dung (mặc định) | Ẩn khối 6. Có nội dung: h2 + Prose trên dải lilac |
| Sứ mệnh NULL | `mission` NULL | Bỏ câu dẫn khối 3, giữ h2, danh sách Reader và link sang PG-02 |
| Gói chưa có giá | `price_vnd` NULL (EX-11) | "Liên hệ" là link Messenger (icon chat, cao 44 px, tab mới); Messenger NULL thì chữ thường `--ink-soft` |
| Gói không có Reader | EX-10 (GĐ) | Nhãn `ComingSoon` "Sắp ra mắt" thay ô giá, dòng Reader ghi "Chưa có Reader nhận gói này.", gói vẫn dẫn tới trang gói (như PG-03) |
| Số Reader khác 3 | CON-14 | Bộ bài xoè lấy tối đa 3 Reader đầu theo `sort_order` (GĐ); 1 Reader thì lá đứng thẳng; không có Reader thì bỏ bộ bài (1024 px thành một cột), giữ chữ và nút; danh sách tóm tắt thành khối trống; mọi gói thành "Sắp ra mắt" |
| Messenger NULL | `messenger_url` NULL | Ẩn khối Messenger ở menu và chân trang; "Liên hệ" là chữ thường; câu trống của khối 3 không nhắc Messenger |
| Hướng dẫn chưa có nội dung | `draw_guides` NULL (Bản đồ sao, Kinh Dịch) | Không render mục đó (database-design 5.11); lúc ra mắt chỉ có Tarot. Không có "Đang cập nhật" (DS-134 đã bỏ) |
| Không có JavaScript | — | Khối thông điệp dừng ở "Đang mở…" kèm dòng `noscript`; phần còn lại đọc được, mục mở rộng vẫn bấm được |

Bảng Bản mẫu của `home.html` mở được mọi trạng thái trên; query để chụp: `?readers=0|1`, `soon=1`, `msg=off`, `principles=1`, `mission=off`, `ph=1`.

**SEO/meta:** title "The Masters Tarot" (Trang chủ không cần tiền tố, GĐ); description: một câu giới thiệu trải bài Tarot và bản đồ sao từ xa (i18n).

**Câu hỏi mở:** Q-M06 (nguyên tắc trải bài, sứ mệnh), Q-M01 và Q-M02 (mô tả, giá các gói), Q-A22 (thông điệp chung hay riêng), Q-A11 (đối tượng phù hợp), Q-A18 (video). Dữ liệu Trang chủ đọc (readers, topics, scope_disclaimer, reader_choice_guidance, energy_connection, result_delivery, payment_summary, draw_guides) đã ghi vào api-specification.md mục 4 và database-design.md mục 8 (02/12/2026, mục 5.3 #6).

---

### 3.2. PG-02 Về chúng tôi

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/ve-chung-toi`; danh sách Reader `#reader`, mỗi thẻ `#reader-<id>` (`#reader-meo`, `#reader-lan-uyen`, `#reader-jane`) |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html) |
| Mục đích | Sứ mệnh, triết lý và hồ sơ đầy đủ từng Reader; nơi duy nhất ngoài trang gói có nút "Đặt lịch" mở Google Form |
| Người dùng và việc chính | Querent chọn Reader bằng trực giác: nghe giới thiệu, đọc chi tiết, xem ảnh bộ bài, nghe hướng dẫn kết nối, bấm Đặt lịch |
| Tính năng | F-A01, F-A02, F-A03, F-A04, F-A05, F-A06, F-P04, CON-14 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | `PageIntro`: h1 "Về chúng tôi", câu dẫn, link "Xem các Reader" (`#reader`) | i18n (GĐ) | Mép dưới hai đường mạ vàng |
| 2 | `AboutValues` (dải lilac): "Mục đích phục vụ", "Triết lý trải bài" | `site_content.mission` (F-A01), `site_content.philosophy` (F-A02), Markdown qua `Prose` | Nội dung tạm `data-ph`. Phần nào NULL thì ẩn phần đó; cả hai NULL thì ẩn cả dải |
| 3 | `#reader` "Các Reader": một câu hướng dẫn mở chi tiết, rồi danh sách `ReaderCard` theo `readers.sort_order` | Tiêu đề, câu hướng dẫn: i18n (GĐ) | Không có khối mentor (F-A07 Bỏ); không có Minh Thư, Hiền Minh |
| 3a | Đầu thẻ: ảnh đại diện trong khung lá bài 7:12; tên; dòng chảy + nhân vật (Fraunces nghiêng) | `readers.thumbnail_id`, `display_name`, `lineages.name`, `lineages.figure` | Ảnh `role="img"`, `aria-label="Ảnh đại diện của {tên}"` |
| 3b | Audio giới thiệu | `readers.intro_audio_id` (F-A05) | Khi trùng file với audio kết nối: nhãn gộp "Nghe giới thiệu và hướng dẫn kết nối" (`data-kind="both"`, Q-A14; DS-128, GĐ · đã duyệt nội bộ 02/12/2026) |
| 3c | Mô tả ngắn | `readers.short_bio` | `data-ph` |
| 3d | Thông tin nhanh: Công cụ, Sở trường, Phù hợp với | `reader_tools`→`tools.name`; `readers.specialties`; `readers.suited_audience` (theo mặc định Q-A11) | Hiện ngay trên thẻ, không giấu trong Chi tiết (DS-127, GĐ · đã duyệt nội bộ 02/12/2026; kế hoạch Task 12 đã sửa theo). Danh sách rỗng thì bỏ cả dòng |
| 3e | `More` "Chi tiết" (mở ra đổi thành "Thu gọn", DS-125): mô tả dài; ảnh bộ bài; audio hướng dẫn kết nối | `readers.full_bio` (Markdown); `tool_photos` của công cụ Reader dùng rồi `reader_deck_photos`; `readers.connection_audio_id` (F-A04, F-P04) | Ảnh bộ bài mở ảnh gốc ở tab mới, không lightbox (GĐ). Audio kết nối: khác file thì trình phát thứ hai "Nghe hướng dẫn kết nối"; cùng file thì không có trình phát thứ hai, có dòng ghi chú; không có file thì không hiện |
| 3f | `BookingButton` "Đặt lịch" (chỉ có nút, không có dòng phụ; DS-126 đã bỏ) | `site_settings.booking_form_url` (F-A06, VAL-23) | `aria-label="Đặt lịch với {tên} (mở form đăng ký ở tab mới)"` |
| 4 | Chân trang | `site_settings` | |

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Lá bài 104px bên trái tên, dòng chảy và audio giới thiệu; mô tả, thông tin nhanh, Chi tiết, Đặt lịch xếp dọc hết bề rộng; nút Đặt lịch rộng hết cột; ảnh bộ bài 2 cột |
| 600–1023px | Lá bài thành cột trái (136px; từ 768px là 168px), mọi nội dung ở cột phải; thông tin nhanh 2 cột nhãn/giá trị; ảnh bộ bài 3 cột; nút rộng theo nội dung, tối thiểu 12rem |
| ≥ 1024px | 3 cột: lá bài 216px, tên + audio + mô tả, thông tin nhanh (15–19rem); Chi tiết và Đặt lịch trải cột 2–3; ảnh bộ bài 4 cột; sứ mệnh và triết lý chia 2 cột |

Các Reader xếp dọc, ngăn bằng hai đường mạ vàng (`GiltList`), không dùng lưới 3 ô giống nhau. Anchor `#reader-<id>` có khoảng đệm cho đầu trang dính (`scroll-padding-top`).

**Component:** `PageIntro`, `AboutValues`, `Prose`, `ReaderCard`, `TarotFrame`, `AudioPlayer` (biến thể `audio--connect`, `data-kind="both"`), `InlineList`, `Facts`, `More`, `DeckPhotos`, `BookingButton`, `GiltList`, `Empty` (`.empty--wide`), `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Có Reader | ≥ 1 Reader đang bật | Danh sách thẻ |
| Không có Reader | 0 Reader đang bật (chưa có mã EX, GĐ) | Giữ tiêu đề "Các Reader", khối trống "Các Reader đang chuẩn bị hồ sơ." + nút Messenger; không có nút Đặt lịch |
| Messenger NULL | `messenger_url` NULL (bảng Bản mẫu "Có link Messenger") | Ẩn khối Messenger ở menu và chân trang; khối trống đổi câu "Trong lúc chờ, bạn có thể xem trước các gói dịch vụ." + link "Xem các gói dịch vụ" |
| Sứ mệnh hoặc triết lý NULL | Q-M06 | Ẩn phần tương ứng; cả hai NULL thì ẩn dải lilac |
| Chi tiết đóng/mở | Bấm "Chi tiết". Anchor `#reader-<id>` chỉ cuộn tới thẻ, không tự mở "Chi tiết" (D-18, theo quyết định của người bảo trì kỹ thuật (02/12/2026); khớp CMP-24: `details-anchor` chỉ mở `<details>` có id trùng hash hoặc chứa phần tử có id đó) | Chevron xoay, thân mở dần (tắt khi giảm chuyển động) |
| Audio kết nối | Ba trường hợp Q-A14 | Mèo (mẫu): hai file, hai trình phát; Lan Uyên (mẫu): cùng file, một trình phát nhãn gộp; Jane (mẫu): chưa có file, không có trình phát thứ hai |
| Audio lỗi | File không phát được | Nút xám, dòng báo lỗi trong trình phát |
| Ảnh bộ bài | VAL-13 bảo đảm Reader đang hiện có ≥ 1 ảnh | Không có trạng thái rỗng |
| Disabled | — | Không có điều khiển bị tắt; link form là trường bắt buộc nên nút Đặt lịch luôn có đích |

**SEO/meta:** title "Về chúng tôi | The Masters Tarot"; description: sứ mệnh và các Reader của nhóm (i18n). Alt ảnh bộ bài: "Ảnh bộ bài của {tên}" (bảng `media` không có cột alt; cột mô tả ảnh là đề xuất F-AD14, ĐX).

**Câu hỏi mở:** Q-A11 (công khai đối tượng phù hợp), Q-A12 (câu về phí phục vụ nhà Ba, chưa đưa lên), Q-M06 (nội dung tạm), Q-A14 (đã chốt; nhãn gộp DS-128 đã duyệt nội bộ), Q-A18 (video).

---

### 3.3. PG-03 Gói dịch vụ

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/dich-vu`; anchor `#chu-de`, `#goi`, `#nhan-ket-qua` |
| Bản mẫu | [prototype/dich-vu.html](prototype/dich-vu.html) |
| Mục đích | Bảng giá theo nhóm: so sánh các gói, thấy chủ đề được xem và ranh giới không xem tình cảm trước khi chọn |
| Người dùng và việc chính | Querent so sánh gói (giá, phạm vi, kết quả, Reader nhận) rồi mở trang gói |
| Tính năng | F-S01, F-S05, F-G11, F-P03 (nhắc lại), F-P05 (nhắc lại) |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | `PageIntro`: h1 "Gói dịch vụ", câu dẫn, link nhảy `#chu-de`, `#nhan-ket-qua` | i18n | |
| 2 | `#goi` (dải lilac), cột "Chủ đề bạn có thể hỏi": "Áp dụng cho mọi gói", 6 chủ đề, ranh giới | `topics` lọc `isRomanceTopic` (Q-A16, VAL-15); `site_content.scope_disclaimer` (F-G11, NULL thì câu mặc định i18n) | Không nhắc quan hệ vợ chồng (Q-A01) |
| 3 | Cột "Các gói": các nhóm theo `categories.sort_order`, mỗi gói một `PackageCard` đầy đủ: tên (link phủ cả dòng), `PriceTag` + đơn vị "Tối đa N câu hỏi" (chỉ phụ thuộc `max_questions`, ẩn khi NULL, VAL-22; không ẩn theo giá hay "Sắp ra mắt"), phạm vi ngắn, "Bạn nhận được", "Reader nhận gói" (`ReaderChips`) | `categories.name`; `packages.name`, `price_vnd`, `max_questions`, `summary`, `deliverables` (→ nhãn i18n `deliverable.*`); `offerings` đang bật của Reader đang bật → `readers.display_name`, `thumbnail_id` | Tên nhóm chỉ hiện khi nhóm có từ 2 gói (DS-124, GĐ · đã duyệt nội bộ 02/12/2026, khớp Trang chủ); tên nhóm vẫn có trong DOM cho `aria-labelledby`. Mô tả chưa có: "Mô tả gói đang được cập nhật." (`data-ph`) |
| 4 | `#nhan-ket-qua`, cột trái: "Cùng một gói, mỗi Reader một cách đọc" + `ReaderListLink` | i18n (F-S05, cách trình bày GĐ) | Không nói giá giống nhau giữa Reader (Q-M01), không nhắc dịch vụ riêng (F-S04 Chưa làm) |
| 5 | `#nhan-ket-qua`, cột phải: "Nhận kết quả và thanh toán" (`.terms`: Prose + Prose `.policy`) + link "Xem các bước đăng ký" | `site_content.result_delivery`, `payment_summary` (F-P03, F-P05), cùng khoá với PG-01 và PG-05 (Q-M08; api-specification.md mục 4, database-design.md mục 8) | Một nguồn cho quy định huỷ và hoàn tiền; khoá NULL thì bỏ phần đó, cả hai NULL thì bỏ cột |

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Một cột; chủ đề (2 cột chủ đề) và ranh giới đứng trước danh sách gói (GĐ, theo thứ tự brief §II); mỗi gói: tên và giá cùng hàng, nhãn dt nằm trên nội dung dd; chip Reader xuống dòng tự do |
| 600–1023px | dt/dd thành cột 8rem + nội dung; nút về cỡ tự nhiên |
| ≥ 1024px | Lưới 4fr/8fr, cột chủ đề dính khi cuộn (top = đầu trang + 32px), một chủ đề một dòng; khối cuối hai cột 5fr/6fr |

**Component:** `PageIntro`, `TopicList` + `Boundary` (trong `CatalogTopics`), `PackageCard` (`.pkg--entry`), `PriceTag`, `ComingSoon`, `PackageFacts`, `ReaderChips`, `InlineList`, `ReaderListLink`, `Prose` (`.terms`, `.policy`), `Empty` (`.empty--wide`), `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đủ gói | Các gói đang bật | Như bản mẫu (mặc định 5 gói để duyệt bố cục) |
| Chỉ Tarot basic | Các gói khác chưa đủ điều kiện `packages_active_complete` | Nhóm rỗng bị bỏ; tên nhóm 1 ẩn vì còn 1 gói. Gần với dữ liệu lúc ra mắt |
| Không có gói nào | 0 gói đang bật | Khối trống "Các gói đang được cập nhật." + nút Messenger; Messenger NULL thì câu "Trong lúc chờ, bạn có thể đọc trước các bước đăng ký." + link "Xem cách đăng ký"; chủ đề, ranh giới, khối Nhận kết quả vẫn hiện |
| Sắp ra mắt | Gói không có Reader đang nhận (EX-10, GĐ) | Nhãn "Sắp ra mắt" (viên nền giấy viền vàng) thay ô giá; dòng Reader: "Chưa có Reader nhận gói này."; gói vẫn dẫn tới trang gói |
| Liên hệ | `price_vnd` NULL (EX-11, GĐ) | "Liên hệ" là link Messenger có icon chat; Messenger NULL thì chữ thường, không có `<a>` |
| Hover, focus | Rê chuột, bàn phím | Gạch chân vàng tên gói, chevron dịch 3px; viền mực 2px quanh cả dòng, rồi focus tiếp vào từng chip Reader |
| Disabled | — | Không có |

**SEO/meta:** title "Gói dịch vụ | The Masters Tarot"; description: các gói trải bài, giá và chủ đề được xem (i18n).

**Câu hỏi mở:** Q-M01, Q-M02 (giá, mô tả các gói), Q-M03 (Reader nhận gói, đã chốt), Q-A01 (vợ chồng), Q-A13 (dịch vụ riêng). Mâu thuẫn slug nhóm 3 và ràng buộc `packages_active_complete`: mục 5.3.

---

### 3.4. PG-04 Trang gói

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/dich-vu/{id}` (Q-C07). Bản mẫu: `dich-vu-goi.html?goi=<id>`, mặc định `tarot-basic`; hỗ trợ `tarot-basic`, `ban-do-sao-co-ban`, `tarot-chuyen-sau`, `goi-ten-vong-lap-tam-thuc`, `giai-ma-su-menh`; id khác chuyển sang `loi.html?ma=404&loai=goi` |
| Bản mẫu | [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Mục đích | Mọi thông tin để Querent tự quyết định một gói: giá, số câu hỏi, thời gian, nhận được gì, chủ đề, Reader nhận gói |
| Người dùng và việc chính | Querent đọc gói, nghe Reader, bấm "Đặt lịch" cạnh Reader mình chọn |
| Tính năng | F-S02, F-S03, F-P04, F-G11, EX-10, EX-11 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | `PackageDetail` (biến thể `PageIntro`): `Breadcrumb` "Gói dịch vụ > {tên gói}"; h1 tên gói; "Thuộc nhóm: {nhóm}"; nhãn "Sắp ra mắt" (EX-10); tóm tắt; link "Xem N Reader nhận gói này" (`#reader-goi`) | `packages.name`, `categories.name`, `packages.summary`; số Reader từ `offerings` | Dòng "Thuộc nhóm" chỉ hiện khi nhóm có hơn một gói (GĐ). Câu "1–3 câu hỏi đơn giản và ngắn" nằm trong `summary` |
| 2 | `PackageKeyFacts`: Giá, Số câu hỏi, Nhận kết quả | `price_vnd` → `PriceTag` (EX-11 → "Liên hệ" + "Hỏi giá qua Messenger", `site_settings.messenger_url`); `max_questions` → "Tối đa {n} câu hỏi" (ẩn khi NULL, VAL-22); `turnaround_days_min`–`max` + i18n "ngày kể từ ngày hoàn thành thanh toán" (Q-A09) | Giá chữ Fraunces 30px, màu mực, số tabular |
| 3 | "Bạn nhận được gì" (`Deliverables`, nền lilac-50): mỗi mục một dòng có icon gold-700; dòng "gửi qua email"; dưới cùng "Đồng hành sau trải nghiệm" (tiêu đề nhỏ + đoạn) | `packages.deliverables` → i18n `deliverable.*` (Q-C05); `packages.follow_up_scope` (F-S02, F-O05, Q-M14) | Chưa có deliverables: khung trống "Nội dung bạn nhận được ở gói này đang được cập nhật." + câu chung "audio hoặc PDF tuỳ gói, kèm ảnh trải bài" (`data-ph`). `follow_up_scope` NULL thì không có dòng đồng hành (dữ liệu thật đang NULL; bản mẫu Tarot basic có câu mẫu `data-ph`, ý từ F-O05) |
| 4 | "Về gói này" (`PackageAbout`) | `packages.description` (Markdown, `Prose`); dòng chỉ chứa link YouTube/Facebook → `VideoEmbed` (F-G07, TD-26) | `data-ph` cho các gói chưa có file mô tả. Bản mẫu đặt sẵn một `VideoEmbed` (mặc định tắt) để xem các trạng thái |
| 5 | "Chủ đề bạn có thể hỏi" + ranh giới | `topics`, `site_content.scope_disclaimer` (F-G11, NULL thì câu mặc định i18n) | Giống PG-01. Kế hoạch Foundation chưa đưa `topics` và `scope_disclaimer` vào `PackagePageView` (mục 5.3 #11) |
| 6 | `#reader-goi` (dải lilac) "Reader nhận gói này": câu dẫn (số Reader, hoặc "Hiện chỉ Lan Uyên nhận gói này.") | i18n | Không có câu nhắc form dùng chung (DS-126 đã bỏ) |
| 6a | Mỗi Reader một `PackageReaderBlock`, theo `readers.sort_order`: ảnh lá bài, tên, dòng chảy + nhân vật, link "Xem hồ sơ đầy đủ"; audio giới thiệu + audio kết nối; thông tin nhanh Công cụ, Sở trường, Phù hợp với; `BookingButton` (chỉ có nút, không có ghi chú bên dưới) | `offerings` đang bật → `readers` đang bật; `lineages`; `tools`; `readers.specialties`, `suited_audience`; `intro_audio_id`, `connection_audio_id` (F-P04, Q-A14); `site_settings.booking_form_url` (F-S03) | Mỗi Reader một nút Đặt lịch, mọi nút cùng một link (GĐ, F-S03). Không có mô tả dài, ảnh bộ bài, Chi tiết (GĐ). `aria-label="Đặt lịch với {Reader}, gói {gói} (mở form đăng ký ở tab mới)"` |
| 7 | `PackageNext`: câu kết nối năng lượng (nguyên văn Trang chủ) + link "Xem hướng dẫn bốc bài" (`/huong-dan-trai-bai`), "Xem cách đăng ký" (`/quy-trinh`) | `site_content.energy_connection` hoặc i18n | Ẩn khi EX-10 |

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Một cột; nhãn trong khối giá rộng 6,5rem; Reader: lá bài 92px trái tên, dòng chảy, link hồ sơ; audio, thông tin nhanh, nút xếp dọc; nút Đặt lịch rộng hết hàng; giữa các Reader hai đường mạ vàng |
| 600–1023px | Nhãn khối giá 9,5rem; lá bài Reader thành cột trái 136px (từ 768px 160px); thông tin nhanh 2 cột; nút cỡ tự nhiên |
| ≥ 1024px | Phần đầu 2 cột 7fr/5fr (khối giá căn đáy); thân 2 cột (mô tả + chủ đề trái, "Bạn nhận được gì" phải); Reader thành 2–3 cột thẳng hàng nhờ subgrid; gói 1 Reader giữ bố cục ngang, rộng tối đa 52rem |

**Component:** `Breadcrumb`, `PackageDetail`, `PackageKeyFacts`, `PriceTag` (`.price-tag`), `ComingSoon`, `Deliverables` (gồm dòng đồng hành), `PackageAbout`, `Prose`, `VideoEmbed`, `TopicList` + `Boundary`, `PackageReaderBlock`, `TarotFrame`, `AudioPlayer`, `Facts`, `InlineList`, `BookingButton`, `GiltList`, `PackageNext`, `Empty`, `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Có giá | `price_vnd` có giá trị | "99.000đ" |
| Liên hệ | `price_vnd` NULL (EX-11) | "Liên hệ" + "Hỏi giá qua Messenger", một link duy nhất cao ≥ 44px, tab mới; Messenger NULL thì chữ ink-soft, không có `<a>` |
| Không có số câu hỏi | `max_questions` NULL | Không có dòng Số câu hỏi |
| Sắp ra mắt | Không có offering đang bật của Reader đang bật (EX-10, GĐ) | Nhãn "Sắp ra mắt" dưới tên; vùng Reader là khung trống "Gói này sắp ra mắt." + nút "Nhắn qua Messenger" (Messenger NULL: câu "Trong lúc chờ, bạn có thể xem các gói đang nhận đặt lịch." + link "Xem các gói đang nhận" về `/dich-vu`); không có nút Đặt lịch; ẩn link nhảy và `PackageNext` |
| Messenger NULL | `messenger_url` NULL | "Liên hệ" chữ thường; ẩn khối Messenger ở menu và chân trang; câu trống EX-10 không nhắc Messenger |
| Đồng hành sau trải nghiệm | `follow_up_scope` có / NULL | Có: dòng "Đồng hành sau trải nghiệm" cuối khối "Bạn nhận được gì". NULL: không có dòng (bảng Bản mẫu "Có phạm vi đồng hành", `?follow=1`) |
| Video | Dòng link video trong `description` | Chưa bấm: ảnh xem trước + nút phát 64 px; Đang tải: vòng quay quanh nút; Đang phát: iframe `youtube-nocookie.com`; Lỗi: "Chưa tải được video…", chỉ còn link "Xem video trên YouTube" (bảng Bản mẫu, `?video=idle\|loading\|ready\|error`) |
| Một Reader | Bản đồ sao cơ bản (chỉ Lan Uyên) | Khối Reader ngang, câu dẫn "Hiện chỉ Lan Uyên nhận gói này." |
| Audio | Như PG-02 | Ba trường hợp Q-A14; lỗi phát |
| Không tìm thấy | `id` không có hoặc `is_active = 0` | HTTP 404 với trang lỗi chung biến thể gói (PG-08), không có bản 404 riêng của trang gói |
| Disabled | — | Không có |

**SEO/meta:** title "{packages.name} | The Masters Tarot"; description = `packages.summary` (cắt ~160 ký tự, GĐ).

**Câu hỏi mở:** Q-M01, Q-M02 (giá, mô tả, kết quả), Q-M14 (nội dung phạm vi đồng hành; chỗ hiển thị đã thiết kế), Q-A10, Q-A19 (số câu hỏi, số lá), Q-A11, Q-A18 (video đặt ở đâu; cách nhúng đã thiết kế). Nhãn "Tối đa 3 câu hỏi" (`max_questions`) so với "1–3 câu hỏi" của brief cần thống nhất khoá i18n `package.maxQuestions`.

---

### 3.5. PG-05 Cách đăng ký

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/quy-trinh`; anchor `#cac-buoc`, `#ket-noi`, `#thanh-toan`, `#nhan-ket-qua`, `#bat-dau` |
| Bản mẫu | [prototype/quy-trinh.html](prototype/quy-trinh.html) |
| Mục đích | Năm bước đăng ký nguyên văn, cách chọn Reader, kết nối năng lượng, thanh toán và quy định, nhận kết quả |
| Người dùng và việc chính | Querent hiểu quy trình và quy định trước khi điền form, rồi đi chọn Reader |
| Tính năng | F-P01, F-P02, F-P03, F-P04, F-P05, BR-17 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | `PageIntro`: h1 "Cách đăng ký", câu dẫn, link nhảy Thanh toán, Nhận kết quả, link sang Hướng dẫn bốc bài | i18n | Link nhảy tới mục NULL bị ẩn |
| 2 | `#cac-buoc` "Các bước đăng ký" (`ProcessContent`): 5 bước nguyên văn + câu "Bạn có thể nghe lại…"; đoạn "Chọn Reader mà bạn được chạm…" nguyên văn; nút "Chọn Reader và đặt lịch"; link "Xem các gói trước" | `site_content.process_steps` (F-P01, BR-17); `site_content.reader_choice_guidance` (F-P02) | Bước 1: "Chọn gói trải nghiệm, reader và điền form đăng ký." |
| 3 | `#ket-noi` "Kết nối năng lượng với Reader" (`Chapter`, thẻ số "1", dòng "Thuộc bước 1, trước khi điền form"): đoạn hướng dẫn + `NextLinks`: "Nghe hướng dẫn kết nối" → `/ve-chung-toi#reader`; "Đọc hướng dẫn bốc bài online" → `/huong-dan-trai-bai` | `site_content.energy_connection` (F-P04, BR-14) | Gắn bước 1 (GĐ, cần khách xác nhận cách diễn đạt). Trang không đọc danh sách Reader |
| 4 | `#thanh-toan` "Thanh toán và quy định" (thẻ số "3"): `PolicyLedger` (phương thức + "Hạn thanh toán", "Hoàn tiền"); ghi chú "Website không đăng thông tin tài khoản…"; `AskMessenger` | `site_content.payment_summary` (F-P05, Q-M08); ghi chú: i18n theo mặc định Q-M13 (GĐ, `data-ph`); `site_settings.messenger_url` | Không có số tài khoản. Định dạng Markdown `- **Nhãn:** câu` là ĐX cho seed |
| 5 | `#nhan-ket-qua` "Nhận kết quả" (thẻ số "5"): audio hoặc PDF tuỳ gói, kèm ảnh trải bài, 3–5 ngày kể từ ngày hoàn thành thanh toán; link `/dich-vu` | `site_content.result_delivery` (F-P03, Q-A09) | In đậm hai cụm then chốt bằng Markdown (ĐX), không đổi chữ |
| 6 | `#bat-dau` `StartBlock` "Sẵn sàng chọn Reader?": câu dẫn, nút "Chọn Reader và đặt lịch", link "Xem các gói" | i18n | Luôn hiện, để trang luôn có nút đặt lịch kể cả khi mọi khoá NULL (GĐ) |

Không ghi cách gửi các con số đã bốc (khách tự vận hành, Q-C09, Q-A07). Không nhắc quan hệ vợ chồng.

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Một cột; nút vàng rộng hết cột; nhãn quy định nằm trên câu |
| 600–1023px | Nút cỡ tự nhiên; nhãn quy định thành cột trái 8,5rem; `StartBlock` nút và link cùng hàng; nội dung tối đa `--measure` |
| ≥ 1024px | Các bước 2 cột 6fr/5fr (bước trái, chọn Reader phải); mỗi `Chapter` lưới 5fr/7fr (đầu mục trái, nội dung phải), h2 trong chapter cỡ `--fs-36` |

Nền giấy và nền lilac xen kẽ theo các mục đang hiện (bản thật tính trong template khi bỏ mục NULL).

**Component:** `PageIntro`, `ProcessContent` (`Steps`, `Intuition`), `ReaderListLink`, `Chapter`, `NextLinks` (`.next-row--icon`), `Prose` (`.policy` cho `PolicyLedger`), `AskMessenger`, `StartBlock`, `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đủ nội dung | Mọi khoá có giá trị | Như bản mẫu |
| Một khoá NULL | `site_content.<khoá>` NULL | Ẩn mục đó và link nhảy; nền xen kẽ tính lại |
| `process_steps` NULL | — | Ẩn cột các bước; ẩn thẻ số và dòng "Thuộc bước" ở các chapter (`.no-steps`) |
| Mọi khoá NULL | — | Còn `PageIntro` + `StartBlock` |
| Messenger NULL | — | Ẩn `AskMessenger`, khối Messenger ở menu và chân trang |
| Hover, focus | — | Hàng `NextLinks` gạch chân vàng tiêu đề, chevron dịch 3px; viền mực 2px |

**SEO/meta:** title "Cách đăng ký | The Masters Tarot"; description: năm bước đăng ký, thanh toán, quy định huỷ và hoàn tiền, thời gian nhận kết quả (i18n).

**Câu hỏi mở:** Q-M08 (mốc tính 3 ngày, Querent tự huỷ: đăng nguyên câu, không diễn giải), Q-M13 (thông tin tài khoản), Q-A09. Quy ước Markdown của `process_steps` để render thành `.steps`: mục 5.3.

---

### 3.6. PG-06 Hướng dẫn trải bài

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/huong-dan-trai-bai`; anchor `#tarot`, `#ban-do-sao`, `#kinh-dich` mở sẵn mục tương ứng |
| Bản mẫu | [prototype/huong-dan-trai-bai.html](prototype/huong-dan-trai-bai.html); trạng thái qua URL `?astro=&iching=&info=&count=&open=` (vd. `?astro=filled&iching=filled&info=error&open=all`); đề xuất ĐX: `?example=1&aside=1` |
| Mục đích | Hướng dẫn bốc bài online cho ba phương pháp trên một trang, mỗi mục mở rộng được (F-D01) |
| Người dùng và việc chính | Querent đã chọn Reader đọc cách bốc bài (Reader rút hay tự bốc), chọn các con số theo chủ đề |
| Tính năng | F-D01, F-D02, F-D03, F-D04, F-D06, BR-03 đến BR-05, BR-14 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | `PageIntro`: h1 "Hướng dẫn trải bài"; câu dẫn nguyên văn brief §IV.4.3.1; link nhảy Tarot, Bản đồ sao, Kinh Dịch | i18n; link theo các mục đang hiện | Còn dưới 2 mục thì bỏ hàng link |
| 2 | h2 ẩn "Hướng dẫn theo từng phương pháp"; ba `GuideSection` theo thứ tự Tarot, Bản đồ sao, Kinh Dịch | `draw_guides` (`title`, `author`, `option_reader_draws`, `option_self_draw`, `body`) | Mặc định đóng (brief: bấm mới sổ ra). Lá bài nhỏ ở tiêu đề: ba lá xoè (Tarot), `#art-greek`, `#art-chinese`, chỉ trang trí |
| 2a | `#tarot`: Cách 1 "Reader rút bài cho bạn"; chữ "hoặc"; Cách 2 "Bạn tự bốc bài": câu 78 lá/0–77, `DeckRange`, `TopicCountList` (Công việc – tài chính 4, Mối quan hệ 5, Phát triển bản thân 7; Kinh doanh, Gia đình "Đang cập nhật"), lưu ý không trùng số; ảnh hướng dẫn | `option_reader_draws`, `option_self_draw` (Markdown); `draw_guide_infographics` → `media` (F-D04) | Câu Cách 1 theo UF-04 (GĐ). Số lá vẽ từ dòng Markdown `- {chủ đề}: N số` (GĐ, mục 5.3). Ví dụ 5 số (7, 22, 35, 51, 68) là ĐX chưa duyệt: mặc định không có, bật trong nhóm "Đề xuất" |
| 2b | `#ban-do-sao` | `draw_guides` method `astrology` (F-D06, UP viết) | Hiện chưa có nội dung nên không render mục và link nhảy (database-design 5.11). Phương án "Đang cập nhật" (DS-134) đã bỏ |
| 2c | `#kinh-dich` | `draw_guides` method `i_ching` (F-D06, Mèo viết) | Hiện chưa có nội dung nên không render mục và link nhảy (database-design 5.11). Phương án "Đang cập nhật" (DS-134) đã bỏ |
| 3 | `GuideAside` "Trước và sau khi bốc bài": 3 bước (nghe hướng dẫn kết nối → bốc bài → gửi số cho Reader qua form hoặc email), dòng "Website chỉ hiển thị hướng dẫn, không nhận và không kiểm tra các con số", nút "Xem cách đăng ký", link "Chọn Reader và đặt lịch" | i18n | Cả khối là ĐX chưa duyệt: mặc định không có (trang một cột, rộng tối đa 48rem), bật trong nhóm "Đề xuất"; bước 3 GĐ, `data-ph` |

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Một cột; tiêu đề mục cao 84px với lá bài 32×55 + tên; nội dung Cách 1/2 thụt sau lá số; danh sách số lá hai hàng (tên + số, rồi hàng lá); ảnh hướng dẫn 1 cột tối đa 24rem; cột "Trước và sau" là khối lilac-50 dưới danh sách, nút vàng rộng hết |
| 600–1023px | Danh sách số lá một hàng (13rem, lá, số); ảnh 2 cột tối đa 34rem; nút cỡ tự nhiên |
| ≥ 1024px | Cơ sở: một cột rộng tối đa 48rem; tên mục tới 30px. Khi bật ĐX "Trước và sau khi bốc bài": lưới 7fr/4fr (tối thiểu 18rem), cột này dính dưới đầu trang |

**Component:** `PageIntro`, `GuideSection`, `DrawOption`, `MiniCard`, `DeckRange`, `TopicCountList`, `RuleNote`, `GuideInfographics`, `Prose`, `Empty`, `SiteHeader`, `NavSheet`, `SiteFooter`. Chỉ khi khách duyệt ĐX: `DrawExample`, `GuideAside` (`Steps`).

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đóng/mở | Bấm tiêu đề; vào bằng anchor (script nhỏ nghe `hashchange` và bấm lại cùng link) | Chevron xoay; không có JS vẫn bấm mở được |
| Có nội dung (filled) | Trường nội dung có giá trị | Dòng người viết (nếu có), Cách 1, "hoặc", Cách 2 (nếu có), phần mở đầu, ảnh |
| Ẩn mục | `option_reader_draws` NULL, theo database-design.md mục 5.11 | Không render mục và link nhảy; còn dưới 2 mục thì bỏ hàng link nhảy. Lúc ra mắt chỉ còn Tarot. Không có trạng thái "Đang cập nhật" cho mục chưa viết (DS-134, ĐX · Bỏ 02/12/2026) |
| Ví dụ bốc số, Trước và sau khi bốc bài (ĐX, chưa duyệt) | Bật trong nhóm "Đề xuất" | Như khối 2a, khối 3 |
| Ảnh hướng dẫn đang tải | Ảnh chưa về | Khung lilac-100 nhấp nháy giữ chỗ, `aria-busy` |
| Ảnh lỗi | Ảnh không tải được | Icon + "Chưa tải được ảnh. Bấm để mở ảnh ở tab mới." |
| Không có ảnh | 0 dòng `draw_guide_infographics` | Ẩn cả khối ảnh |
| Không phương pháp nào có nội dung (GĐ) | Cả ba hướng dẫn đều bị ẩn (`option_reader_draws` NULL) | Một `EmptyState` rộng thay cho danh sách: "Hướng dẫn bốc bài đang được cập nhật." + câu mời nhắn và nút Messenger, hoặc khi `messenger_url` NULL thì câu mời đọc trước các bước đăng ký kèm link "Xem cách đăng ký" (`/quy-trinh`) (CMP-87, DS-80) |
| Số lá kinh doanh, gia đình | Q-C04 | "Đang cập nhật" + "Reader sẽ trao đổi với bạn qua email" (EX-16); hoặc không đưa hai dòng vào nội dung (đúng seed hiện tại) |

**SEO/meta:** title "Hướng dẫn trải bài | The Masters Tarot"; description: cách bốc bài online cho Tarot, bản đồ sao và Kinh Dịch (i18n). Alt ảnh hướng dẫn: "Ảnh hướng dẫn bốc bài {phương pháp}, ảnh {n}" (bảng `media` không có cột alt; cột mô tả ảnh là đề xuất F-AD14, ĐX).

**Câu hỏi mở:** Q-C04 (số lá kinh doanh, gia đình), Q-A19 (Tarot chuyên sâu), Q-A10, Q-M05 (ai viết, ai làm infographic, khi nào xong), Q-C10. Tên công khai của người viết hướng dẫn bản đồ sao ("UP" là nhãn nội bộ); nhãn "Reader rút bài cho bạn"/"Bạn tự bốc bài" có hợp với bản đồ sao và Kinh Dịch không (cần UP và Mèo xác nhận).

---

### 3.7. PG-07 Thông điệp vũ trụ

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/thong-diep-vu-tru` |
| Bản mẫu | [prototype/thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html) |
| Mục đích | Mỗi ngày một thông điệp blessing, chỉ có chữ (F-U01, BR-15) |
| Người dùng và việc chính | Người xem nhận thông điệp hôm nay; nếu muốn hỏi kỹ hơn thì đi tới gói hoặc Reader |
| Tính năng | F-U01 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | Dải lilac: h1 "Thông điệp vũ trụ" + câu dẫn canh giữa; lá thông điệp (`BlessingBlock` biến thể `.bcard--page`): số La Mã của ngày trong tháng ở đầu lá, chữ thông điệp, chân lá "Thông điệp ngày dd/mm/yyyy"; dòng "mỗi ngày một thông điệp, đổi lúc 0 giờ giờ Việt Nam" | Câu dẫn, chú thích: i18n; thông điệp: `GET /api/blessing/today` (ngày theo `Asia/Ho_Chi_Minh`) | Không dùng `PageIntro` (GĐ: tránh quá nhiều vàng, giữ lá bài trong màn đầu). Số La Mã chỉ trang trí, `aria-hidden` (GĐ). Câu chữ không nói thông điệp chung hay riêng (Q-A22) |
| 2 | "Khi bạn muốn hỏi kỹ hơn": câu dẫn ("Thông điệp mỗi ngày không dựa trên câu hỏi của bạn…") + `NextLinks` "Các gói trải bài" (`/dich-vu`), "Các Reader" (`/ve-chung-toi#reader`) | i18n | |

Không có nút chia sẻ (F-U03 ĐX), không có nút rút thông điệp khác (F-U02 Bỏ).

**Bố cục**

| Cỡ | Bố cục |
|---|---|
| < 600px | Chữ canh giữa; lá rộng 19rem (304px), tỉ lệ 7:12; khối đi tiếp xếp dọc |
| 600–1023px | Lá 21rem từ 768px, đệm dải lớn hơn |
| ≥ 1024px | Lá 22rem; khối đi tiếp 5fr/7fr (tiêu đề trái, hàng link phải) |

**Component:** `BlessingBlock` (`.bcard--page`), `NextLinks`, `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đang tải | Đang gọi API | 3 vạch khung xương + "Đang mở thông điệp hôm nay" (`aria-busy`) |
| Sẵn sàng | API trả thông điệp | Chữ Fraunces nghiêng hiện dần (tắt khi giảm chuyển động) |
| Lỗi | API lỗi, mất mạng | "Chưa tải được thông điệp hôm nay. Kiểm tra kết nối mạng rồi thử lại." + nút "Thử lại" (gọi lại API) |
| Trống | `blessing = null` (EX-13) | Trang riêng **không** ẩn khối (DS-133, GĐ · đã duyệt nội bộ 02/12/2026; khác Trang chủ, đã ghi vào EX-13 và api-specification.md mục 5.1): lá bài vẫn đứng, số La Mã màu ink-soft, "Hôm nay chưa có thông điệp mới." + "Các Reader đang chuẩn bị những thông điệp tiếp theo. Bạn quay lại sau nhé." |
| Độ dài | `data-length` tính khi điền chữ | ≤ 160 ký tự: cỡ lớn nghiêng; ≤ 420: 21px; dài hơn (tới 1.000): lá nới tới 34rem, bỏ tỉ lệ 7:12, chữ 18px đứng, canh trái |
| Không có JavaScript | — | Lá dừng ở trạng thái đang tải + dòng `noscript` nhắc bật JavaScript |

**SEO/meta:** title "Thông điệp vũ trụ | The Masters Tarot"; description: mỗi ngày một thông điệp từ các Reader (i18n). Thông điệp không nằm trong HTML (lấy bằng API) nên không ảnh hưởng cache HTML.

**Câu hỏi mở:** Q-A22 (chung hay riêng; "giữ nguyên cả ngày" chỉ đúng trên cùng trình duyệt nếu chọn kiểu theo trình duyệt), Q-M07 (số thông điệp), Q-M15 (số La Mã trên lá).

---

### 3.8. PG-08 Trang lỗi công khai (404, 500)

| Mục | Nội dung |
|---|---|
| Đường dẫn | `404.astro`: mọi đường dẫn không có; `/dich-vu/{id}` không tồn tại hoặc đang tắt (biến thể gói). `500.astro`: lỗi máy chủ, lỗi D1 |
| Bản mẫu | [prototype/loi.html](prototype/loi.html): `?ma=404`, `?ma=404&loai=goi`, `?ma=500` |
| Mục đích | Báo lỗi không đổ lỗi cho người xem và đưa họ đi tiếp |
| Tính năng | — (hạ tầng; api-specification.md mục 4 "Trả 404 khi") |

**Khối nội dung theo thứ tự** (`ErrorPage`, mọi chuỗi là i18n)

| # | Khối | 404 trang | 404 gói | 500 |
|---|---|---|---|---|
| 1 | Lá bài úp (`CardBack`, nghiêng -4°, không hiệu ứng) | Có | Có | Có |
| 2 | Mã lỗi nhỏ | "Mã lỗi 404" | "Mã lỗi 404" | "Mã lỗi 500" |
| 3 | h1 | "Không tìm thấy trang này" | "Gói này hiện không có trên website" | "Trang chưa tải được" |
| 4 | Câu giải thích | "Đường dẫn có thể đã cũ…" | Gói đã ngừng hoặc đường dẫn sai | "…không phải do thao tác của bạn" |
| 5 | Hành động | — | — | Nút viền "Tải lại trang" + mã sự cố (`X-Request-Id`) để gửi kèm khi nhắn Messenger |
| 6 | `NextLinks` (nav "Đi tiếp") | Trang chủ, Gói dịch vụ, Nhắn qua Messenger | Gói dịch vụ lên đầu | Như 404; ẩn Messenger nếu không đọc được `site_settings` |

Không hiện lại đường dẫn người xem đã gõ. Không dùng nút vàng (dành cho đặt lịch). Header không đánh dấu mục nào.

**Bố cục:** < 600px: lá úp 84px ở trên, rồi chữ, rồi hàng link, nút Tải lại rộng hết dòng. 600–1023px (từ 768px): 2 cột, lá 128px trái, chữ và link phải. ≥ 1024px: lá 184px, cột chữ tối đa 36rem, phần còn lại để trống.

**Component:** `ErrorPage`, `CardBack`, `TarotFrame`, `NextLinks`, `SiteHeader`, `NavSheet`, `SiteFooter`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| 404 trang | Đường dẫn không có | Như bảng trên |
| 404 gói | Đường dẫn dưới `/dich-vu/` (404.astro biết đường dẫn bị lỗi) | Tiêu đề riêng, Gói dịch vụ lên đầu |
| 500 | Lỗi máy chủ | Nút Tải lại, mã sự cố |
| 500 không đọc được cài đặt chung | D1 lỗi nên không có `site_settings` | Ẩn hàng Messenger, khối Messenger ở chân trang, fanpage, email; câu cuối "bạn quay lại sau ít phút nhé"; nút Tải lại và mã sự cố vẫn hiện |

**SEO/meta:** `<meta name="robots" content="noindex">`; HTTP status đúng 404/500; title "Không tìm thấy trang | The Masters Tarot" (404 trang) / "Không tìm thấy gói | The Masters Tarot" (404 gói) / "Trang chưa tải được | The Masters Tarot" (500).

**Câu hỏi mở:** phương án dự phòng cho link liên hệ khi D1 lỗi: (a) ẩn (bản mẫu), (b) link Messenger dự phòng ở biến môi trường, (c) cache `site_settings`. Thay đổi kiến trúc nhỏ, chờ người bảo trì quyết (mục 5.3).

---

### 3.9. PG-10 Trang đầu quản trị

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin` |
| Bản mẫu | [prototype/admin/index.html](prototype/admin/index.html); vai trò `?role=owner\|reader` |
| Mục đích | Lối vào mọi mục quản trị; lối tắt hồ sơ cho Reader |
| Người dùng và việc chính | Reader mở "Hồ sơ của tôi"; chủ dự án chọn mục cần sửa |
| Tính năng | F-AD01, TD-12 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu | Ghi chú |
|---|---|---|---|
| 1 | h1 "Chào {tên}" ("Chào bạn" khi là owner không có hồ sơ) + câu nhắc "Bấm Lưu là nội dung lên website ngay" | `GET /api/admin/me` → `admin_users.display_name`; câu nhắc: i18n | |
| 2 | [reader] `MyProfileCard`: ảnh, tên, trạng thái hiển thị, lần lưu cuối, "Sửa hồ sơ của tôi", "Xem trên website" | `admin_users.reader_id` → `readers`; `audit_log` | Chưa gắn hồ sơ: thông báo info "Tài khoản của bạn chưa gắn với hồ sơ Reader nào" |
| 3 | [reader] Lời nhắc thoả thuận Q-A21 (không chặn) | i18n | |
| 4 | `AdminSectionList` 3 nhóm: Reader và gói (Reader, Gói dịch vụ, Danh mục); Nội dung trang (Chủ đề, Hướng dẫn trải bài, Nội dung chung, Thông điệp vũ trụ); Tệp và hệ thống (Thư viện ảnh và audio, Cài đặt chung [thẻ "Chỉ chủ dự án"], Nhật ký thay đổi) | i18n | Mỗi dòng một link ≥ 72px kèm một dòng mô tả |
| 5 | Nút "Xem website" (tab mới) | — | |

**Bố cục:** một cột ở mọi cỡ (tối đa 52rem). `MyProfileCard`: ảnh 72px + chữ, nút xuống dưới trên điện thoại; từ 600px nút sang phải. Khung chung theo mục 2.4.

**Component:** `AdminLayout`, `MyProfileCard`, `FormNotice` (info), `AdminSectionList`, `AccessGate`, `Snackbar`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| owner | `role = owner` | Không có thẻ hồ sơ; có mục Cài đặt chung |
| reader đã gắn hồ sơ | `reader_id` có giá trị | Thẻ Hồ sơ của tôi; ẩn Cài đặt chung; menu có "Hồ sơ của tôi" |
| reader chưa gắn hồ sơ | `reader_id` NULL | Thông báo info thay thẻ |
| 401, 403 | Access, `admin_users` | Trang chặn PG-24 |

**SEO/meta:** title "Trang đầu | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** Q-A23 / F-AD13 (chặn quyền theo Reader).

---

### 3.10. PG-11 Danh sách Reader

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/readers` |
| Bản mẫu | [prototype/admin/readers.html](prototype/admin/readers.html) |
| Mục đích | Thấy mọi hồ sơ, trạng thái hiển thị, mục còn thiếu; thêm Reader; đổi thứ tự hiển thị |
| Người dùng và việc chính | Chủ dự án thêm hồ sơ trống cho Reader mới (CON-14, CON-17), đổi thứ tự; Reader mở hồ sơ |
| Tính năng | F-AD02, CON-14, VAL-13 |

**Khối nội dung theo thứ tự**

| # | Khối | Nguồn dữ liệu |
|---|---|---|
| 1 | h1 "Reader" + câu dẫn (thứ tự ở đây là thứ tự trên Về chúng tôi và trang gói) | i18n |
| 2 | Vùng thông báo (đã lưu thứ tự, danh sách đã đổi, mất mạng, lỗi máy chủ, hết phiên) | — |
| 3 | `ListToolbar`: "Thêm Reader" (`/admin/readers/new`), "Đổi thứ tự", tóm tắt "4 hồ sơ: 3 đang hiện, 1 đang ẩn." | Đếm từ `readers` |
| 4 | Khung hướng dẫn đổi thứ tự (chỉ khi ở chế độ đổi thứ tự) | i18n |
| 5 | `EntityList` theo `sort_order`: ảnh (tỉ lệ lá bài), tên, dòng chảy, trạng thái (Đang hiện/Đang ẩn), thẻ "Còn thiếu N mục" | `readers.display_name`, `thumbnail_id`, `is_active`; `lineages.name`, `figure`; số mục thiếu theo VAL-13 |
| 6 | Chân trang: "Xem trên website" (`/ve-chung-toi#reader`), gợi ý sửa dòng chảy và công cụ ở Danh mục | — |
| 7 | `SaveBar` "Lưu thứ tự" (chỉ ở chế độ đổi thứ tự) | `PUT /api/admin/sort-order/readers` |

**Bố cục:** < 600px: hàng cao 88px, ảnh 48px; ở chế độ đổi thứ tự ẩn dòng chảy để đủ chỗ hai nút 44px; thanh lưu dính đáy toàn chiều ngang. 600–1023px: ảnh 56px, tóm tắt bên phải thanh thao tác, hiện lại dòng chảy; từ 768px thanh lưu thành viên nổi. ≥ 1024px: menu trái, nội dung tối đa 46rem.

**Component:** `AdminLayout`, `ListToolbar`, `EntityList`, `ReorderMode`, `SaveBar`, `FormNotice`, `EmptyState` (`.list-blank`), `ListSkeleton`, `ListLoadError`, `Snackbar`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Danh sách | Mặc định | Mỗi hàng là link tới form sửa; hover nền lilac-50 + gạch chân vàng tên |
| Trống | 0 hồ sơ | `EmptyState` "Chưa có Reader nào" + Thêm Reader; ẩn thanh thao tác |
| Đang tải lại, lỗi tải | Sau "Tải lại danh sách"/"Thử lại" | Khung xương; thông báo đỏ + mã request + "Thử lại" |
| Một Reader | 1 hồ sơ | "Đổi thứ tự" tắt, lý do ở dòng tóm tắt (`aria-describedby`) |
| Hồ sơ chưa đủ | Thiếu mục VAL-13 | Ô ảnh viền đứt nếu chưa có ảnh; thẻ "Còn thiếu N mục" |
| Đổi thứ tự | Bấm "Đổi thứ tự" | Hàng không còn là link; số vị trí gold-700; nút lên/xuống 44px (đầu/cuối tắt); hàng vừa chuyển nền gold-50; "Lưu thứ tự" tắt tới khi có thay đổi; Huỷ trả thứ tự cũ |
| Đang lưu, đã lưu | Bấm "Lưu thứ tự" | Vòng quay, nút di chuyển tắt; xong: thoát chế độ, "Đã lưu thứ tự…" + Xem trên website |
| Danh sách đã đổi | API 400 (thiếu hoặc thừa id) | Thông báo vàng "Danh sách vừa thay đổi ở nơi khác" + "Tải lại danh sách"; Lưu tắt |
| Mất mạng, lỗi máy chủ, hết phiên | | Thông báo đỏ + Lưu lại; thứ tự đang xếp giữ nguyên |
| Vai trò reader | | Thẻ "Hồ sơ của bạn" ở hàng của mình |

Không lưu sau từng lần bấm lên/xuống (GĐ: tránh nhiều dòng nhật ký và nhiều lần xoá cache).

**SEO/meta:** title "Reader | Quản trị The Masters Tarot"; noindex.

---

### 3.11. PG-12 Sửa và thêm Reader

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/readers/[id]`, `/admin/readers/new` |
| Bản mẫu | [prototype/admin/reader-edit.html?id=meo](prototype/admin/reader-edit.html) (`?id=lan-uyen`, `?id=jane`, `?new=1`) |
| Mục đích | Reader tự sửa hồ sơ của mình (Q-A05, CON-17); chủ dự án tạo hồ sơ mới |
| Người dùng và việc chính | Reader không rành kỹ thuật thay ảnh, mô tả, audio trên điện thoại rồi bật "Hiện trên website" |
| Tính năng | F-AD02, F-A03 đến F-A05, F-P04, VAL-13, VAL-16, Q-A14 |

**Khối nội dung theo thứ tự** (mỗi khối là một `panel`)

| # | Khối | Trường | Ghi chú |
|---|---|---|---|
| 0 | Đầu trang: link "Danh sách Reader"; h1 "Hồ sơ {tên}" / "Thêm Reader"; "Lưu lần cuối {giờ} bởi {tên hiển thị}" (`{email}` trong bản mẫu là dữ liệu ví dụ; thực tế đầu trang hiện tên hiển thị `admin_users.display_name` khi có, chưa có thì hiện email; F38) | `audit_log`, `admin_users` | Lời nhắc Q-A21 khi Reader mở hồ sơ người khác |
| 1 | Hiển thị trên website: công tắc `ActiveToggle` + `ReadinessChecklist` VAL-13 (ảnh đại diện, mô tả ngắn, giới thiệu chi tiết, ≥ 1 sở trường, audio giới thiệu, ≥ 1 công cụ, ≥ 1 ảnh bộ bài tính cả ảnh công cụ) | `is_active` | Công tắc khoá khi chưa đủ; mục thiếu là link nhảy tới trường (GĐ). Tắt khi đang hiện phải xác nhận |
| 2 | Thông tin cơ bản: Tên hiển thị (≤ 80); Đường dẫn hồ sơ (chỉ khi tạo, tiền tố `#reader-`, gợi ý từ tên bỏ dấu); Dòng chảy (select + dòng "Website hiện: Trung Hoa, Đạo Trương Quả Lão.", link Danh mục) | `display_name`, `id`, `lineage_id` | 80 theo CHECK database-design (mục 5.3). `ID_TAKEN` báo trùng |
| 3 | Ảnh đại diện (`MediaPicker`, khung tỉ lệ lá bài; JPG, PNG, WebP) | `thumbnail_id` | |
| 4 | Giới thiệu: Mô tả ngắn (≤ 600 + bản tiếng Anh); Giới thiệu chi tiết (`MarkdownEditor`, ≤ 20.000 + bản tiếng Anh) | `short_bio`, `full_bio` | |
| 5 | Sở trường và đối tượng phù hợp (`ListEditor`, ≤ 20 dòng × 120 ký tự; nhắc không ghi chủ đề tình cảm) | `specialties`, `suited_audience` | |
| 6 | Công cụ (`ChoiceList` checkbox, kèm số ảnh bộ bài của công cụ) | `tool_ids` | |
| 7 | Audio: Audio giới thiệu (`MediaPicker`, MP3/M4A); Audio hướng dẫn kết nối: "Dùng cùng file giới thiệu" / "Dùng file riêng" / "Chưa có", mỗi lựa chọn ghi rõ website hiện mấy nút nghe | `intro_audio_id`, `connection_audio_id` (Q-A14, F-P04) | "Dùng cùng file" lưu `connection_audio_id = intro_audio_id` (GĐ) |
| 8 | Ảnh bộ bài (`DeckPhotoList`): ảnh từ công cụ đã chọn (chỉ xem, sửa ở Danh mục) + ảnh riêng (lên/xuống/gỡ, "Thêm ảnh bộ bài", đếm x/20) | `tool_photos`; `deck_photo_ids` | |
| 9 | Xoá hồ sơ (`DangerZone`) | — | Ẩn khi thêm mới |
| — | `SaveBar` ("Lưu" / "Tạo hồ sơ" / "Đang lưu"); hộp xác nhận "Ẩn {tên} khỏi website?" (nhắc Google Form chung không tự đổi theo) và "Xoá vĩnh viễn hồ sơ {tên}?" | | `sort_order` không có ở đây (đổi ở PG-11) |

**Bố cục:** một cột 46rem ở mọi cỡ. < 600px: `MediaPicker` ảnh 88px, nút xuống hàng dưới; `ListEditor` nút xuống dưới ô khi ≤ 420px; ảnh công cụ lưới ≥ 120px (2 cột ở 360px); hộp xác nhận nút xếp dọc, nút an toàn trên cùng nhận focus; thanh lưu dải trắng dính đáy. 600–1023px: ảnh 104px, nút thẳng cột chữ; ảnh riêng có nút cùng hàng; từ 768px thanh lưu là viên bo tròn nổi cách đáy 16px. ≥ 1024px: menu trái.

**Component:** `AdminLayout`, `EntityForm`, `SaveBar`, `FormNotice`, `TextField` / `CharCounter`, `SelectField`, `EnglishFieldDisclosure`, `MarkdownEditor`, `ListEditor`, `ChoiceList`, `MediaPicker`, `DeckPhotoList`, `ActiveToggle` / `ReadinessChecklist`, `ConfirmDialog`, `DangerZone`, `FormSkeleton`, `Snackbar`.

**Trạng thái** (ngoài các trạng thái lưu chung ở đầu mục 3)

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đã lưu biến thể | Hồ sơ đang ẩn / vừa tạo | "chưa hiện trên website" / "Đã tạo hồ sơ {tên}" (mặc định đang ẩn) |
| Lỗi dữ liệu | Dòng trống trong danh sách, quá ký tự, slug trùng, thiếu VAL-13 khi bật hiển thị, chọn "Dùng cùng file" khi chưa có audio giới thiệu | Tóm tắt + lỗi dưới từng ô |
| Upload | Chọn file | Thanh tiến độ + % + tên file + Huỷ; file mới chưa lưu: "Ảnh mới sẽ lên website khi bạn bấm Lưu." |
| Upload lỗi | Sai loại / quá 20 MB / mất mạng giữa chừng | "Chỉ nhận JPG, PNG hoặc WebP" / "MP3 hoặc M4A"; tên file, dung lượng, giới hạn; file cũ giữ nguyên; focus về nút Tải lên |
| Công tắc tắt (Disabled) | Hồ sơ chưa đủ VAL-13 | Công tắc khoá, danh sách kiểm tra tự mở nếu hồ sơ đang hiện mà thiếu mục |
| Xoá tắt (Disabled) | Bản đã lưu đang hiện (409 `ACTIVE_CANNOT_DELETE`) | Nút tắt + "Tắt Hiện trên website, bấm Lưu, rồi quay lại đây" |
| Danh sách đầy | 20 dòng / 20 ảnh | Nút Thêm tắt |
| Chế độ thêm mới | `/new` | Có ô đường dẫn; nút "Tạo hồ sơ"; không có khối Xoá |
| Reader xem hồ sơ người khác | Q-A21 | Lời nhắc, không chặn |

"Chọn từ thư viện" (`GET /api/admin/media`) trong bản mẫu chỉ báo bằng snackbar; hộp chọn từ thư viện làm theo hướng đã chốt ở mục 5.1 (D-10), bản mẫu chưa vẽ.

**SEO/meta:** title "Hồ sơ {tên} | Quản trị The Masters Tarot" / "Thêm Reader | …"; noindex.

**Câu hỏi mở:** Q-M24 / F-AD08 (giới hạn dung lượng, nén ảnh), Q-A11, tên bộ bài của Lan Uyên và cách viết "Buddha" (brief ghi "Budda"). Đề xuất (ĐX) áp `isRomanceTopic` cho `specialties` vì trường này hiện công khai.

---

### 3.12. PG-13 Danh sách gói

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/packages` |
| Bản mẫu | [prototype/admin/packages.html](prototype/admin/packages.html) |
| Mục đích | Thấy mọi gói theo nhóm như trên website, giá, Reader nhận, gói nào chưa đủ nội dung |
| Người dùng và việc chính | Chủ dự án thêm gói, mở gói để sửa giá, đổi thứ tự trong nhóm |
| Tính năng | F-AD03, EX-10, EX-11 |

**Khối nội dung theo thứ tự:** h1 "Gói dịch vụ" + câu dẫn; [reader] lời nhắc Q-A21 ("gói và giá do chủ dự án sửa"); vùng thông báo; `ListToolbar` (Thêm gói, Đổi thứ tự, tóm tắt); `GroupedEntityList`: mỗi `categories` là một h2 (tên đầy đủ, theo `sort_order`), dưới là `EntityList` các `packages` (tên, giá "99.000đ" hoặc "Chưa có giá" + chữ ẩn "website hiện Liên hệ", dòng "Reader: …" từ `offerings` đang bật, trạng thái, "Còn thiếu N mục" theo `packages_active_complete`, thẻ "Website hiện Sắp ra mắt" khi gói đang hiện mà không có Reader); chân trang (Xem trên website `/dich-vu`, gợi ý giá trống hiện Liên hệ, tên và thứ tự nhóm sửa ở Danh mục); `SaveBar` "Lưu thứ tự" (`PUT /api/admin/sort-order/packages`).

**Bố cục:** < 600px: cột giá bên phải tên, tên dài xuống dòng; ở chế độ đổi thứ tự ẩn giá và dòng Reader. 600–1023px: đệm rộng hơn, hiện lại dòng Reader. ≥ 1024px: menu trái.

**Component:** `AdminLayout`, `ListToolbar`, `GroupedEntityList`, `EntityList` (`.ent-link--pkg`), `ReorderMode`, `SaveBar`, `FormNotice`, `EmptyState`, `ListSkeleton`, `ListLoadError`, `Snackbar`.

**Trạng thái:** như PG-11, thêm:

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Như hiện nay | Chỉ Tarot basic đủ nội dung | 4 gói "Đang ẩn", "Còn thiếu 2–3 mục" |
| Khách đã gửi đủ mô tả | Bảng Bản mẫu | 5 gói đang hiện |
| Gói không có Reader | EX-10 | Thẻ "Website hiện Sắp ra mắt" |
| Nhóm chưa có gói | | Hàng viền đứt "Nhóm này chưa có gói nên không hiện trên website." + "Thêm gói vào nhóm này" (`/admin/packages/new?category=<id>`, form chọn sẵn nhóm) |
| Chưa có gói / chưa có nhóm | | `EmptyState` "Chưa có gói nào" (Thêm gói) / "Chưa có nhóm dịch vụ" (Mở Danh mục, vì `category_id` bắt buộc) |
| Đổi thứ tự | | Chỉ đổi trong cùng nhóm; request gửi đủ mọi id, nối theo thứ tự nhóm (GĐ) |

**SEO/meta:** title "Gói dịch vụ | Quản trị The Masters Tarot"; noindex.

---

### 3.13. PG-14 Sửa và thêm gói

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/packages/[id]`, `/admin/packages/new` |
| Bản mẫu | [prototype/admin/package-edit.html?id=tarot-basic](prototype/admin/package-edit.html) (`?new=1`, `?id=khong-co` cho 404) |
| Mục đích | Sửa giá, phạm vi, kết quả, mô tả và Reader nhận gói |
| Người dùng và việc chính | Chủ dự án cập nhật giá khi khách gửi file mô tả gói (Q-M01, Q-M02) |
| Tính năng | F-AD03, F-S02, F-S03, VAL-14, VAL-20, VAL-21, VAL-22, Q-C05, Q-A09 |

**Khối nội dung theo thứ tự**

| # | Khối | Trường | Ghi chú |
|---|---|---|---|
| 0 | Link "Danh sách gói"; h1 "Gói {tên}" / "Thêm gói"; lần lưu cuối; [reader] lời nhắc Q-A21 | | |
| 1 | Hiển thị trên website: công tắc + `PackageReadinessChecklist` (mô tả ngắn, giới thiệu chi tiết, ≥ 1 kết quả nhận được); ghi chú "Reader nhận gói, hiện ở trang gói: …"; cảnh báo EX-10 | `is_active` (`packages_active_complete`) | Gói không có Reader là cảnh báo, không chặn lưu (GĐ) |
| 2 | Thông tin cơ bản: Tên (≤ 120 + bản tiếng Anh); Đường dẫn (chỉ khi tạo, tiền tố `/dich-vu/`); Nhóm dịch vụ; Phương pháp (Tarot / Chiêm tinh, bản đồ sao / Kết hợp nhiều phương pháp / Khác; không có Kinh Dịch, Q-C11) | `name`, `id`, `category_id`, `method` | `method` của nhóm 2, 3 tạm "Khác" (`data-ph`) |
| 3 | Giá và phạm vi: Giá (`MoneyField`, đơn vị "đ", xem trước "Website hiện: 99.000đ" hoặc "Liên hệ, kèm link nhắn qua Messenger"); Số câu hỏi (`UnitField`, "Website hiện: Tối đa 3 câu hỏi"); Thời gian nhận kết quả (`RangeField` "Từ 3 đến 5 ngày", xem trước); Phạm vi đồng hành sau trải nghiệm (≤ 600, bộ đếm, + bản tiếng Anh) | `price_vnd`, `max_questions`, `turnaround_days_min/max`, `follow_up_scope` | Giá nhập text `inputmode=numeric`, rời ô thì định dạng 99.000 (GĐ). Dòng "Website hiện" thay cho trang xem trước (F-AD09 ĐX). Gợi ý của ô đồng hành nói rõ nơi hiện (trang gói, dưới "Bạn nhận được gì") và để trống thì không hiện. Gợi ý của ô "Giới thiệu chi tiết" (Markdown) có câu dán link video trên một dòng riêng (F-G07) |
| 4 | Kết quả nhận được (`DeliverablesChoice`): File ghi âm MP3, Tài liệu PDF, Ảnh trải bài, Bản tổng kết, Bài thực hành thiền | `deliverables` | Nhãn trùng nhãn trang gói công khai |
| 5 | Giới thiệu gói: Mô tả ngắn (≤ 600 + tiếng Anh); Mô tả chi tiết (`MarkdownEditor` ≤ 20.000 + tiếng Anh) | `summary`, `description` | |
| 6 | Reader nhận gói (`OfferingChoice`): mỗi Reader một ô, theo thứ tự Reader; Reader có hồ sơ đang ẩn có dòng phụ | `offerings` | Bỏ chọn = offering `is_active = false` (GĐ) |
| 7 | Xoá gói | | Chỉ khi bản đã lưu đang ẩn |
| — | `SaveBar` ("Lưu" / "Tạo gói"); "Xem trên website" → `/dich-vu/<id>`; hộp "Ẩn gói {tên} khỏi website?" (đường dẫn sẽ báo không tìm thấy, link đã chia sẻ hỏng) và "Xoá vĩnh viễn gói {tên}?" | | Không có trường ảnh cho gói (GĐ; `cover_image` là ĐX chưa duyệt) |

**Bố cục:** một cột 46rem; < 600px: ô giá và số câu hỏi tối đa 15rem, hai ô số ngày 4,5rem cùng hàng; thanh lưu dính đáy. Từ 600px đệm khối lớn hơn; từ 768px thanh lưu dạng viên. ≥ 1024px menu trái. Ở 360px select Nhóm dịch vụ cắt bớt tên nhóm 1 (danh sách của hệ điều hành vẫn hiện đủ).

**Component:** `AdminLayout`, `EntityForm`, `SaveBar`, `FormNotice`, `TextField`, `SelectField`, `MoneyField` / `UnitField`, `RangeField`, `DeliverablesChoice`, `MarkdownEditor`, `EnglishFieldDisclosure`, `OfferingChoice` + `ReaderNote`, `PackageReadinessChecklist`, `ConfirmDialog`, `FormSkeleton`, `Snackbar`.

**Trạng thái** (ngoài các trạng thái lưu chung)

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Lỗi dữ liệu (sửa) | Giá "99k" hoặc 0; số ngày đầu > cuối (VAL-21); mô tả ngắn hoặc phạm vi đồng hành quá 600 | "Chỉ nhập chữ số, vd. 99.000. Để trống nếu muốn website hiện Liên hệ."; viền đỏ cả hai ô ngày + một dòng lỗi; ẩn dòng xem trước; quá 600 ký tự: "Dài {n} ký tự, tối đa 600. Hãy rút gọn." |
| Lỗi dữ liệu (tạo) | Đường dẫn trùng, thiếu nhóm, thiếu phương pháp | Lỗi dưới ô + tóm tắt |
| Không có Reader | Bỏ chọn mọi Reader đang hiện | Ghi chú nền gold-50 "Trang gói sẽ ghi Sắp ra mắt và không có nút Đặt lịch" + link "Chọn Reader" |
| Disabled | Thiếu nội dung; bản đã lưu đang hiện; chưa sửa | Công tắc hiển thị tắt; nút Xoá tắt; Lưu tắt |
| 409 | `STALE_WRITE` | Chỉ sao chép được trường chữ (tên, giá, số câu hỏi, phạm vi, mô tả); nhóm, phương pháp, kết quả, Reader phải chọn lại sau khi tải bản mới |

**SEO/meta:** title "Gói {tên} | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** Q-M01 (giá theo Reader, `price_override_vnd`), Q-M02, Q-M14. Giới hạn `follow_up_scope` 600 ký tự đã ghi vào api-specification.md mục 3.8 (02/12/2026).

---

### 3.14. PG-15 Danh mục

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/catalog`; tab `#dong-chay`, `#cong-cu`, `#nhom-dich-vu` |
| Bản mẫu | [prototype/admin/catalog.html](prototype/admin/catalog.html) |
| Mục đích | Sửa ba danh sách ngắn dùng chung: dòng chảy, công cụ (kèm ảnh bộ bài), nhóm dịch vụ |
| Người dùng và việc chính | Reader thêm công cụ của mình và ảnh bộ bài; chủ dự án sửa tên nhóm |
| Tính năng | F-AD02, F-AD03, VAL-13 |

**Khối nội dung theo thứ tự:** h1 "Danh mục" + câu dẫn (lưu từng dòng là lên web); `SegmentedFilter` dạng link (Dòng chảy, Công cụ, Nhóm dịch vụ; mỗi lần một danh sách, GĐ); panel Dòng chảy (`lineages`: name, figure; dòng "Dùng trong hồ sơ: …"); panel Công cụ (`tools`: ảnh đầu, name, type (GĐ), `PhotoRows` ảnh bộ bài `tool_photos`; kiểm tra VAL-13 khi bớt ảnh); panel Nhóm dịch vụ (`categories`: name; "N gói: …"; [reader] lời nhắc Q-A21). Mỗi panel: `CatalogList` + "Thêm …" + đếm số mục. Mọi ô tên có bản tiếng Anh; mục mới hiện "Mã nội bộ" tự tạo từ tên.

**Bố cục:** < 600px: hàng gồm chữ ở trên, nút Sửa + lên/xuống/xoá ở hàng dưới; tab hai dòng chữ. ≥ 600px: nút bên phải cùng hàng, công cụ có ảnh thu nhỏ 56px. ≥ 1024px: menu trái, tối đa 46rem.

**Component:** `AdminLayout`, `SegmentedFilter` (link), `CatalogList`, `PhotoRows`, `InUseDialog` / `DeleteDialog`, `FormNotice`, `ListSkeleton`, `LoadError`, `Snackbar`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Đang sửa | Bấm "Sửa" (mỗi lúc một dòng) | Dòng nền lilac-50, viền trái vàng, form tại chỗ, Lưu vàng tắt khi chưa đổi |
| Đã lưu | PUT/POST thành công | "Đã lưu lúc hh:mm. Nội dung đã lên website." + Xem trên website; focus về nút Sửa |
| Lỗi dữ liệu | | Lỗi dưới ô; từ 2 lỗi có tóm tắt đầu form (GĐ) |
| 409, mất mạng, lỗi máy chủ, hết phiên | | Như trạng thái lưu chung, ngay trong dòng |
| Lên/xuống | Bấm mũi tên | Lưu ngay (`PUT sort-order`), báo snackbar; lỗi thì trả thứ tự cũ + thông báo đầu danh sách (GĐ) |
| Xoá mục đang dùng | 409 `IN_USE` | Hộp "Chưa xoá được": dùng ở đâu (link), cách gỡ, gợi ý bấm Sửa nếu chỉ muốn đổi tên; trường hợp máy chủ phát hiện sau khi xác nhận có câu mở đầu riêng |
| Xoá mục chưa dùng | | Hộp xác nhận liệt kê hậu quả; xong: snackbar, focus sang dòng kế |
| Thiếu ảnh bộ bài | Bớt ảnh công cụ làm Reader đang hiện hết ảnh (VAL-13) | Lỗi nêu tên Reader |
| Mở dòng khác khi đang có thay đổi | | Không đóng; đưa con trỏ về dòng đang sửa, báo snackbar |
| Trang | Đang tải / trống / lỗi tải | Khung xương / khung viền đứt kèm giải thích / thông báo + Tải lại |

**SEO/meta:** title "Danh mục | Quản trị The Masters Tarot"; noindex. (Bản mẫu đang lặp chữ "(bản mẫu)" trong title, không ảnh hưởng thiết kế.)

**Câu hỏi mở:** `tools.type` (GĐ) có hiện trên website không; tên nhóm 2, 3 theo brief §II.

---

### 3.15. PG-16 Chủ đề

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/topics` |
| Bản mẫu | [prototype/admin/topics.html](prototype/admin/topics.html) |
| Mục đích | Sửa danh sách chủ đề (chỉ là nội dung, Q-A16), không bao giờ có chủ đề tình cảm |
| Tính năng | F-AD05, F-S01, F-G11, VAL-15, BR-01 |

**Khối nội dung theo thứ tự:** h1 "Chủ đề" + câu dẫn; `BoundaryNote` cố định "Không xem về tình cảm" (gia đình, bạn bè, đồng nghiệp được xem; người yêu, hẹn hò thì không; không nói về vợ chồng) + link tới Nội dung chung mục Ranh giới chủ đề (`scope_disclaimer`); [reader] lời nhắc Q-A21; panel "Danh sách chủ đề": `CatalogList` 6 chủ đề (`topics.name`, `sort_order`), `RuleMessage` VAL-15.

**Bố cục:** như PG-15.

**Component:** `AdminLayout`, `BoundaryNote`, `CatalogList`, `RuleMessage`, `DeleteDialog`, `FormNotice`, `ListSkeleton`, `LoadError`, `Snackbar`.

**Trạng thái:** như PG-15, thêm:

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Chủ đề tình cảm | Tên vi hoặc en khớp `isRomanceTopic` (gõ, trễ 250ms; hoặc API 400 `romance_topic`) | Hộp nhắc nền gold-50, viền ô gold-700 (không đỏ): "Nhóm không nhận xem về tình cảm", gợi ý dùng "Gia đình" hoặc "Các mối quan hệ"; `aria-invalid`; chặn lưu |
| Xoá chủ đề | | Xác nhận; nhắc số lá trong hướng dẫn Tarot không tự đổi |

**SEO/meta:** title "Chủ đề | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** `isRomanceTopic` so khớp chuỗi con ("Self-love", "updating" bị chặn nhầm): đề xuất so theo ranh giới từ (mục 5.3). Q-A01.

---

### 3.16. PG-17 Danh sách hướng dẫn

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/guides` (route đã ghi ở system-architecture.md mục 4.4; D-04, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| Bản mẫu | [prototype/admin/guides.html](prototype/admin/guides.html) |
| Mục đích | Chọn một trong ba hướng dẫn để sửa |
| Tính năng | F-AD06 |

**Khối nội dung theo thứ tự:** h1 "Hướng dẫn trải bài" + câu dẫn; [reader] lời nhắc Q-A21 (riêng Kinh Dịch do Mèo viết); `BlockList` ba hàng (Tarot, bản đồ sao, Kinh Dịch; mô tả ngắn hoặc người viết theo phân công; `state-pill` "Đang hiện" / "Đang trống, website ẩn mục này"), mỗi hàng → `/admin/guides/[method]`; chân trang "Xem trên website" + "Đúng ba hướng dẫn, tạo sẵn; không thêm hay xoá hướng dẫn ở đây."

**Bố cục:** một cột ở mọi cỡ; menu trái từ 1024px.

**Component:** `AdminLayout`, `BlockList`, `FormNotice`, `LoadError`, `ListSkeleton`.

**Trạng thái:** có dữ liệu / đang tải (khung xương 3 dòng) / lỗi tải (thông báo + mã request + Tải lại); vai trò owner/reader.

**SEO/meta:** title "Hướng dẫn trải bài | Quản trị The Masters Tarot"; noindex.

---

### 3.17. PG-18 Sửa hướng dẫn

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/guides/[method]`, `method` = `tarot` / `ban-do-sao` / `kinh-dich` (giống anchor công khai), ánh xạ sang API `tarot` / `astrology` / `i_ching` (D-04, theo quyết định của người bảo trì kỹ thuật (02/12/2026); ghi chú ánh xạ ở api-specification.md mục 6.6) |
| Bản mẫu | [prototype/admin/guide-edit.html?method=tarot](prototype/admin/guide-edit.html) (`ban-do-sao`, `kinh-dich`, method sai → 404) |
| Mục đích | Sửa nội dung một hướng dẫn và ảnh infographic |
| Tính năng | F-AD06, F-D01 đến F-D04, F-D06, Q-M05 |

**Khối nội dung theo thứ tự**

| # | Khối | Trường | Ghi chú |
|---|---|---|---|
| 0 | Link "Hướng dẫn trải bài"; h1 "Hướng dẫn {Tarot / Bản đồ sao / Kinh Dịch}"; ghi chú phân công (Mèo: Kinh Dịch, UP: Bản đồ sao, Tarot lấy từ brief); lần lưu cuối; [reader] lời nhắc Q-A21 (trừ Kinh Dịch); thông báo khi hướng dẫn chưa có nội dung, nói rõ website đang ẩn mục này | | |
| 1 | Thông tin chung: nơi hiện + trạng thái; Tiêu đề (bắt buộc, ≤ 120); Người viết (tuỳ chọn) | `title`, `author` | |
| 2 | Phần mở đầu (Markdown) | `body` | |
| 3 | Cách 1: Reader rút bài cho bạn (Markdown; trống thì ẩn trên web) | `option_reader_draws` | |
| 4 | Cách 2: Bạn tự bốc bài (Markdown); với Tarot có hộp mẹo định dạng dòng `- {chủ đề}: N số` và nhắc Kinh doanh, Gia đình chưa có số lá (Q-C04) | `option_self_draw` | Quy ước dòng số lá là GĐ |
| 5 | Ảnh infographic (`PhotoRows`, ≤ 20) | `infographic_ids` (`draw_guide_infographics`) | |
| — | `SaveBar` | | |

**Bố cục:** < 600px: khối xếp dọc, ảnh dạng hàng 72px, thanh lưu dính đáy; ≥ 600px hàng ảnh có nút bên phải; ≥ 768px thanh lưu dạng viên; ≥ 1024px menu trái. Ô Markdown tự cao theo nội dung (tối đa khoảng 560px).

**Component:** `AdminLayout`, `EntityForm`, `SaveBar`, `FormNotice`, `TextField`, `MarkdownEditor`, `EnglishFieldDisclosure`, `PhotoRows`, `FormSkeleton`, `Snackbar`.

**Trạng thái:** các trạng thái lưu chung; "đã lưu khi trống" ("Phần này đang trống nên website ẩn mục này"); lỗi dữ liệu (tiêu đề trống, người viết quá dài); upload ảnh (thành công, sai loại như HEIC, quá 20 MB, mất mạng); ảnh mới "lên website khi bạn bấm Lưu"; 404 khi `method` sai.

**SEO/meta:** title "Hướng dẫn {phương pháp} | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** Q-M05, Q-C04, có hiện `author` trên trang công khai không và tên hiển thị cho "UP".

---

### 3.18. PG-19 Nội dung chung

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/content` (danh sách); màn hình sửa một khoá: bản mẫu `?key=<khoá>`, đường dẫn thật cần chốt (`/admin/content/[key]` hoặc `?key=`, GĐ) |
| Bản mẫu | [prototype/admin/content.html](prototype/admin/content.html), [content.html?key=mission](prototype/admin/content.html) |
| Mục đích | Sửa 10 khoá `site_content` (mỗi màn hình một việc) |
| Tính năng | F-AD05, F-A01, F-A02, F-H01, F-H06, F-P01 đến F-P05, F-G11 |

**Khối nội dung theo thứ tự**

Danh sách: h1 "Nội dung chung" + câu dẫn; [reader] lời nhắc Q-A21; `BlockList` 4 nhóm theo trang hiện chính, mỗi dòng: tên mục, "Hiện ở: …" (liệt kê mọi trang dùng khoá: `reader_choice_guidance` Quy trình, Trang chủ; `result_delivery`, `payment_summary` Quy trình, Trang chủ, Gói dịch vụ; `energy_connection` Quy trình, Trang chủ, trang riêng của từng gói; `scope_disclaimer` Gói dịch vụ, Trang chủ, trang riêng của từng gói), `state-pill` "Đang hiện" hoặc trạng thái trống của khoá (xem "Khi khoá trống" dưới bảng), thẻ "Nguyên văn" cho mục chốt với khách:

| Nhóm | Mục (nhãn) | Khoá | Mã |
|---|---|---|---|
| Trang chủ | Câu mở đầu | `tagline` | F-H01 |
| Trang chủ | Nguyên tắc trải bài | `reading_principles` | F-H06 (đang trống, Q-M06) |
| Về chúng tôi | Mục đích phục vụ | `mission` | F-A01, F-H02 |
| Về chúng tôi | Triết lý trải bài | `philosophy` | F-A02 |
| Quy trình | Các bước đăng ký (Nguyên văn) | `process_steps` | F-P01, F-H04, BR-17 |
| Quy trình | Chọn Reader bằng trực giác (Nguyên văn) | `reader_choice_guidance` | F-P02 |
| Quy trình | Nhận kết quả | `result_delivery` | F-P03 |
| Quy trình | Kết nối năng lượng | `energy_connection` | F-P04 |
| Quy trình | Thanh toán và quy định | `payment_summary` | F-P05 |
| Gói dịch vụ | Ranh giới chủ đề (hiện ở: Gói dịch vụ, Trang chủ, trang riêng của từng gói) | `scope_disclaimer` | F-G11 |

**Khi khoá trống** (`value` NULL; `CONTENT_EMPTY` trong `src/shared/site-content-blocks.ts`, chữ trong `src/i18n/admin.vi.json`). Mỗi khoá theo đúng một trong ba cách, khớp trang công khai:

| Cách | Khoá | Website | Pill khi trống | Gợi ý dưới ô | Sau khi lưu trống |
|---|---|---|---|---|---|
| Ẩn | `reading_principles`, `mission`, `philosophy`, `process_steps`, `reader_choice_guidance`, `result_delivery`, `payment_summary` | Ẩn phần đó | "Đang trống, website ẩn phần này" | "Để trống rồi bấm Lưu thì website ẩn phần này." | "Đã lưu. Phần này đang trống nên website ẩn đi." |
| Câu mặc định | `tagline` (câu mặc định của Trang chủ, GĐ, CMP-25), `scope_disclaimer` (câu ranh giới, không bao giờ ẩn, F-G11) | Hiện câu mặc định trong i18n | "Đang trống, website dùng câu mặc định" | "Để trống rồi bấm Lưu thì website dùng câu mặc định." | "Đã lưu. Phần này đang trống nên website dùng câu mặc định." |
| Hỗn hợp | `energy_connection` | Trang chủ và Quy trình ẩn phần này; trang riêng của từng gói hiện câu dự phòng trong i18n (CMP-35) | "Đang trống: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định" | "Để trống rồi bấm Lưu thì Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định." | "Đã lưu. Phần này đang trống: Trang chủ và Quy trình ẩn đi, trang riêng của từng gói dùng câu mặc định." |

Với cách "Câu mặc định" và "Hỗn hợp", form có thêm thông báo vàng chép nguyên câu mặc định: "Để trống thì website dùng câu mặc định: “{câu}”" / "Để trống thì Trang chủ và Quy trình ẩn phần này, còn trang riêng của từng gói dùng câu mặc định: “{câu}”". Trạng thái "sẽ … sau khi bấm Lưu" theo cùng cách: "Sẽ ẩn sau khi bấm Lưu" / "Sẽ dùng câu mặc định sau khi bấm Lưu" / "Sau khi bấm Lưu: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định".

Màn hình sửa: link "Nội dung chung"; h1 tên mục; lần lưu cuối; `ContentBlockForm`: tiêu đề và mô tả mục, nơi hiện (link tab mới), trạng thái trên website; thông báo "Nội dung nguyên văn đã chốt với khách" cho mục nguyên văn (không khoá ô); `MarkdownEditor` (Câu mở đầu dùng ô chữ thường, GĐ) + bộ đếm 20.000; gợi ý khi để trống theo cách của khoá (bảng "Khi khoá trống"); bản tiếng Anh; `SaveBar`.

**Bố cục:** 360px: một cột, thanh lưu dính đáy toàn ngang; ≥ 768px thanh lưu dạng viên; ≥ 1024px menu trái. Ô Markdown tự cao tới khoảng 560px.

**Component:** `AdminLayout`, `BlockList`, `ContentBlockForm` (`EntityForm`), `MarkdownEditor`, `TextField`, `EnglishFieldDisclosure`, `SaveBar`, `FormNotice`, `FormSkeleton`, `LoadError`, `Snackbar`.

**Trạng thái:** danh sách (có dữ liệu / đang tải / lỗi tải); form: các trạng thái lưu chung, "Sẽ hiện sau khi bấm Lưu" và trạng thái "sẽ … sau khi bấm Lưu" khi để trống, "đã lưu khi để trống", lỗi quá 20.000 ký tự, 404 khoá sai. Chữ của trạng thái trống theo ba cách ở bảng "Khi khoá trống": ẩn; câu mặc định (Câu mở đầu, Ranh giới chủ đề: không ẩn, có thông báo vàng chép nguyên câu mặc định); hỗn hợp (Kết nối năng lượng: Trang chủ và Quy trình ẩn, trang riêng của từng gói dùng câu mặc định, có thông báo vàng). Riêng: Thanh toán có gợi ý không ghi số tài khoản (Q-M13).

**SEO/meta:** title "Nội dung chung | Quản trị The Masters Tarot" / "{tên mục} | …"; noindex.

**Câu hỏi mở:** không còn. `scope_disclaimer` NULL dùng câu mặc định i18n, đã ghi vào api-specification.md mục 4 (mục 5.3 #21); trình soạn Markdown có tab "Soạn" / "Xem trước" như system-architecture.md mục 7.3 (mục 5.3 #17). Ngắt dòng trong Markdown còn mở (mục 5.3 #28).

---

### 3.19. PG-20 Thông điệp vũ trụ (quản trị)

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/blessings` |
| Bản mẫu | [prototype/admin/blessings.html](prototype/admin/blessings.html) |
| Mục đích | Thêm, sửa, bật/tắt, xoá thông điệp (ba Reader viết, chủ dự án nhập) |
| Tính năng | F-AD07, F-U01, VAL-17, EX-13 |

**Khối nội dung theo thứ tự:** h1 "Thông điệp vũ trụ" + câu dẫn + "n thông điệp, m đang bật"; [reader] lời nhắc Q-A21; panel "Thêm thông điệp" (ô `text.vi` ≤ 1.000 + bản tiếng Anh, nút "Lưu thông điệp" vàng; `BulkBlessingAdd` "Thêm nhiều thông điệp một lúc": dán, ngăn bằng dòng trống, POST lần lượt); "Danh sách thông điệp" (`ListSection`): `SegmentedFilter` Tất cả/Đang bật/Đang tắt, "Thông điệp mới thêm nằm trên cùng", `BlessingList` (`blessings.id`, `text`, `is_active`, `updated_at`), `LoadMore`; hộp xoá. Không đánh dấu "thông điệp hôm nay" (GĐ: theo mặc định Q-A22 máy chủ không biết mỗi người xem thấy thông điệp nào).

**Bố cục:** < 600px: một cột, bộ lọc cả hàng chia đều 3 nút; hàng: số + công tắc trên, nội dung, ngày sửa + Sửa/Xoá dưới. ≥ 600px đệm lớn hơn. ≥ 1024px menu trái, bộ lọc cùng hàng tiêu đề danh sách.

**Component:** `AdminLayout`, `TextField` / `CharCounter`, `EnglishFieldDisclosure`, `BulkBlessingAdd`, `ListSection`, `SegmentedFilter`, `BlessingList`, `LoadMore`, `ListBlank`, `DeleteBlessingDialog`, `FormNotice`, `Snackbar`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Bật/tắt | Gạt công tắc | Lưu ngay (PUT + `expected_updated_at`, GĐ), pill "Đang lưu…", mọi nút trong hàng tắt |
| Khoá (Disabled) | Thông điệp đang bật duy nhất (VAL-17) | Công tắc và nút Xoá tắt + dòng giải thích có icon khoá |
| 409 `LAST_ACTIVE_BLESSING` | Hai người thao tác cùng lúc | Thông báo vàng trong hàng "phải còn ít nhất một thông điệp đang bật" + Tải lại danh sách; công tắc trả về |
| Sửa tại chỗ | Bấm Sửa | Viền trái mực, ô nhập, Lưu vàng + Huỷ, Esc để huỷ |
| Đã lưu | | Thông báo xanh trong hàng + Xem trên website; sau khi thêm nhắc hôm nay có thể chưa thấy thông điệp mới |
| Thêm nhiều | Dán nhiều đoạn | "Sẽ thêm n thông điệp"; lỗi chỉ rõ thông điệp thứ mấy quá 1.000 ký tự; tiến độ "Đang thêm x/n"; lỗi giữa chừng giữ phần chưa thêm trong ô, không thêm lặp |
| Danh sách | Đang tải / trống (EX-13: website ẩn khối) / trống theo bộ lọc / lỗi tải | Khung xương / `ListBlank` / nút "Xem tất cả" / thông báo + Tải lại |
| Tới trần trang | Đã xem tới trang 50 (`LIMITS.blessingMaxPages`, mỗi lần "Xem thêm" 30 dòng, tức 1.500 thông điệp mới nhất của bộ lọc) mà vẫn còn dòng | Ẩn "Xem thêm", vẫn hiện "đang hiện x/n"; dòng gợi ý: bộ lọc Tất cả gợi ý dùng bộ lọc Đang bật/Đang tắt hoặc xoá bớt thông điệp cũ (`blessings.capHint`), bộ lọc khác chỉ gợi ý xoá bớt (`blessings.capHintFiltered`) |
| Lỗi chung | 409 `STALE_WRITE`, mất mạng, lỗi máy chủ, hết phiên, lỗi dữ liệu (trống, quá 1.000) | Như trạng thái lưu chung, trong hàng |

**SEO/meta:** title "Thông điệp vũ trụ | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** Q-A22 (thẻ "Hôm nay" chỉ thêm được nếu mọi người cùng một thông điệp), Q-M07. Thông điệp không có trường tác giả (thêm là thay đổi mô hình dữ liệu).

---

### 3.20. PG-21 Thư viện ảnh và audio

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/media` |
| Bản mẫu | [prototype/admin/media.html](prototype/admin/media.html) |
| Mục đích | Tải file lên, xem file đang dùng ở đâu, xoá file không dùng |
| Tính năng | F-AD02, VAL-16, TD-14 |

**Khối nội dung theo thứ tự:** h1 "Thư viện ảnh và audio" + câu dẫn (`.page--wide`); panel "Tải file lên" (JPG/PNG/WebP, MP3/M4A; dòng giới hạn tạm 20 MB "sẽ chốt sau", `data-ph`; nút "Chọn ảnh hoặc audio" nhiều file; `UploadQueue`; ghi chú file chưa gắn vào đâu, gắn ở trang sửa tương ứng bằng "Chọn từ thư viện"); "Các file": `SegmentedFilter` Tất cả/Ảnh/Audio, "File mới tải lên nằm trước", `MediaLibrary` (`media.original_filename`, `content_type`, `width`×`height`, `size_bytes`, `created_at`, `uploaded_by`; "Đang dùng ở n chỗ" với link; Mở file; Xoá), `LoadMore`; hộp xoá.

**Bố cục:** < 600px: hàng (ảnh 72px trái, chữ phải, hành động dưới, Xoá về phải); nút chọn file rộng cả hàng. Từ 768px: lưới ô tối thiểu 200px, ảnh xem trước 4:3 trên. ≥ 1024px: menu trái, 52rem (4 cột ở 1280px).

**Component:** `AdminLayout`, `UploadQueue`, `SegmentedFilter`, `MediaLibrary` (`MediaFileCard`), `LoadMore`, `ListBlank`, `DeleteMediaDialog`, `FormNotice`, `Snackbar`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Tải lên | Chọn file | Mỗi file một hàng: tiến độ, %, Huỷ; xong: viền xanh "Đã tải lên. File đã có trong thư viện." |
| Tải lên lỗi | Sai loại / quá 20 MB / mất mạng | Hàng đỏ nêu loại nhận hoặc dung lượng thật; mất mạng có "Thử lại" |
| File đang dùng (Disabled) | Có tham chiếu | Xoá tắt + "Gỡ file khỏi nơi đang dùng thì mới xoá được." |
| Xoá | Xác nhận | Thành công: toast, focus sang file kế; 409 `IN_USE`: thông báo vàng nêu nơi vừa gắn; mất mạng, lỗi máy chủ, hết phiên: thông báo đỏ + Thử lại |
| Nghe thử | Bấm phát | `aria-pressed` |
| Danh sách | Đang tải / trống / trống theo bộ lọc / lỗi tải | Như PG-20 |

**SEO/meta:** title "Thư viện ảnh và audio | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** Q-M24 / F-AD08 (giới hạn, nén ảnh).

---

### 3.21. PG-22 Cài đặt chung

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/settings` |
| Bản mẫu | [prototype/admin/settings.html](prototype/admin/settings.html) (`?role=reader` để xem thẻ chặn) |
| Mục đích | Sửa link Google Form chung, fanpage, Messenger, email liên hệ (chỉ chủ dự án) |
| Tính năng | F-AD10 (ĐX, làm theo quyết định của người bảo trì kỹ thuật), VAL-23, Q-M22, EX-20, TD-17 |

**Khối nội dung theo thứ tự:** h1 "Cài đặt chung" + câu dẫn (chỉ chủ dự án sửa, lưu là dùng ngay) + "Lưu lần cuối … bởi …"; panel "Đặt lịch": `booking_form_url` (bắt buộc, `https://`, `UrlField` có "Mở thử"; cảnh báo đổi link là đổi mọi nút Đặt lịch, nhắc tự sửa danh sách Reader/gói trong Google Form); panel "Fanpage và Messenger": `fanpage_url`, `messenger_url` (không bắt buộc, để trống thì ẩn; Messenger dùng cho "Liên hệ" ở gói chưa có giá); panel "Email liên hệ": `contact_email`; `SaveBar` (`PUT /api/admin/site-settings` + `expected_updated_at`).

**Bố cục:** < 600px: "Mở thử" dưới ô, thanh lưu dính đáy; ≥ 600px "Mở thử" cạnh ô (cao 48px); ≥ 768px thanh lưu dạng viên; ≥ 1024px menu trái.

**Component:** `AdminLayout`, `EntityForm`, `UrlField`, `TextField`, `SaveBar`, `FormNotice`, `AccessGate` (`.gate-card--inline`), `FormSkeleton`.

**Trạng thái**

| Trạng thái | Khi nào | Người dùng thấy |
|---|---|---|
| Lưu | Các trạng thái lưu chung | Đã lưu: thêm "Mở thử link form" và nhắc riêng khi link form vừa đổi (EX-20) |
| Lỗi dữ liệu | Thiếu link form; `http://`; không bắt đầu bằng `https://`; sai dạng; email sai | Kiểm tra trước khi gửi; tóm tắt + lỗi dưới ô; `http://` có câu riêng |
| "Mở thử" tắt | Ô trống, link chưa hợp lệ, đang lưu | Nút tắt |
| Vai trò reader | `role = reader` (403 `FORBIDDEN` ở API) | Thẻ chặn trong khung quản trị giải thích vì sao chỉ chủ dự án sửa được + "Về trang đầu quản trị"; form gỡ khỏi DOM, không hiện giá trị chỉ đọc (GĐ) |

**SEO/meta:** title "Cài đặt chung | Quản trị The Masters Tarot"; noindex.

---

### 3.22. PG-23 Nhật ký thay đổi

| Mục | Nội dung |
|---|---|
| Đường dẫn | `/admin/history` |
| Bản mẫu | [prototype/admin/history.html](prototype/admin/history.html) (`?mo=1` mở sẵn mục đầu) |
| Mục đích | Xem ai sửa gì, lúc nào, trước và sau (thay lịch sử Git, TR-18); chép lại nội dung cũ khi sửa nhầm |
| Tính năng | TR-18 |

**Khối nội dung theo thứ tự:** h1 "Nhật ký thay đổi" + câu dẫn (chỉ xem; lấy lại nội dung cũ bằng cách chép từ "Xem thay đổi") + "Giờ hiển thị theo giờ Việt Nam" (`.page--wide`); bộ lọc GET (Nội dung = `entity_type`, Người làm = `actor_email` hiện `admin_users.display_name`, Thao tác = `action`) có nút "Lọc" luôn hiện (đổi lựa chọn không tự gửi form, WCAG 3.2.2), đếm kết quả, Bỏ lọc; `AuditLog` nhóm theo ngày (Hôm nay, Hôm qua, ngày; `occurred_at` đổi sang `Asia/Ho_Chi_Minh`), mỗi dòng: giờ, thao tác (Thêm/Sửa/Xoá, có chữ, không chỉ màu), loại, tên mục (link; mục đã xoá ghi "(đã xoá)"), người làm; "Xem thay đổi" so từng trường `before_json`/`after_json`; `LoadMore` (link `?page=N`, mỗi lần 30 dòng). Mỗi khung hiện tối đa 300 dòng (`LIMITS.historyMaxPages` = 10 trang × 30, giữ CPU của một request trong ngân sách, AR-02). Tới trần mà còn dòng: ẩn "Xem thêm", hiện gợi ý "Mỗi lần trang hiện tối đa 300 thay đổi. Bấm Xem các thay đổi cũ hơn để xem tiếp từ thay đổi cuối cùng ở trên." và link "Xem các thay đổi cũ hơn" (`?before=<occurred_at>_<id>` của dòng cuối đã hiện, giữ nguyên bộ lọc đang chọn). Khung cũ hơn có dòng "Đang xem các thay đổi từ {ngày giờ} trở về trước." và link "Về các thay đổi mới nhất".

**Bố cục:** < 600px: bộ lọc 2 cột (Nội dung cả hàng; Người làm + Thao tác chung hàng); dòng: cột giờ 52px + nội dung; Trước/Sau xếp chồng. Từ 768px: bộ lọc 3 cột, Trước/Sau cạnh nhau. ≥ 1024px: menu trái.

**Component:** `AdminLayout`, `AuditLog`, `LoadMore`, `ListBlank`, `FormNotice`, `ListSkeleton`.

**Trạng thái:** bình thường; đang tải; trống; không khớp bộ lọc; lỗi tải (mã request + Tải lại); tới trần 300 dòng (gợi ý + "Xem các thay đổi cũ hơn"); đang xem khung cũ hơn; vai trò reader (mục Cài đặt chung không có link). Không có nút khôi phục (ĐX nếu cần). Không lọc theo khoảng ngày (GĐ).

**SEO/meta:** title "Nhật ký thay đổi | Quản trị The Masters Tarot"; noindex.

**Câu hỏi mở:** người làm đã bị xoá khỏi `admin_users` (chỉ hiện email, chưa có ví dụ trong bản mẫu).

---

### 3.23. PG-24 Trang chặn và trang lỗi quản trị (401, 403, 404, 500)

| Mục | Nội dung |
|---|---|
| Đường dẫn | Mọi đường dẫn `/admin*` khi xác thực, phân quyền hoặc render lỗi (api-specification.md mục 2.1) |
| Bản mẫu | [prototype/admin/loi.html](prototype/admin/loi.html) `?ma=401\|403\|404\|500`; 401/403 cũng mở được từ bảng Bản mẫu của [admin/index.html](prototype/admin/index.html) |
| Tính năng | F-AD01, NFR-09 |

| Mã | Khung | h1 và nội dung | Hành động |
|---|---|---|---|
| 401 | Thay toàn bộ khung; thanh trên chỉ còn wordmark | "Phiên đăng nhập đã hết hạn" | "Đăng nhập lại" (`/admin` qua Access OTP), "Về website" |
| 403 | Như 401 | "Tài khoản chưa được cấp quyền"; email đang đăng nhập; liên hệ "người bảo trì kỹ thuật" (không ghi tên, thông tin liên lạc) | "Đăng xuất để dùng email khác" (`/cdn-cgi/access/logout`) |
| 404 | Giữ khung và menu (người dùng đã đăng nhập) | "Không tìm thấy mục này" | "Về trang đầu quản trị", "Xem nhật ký thay đổi" |
| 500 | Không dựng khung (lỗi có thể nằm ở layout) | "Trang quản trị đang gặp lỗi"; mã request + "Sao chép mã" | "Tải lại trang", "Về trang đầu quản trị" |

Thẻ tối đa 28rem; 401/403/500 căn giữa màn hình; 404 nằm trong cột nội dung, căn trái từ 1024px. Mỗi lúc đúng một `<h1>` và một `#main` (thẻ chặn mang `role="main"`). Component: `AccessGate` (`.gate-card`, `.gate-card--inline`), `AdminLayout` (404). SEO: noindex; status đúng 401/403/404/500.

## 4. Ma trận truy vết

Gồm mọi tính năng trong [feature-list.md](../requirements/feature-list.md) trừ tính năng mang dấu **Bỏ** hoặc **Chưa làm** (liệt kê ở cuối mục). Tính năng **Khách tự làm** vẫn có dòng để thấy website hiển thị gì liên quan.

| Mã | Tính năng | Nhãn, trạng thái | Trang | Component | Ghi chú |
|---|---|---|---|---|---|
| F-G01 | Giao diện ưu tiên mobile | XN | Mọi PG | Mọi component | Thiết kế 360px trước, điểm ngắt 600/768/1024 ([design-system.md](design-system.md)) |
| F-G02 | Màu chủ đạo, logo chữ | XN | Mọi PG | Token màu, wordmark | Tím pastel, vàng kim chỉ làm điểm nhấn, chữ đen ([design-system.md](design-system.md)) |
| F-G03 | Điều hướng | GĐ | Mọi PG công khai | `SiteHeader`, `NavSheet`, `SiteFooter`, `Breadcrumb` | Mục 2.1–2.5 |
| F-G04 | Chân trang | GĐ | Mọi PG công khai | `SiteFooter` | Fanpage, Messenger, email từ `site_settings` |
| F-G05 | Trình phát audio | XN | PG-01, PG-02, PG-04; PG-12, PG-21 (nghe thử) | `AudioPlayer`, `MediaPicker`, `MediaLibrary` | Không tự phát, mỗi lúc một file (GĐ) |
| F-G06 | Mở rộng/thu gọn "chi tiết" | XN | PG-02, PG-06, PG-01 | `More`, `GuideSection` | `<details>/<summary>` |
| F-G07 | Nhúng video | XN | Mọi trường Markdown (bản mẫu: PG-04 "Về gói này"); PG-12, PG-14, PG-18 (gợi ý dán link) | `VideoEmbed`, `MarkdownEditor` | Đã thiết kế theo TD-26: dòng link YouTube/Facebook → khung 16:9, bấm mới tải; trạng thái chưa bấm, đang tải, đang phát, lỗi. Vị trí video thật chờ Q-A18 |
| F-G08 | Điểm vào chat (Messenger) | XN | Mọi PG công khai | `NavSheet`, `SiteFooter`, `AskMessenger`, `PriceTag`, `ComingSoon`, `Empty`, `ErrorPage` | Chatbot: Chưa làm (Q-A02) |
| F-G09 | Chuyển ngôn ngữ VI/EN | XN, P2 | — | — | **Chưa thiết kế** nút chuyển ngôn ngữ và trang `/en/`; chuỗi đã tách i18n. Mục 5.1 |
| F-G11 | Không xem tình cảm | XN | PG-01, PG-03, PG-04; PG-16, PG-19 | `TopicList` + `Boundary`, `BoundaryNote`, `RuleMessage` | Không nói về quan hệ vợ chồng (Q-A01). `scope_disclaimer` NULL thì câu mặc định i18n, ranh giới không bao giờ ẩn |
| F-H01 | Khối mở đầu | XN | PG-01 | `TarotFrame` (bộ bài xoè), `ReaderListLink` | `site_content.tagline` |
| F-H02 | Phần Về chúng tôi | XN | PG-01 | `ReaderSummary`, `AudioPlayer` | Rút gọn + link sang PG-02 (GĐ) |
| F-H03 | Phần gói dịch vụ | XN | PG-01 | `PackageCard` (bản gọn), `TopicList` | Mỗi gói một dòng dẫn tới PG-04 (Q-C07) |
| F-H04 | Phần quy trình | XN | PG-01 | `Steps`, `Intuition`, `Facts`, `ReaderListLink`, `GuideSection` | Nút → `/ve-chung-toi#reader` (Q-M22) |
| F-H05 | Phần thông điệp vũ trụ | XN | PG-01 | `BlessingBlock` | Trống thì ẩn khối ở Trang chủ (EX-13); trang riêng PG-07 hiện lá trống (DS-133) |
| F-H06 | Nguyên tắc trải bài | XN | PG-01; PG-19 | `Prose` | Đang trống, khối ẩn (Q-M06) |
| F-A01 | Mục tiêu | XN | PG-02, PG-01; PG-19 | `AboutValues`, `Prose` | "Mục đích phục vụ" |
| F-A02 | Triết lý | XN | PG-02; PG-19 | `AboutValues`, `Prose` | |
| F-A03 | Thẻ Reader | XN | PG-02; PG-11, PG-12 | `ReaderCard`, `TarotFrame`, `GiltList` | Số Reader bất kỳ (CON-14) |
| F-A04 | Chi tiết Reader | XN | PG-02 | `More`, `DeckPhotos`, `Prose`, `Facts` | Công cụ, Sở trường, Phù hợp với hiện ngoài Chi tiết (DS-127, GĐ · đã duyệt nội bộ 02/12/2026); "Chi tiết" / "Thu gọn" (DS-125) |
| F-A05 | Audio giới thiệu | XN | PG-02, PG-01, PG-04; PG-12 | `AudioPlayer`, `MediaPicker` | |
| F-A06 | Nút "Đặt lịch" | XN | PG-02 | `BookingButton` | `booking_form_url`, tab mới (VAL-23, Q-M22). Chỉ có nút, không có dòng phụ (DS-126 bỏ) |
| F-S01 | Danh mục gói | XN | PG-03, PG-01; PG-13, PG-15, PG-16 | `PackageCard`, `PriceTag`, `ReaderChips`, `TopicList` | |
| F-S02 | Trang con của gói | XN | PG-04; PG-14 | `PackageDetail`, `PackageKeyFacts`, `Deliverables`, `PackageAbout` | Phạm vi đồng hành: dòng "Đồng hành sau trải nghiệm" trong `Deliverables` (NULL thì ẩn; nội dung chờ Q-M14) |
| F-S03 | Reader trên trang gói | XN | PG-04; PG-14 | `PackageReaderBlock`, `BookingButton`, `AudioPlayer` | Mỗi Reader một nút (GĐ) |
| F-S05 | Các gói khác nhau ở điểm gì | XN, cách trình bày GĐ | PG-03 | Khối "Cùng một gói, mỗi Reader một cách đọc", `ReaderListLink` | Chuỗi i18n (chưa có khoá `site_content`) |
| F-P01 | Các bước đăng ký | XN | PG-05, PG-01; PG-19 | `ProcessContent` (`Steps`), `ReaderListLink`, `StartBlock` | Nguyên văn, bước 1 theo câu khách sửa (BR-17) |
| F-P02 | Chọn Reader bằng trực giác | XN | PG-05, PG-01; PG-19 | `Intuition` | Nguyên văn |
| F-P03 | Cách nhận kết quả | XN | PG-05, PG-03, PG-04, PG-01; PG-19 | `Chapter`, `Prose` (`.terms`), `PackageKeyFacts` | 3–5 ngày kể từ ngày hoàn thành thanh toán (Q-A09). PG-01, PG-03, PG-05 cùng render `result_delivery` (một nguồn) |
| F-P04 | Bước kết nối năng lượng | XN | PG-05, PG-02, PG-04; PG-12, PG-19 | `Chapter`, `NextLinks`, `AudioPlayer` (`audio--connect`, `data-kind="both"`) | Q-A14 |
| F-P05 | Thanh toán | XN | PG-05, PG-03, PG-01; PG-19 | `PolicyLedger` (`Prose.policy`), `AskMessenger` | Ba trang cùng render `payment_summary` (một nguồn, Q-M08). Không đăng số tài khoản (GĐ, Q-M13) |
| F-D01 | Trang hướng dẫn trải bài | XN | PG-06; PG-17, PG-18 | `GuideSection` | Một trang, ba mục mở rộng |
| F-D02 | Hai cách bốc bài | XN | PG-06, PG-01; PG-18 | `DrawOption`, `MiniCard` | |
| F-D03 | Quy tắc Tarot | XN | PG-06, PG-01; PG-18 | `DeckRange`, `TopicCountList`, `RuleNote` (`DrawExample` là ĐX, mặc định không có) | Website không kiểm tra số |
| F-D04 | Infographic hướng dẫn | XN | PG-06; PG-18 | `GuideInfographics`, `PhotoRows` | Ảnh tạm (Q-M05) |
| F-D06 | Hướng dẫn bản đồ sao và Kinh Dịch | XN | PG-06, PG-01; PG-17, PG-18 | `GuideSection` | Trống thì không render mục, ở cả PG-06 lẫn PG-01 (database-design 5.11); "Đang cập nhật" (DS-134) đã bỏ |
| F-U01 | Thông điệp mỗi ngày | XN, cách chọn GĐ | PG-07, PG-01; PG-20 | `BlessingBlock`, `BlessingList`, `BulkBlessingAdd` | Q-A22. Danh sách trống: PG-07 hiện lá trống, PG-01 ẩn khối (EX-13, DS-133) |
| F-B01 | Form đăng ký | XN · Khách tự làm | PG-02, PG-04 (link) | `BookingButton` | Website chỉ dẫn link, không nhúng |
| F-B03 | Kiểm tra số trên form | GĐ · Khách tự làm | PG-06 (chỉ hiển thị quy tắc) | `TopicCountList` | Website không nhận, không kiểm tra số |
| F-B04 | Không có chủ đề tình cảm trên form | XN · Khách tự làm | PG-03, PG-04 (ranh giới trên website) | `Boundary` | |
| F-B05 | Tên/mã Reader trong tiêu đề email | XN · Khách tự làm | — | — | Ngoài website. Website không có dòng nhắc chọn Reader dưới nút Đặt lịch (DS-126 bỏ) |
| F-B06 | Label Gmail theo Reader | XN · Khách tự làm | — | — | Ngoài website |
| F-B10 | Form không cần đăng nhập | GĐ · Khách tự làm | — | — | Ngoài website (TR-06) |
| F-AD01 | Đăng nhập admin | XN | PG-10, PG-24 | `AdminLayout`, `AccessGate`, `MyProfileCard` | Access OTP; đăng xuất `/cdn-cgi/access/logout` |
| F-AD02 | Quản lý Reader | XN | PG-11, PG-12, PG-15, PG-21 | `EntityList`, `EntityForm`, `MediaPicker`, `ListEditor`, `DeckPhotoList`, `ActiveToggle`, `CatalogList`, `MediaLibrary`, `MarkdownEditor` | Không chặn quyền theo Reader (Q-A21). Công tắc hiển thị khoá khi thiếu nội dung (DS-136) |
| F-AD03 | Quản lý gói và giá | XN | PG-13, PG-14, PG-15 | `GroupedEntityList`, `MoneyField`, `RangeField`, `DeliverablesChoice`, `OfferingChoice`, `MarkdownEditor` | `follow_up_scope` ≤ 600 ký tự |
| F-AD05 | Quản lý nội dung trang | XN | PG-19, PG-16 | `BlockList`, `ContentBlockForm`, `CatalogList`, `RuleMessage`, `MarkdownEditor` | Ô Markdown có tab "Soạn" / "Xem trước" (DS-139) |
| F-AD06 | Quản lý hướng dẫn và infographic | XN | PG-17, PG-18 | `BlockList`, `EntityForm`, `PhotoRows`, `MarkdownEditor` | Ô Markdown có tab "Soạn" / "Xem trước" (DS-139) |
| F-AD07 | Quản lý thông điệp vũ trụ | XN | PG-20 | `BlessingList`, `BulkBlessingAdd`, `SegmentedFilter` | Tắt thông điệp: GĐ; VAL-17 |
| F-AD11 | Trường tiếng Anh | XN, P2 | PG-12, PG-14, PG-15, PG-16, PG-18, PG-19, PG-20 | `EnglishFieldDisclosure` | Chưa có mẫu cho trường danh sách (LocList) |
| F-O01 | Gmail chung | XN · Khách tự làm | — | — | Ngoài website |
| F-O03 | Thanh toán | XN · Khách tự làm | PG-05 (chỉ hiển thị phương thức và quy định) | `PolicyLedger` | |
| F-O04 | Gửi kết quả | XN · Khách tự làm | PG-04, PG-05 (chỉ hiển thị khách nhận gì) | `Deliverables`, `Chapter` | |
| F-O05 | Đồng hành sau trải nghiệm | XN · Khách tự làm | PG-14 (nhập); PG-04 (hiển thị) | `TextField`, `Deliverables` | Q-M14; tối đa 600 ký tự |
| F-G10 | Xem trước khi chia sẻ (Open Graph) | ĐX | — | — | Không thiết kế (ĐX chưa duyệt) |
| F-G12 | Nút "Đặt lịch" luôn hiện trên mobile | ĐX | — | — | Không thiết kế (ĐX chưa duyệt) |
| F-U03 | Chia sẻ thông điệp | ĐX | — | — | Không thiết kế (ĐX chưa duyệt) |
| F-AD08 | Upload có giới hạn, tự nén ảnh | ĐX | PG-12, PG-21 (chỉ trần 20 MB của TD-14) | `MediaPicker`, `UploadQueue` | Không thiết kế (ĐX chưa duyệt); chỗ sửa khi duyệt: mục 5.1 |
| F-AD09 | Xem trước khi xuất bản | ĐX | — | — | Không thiết kế (ĐX chưa duyệt). Thay bằng dòng "Website hiện: …" và "Xem trên website" sau khi lưu. Tab "Xem trước" trong ô Markdown (DS-139) không phải F-AD09 |
| F-AD10 | Trang cài đặt chung | ĐX · làm theo quyết định của người bảo trì kỹ thuật | PG-22 | `UrlField`, `EntityForm`, `AccessGate` | Đã thiết kế |
| F-AD12 | Tạm dừng nhận đăng ký của một Reader | ĐX | — | — | Không thiết kế (ĐX chưa duyệt). Tắt `is_active` là cách hiện có |
| F-AD13 | Chặn quyền theo Reader | ĐX | — | — | Không thiết kế (ĐX chưa duyệt); hiện chỉ có lời nhắc Q-A21 (Q-A23) |
| F-AD14 | Mô tả ảnh (alt) cho media | ĐX | — | — | Không thiết kế (ĐX chưa duyệt, DS-97). Ảnh dùng alt tự sinh theo ngữ cảnh ("Ảnh bộ bài của {tên}", "Ảnh hướng dẫn bốc bài {phương pháp}, ảnh {n}") |

Không có dòng trong ma trận vì mang dấu **Bỏ** hoặc **Chưa làm**: F-A07 (Bỏ), F-S04 (Chưa làm), F-B02 (Bỏ), F-G13, F-D05, F-U02, F-B07, F-B08, F-B09, F-AD04, F-O02 (ĐX · Bỏ). Thiết kế không có phần nào cho các mục này.

## 5. Mục chưa thiết kế, chờ nội dung, cần chốt

### 5.1. Chưa thiết kế

| Mục | Lý do | Ảnh hưởng | Liên quan |
|---|---|---|---|
| Nút chuyển ngôn ngữ, trang `/en/` | Giai đoạn 2 | Thêm mục ở `SiteHeader`, `NavSheet`; bản đồ đường dẫn tiếng Anh | F-G09, F-AD11 |
| Tiếng Anh cho trường danh sách (LocList) | Giai đoạn 2 | `ListEditor` cần biến thể hai ngôn ngữ | F-AD11 |
| Hộp "Chọn từ thư viện" | Bản mẫu chỉ báo snackbar. Đã chốt hướng làm (D-10, theo quyết định của người bảo trì kỹ thuật (02/12/2026)): hộp đơn giản, danh sách từ `GET /api/admin/media?kind=`, `LoadMore` (T5.8), bấm một file để chọn; dùng lớp CSS thẻ media chung `.mf-*` do T5.9 định nghĩa (T5.16 dùng lại) và `ConfirmDialog`. Bản mẫu chưa vẽ hộp này | `MediaPicker` ở PG-12, PG-15, PG-18 | `GET /api/admin/media` |
| Link mở file khi audio lỗi | ĐX | `AudioPlayer` trạng thái error | EX-12 |
| Open Graph, nút đặt lịch dính, chia sẻ thông điệp, nén ảnh, xem trước khi xuất bản, tạm dừng Reader, chặn quyền, mô tả ảnh (alt) | ĐX chưa duyệt | Xem mục 4 | F-G10, F-G12, F-U03, F-AD08, F-AD09, F-AD12, F-AD13, F-AD14 |
| Lightbox ảnh bộ bài; khôi phục từ nhật ký; bộ lọc "Chưa dùng" ở thư viện | ĐX, không làm | — | |

Khi khách duyệt F-AD08 / NFR-13 (Q-M24): sửa lời nhắc ở `MediaPicker` (PG-12) và `UploadQueue` (PG-21) (ảnh ≤ 300 KB sau nén, audio ≤ 10 MB) và thêm trạng thái "đang nén ảnh".

### 5.2. Chờ nội dung (đang là nội dung tạm `data-ph`)

| Nội dung | Trang | Người cung cấp | Liên quan |
|---|---|---|---|
| Sứ mệnh, triết lý, nguyên tắc trải bài | PG-01, PG-02 | Nhóm | Q-M06 |
| Ảnh đại diện, mô tả ngắn, mô tả dài, sở trường, audio giới thiệu và kết nối, ảnh bộ bài | PG-01, PG-02, PG-04 | Từng Reader | Q-M06, BR-18 |
| Giá, số câu hỏi, mô tả, kết quả nhận được của mọi gói trừ Tarot basic | PG-01, PG-03, PG-04 | Khách (file mô tả gói) | Q-M01, Q-M02, Q-C05 |
| Phạm vi đồng hành sau trải nghiệm | PG-04 | Khách | Q-M14 |
| Hướng dẫn bản đồ sao, hướng dẫn Kinh Dịch, infographic | PG-06 | UP, Mèo; người làm infographic chưa rõ | Q-M05 |
| Số lá cho Kinh doanh, Gia đình; Tarot chuyên sâu | PG-06 | Khách | Q-C04, Q-A19, Q-A10 |
| Danh sách thông điệp vũ trụ | PG-07, PG-01 | Ba Reader | Q-M07 |
| Email liên hệ, link fanpage, Messenger, link Google Form thật | Mọi trang | Khách | VAL-23, Q-A03 |
| Tên bộ bài của Lan Uyên; cách viết "Buddha" | PG-02, PG-04, PG-15 | Reader | — |
| Câu chữ i18n do nhóm thiết kế viết: câu dẫn các trang, tiêu đề phần, khối "Cùng một gói…", "Trước và sau khi bốc bài", chú thích thông điệp | Nhiều trang | Khách duyệt câu chữ | Q-M15 |

### 5.3. Mâu thuẫn và điểm cần chốt với tài liệu khác

Số thứ tự (#) giữ nguyên để các chỗ tham chiếu không đổi; điểm mới đánh số tiếp.

**Đã xử lý ngày 02/12/2026** theo quyết định của người bảo trì kỹ thuật (chi tiết: [design-system.md](design-system.md) mục 17.2; các mục #1, #2, #3, #11, #12, #16, #19, #23, #28, #30 theo quyết định D-xx của [kế hoạch triển khai](../implementation/implementation-plan.md) mục 3):

| # | Điểm | Quyết định | Đã sửa ở |
|---|---|---|---|
| 4 | Hướng dẫn chưa có nội dung: "ẩn mục" hay "Đang cập nhật" | Ẩn mục, ở cả PG-06 lẫn bản gọn ở PG-01. "Đang cập nhật" (DS-134) bỏ | Bản mẫu `huong-dan-trai-bai.html`, `home.html`; kế hoạch Task 10, 14. database-design.md 5.11 giữ nguyên |
| 5 | EX-13 "ẩn khối thông điệp" so với trang riêng PG-07 | PG-07 hiện lá trống kèm lời nhắn; Trang chủ vẫn ẩn (DS-133) | user-flows.md EX-13; api-specification.md mục 4, 5.1; system-architecture.md mục 5.5; kế hoạch Task 15 |
| 6 | Trang chủ và PG-03 đọc thêm `result_delivery`, `payment_summary` (Trang chủ còn đọc `readers`, `topics`, `scope_disclaimer`, `reader_choice_guidance`, `energy_connection`, `draw_guides`) | PG-01, PG-03, PG-05 render cùng khoá | api-specification.md mục 4; database-design.md mục 5.14, 8; kế hoạch Task 9, 10, 13, 14 |
| 7 | Nhãn `ReaderListLink` | "Chọn Reader và đặt lịch" (DS-122) | Kế hoạch Task 11, 14 (khoá i18n, test) |
| 8 | Nhãn nút mở rộng | "Chi tiết" / "Thu gọn" (DS-125) | Kế hoạch Task 11, 12 (`reader.details`, `reader.collapse`, test) |
| 9 | Công cụ, Sở trường, Phù hợp với | Hiện ngay trên thẻ, ngoài Chi tiết (DS-127) | Kế hoạch Task 12 |
| 10 | Audio trùng file (Q-A14) | Cờ `ReaderView.introIsConnection`, một trình phát nhãn gộp (DS-128) | Kế hoạch Task 8, 12, 13 |
| 17 | system-architecture.md mục 7.3 nhắc khung xem trước Markdown | Thêm tab "Soạn" / "Xem trước" trong mỗi ô Markdown (DS-139); không phải F-AD09 | Bản mẫu `admin.js`, `admin.css`; system-architecture.md mục 3.1, 4.3, 4.4, 7.3; technical-decisions.md TD-10 |
| 18 | Câu chữ 409 `STALE_WRITE` | Theo bản mẫu: giữ phần đã sửa để sao chép, khoá Lưu tới khi tải bản mới (DS-137) | api-specification.md mục 3.3; system-architecture.md mục 5.3 |
| 15 | Khối "Nhận kết quả" ở PG-03 lặp nội dung PG-01 và PG-05 | Đóng cùng #6: lặp chỗ hiển thị nhưng một nguồn dữ liệu | — |
| 20 | `STALE_WRITE` không trả người lưu trước | Thông báo ghi chung "một người khác (hoặc chính bạn ở tab khác)", không đổi API | api-specification.md mục 3.3 (cùng câu chữ) |
| 21 | `scope_disclaimer` cho phép NULL nhưng ranh giới là bắt buộc (F-G11) | NULL thì dùng câu mặc định trong i18n ở PG-01, PG-03, PG-04 | api-specification.md mục 4, 6.6; database-design.md mục 5.14 |
| 24 | `follow_up_scope` chưa có giới hạn độ dài | 600 ký tự như `summary` | api-specification.md mục 3.8, 6.4; database-design.md mục 5.8; bản mẫu PG-14 |
| 25 | Bảng `media` không có cột mô tả ảnh (alt) | Giữ ĐX, không làm; alt tự sinh theo ngữ cảnh | feature-list.md mục 11 (F-AD14); database-design.md mục 10 |
| 29 | Seed `tagline` còn in hoa như brief (DS-123) | Viết hoa đầu câu, ba dòng theo ba vế, chữ giữ nguyên | Kế hoạch Task 4 (seed), Task 14 (`h1.tagline` bỏ `<p>` bao ngoài) |
| 1 | Ràng buộc `packages_active_complete` bắt buộc mô tả và kết quả khi bật gói, nên lúc ra mắt chỉ Tarot basic hiện; Trang chủ và PG-03 đang minh hoạ đủ 5 gói | Giữ ràng buộc `packages_active_complete`; gói nào có đủ mô tả mới bật, lúc ra mắt chỉ Tarot basic hiện (D-11, theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Không đổi mô hình dữ liệu | database-design.md mục 5.8 không đổi |
| 2 | Slug nhóm 3: bản mẫu `giai-ma-su-menh`, seed kế hoạch Foundation `giai-ma-su-menh-linh-hon` | `giai-ma-su-menh-linh-hon` (D-12, theo quyết định của người bảo trì kỹ thuật (02/12/2026)); bản mẫu đổi theo khi làm | Kế hoạch triển khai T2.3; bản mẫu |
| 3 | `display_name`: database-design.md CHECK 1–80, api-specification.md mục 3.8 và 6.3 ghi 120 | 80 ký tự ở mọi nơi (D-03, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | api-specification.md mục 3.8, 6.3 |
| 11 | `PackageCardView` thiếu `maxQuestions`, `deliverables`, danh sách Reader (id, tên, ảnh), cờ không có Reader; `PackagePageView` chưa có chủ đề và ranh giới (khối 5 của PG-04) | Bổ sung view và truy vấn như phương án (kế hoạch triển khai T4.3, T4.4; component-library.md mục 10); không cần quyết định riêng | Kế hoạch triển khai |
| 12 | `process_steps` và `reader_choice_guidance` là Markdown; cần quy ước để render thành `.steps` và `figure.intuition`. `option_self_draw` cần quy ước dòng `- {chủ đề}: N số` để vẽ lá | Parser chấp nhận cách viết của dữ liệu khởi tạo: `process_steps` → `.steps` (bỏ tiền tố `Bước N:`, đoạn sau danh sách → `.steps-after`); `reader_choice_guidance` bọc trong `figure.intuition`; dòng `{chủ đề}: N số` → `TopicCountList`, dòng không khớp hiện chữ thường (D-07, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | component-library.md CMP-38, CMP-39, CMP-44 |
| 16 | Route quản trị mới hoặc chưa ghi: `/admin/guides` (danh sách), màn hình sửa từng khoá nội dung chung, tham số `[method]` (`ban-do-sao`, `kinh-dich`) khác giá trị API | Ghi `/admin/guides`, `/admin/guides/[method]` (`tarot`, `ban-do-sao`, `kinh-dich`), `/admin/content`, `/admin/content/[key]` ở system-architecture.md mục 4.4; ghi chú ánh xạ slug ở api-specification.md mục 6.6 (D-04, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | system-architecture.md mục 4.4; api-specification.md mục 6.6 |
| 19 | `GET /api/admin/media` chưa trả nơi đang dùng | Thêm `used_in` và `uploaded_by` vào `GET /api/admin/media`; `used_in` tính theo tập bằng một truy vấn `UNION ALL` (D-08, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | api-specification.md mục 6.9; database-design.md mục 7 |
| 23 | Trang 500 khi D1 lỗi không có link liên hệ | Ẩn link liên hệ như bản mẫu; không đổi kiến trúc (D-09, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | Không |
| 28 | Ngắt dòng trong Markdown: kế hoạch Foundation Task 7 đặt `breaks: true` (khớp gợi ý "Viết như tin nhắn bình thường" ở `full_bio`, PG-12), tab Xem trước của bản mẫu làm theo; tài liệu kiến trúc chưa ghi cấu hình này | `breaks: true` ghi vào system-architecture.md mục 7.3 và TD-10 (D-05, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | system-architecture.md mục 7.3; technical-decisions.md TD-10 |
| 30 | Test `AudioPlayer` của kế hoạch kiểm tra thuộc tính `controls`; thiết kế (CMP-48) dùng nút tự dựng và `<audio>` ẩn | Nâng cấp dần: server render `<audio controls preload="none">`, script thay bằng nút tự dựng của CMP-48; `kind` bắt buộc; test cả hai trạng thái (D-06, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) | component-library.md CMP-48, CMP-26, mục 12 |
| — | Dòng phụ dưới nút "Đặt lịch" (DS-126) | Bỏ: chỉ còn nút | Bản mẫu PG-02, PG-04, `public.css`; kế hoạch (ràng buộc chung, test) |

**Còn mở.** Cần người bảo trì hoặc khách chọn, rồi sửa tài liệu cho khớp trong cùng lần thay đổi (CLAUDE.md):

| # | Điểm | Phương án trong thiết kế | Tài liệu cần sửa |
|---|---|---|---|
| 13 | Định dạng seed `payment_summary` thành danh sách `- **Nhãn:** câu` (ĐX) | Câu quy định giữ nguyên văn Q-M08 | Kế hoạch Foundation (seed) |
| 14 | F-S05 chưa có khoá `site_content` | Đang là chuỗi i18n; muốn khách tự sửa thì thêm khoá (thay đổi mô hình dữ liệu) | database-design.md mục 5.14 nếu duyệt |
| 22 | `isRomanceTopic` so khớp chuỗi con | ĐX: so theo ranh giới từ, có test "Self-love", "updating" | Kế hoạch triển khai, VAL-15 |
| 26 | Thông điệp vũ trụ khi không có JavaScript dừng ở trạng thái tải | Muốn hiện không cần JS thì render phía server, đổi chính sách cache; phụ thuộc Q-A22 | — |
| 27 | Nhãn link quay lại trong quản trị chưa cùng kiểu ("Danh sách Reader" so với "Nội dung chung") | Chờ chốt quy ước | [design-system.md](design-system.md) |

Câu hỏi mở với khách ảnh hưởng nhiều trang: Q-A22, Q-A01, Q-A11, Q-A18, Q-M01, Q-M02, Q-M05, Q-M06, Q-M13, Q-M14, Q-M15, Q-M24, Q-C04, Q-A23.
