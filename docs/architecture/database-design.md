# Thiết kế cơ sở dữ liệu

**Trạng thái:** v1.0 · đã duyệt 30/11/2026 (người bảo trì kỹ thuật) · cập nhật 02/12/2026 theo thiết kế giao diện duyệt nội bộ ([docs/design/](../design/))
**Cơ sở dữ liệu:** Cloudflare D1 (SQLite). Lý do chọn và các phương án thay thế: [technical-decisions.md](technical-decisions.md) TD-07 đến TD-09.
**Mô hình logic gốc:** [data-model.md](../requirements/data-model.md) v0.4. Tài liệu này là mô hình vật lý của mô hình đó; tên thực thể, tên trường và nhãn XN / GĐ / ĐX / KT lấy theo data-model.md.

## 1. Phạm vi

D1 chỉ chứa **nội dung website** và dữ liệu phục vụ trang quản trị: người dùng quản trị, nhật ký thay đổi, metadata của media. D1 **không** chứa dữ liệu của Querent: đăng ký, thanh toán và kết quả nằm trong Google Form, Sheet và Gmail của khách (CON-13, data-model.md mục 4). File ảnh và audio nằm trong R2; D1 chỉ lưu metadata và key.

Cài đặt chung (link Google Form chung, fanpage, Messenger, email liên hệ) nằm trong bảng `site_settings`. Chủ dự án sửa trên trang quản trị (F-AD10, TD-17). Cấu hình kỹ thuật (tên site, tên miền media, Access, `BLESSING_MODE`) là biến môi trường của Worker, không nằm trong D1.

## 2. Quy ước

| Quy ước | Chi tiết |
|---|---|
| Tên bảng | snake_case, số nhiều, tiếng Anh: `readers`, `packages` |
| Tên cột | snake_case, tiếng Anh; giữ tên trường của data-model.md; cột khoá ngoại tới media thêm hậu tố `_id` (`thumbnail` → `thumbnail_id`) |
| Khoá chính của thực thể nội dung | `id TEXT`, là **slug** (`meo`, `tarot-basic`). Không đổi sau khi tạo. Dùng làm đường dẫn trang gói và anchor trên trang |
| Khoá chính khác | `INTEGER PRIMARY KEY AUTOINCREMENT` cho `blessings`, `admin_users`, `audit_log`; UUID (`TEXT`) cho `media` |
| Bảng nối | Khoá chính ghép từ hai khoá ngoại |
| Boolean | `INTEGER` 0/1 kèm `CHECK (col IN (0, 1))` |
| Thời gian | `TEXT` ISO 8601 UTC, vd. `2026-11-30T08:15:00.000Z`. Mặc định `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`. Ứng dụng tự cập nhật `updated_at` khi sửa |
| Tiền | `INTEGER`, đơn vị VND (`99000`) |
| Trường đa ngôn ngữ | `TEXT` chứa JSON, xem mục 2.1 |
| Khoá ngoại | D1 luôn bật kiểm tra khoá ngoại. Hành vi khi xoá ghi ở từng bảng |
| Xoá | Xoá thật. Không dùng xoá mềm, vì `audit_log` đã giữ bản trước khi xoá. Reader và gói chỉ xoá được khi `is_active = 0` (quy tắc ứng dụng) |

### 2.1. Kiểu dữ liệu đa ngôn ngữ

Áp dụng VAL-19 và NFR-06. Tiếng Việt bắt buộc; tiếng Anh thêm ở Giai đoạn 2 mà không đổi schema (TD-09).

| Kiểu | Dạng JSON | Ràng buộc (viết tắt dùng ở các bảng dưới) |
|---|---|---|
| `LocText` | `{"vi": "…", "en": "…"}` | `loc_text(c)` := `json_valid(c) AND json_type(c, '$.vi') IS 'text' AND length(trim(json_extract(c, '$.vi'))) > 0` |
| `LocMarkdown` | Như `LocText`; giá trị là Markdown | `loc_text(c)` |
| `LocList` | `{"vi": ["…", "…"], "en": [...]}` | `loc_list(c)` := `json_valid(c) AND json_type(c, '$.vi') IS 'array'` |

So sánh `json_type(...)` bằng `IS`, không dùng `=`: thiếu khoá `vi` thì `json_type` trả NULL, `NULL = 'text'` ra NULL và SQLite cho CHECK qua khi biểu thức ra NULL (theo quyết định của người bảo trì kỹ thuật (07/12/2026)).

Khoá `en` không bắt buộc. Cột cho phép NULL thì ràng buộc viết thành `c IS NULL OR loc_text(c)`.

### 2.2. Các ràng buộc dùng lại

| Viết tắt | Điều kiện | Dùng cho |
|---|---|---|
| `slug(c)` | `length(c) BETWEEN 2 AND 64 AND c NOT GLOB '*[^a-z0-9-]*'` | Mọi khoá chính dạng slug |
| `bool(c)` | `c IN (0, 1)` | Mọi cột boolean |

## 3. Sơ đồ thực thể – quan hệ

```mermaid
erDiagram
    lineages ||--o{ readers : "lineage_id"
    readers ||--o{ reader_tools : "reader_id"
    tools ||--o{ reader_tools : "tool_id"
    tools ||--o{ tool_photos : "tool_id"
    readers ||--o{ reader_deck_photos : "reader_id"
    categories ||--o{ packages : "category_id"
    readers ||--o{ offerings : "reader_id"
    packages ||--o{ offerings : "package_id"
    draw_guides ||--o{ draw_guide_infographics : "method"
    media |o--o{ readers : "thumbnail_id, intro_audio_id, connection_audio_id"
    media ||--o{ reader_deck_photos : "media_id"
    media ||--o{ tool_photos : "media_id"
    media ||--o{ draw_guide_infographics : "media_id"
    readers |o--o| admin_users : "reader_id"

    readers {
        TEXT id PK
        TEXT lineage_id FK
        TEXT display_name
        TEXT short_bio "LocText"
        TEXT full_bio "LocMarkdown"
        TEXT specialties "LocList"
        TEXT thumbnail_id FK
        TEXT intro_audio_id FK
        INTEGER is_active
    }
    packages {
        TEXT id PK
        TEXT category_id FK
        TEXT name "LocText"
        INTEGER price_vnd
        TEXT deliverables "JSON array"
        INTEGER is_active
    }
    offerings {
        TEXT reader_id PK, FK
        TEXT package_id PK, FK
        INTEGER is_active
    }
    media {
        TEXT id PK
        TEXT r2_key UK
        TEXT kind
    }
    admin_users {
        INTEGER id PK
        TEXT email UK
        TEXT role
        TEXT reader_id FK
    }
```

Năm bảng độc lập, không có khoá ngoại: `topics`, `blessings`, `site_content`, `site_settings`, `audit_log`. `audit_log` cố ý không có khoá ngoại tới bảng nào, để nhật ký còn nguyên khi bản ghi gốc hoặc người dùng đã bị xoá.

## 4. Danh sách bảng

| Bảng | Nội dung | Thực thể trong data-model.md | Số dòng dự kiến |
|---|---|---|---|
| `lineages` | Dòng chảy năng lượng | Dòng chảy | 3 |
| `tools` | Bộ bài, công cụ | Công cụ | ≤ 20 |
| `tool_photos` | Ảnh của công cụ | Công cụ.photos | ≤ 60 |
| `readers` | Hồ sơ Reader | Reader | 3, tối đa vài chục |
| `reader_tools` | Reader dùng công cụ nào | Reader.tools | ≤ 60 |
| `reader_deck_photos` | Ảnh bộ bài của Reader | Reader.deck_photos | ≤ 60 |
| `categories` | Nhóm dịch vụ | Nhóm dịch vụ | 3 |
| `packages` | Gói dịch vụ | Gói | 5, tối đa vài chục |
| `offerings` | Reader nhận gói nào | Offering | ≤ 100 |
| `topics` | Chủ đề được xem | Chủ đề | 6–10 |
| `draw_guides` | Hướng dẫn trải bài theo phương pháp | Hướng dẫn trải bài | đúng 3 |
| `draw_guide_infographics` | Ảnh infographic của hướng dẫn | Hướng dẫn trải bài.infographics | ≤ 20 |
| `blessings` | Thông điệp vũ trụ | Thông điệp vũ trụ | ≤ 1.000 |
| `site_content` | Nội dung chung dạng khoá – giá trị | Cài đặt chung (phần nội dung) | ~10 |
| `site_settings` | Cài đặt chung: link Google Form chung, fanpage, Messenger, email liên hệ | Cài đặt chung (phần link) | đúng 1 |
| `media` | Metadata của ảnh và audio trên R2 | Media | ≤ 500 |
| `admin_users` | Người được vào trang quản trị và vai trò | — (mới, phục vụ F-AD01) | ≤ 10 |
| `audit_log` | Nhật ký thay đổi | — (mới, thay lịch sử Git, TR-18) | vài nghìn/năm |

## 5. Chi tiết từng bảng

Cột "Loại" là nhãn của **thông tin** theo data-model.md. "Mới" là cột không có trong data-model.md, thêm vì lý do kỹ thuật (ghi ở cột ghi chú).

### 5.1. `lineages`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | `greek`, `egyptian`, `chinese` |
| name | TEXT | không | | `loc_text(name)` | XN | Hy Lạp / Ai Cập / Trung Hoa |
| figure | TEXT | không | | `loc_text(figure)` | XN | Athena / Isis / Trương Quả Lão |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

### 5.2. `tools`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | vd. `tarot-kinh-dich`, `isis-oracle` |
| name | TEXT | không | | `loc_text(name)` | XN | |
| type | TEXT | không | | `IN ('tarot_deck', 'oracle_deck', 'i_ching', 'astrology', 'other')` | GĐ | |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

### 5.3. `tool_photos`

| Cột | Kiểu | Null | Ràng buộc | Loại |
|---|---|---|---|---|
| tool_id | TEXT | không | FK → `tools(id)` ON DELETE CASCADE | XN |
| media_id | TEXT | không | FK → `media(id)` ON DELETE RESTRICT | XN |
| sort_order | INTEGER | không | mặc định 0 | KT |

PK: `(tool_id, media_id)`. Ảnh công cụ hiện trong phần chi tiết của mọi Reader dùng công cụ đó (mục 5.4). Một bộ bài dùng chung chỉ cần upload một lần.

### 5.4. `readers`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | `meo`, `lan-uyen`, `jane`. Anchor `#reader-meo` |
| display_name | TEXT | không | | `length(trim(display_name)) BETWEEN 1 AND 80` | XN | Không dịch |
| lineage_id | TEXT | không | | FK → `lineages(id)` ON DELETE RESTRICT | XN | |
| short_bio | TEXT | có | | `short_bio IS NULL OR loc_text(short_bio)` | XN | Mô tả trên thẻ |
| full_bio | TEXT | có | | `full_bio IS NULL OR loc_text(full_bio)` | XN | Markdown, hiện khi bấm "chi tiết" |
| specialties | TEXT | có | | `specialties IS NULL OR loc_list(specialties)` | XN | |
| suited_audience | TEXT | có | | `suited_audience IS NULL OR loc_list(suited_audience)` | XN | Hiển thị theo mặc định của Q-A11 |
| thumbnail_id | TEXT | có | | FK → `media(id)` ON DELETE RESTRICT | XN | Phải là ảnh (quy tắc ứng dụng) |
| intro_audio_id | TEXT | có | | FK → `media(id)` ON DELETE RESTRICT | XN | Phải là audio |
| connection_audio_id | TEXT | có | | FK → `media(id)` ON DELETE RESTRICT | XN (Q-A14) | Có thể trỏ cùng media với `intro_audio_id` |
| is_active | INTEGER | không | 0 | `bool(is_active)` | GĐ | Reader hiển thị trên website (VAL-13 "Reader đang hiển thị") |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

Ràng buộc bảng `readers_active_complete` (VAL-13): `is_active = 0 OR (short_bio IS NOT NULL AND full_bio IS NOT NULL AND specialties IS NOT NULL AND thumbnail_id IS NOT NULL AND intro_audio_id IS NOT NULL)`.

Các trường nội dung cho phép NULL khi `is_active = 0`. Nhờ vậy chủ dự án tạo được một hồ sơ trống để Reader tự điền (CON-17). Phần còn lại của VAL-13 (ít nhất một ảnh bộ bài, ít nhất một công cụ) nằm ở bảng khác nên do ứng dụng kiểm tra (mục 6).

**Ảnh bộ bài của một Reader** gồm hai nguồn, theo data-model.md: "Ảnh bộ bài lấy từ công cụ, hoặc từ Reader nếu là ảnh riêng".
- Ảnh của các công cụ Reader dùng (`reader_tools` → `tool_photos`).
- Ảnh riêng của Reader (`reader_deck_photos`).

Phần chi tiết của thẻ Reader hiện cả hai. VAL-13 tính trên tổng hai nguồn.

Index:
- `idx_readers_lineage` trên `(lineage_id)`.
- `idx_readers_active_order` trên `(sort_order) WHERE is_active = 1`: danh sách Reader công khai.

### 5.5. `reader_tools`

| Cột | Kiểu | Null | Ràng buộc | Loại |
|---|---|---|---|---|
| reader_id | TEXT | không | FK → `readers(id)` ON DELETE CASCADE | XN |
| tool_id | TEXT | không | FK → `tools(id)` ON DELETE RESTRICT | XN |
| sort_order | INTEGER | không | mặc định 0 | KT |

PK: `(reader_id, tool_id)`. Index `idx_reader_tools_tool` trên `(tool_id)`. Không xoá được công cụ còn Reader dùng.

### 5.6. `reader_deck_photos`

| Cột | Kiểu | Null | Ràng buộc | Loại |
|---|---|---|---|---|
| reader_id | TEXT | không | FK → `readers(id)` ON DELETE CASCADE | XN |
| media_id | TEXT | không | FK → `media(id)` ON DELETE RESTRICT | XN |
| sort_order | INTEGER | không | mặc định 0 | KT |

PK: `(reader_id, media_id)`.

### 5.7. `categories`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | |
| name | TEXT | không | | `loc_text(name)` | XN | 3 nhóm; nhóm "Chữa lành" bỏ (Q-M03) |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

### 5.8. `packages`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | Đường dẫn `/dich-vu/<id>` (Q-C07) |
| category_id | TEXT | không | | FK → `categories(id)` ON DELETE RESTRICT | XN | |
| name | TEXT | không | | `loc_text(name)` | XN | |
| summary | TEXT | có | | `summary IS NULL OR loc_text(summary)` | GĐ | Nội dung thẻ gói |
| description | TEXT | có | | `description IS NULL OR loc_text(description)` | GĐ | Markdown, nội dung trang gói |
| method | TEXT | không | | `IN ('tarot', 'astrology', 'mixed', 'other')` | GĐ | Không có `i_ching` (Q-C11) |
| price_vnd | INTEGER | có | | `price_vnd IS NULL OR price_vnd > 0` | XN | NULL = "Liên hệ" (VAL-14, EX-11) |
| max_questions | INTEGER | có | | `max_questions IS NULL OR max_questions > 0` | XN | VAL-22 |
| deliverables | TEXT | không | `'[]'` | `json_valid(deliverables) AND json_type(deliverables) = 'array'` | XN (Q-C05) | Mảng các giá trị `audio`, `pdf`, `spread_photo`, `summary`, `meditation` (ứng dụng kiểm tra giá trị) |
| turnaround_days_min | INTEGER | không | 3 | | XN (Q-A09) | |
| turnaround_days_max | INTEGER | không | 5 | | XN (Q-A09) | |
| follow_up_scope | TEXT | có | | `follow_up_scope IS NULL OR loc_text(follow_up_scope)` | XN | Q-M14. Tối đa 600 ký tự, ứng dụng kiểm tra (api-specification.md mục 3.8) |
| is_active | INTEGER | không | 0 | `bool(is_active)` | GĐ | |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

Ràng buộc bảng:
- `packages_turnaround` (VAL-21): `turnaround_days_min >= 1 AND turnaround_days_min <= turnaround_days_max`.
- `packages_active_complete`: `is_active = 0 OR (summary IS NOT NULL AND description IS NOT NULL AND json_array_length(deliverables) >= 1)`. Các trường này đều bắt buộc trong data-model.md. Gói chưa có file mô tả của khách (Q-M01, Q-M02) thì để `is_active = 0`.

Index: `idx_packages_category_order` trên `(category_id, sort_order) WHERE is_active = 1`.

### 5.9. `offerings`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| reader_id | TEXT | không | | FK → `readers(id)` ON DELETE CASCADE | XN | |
| package_id | TEXT | không | | FK → `packages(id)` ON DELETE CASCADE | XN | |
| is_active | INTEGER | không | 1 | `bool(is_active)` | GĐ | |

PK: `(reader_id, package_id)`, nên mỗi cặp Reader–gói chỉ có một bản ghi (VAL-20). Index `idx_offerings_package` trên `(package_id)`. Thứ tự Reader trên trang gói lấy theo `readers.sort_order`.

### 5.10. `topics`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, `slug(id)` | KT | |
| name | TEXT | không | | `loc_text(name)` | XN | Không bao giờ là chủ đề tình cảm: ứng dụng kiểm tra (VAL-15, mục 6) |
| sort_order | INTEGER | không | 0 | | KT | |
| created_at, updated_at | TEXT | không | now | | KT | |

### 5.11. `draw_guides`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| method | TEXT | không | | PK, `IN ('tarot', 'astrology', 'i_ching')` | XN | Đúng 3 dòng, tạo sẵn bằng seed. Không có API tạo hay xoá |
| title | TEXT | không | | `loc_text(title)` | GĐ | |
| author | TEXT | có | | | XN (Q-M05) | Mèo (Kinh Dịch), UP (bản đồ sao). Không ghi "Hiền Minh" (Q-C02) |
| option_reader_draws | TEXT | có | | `option_reader_draws IS NULL OR loc_text(option_reader_draws)` | XN | Markdown. NULL = hướng dẫn chưa viết, trang công khai ẩn mục này (Q-M05) |
| option_self_draw | TEXT | có | | `IS NULL OR loc_text(...)` | XN | Markdown. Với Tarot gồm quy tắc BR-03 đến BR-05 và số lá theo chủ đề (Q-A16) |
| body | TEXT | có | | `IS NULL OR loc_text(...)` | GĐ | Markdown |
| updated_at | TEXT | không | now | | KT | |

### 5.12. `draw_guide_infographics`

| Cột | Kiểu | Null | Ràng buộc | Loại |
|---|---|---|---|---|
| method | TEXT | không | FK → `draw_guides(method)` ON DELETE CASCADE | XN |
| media_id | TEXT | không | FK → `media(id)` ON DELETE RESTRICT | XN |
| sort_order | INTEGER | không | mặc định 0 | KT |

PK: `(method, media_id)`.

### 5.13. `blessings`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | INTEGER | không | tự tăng | PK AUTOINCREMENT | KT | AUTOINCREMENT để không dùng lại id đã xoá |
| text | TEXT | không | | `loc_text(text)` | XN (Q-A08) | Chỉ có chữ |
| is_active | INTEGER | không | 1 | `bool(is_active)` | GĐ | |
| created_at, updated_at | TEXT | không | now | | KT | |

Index `idx_blessings_active` trên `(id) WHERE is_active = 1`: lấy danh sách id đang bật, xếp theo id, cho `pickBlessing`. Luôn còn ít nhất một thông điệp đang bật: ứng dụng kiểm tra (VAL-17).

### 5.14. `site_content`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| key | TEXT | không | | PK, giá trị trong bảng dưới | KT | |
| value | TEXT | có | | `value IS NULL OR loc_text(value)` | theo khoá | Markdown. NULL = chưa có nội dung, trang công khai ẩn phần đó (Q-M06). Ngoại lệ: `scope_disclaimer` NULL thì trang công khai hiện câu ranh giới mặc định trong i18n, không ẩn (theo quyết định của người bảo trì kỹ thuật (02/12/2026)); `tagline` NULL thì Trang chủ hiện câu mở đầu mặc định (GĐ, CMP-25); `energy_connection` NULL thì trang gói hiện câu dự phòng, Trang chủ và Quy trình ẩn (PG-19, bảng "Khi khoá trống") |
| updated_at | TEXT | không | now | | KT | |

Các khoá (ràng buộc `key IN (...)`). Mọi khoá được tạo sẵn bằng seed; không có API tạo hay xoá khoá.

| key | Trường trong data-model.md | Loại | Hiện ở |
|---|---|---|---|
| `tagline` | tagline | XN | Trang chủ (F-H01) |
| `mission` | mission | XN | Về chúng tôi, Trang chủ (F-A01, F-H02) |
| `philosophy` | philosophy | XN | Về chúng tôi (F-A02) |
| `reading_principles` | reading_principles | XN | Trang chủ (F-H06) |
| `process_steps` | process_steps | XN | Quy trình, Trang chủ (F-P01, F-H04). Seed theo nguyên văn, bước 1 theo câu khách sửa (BR-17) |
| `reader_choice_guidance` | reader_choice_guidance | XN | Quy trình, Trang chủ (F-P02), nguyên văn |
| `result_delivery` | — (mới) | GĐ | Quy trình, Trang chủ, Danh mục gói (F-P03; theo quyết định của người bảo trì kỹ thuật (02/12/2026)): trải bài từ xa, kết quả audio hoặc PDF kèm ảnh trải bài, 3–5 ngày kể từ ngày hoàn thành thanh toán. Thêm vì data-model.md chưa có trường chứa nội dung XN này |
| `energy_connection` | — (mới) | GĐ | Quy trình, Trang chủ, trang gói (F-P04). Lý do như trên |
| `payment_summary` | payment_summary | GĐ | Quy trình, Trang chủ, Danh mục gói (F-P05; theo quyết định của người bảo trì kỹ thuật (02/12/2026)), gồm quy định huỷ và hoàn tiền (Q-M08). Một khoá cho cả ba trang |
| `scope_disclaimer` | scope_disclaimer | XN | Nơi liệt kê chủ đề: Danh mục gói, Trang chủ, trang gói (F-G11, Q-A01). NULL thì hiện câu mặc định trong i18n |

### 5.15. `media`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | TEXT | không | | PK, UUID v4 | KT | |
| r2_key | TEXT | không | | UNIQUE | KT | `images/<uuid>.<ext>` hoặc `audio/<uuid>.<mp3\|m4a>`. Không bao giờ ghi đè. URL không lưu trong D1: ghép từ `MEDIA_BASE_URL` và `r2_key` lúc đọc, nên đổi tên miền media chỉ là đổi cấu hình |
| kind | TEXT | không | | `IN ('image', 'audio')` | GĐ | |
| content_type | TEXT | không | | `IN ('image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4')` | GĐ (VAL-16) | Audio nhận MP3 và M4A. VAL-16 giả định chỉ MP3; kiến trúc đề xuất thêm M4A vì ghi âm trên điện thoại thường ra M4A (TD-13) |
| size_bytes | INTEGER | không | | `size_bytes > 0` | KT | |
| width, height | INTEGER | có | | `> 0` nếu có | KT | Chỉ cho ảnh; dùng cho thuộc tính `width`/`height` |
| original_filename | TEXT | có | | `length ≤ 255` | KT | Hiện trong thư viện media |
| uploaded_by | TEXT | không | | | KT | Email người upload |
| created_at | TEXT | không | now | | KT | |

Ràng buộc bảng `media_kind_type`: `(kind = 'image' AND content_type LIKE 'image/%') OR (kind = 'audio' AND content_type IN ('audio/mpeg', 'audio/mp4'))`.

Index `idx_media_kind_created` trên `(kind, created_at DESC)`: thư viện media lọc theo loại, mới nhất trước.

Các cột khoá ngoại trỏ tới `media` không có index riêng (mục 7).

### 5.16. `admin_users`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ghi chú |
|---|---|---|---|---|---|
| id | INTEGER | không | tự tăng | PK AUTOINCREMENT | |
| email | TEXT | không | | UNIQUE, `COLLATE NOCASE`, `email LIKE '%_@_%'` | Phải trùng email trong chính sách Cloudflare Access |
| display_name | TEXT | không | | `length(trim(display_name)) BETWEEN 1 AND 80` | Hiện trong trang quản trị và nhật ký |
| role | TEXT | không | | `IN ('owner', 'reader')` | `owner`: chủ dự án và người bảo trì. `reader`: Reader (TD-12) |
| reader_id | TEXT | có | | FK → `readers(id)` ON DELETE SET NULL | Hồ sơ của Reader này; dùng cho lối tắt "Hồ sơ của tôi" |
| is_active | INTEGER | không | 1 | `bool(is_active)` | Tắt khi người đó thôi tham gia |
| created_at | TEXT | không | now | | |

Index `uq_admin_users_reader`: UNIQUE trên `(reader_id) WHERE reader_id IS NOT NULL`, nên mỗi hồ sơ gắn với tối đa một người dùng.

Bảng này mới, không có trong data-model.md: phục vụ F-AD01 và nhật ký. Người bảo trì quản lý bảng bằng script (system-architecture.md mục 5.2); không có API quản trị cho bảng này.

### 5.17. `audit_log`

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Ghi chú |
|---|---|---|---|---|---|
| id | INTEGER | không | tự tăng | PK AUTOINCREMENT | |
| occurred_at | TEXT | không | now | | |
| actor_email | TEXT | không | | | Không là khoá ngoại, để nhật ký còn khi người dùng bị xoá. Ghi chữ thường, vì `admin_user.email` so khớp không phân biệt hoa thường; bộ lọc "người sửa" gộp theo `lower(actor_email)` để các dòng cũ viết hoa không tách đôi |
| action | TEXT | không | | `IN ('create', 'update', 'delete')` | |
| entity_type | TEXT | không | | `IN ('reader', 'package', 'lineage', 'tool', 'category', 'topic', 'draw_guide', 'blessing', 'site_content', 'site_settings', 'media')` | |
| entity_id | TEXT | không | | | id hoặc slug; `method` với hướng dẫn; `key` với nội dung chung |
| before_json | TEXT | có | | `before_json IS NULL OR json_valid(before_json)` | Bản đầy đủ trước khi đổi. NULL khi `create` |
| after_json | TEXT | có | | `after_json IS NULL OR json_valid(after_json)` | Bản đầy đủ sau khi đổi. NULL khi `delete` |

"Bản đầy đủ" là cả cụm dữ liệu của bản ghi. Với Reader gồm hồ sơ, danh sách `tool_ids` và `deck_photo_ids` (dòng `delete` có thêm `package_offerings`: các offering bị xoá theo); với gói gồm danh sách Reader nhận gói.

Ngoại lệ: dòng `update` do sắp lại thứ tự (api-specification.md mục 6.7) chỉ ghi `{"sort_order": …}` ở cả `before_json` và `after_json`, và chỉ cho bản ghi đổi `sort_order`. Bản đầy đủ luôn có `updated_at`, ảnh chụp sắp lại thì không: khi cần bản đầy đủ mới nhất của một bản ghi (vd. runbook mục 3.7), lọc `json_extract(after_json, '$.updated_at') IS NOT NULL`. `sort_order` trong bản đầy đủ của lệnh sửa có thể cũ: bản đầy đủ dựng từ lần đọc trước khi ghi, nên nếu có người sắp lại thứ tự giữa lần đọc đó và lúc ghi thì `after_json` mang `sort_order` trước khi sắp, dù D1 giữ thứ tự mới (giới hạn đã chấp nhận, WB5; api-specification.md mục 6.7). Thứ tự đúng của bản ghi là cột `sort_order` trong D1 hoặc dòng sắp lại gần nhất.

Index:
- `idx_audit_entity` trên `(entity_type, entity_id, occurred_at DESC)`: lịch sử một bản ghi.
- `idx_audit_time` trên `(occurred_at DESC)`: trang nhật ký.

Chỉ thêm, không sửa, không xoá. Giữ vĩnh viễn: ước tính vài nghìn dòng mỗi năm, mỗi dòng dưới 20 KB.

### 5.18. `site_settings`

Bảng có đúng một dòng. Chủ dự án (vai trò `owner`) sửa ở `/admin/settings`; lưu xong có hiệu lực ngay (F-AD10, người bảo trì quyết định 30/11/2026; TD-17).

| Cột | Kiểu | Null | Mặc định | Ràng buộc | Loại | Ghi chú |
|---|---|---|---|---|---|---|
| id | INTEGER | không | 1 | PK, `id = 1` | KT | Bảo đảm bảng chỉ có một dòng |
| booking_form_url | TEXT | không | | `booking_form_url LIKE 'https://_%'` | XN (Q-M22) | Link Google Form chung. Mọi nút "Đặt lịch" trên thẻ Reader và trang gói dùng link này (VAL-23) |
| fanpage_url | TEXT | có | | `fanpage_url IS NULL OR fanpage_url LIKE 'https://_%'` | XN | Chân trang. NULL thì ẩn link |
| messenger_url | TEXT | có | | `messenger_url IS NULL OR messenger_url LIKE 'https://_%'` | XN (Q-A03) | Nút Messenger; "Liên hệ" ở gói chưa có giá (EX-11). NULL thì ẩn nút |
| contact_email | TEXT | có | | `contact_email IS NULL OR contact_email LIKE '%_@_%'` | XN | Chân trang |
| updated_at | TEXT | không | now | | KT | Dùng cho kiểm tra đụng độ |

- Seed tạo sẵn dòng này. `booking_form_url` dùng link thật khách cung cấp. Trong lúc phát triển có thể dùng link tạm; thay link thật là một mục trong danh sách kiểm tra trước khi ra mắt.
- Không có API tạo hay xoá dòng.

## 6. Ràng buộc do ứng dụng kiểm tra

SQLite không cho `CHECK` tham chiếu bảng khác hay đọc từng phần tử trong mảng JSON. Các quy tắc dưới đây nằm ở tầng service, viết bằng zod schema dùng chung (TD-18). Mỗi quy tắc có test.

| Quy tắc | Kiểm tra | Mã yêu cầu |
|---|---|---|
| Reader đang hiển thị có ít nhất một công cụ và ít nhất một ảnh bộ bài, tính cả ảnh của các công cụ Reader dùng lẫn ảnh riêng (mục 5.4) | Khi lưu Reader có `is_active = true`; khi bỏ ảnh của một công cụ | VAL-13 |
| Trường media đúng loại: thumbnail, ảnh bộ bài, ảnh công cụ, infographic là `image`; hai trường audio là `audio` | Khi lưu bản ghi có tham chiếu media | VAL-16 |
| `deliverables` chỉ chứa giá trị trong enum, không trùng | Khi lưu gói | Q-C05 |
| Tên chủ đề không phải chủ đề tình cảm (`isRomanceTopic`). Hàm đọc chủ đề công khai cũng lọc lại | Khi tạo, sửa chủ đề; khi đọc | VAL-15, BR-01 |
| Luôn còn ít nhất một thông điệp đang bật | Khi tắt hoặc xoá thông điệp | VAL-17 |
| Slug không đổi sau khi tạo | API không nhận `id` khi sửa | KT |
| Chỉ xoá Reader hay gói khi `is_active = 0` | Khi xoá | KT, tránh xoá nhầm nội dung đang hiển thị |
| Trường tiếng Việt bắt buộc, tiếng Anh tuỳ chọn | Schema zod và `CHECK` của D1 | VAL-19 |
| Ghi có kiểm tra đụng độ theo `updated_at` | Khi sửa | KT |

Giới hạn đã chấp nhận của VAL-13 (AR-10, review toàn nhánh 08/12/2026): kiểm tra chạy trước batch ghi, không nằm trong cùng giao dịch. Nếu một người bỏ ảnh của công cụ (`PUT /api/admin/tools/{id}`) đúng lúc người khác lưu một Reader đang bật chỉ có ảnh bộ bài từ công cụ đó, cả hai lần kiểm tra đều có thể qua và Reader đang hiển thị còn 0 ảnh bộ bài. Chấp nhận vì số người sửa ít và trang sửa Reader (danh sách "còn thiếu", DS-136) báo ngay lần mở sau. Xem lại nếu Q-A23 (F-AD13) đưa tới nhiều người sửa cùng lúc.

## 7. Index: nguyên tắc

- Bảng nhỏ (dưới 1.000 dòng, trừ `audit_log`), nên index chỉ phục vụ: (1) các truy vấn danh sách công khai lọc theo `is_active`; (2) cột khoá ngoại ở bảng nối khi cột đó không đứng đầu khoá chính; (3) `audit_log`.
- **Không** đánh index các cột trỏ tới `media` (`thumbnail_id`, `reader_deck_photos.media_id`...). Các cột này chỉ được đọc khi liệt kê hoặc xoá media; quét toàn bảng vài trăm dòng tốn không đáng kể. Bớt index thì bớt dòng ghi.
- Các index công khai là index một phần (`WHERE is_active = 1`), vì trang công khai chỉ đọc bản ghi đang bật.
- **Nơi dùng của media** (`used_in` của `GET /api/admin/media`, D-08; theo quyết định của người bảo trì kỹ thuật (02/12/2026)): tính theo tập cho cả trang, không truy vấn từng file. Một câu lệnh `UNION ALL` không có tham số quét mọi cột trỏ tới `media` (`readers.thumbnail_id`, `readers.intro_audio_id`, `readers.connection_audio_id`, `reader_deck_photos.media_id`, `tool_photos.media_id`, `draw_guide_infographics.media_id`), mỗi dòng trả `media_id`, `entity_type`, `entity_id`, `label`; câu lệnh này nằm trong cùng batch đọc với danh sách media. Ba cột media của `readers` được trải thành dòng bằng `json_each(json_array(thumbnail_id, intro_audio_id, connection_audio_id))` trong một nhánh, nên câu lệnh chỉ có bốn nhánh: SQLite của D1/workerd cho tối đa 5 nhánh trong một câu lệnh ghép (`SQLITE_LIMIT_COMPOUND_SELECT`). Câu lệnh không lọc theo id: hàm thuần `toMediaUsages` lọc trong bộ nhớ theo id các file của trang, nên số câu lệnh và số tham số không phụ thuộc số file (theo quyết định của người bảo trì kỹ thuật (07/12/2026); K7). Quét không index vẫn rẻ vì các bảng nhỏ (nguyên tắc trên). `DELETE /api/admin/media/{id}` chạy đúng câu lệnh đó như một truy vấn đơn (không batch), rồi lọc bằng `toMediaUsages` cho đúng file cần xoá.

## 8. Truy vấn chính

Mỗi trang công khai gom truy vấn vào một `batch` D1 (một lượt đi về). Không trang nào cần quá 15 câu lệnh, dưới giới hạn 50 truy vấn mỗi request của gói Free. Mọi trang đọc thêm một dòng `site_settings` trong cùng batch, cho nút "Đặt lịch", Messenger và chân trang.

| Nơi dùng | Dữ liệu đọc | Số dòng đọc ước tính |
|---|---|---|
| Trang chủ | `site_content` (tagline, mission, reading_principles, process_steps, reader_choice_guidance, energy_connection, result_delivery, payment_summary, scope_disclaimer); `readers` đang bật; `lineages`; `reader_tools` + `tools`; `media` (thumbnail, audio giới thiệu); `categories`; `packages` đang bật; `offerings` đang bật; `topics`; `draw_guides` | ~60 |
| Về chúng tôi | `site_content` (mission, philosophy); `readers` đang bật; `lineages`; `reader_tools` + `tools`; `tool_photos`; `reader_deck_photos`; `media` liên quan (ảnh, hai audio) | ~70 |
| Danh mục gói | `categories`; `packages` đang bật; `topics`; `site_content` (scope_disclaimer, result_delivery, payment_summary) | ~30 |
| Trang gói | `packages` theo id; `offerings` đang bật → `readers` đang bật; `lineages`; `tools`; `media` (thumbnail, hai audio); `topics`; `site_content` (scope_disclaimer, energy_connection) | ~50 |
| Quy trình | `site_content` (process_steps, reader_choice_guidance, result_delivery, energy_connection, payment_summary) | ~5 |
| Hướng dẫn trải bài | `draw_guides`; `draw_guide_infographics` + `media` | ~15 |
| `/api/blessing/today` | id các thông điệp đang bật; một dòng nội dung | ≤ 1.000 |

Với khoảng 1.000 lượt xem mỗi ngày, không tính cache, tổng số dòng đọc dưới 1 triệu mỗi ngày, tức dưới 20% hạn mức 5 triệu. Có cache HTML (TD-15) thì còn thấp hơn nhiều.

## 9. Ghi dữ liệu

- Một thao tác của người dùng là một `batch` D1, chạy như một giao dịch. Ví dụ lưu Reader gồm: `UPDATE readers`; `DELETE` + `INSERT` cho `reader_tools`; `DELETE` + `INSERT` cho `reader_deck_photos`; `INSERT audit_log`.
- D1 giới hạn 100 tham số mỗi câu lệnh. `INSERT` nhiều dòng phải chia lô nếu cần. Các danh sách ở đây đều ngắn (dưới 20 phần tử).
- Upload media gồm hai bước: ghi R2 rồi ghi D1. Nếu bước ghi D1 lỗi, object trên R2 thành file mồ côi; ứng dụng ghi log để người bảo trì dọn.

## 10. Trường trong data-model.md không đưa vào schema

| Trường / thực thể | Trạng thái | Lý do, cách thêm sau |
|---|---|---|
| `reader.code`, `reader.booking_url` | Bỏ (Q-M22) | Một Google Form chung |
| `reader.role`, `reader.is_bookable` | Bỏ (Q-C01) | Mọi Reader trên website đều nhận trải bài |
| `reader.tagline` | ĐX | Thêm cột bằng migration khi được duyệt |
| `reader.status` (`active`/`paused`) | ĐX (F-AD12) | `is_active` chỉ là ẩn/hiện; tạm dừng nhận đăng ký thêm khi được duyệt |
| `lineage.description`, `lineage.icon`, `tool.description`, `category.description` | ĐX | Như trên |
| Dịch vụ riêng (`special_services`) | XN · Chưa làm (Q-A13) | Thêm bảng khi khách quyết |
| `package.cover_image`, `package.video_url` | ĐX | Video nhúng được qua Markdown (TD-26) |
| `offering.price_override_vnd` | GĐ (Q-M01: mặc định đồng giá) | Thêm cột nếu khách chốt giá khác theo Reader |
| `offering.note` | ĐX | |
| `topic.tarot_card_count`, bảng `package_topics` | Bỏ (Q-A16) | Số lá viết trong nội dung hướng dẫn Tarot |
| `blessing.image` | Bỏ (Q-A08) | Thông điệp chỉ có chữ |
| `site_name` | XN | Biến môi trường `SITE_NAME`. Logo dạng chữ (Q-M15), hầu như không đổi. Các link và email liên hệ nằm ở bảng `site_settings` (mục 5.18) |
| `form_entry_ids` | Bỏ (Q-M22) | |
| `share_image` | ĐX (F-G10) | |
| `media.alt_text` | ĐX (NFR-04, F-AD14) | Alt ảnh tự sinh từ ngữ cảnh cho tới khi được duyệt |
| Đăng ký, thanh toán, kết quả | Khách tự làm (CON-13) | Không bao giờ nằm trong D1 |

## 11. Migration và dữ liệu khởi tạo

- Schema định nghĩa bằng Drizzle trong `src/server/db/schema.ts`. Riêng các `CHECK` dùng hàm JSON, nếu Drizzle chưa sinh được, viết tay trong file migration.
- `drizzle-kit generate` sinh file SQL đánh số trong `migrations/`. `wrangler d1 migrations apply` áp dụng. **Không sửa migration đã áp dụng**; mọi thay đổi là một migration mới.
- SQLite hạn chế `ALTER TABLE`. Thay đổi lớn làm bằng cách dựng lại bảng; trong migration đó bật `PRAGMA defer_foreign_keys = on`.
- Migration tương thích ngược ("mở rộng trước, thu hẹp sau"), vì CI áp migration trước khi deploy code (system-architecture.md mục 8).
- Dữ liệu khởi tạo là migration `migrations/0001_initial_content.sql` theo data-model.md mục 7 (D-13; theo quyết định của người bảo trì kỹ thuật (02/12/2026)); không có đường nạp dữ liệu thứ hai. Thư mục `seed/` chỉ chứa script cấp quyền quản trị. Reader và gói trong dữ liệu khởi tạo để `is_active = 0`; bật lên khi đã có đủ nội dung. Dữ liệu khởi tạo không chứa chủ đề tình cảm; có test kiểm tra điều này.

## 12. Dung lượng

| Hạng mục | Ước tính | Giới hạn gói Free |
|---|---|---|
| Kích thước database | < 20 MB sau vài năm, phần lớn là `audit_log` | 500 MB mỗi database |
| Dòng ghi mỗi ngày | < 1.000 (chỉ admin ghi) | 100.000 |
| Dòng đọc mỗi ngày | < 1 triệu với 1.000 lượt xem/ngày, chưa tính cache | 5 triệu |
