# Mô hình dữ liệu và validation

**Nguồn:** [website-spec.md](../website-spec.md) · **Trạng thái:** v0.5 · cập nhật 30/11/2026 theo câu trả lời vòng 2 của khách hàng và kiến trúc đã duyệt ([docs/architecture/](../architecture/)) · các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng
Nhãn XN / GĐ / ĐX / KT và dấu trạng thái "Khách tự làm", "Bỏ", "Chưa làm": xem [requirements-analysis.md](requirements-analysis.md#cách-đọc-bộ-tài-liệu). `Q-xx` → [open-questions.md](open-questions.md).

Đây là mô hình logic, không phụ thuộc nền tảng. Từ v0.5, nền tảng là phương án F ([requirements-analysis.md](requirements-analysis.md) mục 6): nội dung lưu trong cơ sở dữ liệu D1, ảnh và audio trong R2. Mô hình vật lý (bảng, khoá, index, ràng buộc) ở [database-design.md](../architecture/database-design.md). Cách chia thành thực thể là GĐ. Nhãn ở từng trường cho biết **thông tin đó** có trong brief hay không.

Từ v0.3, website chỉ giới thiệu thông tin (CON-13). Google Form, Gmail, thanh toán và gửi kết quả do khách tự thiết lập và vận hành (Q-M04). Vì vậy mục 4 và phần "Form đăng ký" ở mục 5 không thuộc phạm vi xây dựng, chỉ giữ để tham khảo và giữ mã.

Từ v0.4, khách dùng một Google Form chung; Querent tự chọn Reader trong form (Q-M22, 30/11/2026). Link form chỉ lưu một chỗ trong cài đặt chung (`booking_form_url`). Reader không còn link đặt lịch riêng và không cần mã.

Từ v0.5, chủ dự án sửa phần link của cài đặt chung (link form, fanpage, Messenger, email liên hệ) trên trang quản trị (F-AD10, theo quyết định của người bảo trì kỹ thuật, 30/11/2026). Audio nhận MP3 và M4A (VAL-16, GĐ).

Tên thực thể, tên trường và giá trị enum giữ bằng tiếng Anh vì sẽ dùng trực tiếp trong code và CMS.

## 1. Dữ liệu nằm ở đâu

| Nơi lưu | Dữ liệu | Người quản lý | Loại |
|---|---|---|---|
| Cơ sở dữ liệu D1 (nội dung) và R2 (ảnh, audio), qua trang quản trị (phương án F) | Reader, dòng chảy, công cụ, dịch vụ riêng (chưa làm, Q-A13), nhóm dịch vụ, gói, offering, chủ đề (chỉ là nội dung, Q-A16), hướng dẫn trải bài, thông điệp, cài đặt chung, media | Mỗi Reader tự quản lý hồ sơ của mình (CON-17). Không chặn quyền theo Reader: mỗi Reader chỉ sửa phần của mình theo thoả thuận (Q-A21). Chủ dự án sửa nội dung chung: gói, giá, các trang chung, thông điệp vũ trụ (Q-A21), và cài đặt chung trên trang quản trị (F-AD10). Người bảo trì kỹ thuật: Việt Anh (Q-M19) | XN (có trang admin; Reader tự quản lý hồ sơ, Q-A05; phân quyền, Q-A21, 30/11/2026) · cách chia GĐ |
| Google Form + Sheet liên kết | Đăng ký của Querent | Khách (Reader, UP, chủ tài khoản) | XN (Google Form) · Khách tự làm (Q-M04). Sheet GĐ |
| Gmail chung | Thông báo, trao đổi, hướng dẫn thanh toán, kết quả | Reader | XN · Khách tự làm (Q-A04, Q-C08) |
| Google Drive (tài khoản chung) | Kết quả trên 25 MB | Reader | GĐ · Khách tự làm (CON-13) |
| Tài khoản ngân hàng của UP | Thanh toán | UP | XN · Khách tự làm (CON-13) |

Trang công khai chỉ đọc dữ liệu nội dung; chỉ trang quản trị ghi. Khách đã chấp nhận mỗi lần sửa mất vài phút mới hiện lên website (XN, Q-A21, 30/11/2026); với phương án F, sửa xong hiện ngay. Website không thu và không lưu dữ liệu cá nhân của Querent (CON-13).

Querent không có tài khoản (GĐ, A-02). Querent chỉ tồn tại dưới dạng tên và email trong đăng ký trên Google Form của khách.

## 2. Sơ đồ thực thể – quan hệ

```mermaid
erDiagram
    LINEAGE ||--o{ READER : "dẫn dắt"
    READER ||--o{ READER_TOOL : "dùng"
    TOOL ||--o{ READER_TOOL : "được dùng bởi"
    READER ||--o{ SPECIAL_SERVICE : "cung cấp"
    READER ||--o{ OFFERING : "nhận"
    PACKAGE ||--o{ OFFERING : "được nhận bởi"
    CATEGORY ||--o{ PACKAGE : "nhóm"
    PACKAGE ||--o{ PACKAGE_TOPIC : "cho phép (Bỏ, Q-A16)"
    TOPIC ||--o{ PACKAGE_TOPIC : "thuộc (Bỏ, Q-A16)"
    READER ||--o{ BOOKING : "nhận"
    PACKAGE ||--o{ BOOKING : "được đặt"
    TOPIC |o--o{ BOOKING : "về"
    BOOKING ||--o| PAYMENT : "thanh toán"
    BOOKING ||--o{ DELIVERABLE : "tạo ra"
```

Các thực thể độc lập: `DRAW_GUIDE` (mỗi phương pháp một bản), `BLESSING`, `SITE_SETTINGS` (một bản ghi duy nhất) và `MEDIA_ASSET` (mọi trường ảnh hoặc audio đều trỏ tới).

`BOOKING`, `PAYMENT` và `DELIVERABLE` là dữ liệu vận hành nằm ở Google Form, Sheet và Gmail do khách tự làm (CON-13). Website không lưu các thực thể này; giữ trong sơ đồ để tham khảo.

Từ v0.4, chủ đề chỉ là nội dung (Q-A16, 30/11/2026): bảng nối `PACKAGE_TOPIC` (Gói × Chủ đề, xem mục 3) giữ trong sơ đồ để truy vết, mang dấu Bỏ (Q-A16). Ngoài nó, `TOPIC` chỉ nối với `BOOKING`, tức dữ liệu vận hành ngoài website. `SPECIAL_SERVICE` vẫn giữ trong sơ đồ vì yêu cầu vẫn đúng, nhưng chưa làm ở lần xây dựng này (Q-A13, 30/11/2026).

### Quan hệ

| Quan hệ | Bản số | Loại | Ghi chú |
|---|---|---|---|
| Dòng chảy → Reader | 1 : N | XN | Mỗi Reader có một dòng chảy (§I.2). Không còn mentor trên website (Q-C01) |
| Reader ↔ Công cụ | N : M | XN | Mỗi Reader dùng một hoặc vài bộ bài/công cụ (§I.2). Ảnh bộ bài lấy từ công cụ, hoặc từ Reader nếu là ảnh riêng. Kinh Dịch là công cụ của Mèo, không phải gói (Q-C11) |
| Reader → Dịch vụ riêng | 1 : N | XN · Chưa làm (Q-A13, 30/11/2026) | Trải bài trực tiếp, Reiki, coaching (§II, §IV.3). Khách bỏ qua phần sản phẩm riêng, sẽ cập nhật sau (Q-A13) |
| Reader ↔ Gói | N : M | XN | Mỗi trang gói liệt kê nhiều Reader (§II). Reader nào nhận gói nào: XN (Q-M03, 30/11/2026), xem mục 7. Giá có khác theo Reader không: chưa trả lời, mặc định đồng giá (GĐ, Q-M01) |
| Nhóm dịch vụ → Gói | 1 : N | XN | Brief có 4 nhóm (§II). Nhóm 4 "Chữa lành" bỏ (Q-M03, 30/11/2026), còn 3 nhóm |
| Gói ↔ Chủ đề | N : M | XN · Bỏ (Q-A16, 30/11/2026) | Các chủ đề dùng cho mọi gói, không chỉ nhóm 1 (XN, Q-A16). Khách chốt ở vòng 2: chủ đề chỉ là nội dung, không cần chốt danh sách (Q-A16). Vì vậy không cần quan hệ dữ liệu giữa gói và chủ đề |
| Đăng ký → Reader / Gói / Chủ đề | N : 1 mỗi loại | GĐ · Khách tự làm (Q-M04) | Một đăng ký = một Reader, một gói, một chủ đề (A-01). Đăng ký nằm trong Google Form chung của khách; Querent tự chọn Reader trong form (Q-M22) |
| Đăng ký → Thanh toán | 1 : 0..1 | XN · Khách tự làm (CON-13) | Các cột theo dõi trong Sheet (F-B07): ĐX · Bỏ, ngoài phạm vi website (Q-M04) |
| Đăng ký → Kết quả | 1 : 0..N | XN · Khách tự làm (CON-13) | Các cột theo dõi trong Sheet (F-B07): ĐX · Bỏ, ngoài phạm vi website (Q-M04) |

## 3. Thực thể nội dung (CMS)

**i18n** = lưu theo từng ngôn ngữ; tiếng Việt bắt buộc, tiếng Anh ở Giai đoạn 2.

### Reader

Hiện có 3 Reader nhận trải bài: Mèo, Lan Uyên, Jane (CON-14). Mọi Reader hiển thị trên website đều nhận trải bài; Minh Thư không xuất hiện trên website (Q-C01). Thêm hoặc bớt Reader bằng cách thêm hoặc xoá bản ghi trên trang quản trị, không sửa code (CON-14). Mỗi Reader tự sửa hồ sơ của mình trên trang quản trị (CON-17). Không chặn quyền theo Reader: mỗi Reader chỉ sửa hồ sơ của mình theo thoả thuận (XN, Q-A21, 30/11/2026); rủi ro sửa nhầm hồ sơ của nhau là rủi ro khách đã chấp nhận (TR-18). Reader không có link đặt lịch riêng: nút "Đặt lịch" trên thẻ Reader và trang gói mở link form chung trong cài đặt chung (Q-M22).

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | vd. `meo` |
| code | chuỗi A–Z | | | GĐ · Bỏ (Q-M22, 30/11/2026) | Một form chung, Querent tự chọn Reader trong form, không điền sẵn (Q-M22), nên website không cần mã Reader. Trước đây phục vụ BR-06: tiêu đề email, label Gmail và lựa chọn của form; các việc này khách tự làm (Q-M04). VAL-12 bỏ theo |
| display_name | chuỗi | ✓ | | XN | |
| role | enum `reader` \| `mentor` | | | GĐ · Bỏ (Q-C01, 30/11/2026) | Trước đây `mentor` dành cho X-Factor. Minh Thư không xuất hiện trên website, nên mọi bản ghi đều là Reader nhận trải bài |
| lineage_id | → Dòng chảy | ✓ | | XN | |
| tagline | text | | ✓ | ĐX | Một dòng dưới tên |
| short_bio | text | ✓ | ✓ | XN | "Description" trên thẻ |
| full_bio | rich text | ✓ | ✓ | XN | Hiện khi bấm "chi tiết" |
| specialties | danh sách text | ✓ | ✓ | XN | Sở trường / chủ đề chuyên sâu (§II) |
| tools | danh sách → Công cụ | ✓ | | XN | Công cụ sử dụng (§II) |
| suited_audience | danh sách text | | ✓ | XN | Đối tượng xem tương thích. Theo brief: Jane và Mèo hợp leader và công sở ("Isis và Hiền Minh", Hiền Minh là Mèo theo Q-C02); Lan Uyên hợp Querent trẻ. Công khai hay không: Q-A11 |
| thumbnail | → Media (ảnh) | ✓ | | XN | Thay được; thể hiện dòng chảy năng lượng |
| intro_audio | → Media (audio) | ✓ | | XN | "File audio giới thiệu" |
| connection_audio | → Media (audio) | | | XN (Q-A14, 30/11/2026) | "File hướng dẫn" kết nối, nghe trước khi bốc bài. Là trường riêng, tách khỏi intro_audio; Reader có thể tải cùng một file lên cả hai (Q-A14) |
| deck_photos | danh sách → Media | ✓ | | XN | Bắt buộc theo lưu ý ở §IV.2.3 |
| booking_url | URL | | | GĐ · Bỏ (Q-M22, 30/11/2026) | Mọi nút "Đặt lịch" (thẻ Reader, trang gói) mở cùng một link Google Form chung, lưu ở `booking_form_url` trong cài đặt chung (Q-M22). Trước đây: link riêng của từng Reader cho nút "Đặt lịch" (F-A06), Reader tự dán trong trang quản trị. VAL-24 bỏ theo |
| is_bookable | boolean | | | GĐ · Bỏ (Q-C01, 30/11/2026) | Trước đây `false` với mentor. Mọi Reader trên website đều nhận trải bài. Tạm dừng nhận là `status` (ĐX) |
| status | enum `active` \| `paused` | | | ĐX | Tạm dừng nhận đăng ký (F-AD12, Q-M11) |
| sort_order | số nguyên | | | KT | |

### Dòng chảy (Lineage)

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | `greek`, `egyptian`, `chinese` |
| name | chuỗi | ✓ | ✓ | XN | Hy Lạp / Ai Cập / Trung Hoa |
| figure | chuỗi | ✓ | ✓ | XN | Athena / Isis / Trương Quả Lão |
| description | rich text | | ✓ | ĐX | |
| icon | → Media | | | ĐX | Biểu tượng trên thẻ |

### Công cụ (Tool)

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | |
| name | chuỗi | ✓ | ✓ | XN | vd. Tarot Kinh Dịch, Tarot Rider, Isis Oracle |
| type | enum | ✓ | | GĐ | `tarot_deck`, `oracle_deck`, `i_ching`, `astrology`, `other`. Kinh Dịch (`i_ching`) là công cụ Mèo dùng trong các gói Tarot (XN, Q-C11) |
| description | text | | ✓ | ĐX | |
| photos | danh sách → Media | | | XN | Ảnh bộ bài (§IV.2.3, lưu ý) |

### Dịch vụ riêng (Special service)

XN · Chưa làm (Q-A13, 30/11/2026). Khách trả lời: "Bỏ qua phần sản phẩm riêng. Chưa làm. Sẽ update sau". Yêu cầu trong brief vẫn đúng, nhưng thực thể này và mọi chỗ hiển thị dịch vụ riêng (F-S04) không làm ở lần xây dựng này. Giữ để truy vết; khách sẽ quyết sau.

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT · Chưa làm (Q-A13) | |
| reader_id | → Reader | ✓ | | XN · Chưa làm (Q-A13) | |
| name | chuỗi | ✓ | ✓ | XN · Chưa làm (Q-A13) | vd. trải bài trực tiếp, Reiki, coaching |
| description | text | | ✓ | GĐ · Chưa làm (Q-A13) | |
| format | enum `online` \| `in_person` | | | GĐ · Chưa làm (Q-A13) | "Trải bài trực tiếp" gợi ý có dịch vụ gặp mặt. Website không đặt lịch theo khung giờ (Q-C06) |
| price_vnd | số nguyên | | | GĐ · Chưa làm (Q-A13) | Giá và cách hiển thị (vd. "Liên hệ") quyết khi khách cập nhật phần này |
| is_bookable_online | boolean | | | GĐ · Chưa làm (Q-A13) | Đăng ký qua form nào quyết khi khách cập nhật phần này. Form do khách tự làm (Q-M04) |

### Nhóm dịch vụ (Category)

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | |
| name | chuỗi | ✓ | ✓ | XN | Brief có 4 nhóm (§II). Nhóm 4 "Chữa lành" bỏ (Q-M03, 30/11/2026), còn 3 nhóm |
| description | text | | ✓ | ĐX | |
| sort_order | số nguyên | | | KT | |

### Gói (Package)

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | Cũng là đường dẫn trang con. Mỗi gói một trang riêng; Trang chủ hiện thẻ dẫn tới các trang đó (XN, Q-C07, 30/11/2026) |
| category_id | → Nhóm dịch vụ | ✓ | | XN | |
| name | chuỗi | ✓ | ✓ | XN | |
| summary | text | ✓ | ✓ | GĐ | Nội dung trên thẻ gói |
| description | rich text | ✓ | ✓ | GĐ | Nội dung trang con |
| method | enum | ✓ | | GĐ | `tarot`, `astrology`, `mixed`, `other`. Không có `i_ching` vì Kinh Dịch không phải gói riêng (XN, Q-C11). `healing` bỏ cùng nhóm 4 (Q-M03) |
| price_vnd | số nguyên | | | XN | Để trống = "Liên hệ" (Q-M01). Giá có khác theo Reader không: chưa trả lời, mặc định đồng giá (GĐ, Q-M01) |
| max_questions | số nguyên | | | XN | Tarot basic = 3 |
| deliverables | tập enum | ✓ | | XN (Q-C05, 30/11/2026) | `audio`, `pdf`, `spread_photo`, `summary`, `meditation`. Trang gói có mục riêng ghi khách nhận được gì. Tarot basic: `audio` (file ghi âm MP3) và `spread_photo`. Các gói còn lại chờ file mô tả gói của khách. Việc gửi kết quả khách tự làm (CON-13) |
| turnaround_days_min / max | số nguyên | ✓ | | XN | 3 / 5, tính từ ngày Querent hoàn thành thanh toán (XN, Q-A09, 30/11/2026). Ngày làm việc hay ngày lịch: khách không nói. Website ghi "3–5 ngày" theo brief, kèm "kể từ ngày hoàn thành thanh toán" |
| follow_up_scope | text | | ✓ | XN | Phạm vi đồng hành sau trải nghiệm (Q-M14) |
| cover_image | → Media | | | ĐX | |
| video_url | URL | | | ĐX | Vị trí đặt video chưa rõ (Q-A18) |
| is_active | boolean | ✓ | | GĐ | |
| sort_order | số nguyên | | | KT | |

### Offering (Reader × Gói)

Danh sách ban đầu theo Q-M03: xem mục 7.

| Trường | Kiểu | Bắt buộc | Loại | Ghi chú |
|---|---|---|---|---|
| reader_id | → Reader | ✓ | XN | |
| package_id | → Gói | ✓ | XN | Mỗi cặp reader–gói chỉ một bản ghi (VAL-20) |
| price_override_vnd | số nguyên | | GĐ | Chỉ dùng nếu giá khác theo Reader. Khách chưa trả lời; mặc định đồng giá, để trống (Q-M01) |
| note | text (i18n) | | ĐX | Cách Reader tiếp cận gói này |
| is_active | boolean | ✓ | GĐ | |

### Chủ đề (Topic)

Chủ đề chỉ là nội dung (XN, Q-A16, 30/11/2026). Khách trả lời: "chủ đề không quan trọng, nó sẽ chỉ là content. Bỏ qua". Danh sách chủ đề hiển thị trên website và được sửa như nội dung chung (chủ dự án, Q-A21). Không cần chốt số chủ đề; chủ đề không còn trường hay quan hệ phục vụ form hoặc kiểm tra số. Sáu chủ đề có trong brief (XN) và dùng cho mọi gói (XN, Q-A16). Không bao giờ có chủ đề tình cảm (VAL-15).

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | slug | ✓ | | KT | |
| name | chuỗi | ✓ | ✓ | XN | |
| tarot_card_count | số nguyên | | | XN · Bỏ (Q-A16, 30/11/2026) | Chủ đề chỉ là nội dung (Q-A16). Số lá cần bốc theo chủ đề (BR-04) viết trong nội dung hướng dẫn Tarot (`option_self_draw` của Hướng dẫn trải bài), không lưu thành trường. Trước đây: số lượng số cần chọn khi tự bốc Tarot, hiển thị trong hướng dẫn. Số lá của kinh doanh và gia đình: Q-C04. VAL-18 bỏ theo |
| sort_order | số nguyên | | | KT | |

### Gói × Chủ đề

`package_id`, `topic_id` (GĐ · Bỏ (Q-A16, 30/11/2026)). Chủ đề chỉ là nội dung và dùng cho mọi gói (Q-A16), nên không cần bảng nối giữa gói và chủ đề. Trước đây: liệt kê các chủ đề của một gói.

### Hướng dẫn trải bài (Draw guide)

Ba mục hướng dẫn Tarot, bản đồ sao và Kinh Dịch vẫn giữ trên website (Q-C11). Website chỉ hiển thị hướng dẫn: không có bộ chọn số, hiệu ứng bốc bài hay kiểm tra số (Q-A07). Reader tự làm việc với Querent về số đã bốc và thông tin ngày sinh (Q-C09, Q-C10).

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| method | enum `tarot` \| `astrology` \| `i_ching` | ✓ | | XN | Mỗi phương pháp một bản hướng dẫn |
| title | chuỗi | ✓ | ✓ | GĐ | |
| author | chuỗi | | | XN | Mèo (Kinh Dịch), UP (bản đồ sao) (XN, Q-M05, 30/11/2026). Brief ghi "Hiền Minh" cho Kinh Dịch; Hiền Minh là Mèo, khách xác nhận lại ở vòng 2; không đưa tên này lên website (Q-C02) |
| option_reader_draws | rich text | ✓ | ✓ | XN | Option 1 |
| option_self_draw | rich text | | ✓ | XN | Option 2 (Q-C10). Với Tarot gồm quy tắc chọn số BR-03 đến BR-05, kể cả số lá theo từng chủ đề (chủ đề không còn trường số lá, Q-A16), chỉ để hiển thị |
| body | rich text | | ✓ | GĐ | |
| infographics | danh sách → Media | | | XN | Dùng chung thiết kế với fanpage. Ai thiết kế, khi nào xong: Q-M05 (còn mở) |

### Thông điệp vũ trụ (Blessing)

Thông điệp chỉ có chữ (XN, Q-A08, 30/11/2026). Ba Reader viết nhiều bộ thông điệp; số lượng chưa nói (XN, Q-M07, 30/11/2026). Chủ dự án nhập và sửa danh sách trên trang quản trị như nội dung chung (Q-A21). Mỗi ngày Querent vào trang nhận một thông điệp, không đổi mỗi lần mở trang (XN, Q-A08). Trong một ngày mọi người xem thấy cùng một thông điệp hay mỗi người bốc riêng: GĐ (Q-A22), mặc định mỗi người xem bốc ngẫu nhiên một thông điệp và giữ nguyên tới hết ngày trên trình duyệt đó.

| Trường | Kiểu | Bắt buộc | i18n | Loại | Ghi chú |
|---|---|---|---|---|---|
| id | tự sinh | ✓ | | KT | |
| text | text | ✓ | ✓ | XN | Thông điệp dạng blessing, chỉ có chữ (Q-A08). Người viết: 3 Reader (Q-M07) |
| image | → Media | | | ĐX · Bỏ (Q-A08, 30/11/2026) | Thông điệp chỉ có chữ. Trước đây: ảnh minh hoạ |
| is_active | boolean | ✓ | | GĐ | |

### Cài đặt chung (một bản ghi duy nhất)

Chủ dự án sửa phần link (`booking_form_url`, `fanpage_url`, `messenger_url`, `contact_email`) trên trang quản trị; chỉ chủ dự án sửa được (F-AD10, theo quyết định của người bảo trì kỹ thuật, 30/11/2026). Phần nội dung (tagline, mission...) chủ dự án sửa như nội dung chung. `site_name` là cấu hình kỹ thuật, người bảo trì sửa. Cách lưu: [database-design.md](../architecture/database-design.md) mục 5.14 và 5.18.

| Trường | i18n | Loại | Ghi chú |
|---|---|---|---|
| site_name | | XN | The Masters Tarot. Logo dạng chữ: tên này viết bằng font nhóm làm website đề xuất, không có logo đồ hoạ (Q-M15, 30/11/2026) |
| tagline | ✓ | XN | "Bạn đang ở đúng nơi…" |
| mission | ✓ | XN | §IV.2.1 |
| philosophy | ✓ | XN | §IV.2.2 |
| reading_principles | ✓ | XN | "Nguyên tắc trải bài", chưa có nội dung (Q-M06). Đặt ở Trang chủ (F-H06; XN, Q-C03, 30/11/2026) |
| process_steps | ✓ | XN | Danh sách 5 bước, nguyên văn. Ngoại lệ duy nhất là bước 1: khách sửa ở vòng 2 (30/11/2026) thành "Chọn gói trải nghiệm, reader và điền form đăng ký." (bỏ "trên website"). website-spec.md giữ nguyên câu cũ |
| reader_choice_guidance | ✓ | XN | Đoạn chọn Reader bằng trực giác, nguyên văn |
| payment_summary | ✓ | GĐ | Tóm tắt cách thanh toán, chỉ để hiển thị. Thanh toán khách tự làm (CON-13). Website đăng quy định huỷ và hoàn tiền (XN, Q-M08, 30/11/2026): huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài. Đặt quy định này trong trường này là GĐ |
| scope_disclaimer | ✓ | XN | "Không xem về tình cảm". Website ghi rõ ranh giới: xem về gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò (XN, Q-A01, 30/11/2026). Quan hệ vợ chồng: khách chưa nói rõ. Tuyên bố không phải tư vấn chuyên môn trên website (F-G13): ĐX · Bỏ (Q-M09), khách đưa vào Google Form |
| contact_email | | XN | Email chung |
| fanpage_url, messenger_url | | XN | Một fanpage, một link m.me (XN, Q-A03, 30/11/2026). Chỉ có nút mở Messenger của fanpage, không có chatbot trên website (Q-A02) |
| booking_form_url | | XN (Q-M22, 30/11/2026) | Bắt buộc. Link Google Form chung; Querent tự chọn Reader trong form. Mọi nút "Đặt lịch" (thẻ Reader, trang gói) mở link này; link chỉ lưu ở đây (Q-M22). Nút ở trang Quy trình và Trang chủ dẫn tới danh sách Reader ở trang Về chúng tôi (Q-M22). Người sửa: chủ dự án, trên trang quản trị (F-AD10). VAL-23 |
| form_entry_ids (reader, gói, chủ đề) | | GĐ · Bỏ (Q-M22, 30/11/2026) | Form chung không điền sẵn Reader, gói hay chủ đề (Q-M22), nên không cần entry ID. F-B02 (điền sẵn) bỏ theo. Trước đây: chỉ cần nếu điền sẵn (F-B02, INT-03) |
| share_image | | ĐX | Ảnh Open Graph (F-G10) |

### Media

| Trường | Loại | Ghi chú |
|---|---|---|
| file | XN | Ảnh hoặc audio |
| type | GĐ | `image`, `audio` |
| alt_text (i18n) | ĐX | Mô tả ảnh cho trình đọc màn hình (NFR-04). Chưa làm khi khách chưa duyệt (F-AD14) |
| size_bytes | KT | Để kiểm tra dung lượng (VAL-16) |

## 4. Dữ liệu vận hành (Google Form + Sheet): Khách tự làm (Q-M04)

Khách có Google Form riêng. Website chỉ dẫn link tới form, không nhúng form và không lưu đăng ký (CON-13). Các trường trên form không thuộc phạm vi xây dựng; khách quyết định form có những trường nào. Mục này giữ để tham khảo và giữ mã.

### Đăng ký: mỗi phản hồi form = một dòng

| Trường | Nguồn | Bắt buộc | Loại | Quy tắc / ghi chú |
|---|---|---|---|---|
| booking_no | Apps Script | ✓ | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website. Trước đây: `TMT-<yyyy>-<seq>`, dùng trong tiêu đề email và nội dung chuyển khoản (F-B07) |
| submitted_at | Thời gian của form | ✓ | KT · Khách tự làm (Q-M04) | Google Form tự ghi |
| querent_name | Form | ✓ | XN · Khách tự làm (Q-M04) | VAL-01 |
| querent_email | Form ("người trả lời tự nhập") | ✓ | XN · Khách tự làm (Q-M04) | Không cần đăng nhập Google (TR-06). VAL-02 |
| backup_contact | Form | | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website. Số điện thoại hoặc Zalo. VAL-11 |
| reader_code | Form (Querent tự chọn trong form chung, không điền sẵn: Q-M22) | ✓ | XN · Khách tự làm (Q-M04) | Lựa chọn Reader trên form của khách; website không lưu mã Reader (Q-M22). Quyết định tiêu đề email và label Gmail. VAL-03 |
| package | Form (không điền sẵn: Q-M22) | ✓ | GĐ · Khách tự làm (Q-M04) | Phải khớp tên gói trong CMS (TR-02). VAL-04 |
| topic | Form | ✓ | XN · Khách tự làm (Q-M04) | Chỉ các chủ đề được phép (BR-01). VAL-05 |
| questions | Form (đoạn văn) | ✓ | XN · Khách tự làm (Q-M04) | Tối đa `max_questions` (BR-02). VAL-06 |
| draw_mode | Form | ✓ với Tarot | GĐ · Khách tự làm (Q-M04) | `reader_draws` \| `self_draw`. Hai option là XN; ghi lại trên form là GĐ. VAL-07 |
| card_numbers | Form (checkbox 0–77) | nếu `self_draw` | GĐ · Khách tự làm (Q-M04, Q-C09) | Quy tắc XN (BR-03 đến BR-05). Reader tự làm việc với Querent về số đã bốc (Q-C09, Q-A07); có thu số trên form hay không do khách quyết định. Website không nhận và không kiểm tra số. VAL-08 |
| birth_date / birth_time / birth_place | Form | gói bản đồ sao | GĐ · Khách tự làm (Q-M04, Q-C10) | Reader tự làm việc với Querent về thông tin ngày sinh (Q-C10). VAL-09 |
| consent | Form | ✓ | XN (Q-M09, 30/11/2026) · Khách tự làm | Đồng ý xử lý dữ liệu. Khách đưa sự đồng ý và quyền riêng tư vào Google Form (Q-M09). VAL-10 |
| status | Sheet, nhập tay | | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website. `submitted`, `clarifying`, `awaiting_payment`, `paid`, `in_progress`, `delivered`, `follow_up`, `closed`, `cancelled` (sơ đồ ở [user-flows.md](user-flows.md) UF-07) |
| amount_vnd / paid_at / payment_confirmed_by | Sheet, UP nhập | | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website. Thực thể Thanh toán |
| delivered_at / deliverable_links | Sheet, Reader nhập | | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website. Thực thể Kết quả |
| notes | Sheet | | ĐX · Bỏ (Q-M04) | Ngoài phạm vi website |

Brief chỉ nêu ba trường cho form: "tên, email và chủ đề/câu hỏi" (Dành cho Reader), cộng với Reader vì tên Reader phải có trong tiêu đề email (§III.8). Các trường khác là GĐ hoặc ĐX như trên. Từ v0.3, form, tiêu đề email và label Gmail do khách tự làm (Q-M04, Q-A04, Q-C08).

## 5. Quy tắc validation

### Form đăng ký: Khách tự làm (Q-M04)

Website không kiểm tra dữ liệu đăng ký và không kiểm tra số tự bốc bài. Các quy tắc dưới đây giữ để khách tham khảo khi tự dựng form.

| ID | Trường | Quy tắc | Loại | Nguồn |
|---|---|---|---|---|
| VAL-01 | querent_name | Bắt buộc, không được chỉ có khoảng trắng | XN (bắt buộc) · Khách tự làm (Q-M04) | Dành cho Reader |
| VAL-02 | querent_email | Bắt buộc (XN). Đúng định dạng email, dùng kiểm tra "Email" có sẵn của Google Form (GĐ) | XN · định dạng GĐ · Khách tự làm (Q-M04) | Dành cho Reader |
| VAL-03 | reader_code | Bắt buộc, là một trong các Reader nhận trải bài (CON-14) | XN · Khách tự làm (Q-M04) | §III.8 |
| VAL-04 | package | Bắt buộc, là một trong các gói đang mở | GĐ · Khách tự làm (Q-M04) | Cách thức đăng ký bước 1 |
| VAL-05 | topic | Bắt buộc, là một chủ đề trong danh sách được phép. Không có lựa chọn tình cảm | XN · Khách tự làm (Q-M04) | §II, §IV.4.1 |
| VAL-06 | questions | Bắt buộc. Tarot basic tối đa 3 câu (XN). Google Form không đếm được số câu trong ô văn bản, nên Reader kiểm tra khi làm rõ qua email (GĐ) | XN · cách kiểm tra GĐ · Khách tự làm (Q-M04) | §II.1.1 |
| VAL-07 | draw_mode | Bắt buộc với gói Tarot, là `reader_draws` hoặc `self_draw` | GĐ · Khách tự làm (Q-M04) | §IV.4.3.2 |
| VAL-08 | card_numbers | Chỉ có và bắt buộc khi `self_draw`. Mỗi số là số nguyên trong 0–77; đúng N số theo chủ đề (BR-04; chủ đề không còn trường số lá, Q-A16); không có số trùng. Website không kiểm tra số: quy tắc chỉ hiển thị trong hướng dẫn trải bài. Reader tự làm việc với Querent về số đã bốc (Q-A07, Q-C09) | XN (quy tắc) · Khách tự làm (Q-A07, Q-C09) | §IV.4.3.2 |
| VAL-09 | birth_date / birth_time / birth_place | Bắt buộc với gói bản đồ sao. Ngày theo dd/mm/yyyy, không ở tương lai. Giờ theo HH:mm, cho phép "không rõ" | GĐ · Khách tự làm (Q-M04, Q-C10) | Q-M04, Q-C10 |
| VAL-10 | consent | Phải tick mới gửi được | Có phần đồng ý trong form: XN (Q-M09, 30/11/2026) · bắt buộc tick: ĐX · Khách tự làm | Q-M09 |
| VAL-11 | backup_contact | Không bắt buộc. Nếu có thì là số điện thoại Việt Nam hoặc tài khoản Zalo | ĐX · Bỏ (Q-M04) | Q-M04 |

### Nội dung trong admin

| ID | Đối tượng | Quy tắc | Loại | Nguồn |
|---|---|---|---|---|
| VAL-12 | reader.code | Website không cần mã Reader: một form chung, Querent tự chọn Reader trong form (Q-M22). Trước đây: nếu dùng thì chỉ gồm A–Z và 0–9, không dấu, không trùng, không đổi sau khi ra mắt | GĐ · Bỏ (Q-M22, 30/11/2026) | BR-06 (khách tự làm), Q-M22 |
| VAL-13 | Reader đang hiển thị | Phải có đủ: display_name, lineage, thumbnail, short_bio, full_bio, intro_audio, ít nhất một ảnh bộ bài. Mọi Reader hiển thị đều nhận trải bài (Q-C01). Reader không có link đặt lịch riêng; nút "Đặt lịch" dùng `booking_form_url` trong cài đặt chung (VAL-23, Q-M22) | XN | BR-13 |
| VAL-14 | package.price_vnd | Số nguyên dương, đơn vị VND. Để trống = "Liên hệ" | GĐ | §III.7 |
| VAL-15 | Danh sách chủ đề | Không bao giờ có chủ đề tình cảm. CLAUDE.md yêu cầu có test cho quy tắc này. Áp cả cho từng dòng "Sở trường" của Reader (hiện như chủ đề Reader nhận xem); danh sách cụm bị chặn gồm thêm "tình duyên", "yêu đương", "romantic" (api-specification.md mục 6.5) (nguồn: phán quyết của controller khi review toàn nhánh (08/12/2026), thực thi chặt hơn quy tắc XN; người bảo trì kỹ thuật đã duyệt 09/12/2026) | XN | BR-01 |
| VAL-16 | Media | Ảnh JPG, PNG hoặc WebP; audio MP3 hoặc M4A (GĐ). M4A thêm ở v0.5 vì ghi âm trên điện thoại thường ra M4A (kiến trúc TD-13). Giới hạn dung lượng theo NFR-13 (ĐX, Q-M24) | GĐ · dung lượng ĐX | §III.4 |
| VAL-17 | Thông điệp vũ trụ | Luôn có ít nhất một thông điệp đang bật, để F-U01 luôn hiện được thông điệp. Mỗi ngày Querent nhận một thông điệp (XN, Q-A08, 30/11/2026); chung cho mọi người hay riêng mỗi thiết bị: GĐ (Q-A22). CLAUDE.md yêu cầu có test: luôn trả về một thông điệp hợp lệ từ danh sách, và trong cùng một ngày trả về cùng một thông điệp (Q-A22) | GĐ · mỗi ngày một thông điệp XN (Q-A08) | BR-15, Q-A08 |
| VAL-18 | topic.tarot_card_count | Trường đã bỏ: chủ đề chỉ là nội dung, số lá nằm trong nội dung hướng dẫn Tarot (Q-A16). Trước đây: nếu có thì là số nguyên từ 1 đến 78, chỉ để hiển thị trong hướng dẫn | GĐ · Bỏ (Q-A16, 30/11/2026) | BR-03 |
| VAL-19 | Trường i18n | Tiếng Việt bắt buộc. Tiếng Anh không bắt buộc cho đến Giai đoạn 2 | GĐ | §III.3 |
| VAL-20 | Offering | Mỗi cặp Reader–gói chỉ có một bản ghi | GĐ | — |
| VAL-21 | package.turnaround_days | min ≤ max | GĐ | §IV.4.3 |
| VAL-22 | package.max_questions | Nếu có thì là số nguyên dương | GĐ | §II.1.1 |
| VAL-23 | Các trường URL | video_url, fanpage_url, messenger_url là URL `https://` hợp lệ. `booking_form_url` bắt buộc và là URL `https://` hợp lệ; mọi nút "Đặt lịch" (thẻ Reader, trang gói) mở link này (Q-M22). CLAUDE.md yêu cầu có test: nút Đặt lịch trên thẻ Reader và trang gói mở đúng link Google Form chung lấy từ cấu hình; nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader | GĐ · `booking_form_url` bắt buộc XN (Q-M22, 30/11/2026) | Q-M22 |
| VAL-24 | reader.booking_url | Trường đã bỏ: không còn link đặt lịch theo từng Reader; link form chung nằm ở `booking_form_url` (VAL-23, Q-M22). Trước đây: link đặt lịch của Reader bắt buộc với Reader đang hiển thị, là URL `https://` hợp lệ, có test nút "Đặt lịch" của mỗi Reader dẫn đúng link của Reader đó. Test này thay bằng test link form chung ở VAL-23 | GĐ · Bỏ (Q-M22, 30/11/2026) | Q-M22 |

## 6. Các enum

| Enum | Giá trị | Loại |
|---|---|---|
| reader.role | `reader`, `mentor` | GĐ · Bỏ (Q-C01, 30/11/2026) |
| reader.status | `active`, `paused` | ĐX |
| tool.type | `tarot_deck`, `oracle_deck`, `i_ching`, `astrology`, `other` | GĐ |
| package.method / draw_guide.method | Gói: `tarot`, `astrology`, `mixed`, `other`. Hướng dẫn: `tarot`, `astrology`, `i_ching`. `i_ching` chỉ dùng cho hướng dẫn vì Kinh Dịch không phải gói riêng (XN, Q-C11). `healing` bỏ cùng nhóm 4 (Q-M03, 30/11/2026) | GĐ |
| package.deliverables | `audio`, `pdf`, `spread_photo`, `summary`, `meditation` | XN (Q-C05) |
| booking.draw_mode | `reader_draws`, `self_draw` | XN (Option 1, Option 2) · Khách tự làm (Q-M04) |
| booking.status | xem mục 4 | ĐX · Bỏ (Q-M04) |

Nhóm dịch vụ là bản ghi trong CMS (Category), không phải enum. Còn 3 nhóm: nhóm 4 "Chữa lành" bỏ (Q-M03, 30/11/2026).

## 7. Dữ liệu khởi tạo từ brief

### Reader

| id | Mã (Bỏ, Q-M22) | Tên | Vai trò | Dòng chảy | Công cụ |
|---|---|---|---|---|---|
| meo | — | Mèo | reader | Trung Hoa, Đạo Trương Quả Lão | Tarot Kinh Dịch, bộ "Budda" (cách viết theo brief; cần xác nhận tên bộ bài) |
| lan-uyen | — | Lan Uyên | reader | Hy Lạp, nữ thần Athena | Tarot, chiêm tinh / bản đồ sao |
| jane | — | Jane | reader | Ai Cập, nữ thần Isis ("Mẹ Isis") | Tarot Rider, Isis Oracle |
| minh-thu | — | Minh Thư | mentor ("X-Factor"). Bỏ (Q-C01, 30/11/2026): không xuất hiện trên website | — | — |

Chỉ Mèo, Lan Uyên và Jane được giới thiệu trên website và nhận trải bài (XN, Q-C01, 30/11/2026). Danh sách này mở rộng được: thêm Reader không cần sửa code (CON-14). Reader không cần mã (Q-M22, 30/11/2026); website không dùng các mã dự kiến trước đây (MEO, LANUYEN, JANE); khách có thể dùng chúng làm giá trị lựa chọn Reader trong form (gợi ý ở [user-flows.md](user-flows.md) mục 5). Reader không có link đặt lịch riêng: nút "Đặt lịch" trên thẻ Reader và trang gói dùng link Google Form chung ở `booking_form_url` trong cài đặt chung, giá trị link do khách cung cấp (Q-M22).

Hiền Minh trong brief là Mèo (XN, Q-C02, 30/11/2026; khách xác nhận lại ở vòng 2). Mèo viết hướng dẫn Kinh Dịch (XN, Q-M05, 30/11/2026). Câu "Isis và Hiền Minh có thể phù hợp với nhóm Leaders, công sở" nghĩa là Jane và Mèo. Không đưa tên Hiền Minh lên website.

### Nhóm dịch vụ và gói

| Nhóm (§II) | Gói | Giá | Số câu hỏi tối đa | Kết quả nhận được |
|---|---|---|---|---|
| 1. Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai | Tarot basic | 99.000đ | 3 | File ghi âm MP3, ảnh trải bài (Q-C05) |
| | Bản đồ sao cơ bản | ? | ? | ? |
| | Tarot chuyên sâu | ? | ? | ? |
| 2. Gọi tên vòng lặp tâm thức & hỗ trợ tháo gỡ bẻ khoá vòng lặp | ? | ? | ? | ? |
| 3. Giải mã sứ mệnh và bài học linh hồn | ? | ? | ? | ? |
| 4. Chữa lành: bỏ (Q-M03, 30/11/2026) | — | — | — | — |

`?` = chưa xác định; khách sẽ gửi file mô tả các gói (Q-M01, Q-M02, Q-C05). Giá có khác theo Reader không: chưa trả lời, mặc định đồng giá (GĐ, Q-M01). Kinh Dịch không phải gói riêng mà là công cụ Mèo dùng trong các gói Tarot (XN, Q-C11, 30/11/2026).

### Reader nhận gói (Offering)

XN (Q-M03, 30/11/2026).

| Gói | Mèo | Lan Uyên | Jane |
|---|---|---|---|
| Tarot basic | ✓ | ✓ | ✓ |
| Bản đồ sao cơ bản | | ✓ | |
| Tarot chuyên sâu | ✓ | ✓ | ✓ |
| Nhóm 2: Gọi tên vòng lặp tâm thức | ✓ | ✓ | ✓ |
| Nhóm 3: Giải mã sứ mệnh và bài học linh hồn | ✓ | ✓ | ✓ |
| Nhóm 4: Chữa lành (bỏ, Q-M03) | — | — | — |

Bản đồ sao cơ bản chỉ Lan Uyên nhận.

### Chủ đề

| id | Tên | Số lá khi tự bốc Tarot (nội dung hướng dẫn, Q-A16) | Loại |
|---|---|---|---|
| self-development | Phát triển bản thân | 7 | XN |
| work | Công việc | 4 (theo "Công việc – tài chính") | XN (số lá) · tách riêng GĐ |
| finance | Tài chính | 4 (theo "Công việc – tài chính") | XN (số lá) · tách riêng GĐ |
| relationships | Các mối quan hệ | 5 | XN |
| business | Kinh doanh | ? (Q-C04, P2) | XN (chủ đề) |
| family | Gia đình | ? (Q-C04, P2) | XN (chủ đề) |

Tình cảm cố ý không được đưa vào làm chủ đề (BR-01). Các chủ đề dùng cho mọi gói (XN, Q-A16, 30/11/2026). Brief kết thúc danh sách bằng "…"; khách trả lời chủ đề chỉ là nội dung, không cần chốt danh sách (XN, Q-A16, 30/11/2026). Sáu chủ đề trên là nội dung ban đầu, sửa như nội dung chung (Q-A21). Số lá không còn là trường của chủ đề mà viết trong nội dung hướng dẫn Tarot; website chỉ hiển thị, không kiểm tra số (Q-A07). Số lá của kinh doanh và gia đình chờ file mô tả gói (Q-C04).

### Hướng dẫn trải bài

| Phương pháp | Tác giả | Tình trạng |
|---|---|---|
| Tarot | theo brief | Đã có quy tắc (BR-03 đến BR-05). Website chỉ hiển thị, không kiểm tra số (Q-A07) |
| Bản đồ sao | UP (XN, Q-M05, 30/11/2026) | Chưa viết. Khi nào xong, ai thiết kế infographic: Q-M05 (còn mở) |
| Kinh Dịch | Mèo (brief ghi Hiền Minh, Q-C02; XN, Q-M05, 30/11/2026) | Chưa viết. Khi nào xong, ai thiết kế infographic: Q-M05 (còn mở). Vẫn giữ trên website (Q-C11) |

## 8. Quyền riêng tư và lưu trữ (XN · Khách tự làm, Q-M09)

Website không thu dữ liệu cá nhân: không có form, không có tài khoản Querent (GĐ, A-02), chỉ dẫn link tới Google Form của khách (CON-13). Sự đồng ý, quyền riêng tư và tuyên bố miễn trừ trách nhiệm do khách đưa vào Google Form (XN, Q-M09, 30/11/2026).

Brief không nói về quyền riêng tư. Các biện pháp dưới đây là đề xuất (ĐX) để khách tham khảo khi tự vận hành form, Sheet và hộp thư; không thuộc phạm vi xây dựng (Q-M09, TR-12).

- Đăng ký chứa tên, email, có thể có ngày sinh, và câu hỏi riêng tư về gia đình, công việc và tài chính. Coi toàn bộ là dữ liệu nhạy cảm.
- Chỉ chia sẻ sheet phản hồi cho các Reader, UP và chủ tài khoản. Cấp quyền theo từng người, không dùng link chia sẻ công khai.
- Thống nhất thời hạn lưu trữ, ví dụ xoá hoặc ẩn danh các dòng và kết quả trên Drive sau N tháng kể từ khi đóng đăng ký.
- Nếu khách dùng tên hoặc mã Reader trong tiêu đề email (thiết lập trong form của khách; website không lưu mã Reader, Q-M22), giữ cố định tên hoặc mã đó. Bộ lọc Gmail phụ thuộc vào nó. `booking_no` đã bỏ (Q-M04).
