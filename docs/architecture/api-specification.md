# Đặc tả API và định tuyến

**Trạng thái:** v1.0 · đã duyệt 30/11/2026 (người bảo trì kỹ thuật) · cập nhật 02/12/2026 theo thiết kế giao diện duyệt nội bộ ([docs/design/](../design/))
**Liên quan:** [system-architecture.md](system-architecture.md) (luồng, bảo mật) · [database-design.md](database-design.md) (bảng, ràng buộc) · [technical-decisions.md](technical-decisions.md)

## 1. Tổng quan

Ứng dụng có ba loại địa chỉ, cùng chạy trên một Worker và một tên miền:

| Loại | Tiền tố | Người dùng | Xác thực | Mục |
|---|---|---|---|---|
| Trang HTML công khai | `/`, `/ve-chung-toi`, `/dich-vu`... | Khách truy cập, Querent | Không | 4 |
| API công khai | `/api/blessing/today`, `/api/health` | Script trên trang, công cụ giám sát | Không | 5 |
| Trang quản trị và API quản trị | `/admin*`, `/api/admin/*` | Reader, chủ dự án | Cloudflare Access + kiểm tra trong Worker | 2, 6 |

Trang công khai **không** gọi API để lấy nội dung: trang Astro đọc D1 ngay lúc render phía server (system-architecture.md mục 6). Vì vậy không có API đọc công khai cho Reader, gói hay chủ đề. API quản trị chủ yếu gồm các thao tác ghi: trang quản trị tải dữ liệu ban đầu phía server, chỉ gọi API khi lưu, xoá, upload, hoặc khi chọn media.

Không có API cho đăng ký, thanh toán hay kết quả: các việc này nằm ngoài website (CON-13).

## 2. Xác thực và phân quyền

### 2.1. Xác thực

1. Cloudflare Access chặn mọi request tới `/admin*` và `/api/admin/*` ở edge. Request chưa có phiên bị chuyển tới trang đăng nhập OTP (với trang) hoặc nhận lỗi từ Access (với API).
2. Request hợp lệ tới Worker kèm header `Cf-Access-Jwt-Assertion`. Middleware của Worker xác minh JWT này ở **mọi** request admin:
   - chữ ký RS256 theo JWKS tại `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs` (cache JWKS trong bộ nhớ của isolate);
   - `aud` bằng `ACCESS_AUD`, `iss` bằng `https://<team>.cloudflareaccess.com`, `exp` chưa qua.
3. Lấy claim `email`, tìm trong `admin_users` (không phân biệt hoa thường) với `is_active = 1`.

| Kết quả | Trang `/admin*` | API `/api/admin/*` |
|---|---|---|
| Thiếu JWT hoặc JWT không hợp lệ | 401, trang báo lỗi kèm link đăng nhập lại | 401 `UNAUTHENTICATED` |
| JWT hợp lệ, email không có hoặc đã tắt trong `admin_users` | 403, trang "Tài khoản chưa được cấp quyền, liên hệ người bảo trì" | 403 `FORBIDDEN` |
| Hợp lệ | Render trang; `Astro.locals.user` chứa người dùng | Xử lý request |

Môi trường local: nếu đang chạy dev và có `DEV_ADMIN_EMAIL`, middleware dùng email đó thay cho JWT. Bản build production không đọc biến này.

Đăng xuất: link tới `/cdn-cgi/access/logout`, do Access cung cấp.

### 2.2. Phân quyền

Theo Q-A21: **không chặn quyền theo Reader**. Mọi người dùng quản trị đang hoạt động, vai trò `owner` hay `reader`, gọi được mọi API quản trị, trừ cài đặt chung (bên dưới). Việc Reader chỉ sửa hồ sơ của mình và chủ dự án sửa phần chung là thoả thuận, không phải kiểm tra kỹ thuật. Reader thấy lối tắt "Hồ sơ của tôi" (TD-12).

**Ngoại lệ duy nhất:** `PUT /api/admin/site-settings` chỉ dành cho vai trò `owner`; người dùng `reader` nhận 403 `FORBIDDEN`, và trang `/admin/settings` không hiện với họ. Lý do: một link sai ở đây làm hỏng mọi nút "Đặt lịch", và Reader không cần sửa phần này (TD-17).

Phân quyền gói trong một hàm duy nhất `can(user, action, resource)`. Hiện hàm trả `true` cho mọi người dùng đang hoạt động, trừ việc sửa cài đặt chung chỉ dành cho `owner`. Nếu khách duyệt **F-AD13 (ĐX)**, chỉ sửa hàm này: người dùng `reader` chỉ được `PUT /api/admin/readers/{reader_id của mình}`, upload và xem media, `GET /api/admin/me`.

## 3. Quy ước chung

### 3.1. Định dạng

| Mục | Quy ước |
|---|---|
| Mã hoá | UTF-8 |
| Body request ghi | `application/json`; riêng upload media dùng `multipart/form-data`. Loại khác → 415 `UNSUPPORTED_MEDIA_TYPE` |
| Body response | `application/json; charset=utf-8`; xoá thành công trả 204 không có body |
| Tên trường | snake_case, giống tên cột trong D1 |
| Định danh | Slug (`meo`, `tarot-basic`) cho thực thể nội dung; số nguyên cho `blessings`; UUID cho `media` |
| Thời gian | Chuỗi ISO 8601 UTC, vd. `2026-11-30T08:15:00.000Z` |
| Trường đa ngôn ngữ | Object `{"vi": "...", "en": "..."}`; `vi` bắt buộc, `en` tuỳ chọn (VAL-19). Kiểu danh sách: `{"vi": ["...", "..."]}` |
| Boolean | `true`/`false` trong JSON (D1 lưu 0/1) |
| Giá trị trống | `null`, không dùng chuỗi rỗng |
| Kích thước body JSON | ≤ 256 KB, vượt thì 413 `PAYLOAD_TOO_LARGE` |

### 3.2. Phương thức

| Phương thức | Dùng cho | Thành công |
|---|---|---|
| `GET` | Đọc | 200 |
| `POST` | Tạo | 201 + bản ghi đầy đủ |
| `PUT` | Thay toàn bộ bản ghi (cả danh sách con, vd. `tool_ids`) | 200 + bản ghi đầy đủ |
| `DELETE` | Xoá | 204 |

Không dùng `PATCH`: form quản trị luôn gửi đủ bản ghi, nên `PUT` đơn giản hơn. Response của `POST` và `PUT` trả bản ghi đầy đủ, gồm `updated_at` mới, để island cập nhật form mà không phải tải lại.

### 3.3. Kiểm tra đụng độ

Mọi `PUT` bắt buộc có `expected_updated_at`, là giá trị `updated_at` lúc mở form. Nếu bản ghi trong D1 đã có `updated_at` khác, API trả 409 `STALE_WRITE` và không ghi. Trang quản trị báo nội dung vừa được lưu ở nơi khác (một người khác, hoặc chính người dùng ở tab khác), giữ phần người dùng đã sửa trong ô chỉ đọc để sao chép, và khoá nút Lưu cho tới khi người dùng bấm "Tải lại bản mới nhất" (theo quyết định của người bảo trì kỹ thuật (02/12/2026), DS-137; system-architecture.md mục 5.3).

### 3.4. Lỗi

Mọi lỗi trả cùng một dạng:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Dữ liệu chưa hợp lệ.",
    "fields": [
      { "path": "short_bio.vi", "code": "required", "message": "Không được để trống." },
      { "path": "deck_photo_ids", "code": "min_items", "message": "Cần ít nhất 1 mục." }
    ]
  }
}
```

`fields[].message` là câu chung theo `code` trong `src/i18n/errors.vi.json` (vd. `min_items` → "Cần ít nhất {min} mục."), không riêng cho từng trường: trang quản trị hiện câu này ngay dưới ô có nhãn của trường, và danh sách "còn thiếu" (DS-136) dùng nhãn riêng của từng mục.

Riêng lỗi 409 `IN_USE` có thêm trường tuỳ chọn `usages` (D-17), thay cho `fields`:

```json
{
  "error": {
    "code": "IN_USE",
    "message": "Không xoá được vì đang được dùng.",
    "usages": [
      { "entity_type": "reader", "entity_id": "meo", "label": "Mèo" }
    ]
  }
}
```

- `code` là mã máy đọc (mục 7). `message` là câu tiếng Việt, lấy từ `src/i18n/errors.vi.json`, không viết cứng trong code. File này giữ thông báo lỗi API và mẫu thông báo theo trường, cũng phục vụ `/api/blessing/today` công khai; mỗi file i18n một mối quan tâm (D-15, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).
- `fields` chỉ có ở lỗi kiểm tra dữ liệu. `path` trỏ tới trường theo dạng chấm.
- `usages` chỉ có ở 409 `IN_USE` (D-17, theo quyết định của người bảo trì kỹ thuật (02/12/2026)): mảng `Usage = { entity_type: 'reader' | 'package' | 'tool' | 'draw_guide', entity_id, label }`, khai báo một lần trong `src/shared/api-types.ts` và dùng chung cho `used_in` của mục 6.9. `fields` vẫn chỉ dành cho lỗi dữ liệu.
- Lỗi 500 không bao giờ lộ stack hay câu SQL; chi tiết chỉ nằm trong log, tìm theo `request_id`. Mọi response có header `X-Request-Id`.

### 3.5. Phân trang

Danh sách có thể dài nhận `?page=` (từ 1, tối đa 10.000) và `?page_size=` (mặc định 30, tối đa 100), trả về:

```json
{ "items": [], "page": 1, "page_size": 30, "total": 0 }
```

### 3.6. Chống giả mạo request

Mọi `POST`, `PUT`, `DELETE` tới `/api/admin/*` phải có header `Origin` trùng với tên miền của site; sai thì 403 `ORIGIN_MISMATCH`. Kiểm tra này bổ sung cho `security.checkOrigin` của Astro. API không trả header CORS nên trang ở tên miền khác không gọi được.

Giới hạn đã chấp nhận (review toàn nhánh 08/12/2026, phán quyết của controller): `security.checkOrigin` của Astro chạy **trước** middleware của ứng dụng. Request ghi không có `Content-Type` hoặc có `Content-Type` dạng form (`application/x-www-form-urlencoded`, `multipart/form-data`, `text/plain`), mà `Sec-Fetch-Site` khác `same-origin`/`none` (kể cả `same-site`, vd. request từ tên miền con `media.<tên miền>`), hoặc khi không có `Sec-Fetch-Site` thì `Origin` khác tên miền của site, bị Astro trả 403 dạng chữ thường ("Cross-site … form submissions are forbidden"). Response này không phải JSON lỗi ở mục 3.4, không có `X-Request-Id`, header bảo mật hay `Cache-Control: no-store`, và không có dòng log request. Trường hợp hay gặp: tải file (`multipart/form-data`) và `DELETE` không có body từ origin khác. Request bị từ chối nên không lộ dữ liệu và không ghi gì; body là chữ cố định. Request JSON (`application/json`) đi qua Astro và nhận 403 `ORIGIN_MISMATCH` dạng JSON như trên. Không tắt `checkOrigin` vì system-architecture.md mục 9.1 dùng nó làm lớp chặn thứ nhất.

### 3.7. Header cache

| Loại | `Cache-Control` | Khác |
|---|---|---|
| HTML công khai, status 200 | `public, max-age=0, s-maxage=86400` | `Cache-Tag: site-html` (TD-15) |
| HTML công khai, status 404 (gồm `/dich-vu/<gói đang tắt hoặc không có>`) | `public, max-age=0, s-maxage=60` | `Cache-Tag: site-html`; cache ngắn để link mới tạo hiện ra nhanh |
| HTML công khai, status khác (vd. 500) | `no-store` | |
| `/api/blessing/today` | `private, max-age=<số giây tới 0 giờ giờ Việt Nam>` khi có thông điệp; `no-store` khi `blessing: null` hoặc lỗi | Route tự đặt, middleware không ghi đè |
| `/api/health`, `/admin*`, `/api/admin/*` | `no-store` | |
| Static assets (tên file có hash) | `public, max-age=31536000, immutable` | Static Assets tự đặt |
| Media trên `media.<tên-miền>` | `public, max-age=31536000, immutable` | Đặt khi ghi object vào R2 |

### 3.8. Giới hạn độ dài

Giới hạn kỹ thuật đề xuất (GĐ), nhằm tránh nội dung quá dài làm vỡ giao diện (TR-10). Đặt thành hằng số trong `src/shared/`, chỉnh được.

| Trường | Tối đa |
|---|---|
| `display_name` | 80 ký tự (khớp `CHECK` của D1 và bản mẫu; D-03, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `name`, `figure`, `title` | 120 ký tự |
| `short_bio`, `summary`, `follow_up_scope` | 600 ký tự (`follow_up_scope` theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| Mỗi phần tử của `specialties`, `suited_audience` | 120 ký tự; tối đa 20 phần tử |
| Trường Markdown | 20.000 ký tự |
| Thông điệp vũ trụ | 1.000 ký tự |
| Số phần tử của `deck_photo_ids`, `photo_ids`, `infographic_ids` | 20 |
| Link của cài đặt chung (`booking_form_url`, `fanpage_url`, `messenger_url`) | 2.048 ký tự |
| `contact_email` | 254 ký tự |

## 4. Trang HTML công khai

Đường dẫn theo [feature-list.md](../requirements/feature-list.md) mục 1. Tiếng Anh (Giai đoạn 2) có tiền tố `/en/` và bản đồ đường dẫn riêng (system-architecture.md mục 7.2).

| Đường dẫn | Trang | Dữ liệu chính | Tính năng | Trả 404 khi |
|---|---|---|---|---|
| `/` | Trang chủ | tagline, mission, reading_principles, process_steps, reader_choice_guidance, energy_connection, result_delivery, payment_summary, scope_disclaimer; Reader đang bật ở dạng rút gọn (thumbnail, tên, dòng chảy, công cụ, audio giới thiệu; DS-121); nhóm và gói đang bật, kèm Reader nhận gói; chủ đề; hướng dẫn có nội dung (bản gọn); khối thông điệp | F-H01 đến F-H06 | — |
| `/ve-chung-toi` | Về chúng tôi | mission, philosophy; Reader đang bật, đủ dòng chảy, công cụ, ảnh bộ bài (ảnh công cụ và ảnh riêng), audio giới thiệu, audio hướng dẫn kết nối. Danh sách có anchor `#reader`; mỗi thẻ có anchor `#reader-<id>` | F-A01 đến F-A06, F-P04 | — |
| `/dich-vu` | Danh mục gói | Nhóm, gói đang bật, chủ đề, scope_disclaimer, result_delivery, payment_summary | F-S01, F-G11, F-P03, F-P05 | — |
| `/dich-vu/{id}` | Trang gói | Gói; các Reader nhận gói (offering đang bật, Reader đang bật), mỗi Reader kèm dòng chảy, sở trường, công cụ, đối tượng phù hợp, audio giới thiệu, audio hướng dẫn kết nối; chủ đề, scope_disclaimer, energy_connection | F-S02, F-S03, F-P04, F-G11 | Gói không tồn tại hoặc `is_active = 0` |
| `/quy-trinh` | Quy trình | process_steps, reader_choice_guidance, result_delivery, energy_connection, payment_summary. Bước kết nối năng lượng dẫn tới danh sách Reader, nơi có audio hướng dẫn của từng người; link tới trang hướng dẫn | F-P01 đến F-P05 | — |
| `/huong-dan-trai-bai` | Hướng dẫn trải bài | Hướng dẫn có nội dung; mỗi phương pháp một khối `<details>`, anchor `#tarot`, `#ban-do-sao`, `#kinh-dich` | F-D01 đến F-D04, F-D06 | — |
| `/thong-diep-vu-tru` | Thông điệp vũ trụ | Khối thông điệp (mục 5.1). Danh sách trống thì vẫn hiện lá thông điệp trống kèm lời nhắn, không ẩn khối (EX-13) | F-U01 | — |
| `/robots.txt` | Tệp tĩnh | | | |

Quy tắc hiển thị chung:
- Chỉ hiện bản ghi có `is_active = 1`. Nội dung chung có giá trị `NULL` thì ẩn phần đó. Ngoại lệ: `scope_disclaimer` `NULL` thì hiện câu ranh giới mặc định trong `src/i18n/*.json`, vì ranh giới tình cảm không bao giờ được ẩn (F-G11, Q-A01; theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Hai khoá khác cũng có câu mặc định trong i18n: `tagline` NULL thì Trang chủ hiện câu mở đầu mặc định (GĐ, CMP-25); `energy_connection` NULL thì Trang chủ và Quy trình ẩn phần đó, trang gói hiện câu dự phòng (PG-19, bảng "Khi khoá trống").
- `result_delivery` và `payment_summary` hiện ở Trang chủ, `/dich-vu` và `/quy-trinh` từ cùng một khoá, nên quy định huỷ và hoàn tiền chỉ sửa một chỗ (Q-M08; theo quyết định của người bảo trì kỹ thuật (02/12/2026)).
- Nút "Đặt lịch" trên thẻ Reader và trang gói có `href` = `site_settings.booking_form_url`. Nút ở Trang chủ và Quy trình mang nhãn "Chọn Reader và đặt lịch" (DS-122) và có `href` = `/ve-chung-toi#reader` (system-architecture.md mục 5.6, Q-M22).
- Gói không có Reader nào đang nhận: hiện "Sắp ra mắt", không có nút (EX-10). Gói `price_vnd = null`: hiện "Liên hệ" kèm link Messenger (EX-11).
- Chủ đề được lọc lại bằng `isRomanceTopic` trước khi hiển thị (VAL-15).
- Audio hướng dẫn kết nối (F-P04, BR-14) hiện cạnh audio giới thiệu, ở phần chi tiết của thẻ Reader và ở khối Reader trên trang gói, với nhãn riêng ("Nghe hướng dẫn kết nối"). Reader chưa có file này thì không hiện. Hai trường trỏ cùng một file (Q-A14) thì chỉ hiện một trình phát, nhãn "Nghe giới thiệu và hướng dẫn kết nối" (DS-128).
- Ảnh bộ bài trong phần chi tiết của Reader gồm ảnh các công cụ Reader dùng, rồi tới ảnh riêng của Reader (database-design.md mục 5.4).

## 5. API công khai

### 5.1. `GET /api/blessing/today`

Trả thông điệp vũ trụ của hôm nay cho trình duyệt đang gọi (F-U01, BR-15, Q-A08, Q-A22).

| Tham số query | Bắt buộc | Mô tả |
|---|---|---|
| `seed` | không | Chuỗi ngẫu nhiên trình duyệt tạo một lần rồi lưu trong localStorage; dạng UUID, ≤ 64 ký tự. Bị bỏ qua khi `BLESSING_MODE = global` |
| `locale` | không | `vi` (mặc định) hoặc `en`. Thiếu bản `en` thì trả `vi` |

Xử lý: lấy "ngày hôm nay" theo `Asia/Ho_Chi_Minh` dạng `YYYY-MM-DD`; lấy danh sách id thông điệp đang bật, xếp tăng dần; gọi `pickBlessing(ids, date, seed)`; đọc nội dung của id được chọn.

**200**

```json
{ "date": "2026-11-30", "blessing": { "id": 12, "text": "Hôm nay, hãy tin vào dòng chảy của chính mình." } }
```

Không có thông điệp nào đang bật thì `"blessing": null`, kèm `Cache-Control: no-store` để thông điệp vừa bật hiện ngay (mục 3.7). Trang chủ ẩn khối thông điệp; trang `/thong-diep-vu-tru` vẫn hiện lá thông điệp trống kèm lời nhắn (EX-13, DS-133; theo quyết định của người bảo trì kỹ thuật (02/12/2026)).

**400** `VALIDATION_FAILED` nếu `seed` sai dạng.

### 5.2. `GET /api/health`

Dùng cho smoke test sau deploy và giám sát uptime (tuỳ chọn). Chạy `SELECT 1` trên D1.

| Kết quả | Response |
|---|---|
| D1 trả lời | 200 `{"status": "ok"}` |
| D1 lỗi | 503 `{"status": "degraded"}` |

Không trả thông tin phiên bản hay cấu hình.

## 6. API quản trị

Mọi endpoint ở mục này yêu cầu xác thực (mục 2), kiểm tra `Origin` với request ghi (mục 3.6), trả `Cache-Control: no-store`, và ghi `audit_log` cho mọi thao tác ghi thành công. Mọi thao tác ghi thành công đều xoá cache HTML công khai (TD-15).

### 6.1. Tổng hợp endpoint

| Phương thức | Đường dẫn | Việc | Tính năng |
|---|---|---|---|
| GET | `/api/admin/me` | Người dùng hiện tại | F-AD01 |
| POST | `/api/admin/readers` | Tạo Reader | F-AD02, CON-14 |
| PUT | `/api/admin/readers/{id}` | Sửa Reader (cả công cụ, ảnh bộ bài) | F-AD02 |
| DELETE | `/api/admin/readers/{id}` | Xoá Reader (chỉ khi đang tắt) | CON-14 |
| POST | `/api/admin/packages` | Tạo gói | F-AD03 |
| PUT | `/api/admin/packages/{id}` | Sửa gói (cả Reader nhận gói) | F-AD03 |
| DELETE | `/api/admin/packages/{id}` | Xoá gói (chỉ khi đang tắt) | F-AD03 |
| POST, PUT, DELETE | `/api/admin/lineages`, `/api/admin/lineages/{id}` | Dòng chảy | F-AD02 |
| POST, PUT, DELETE | `/api/admin/tools`, `/api/admin/tools/{id}` | Công cụ (cả ảnh) | F-AD02 |
| POST, PUT, DELETE | `/api/admin/categories`, `/api/admin/categories/{id}` | Nhóm dịch vụ | F-AD03 |
| POST, PUT, DELETE | `/api/admin/topics`, `/api/admin/topics/{id}` | Chủ đề | F-AD05, VAL-15 |
| PUT | `/api/admin/sort-order/{collection}` | Sắp lại thứ tự | F-AD02, F-AD03, F-AD05 |
| PUT | `/api/admin/draw-guides/{method}` | Sửa hướng dẫn trải bài | F-AD06 |
| PUT | `/api/admin/site-content/{key}` | Sửa một mục nội dung chung | F-AD05 |
| PUT | `/api/admin/site-settings` | Sửa cài đặt chung (chỉ `owner`) | F-AD10, VAL-23 |
| POST | `/api/admin/blessings` | Thêm thông điệp | F-AD07 |
| PUT | `/api/admin/blessings/{id}` | Sửa, bật/tắt thông điệp | F-AD07, VAL-17 |
| DELETE | `/api/admin/blessings/{id}` | Xoá thông điệp | F-AD07, VAL-17 |
| POST | `/api/admin/media` | Upload ảnh hoặc audio | F-AD02, VAL-16 |
| GET | `/api/admin/media` | Danh sách media (cho bộ chọn media) | F-AD02 |
| DELETE | `/api/admin/media/{id}` | Xoá media không còn dùng | F-AD02 |

Không có API cho `admin_users`: người bảo trì quản lý bằng script (database-design.md mục 5.16). Trang nhật ký `/admin/history` đọc `audit_log` phía server, không qua API.

### 6.2. `GET /api/admin/me`

**200**

```json
{ "email": "meo@example.com", "display_name": "Mèo", "role": "reader", "reader_id": "meo" }
```

### 6.3. Reader

**Dạng trả về** (dùng cho `POST` và `PUT`):

```json
{
  "id": "meo",
  "display_name": "Mèo",
  "lineage_id": "chinese",
  "short_bio": { "vi": "…" },
  "full_bio": { "vi": "…" },
  "specialties": { "vi": ["Công việc", "Phát triển bản thân"] },
  "suited_audience": { "vi": ["Leader, dân công sở"] },
  "tool_ids": ["tarot-kinh-dich", "buddha"],
  "thumbnail": { "id": "3f6c…", "url": "https://media.example.com/images/3f6c….webp", "kind": "image", "width": 1200, "height": 1200 },
  "intro_audio": { "id": "91aa…", "url": "https://media.example.com/audio/91aa….mp3", "kind": "audio" },
  "connection_audio": null,
  "deck_photos": [ { "id": "c0de…", "url": "…", "kind": "image", "width": 1200, "height": 800 } ],
  "is_active": true,
  "sort_order": 0,
  "created_at": "2026-11-30T08:00:00.000Z",
  "updated_at": "2026-11-30T08:15:00.000Z"
}
```

**Body gửi lên**

| Trường | `POST` | `PUT` | Quy tắc |
|---|---|---|---|
| `id` | bắt buộc | không gửi (lấy từ URL) | slug 2–64 ký tự `a-z`, `0-9`, `-`. Trùng → 409 `ID_TAKEN`. Trang quản trị gợi ý slug từ tên, bỏ dấu. Slug `new` được giữ chỗ vì trùng route `/admin/readers/new`: schema từ chối `id = 'new'` (400 `invalid_format`) và `suggestSlug` không trả `new` (D-20, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `display_name` | bắt buộc | bắt buộc | 1–80 ký tự (D-03, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| `lineage_id` | bắt buộc | bắt buộc | Phải tồn tại |
| `short_bio`, `full_bio` | tuỳ chọn | tuỳ chọn | `LocText`; `full_bio` là Markdown |
| `specialties`, `suited_audience` | tuỳ chọn | tuỳ chọn | `LocList`. Phần tử nào của `specialties` (vi hoặc en) là chủ đề tình cảm theo `isRomanceTopic` (mục 6.5) → 400 `romance_topic` tại `specialties.vi.<i>` hoặc `specialties.en.<i>`; trang công khai cũng bỏ các phần tử đó khi hiển thị (VAL-15; nguồn: phán quyết của controller khi review toàn nhánh (08/12/2026), thực thi chặt hơn quy tắc XN; người bảo trì kỹ thuật đã duyệt 09/12/2026) |
| `tool_ids` | tuỳ chọn, mặc định `[]` | bắt buộc | Mỗi id phải tồn tại, không trùng |
| `thumbnail_id` | tuỳ chọn | tuỳ chọn | Media loại `image` |
| `intro_audio_id`, `connection_audio_id` | tuỳ chọn | tuỳ chọn | Media loại `audio`; hai trường được trỏ cùng một media (Q-A14) |
| `deck_photo_ids` | tuỳ chọn, mặc định `[]` | bắt buộc | Media loại `image`, không trùng, thứ tự là thứ tự hiển thị |
| `is_active` | tuỳ chọn, mặc định `false` | bắt buộc | Muốn `true` thì phải đủ theo VAL-13: `short_bio`, `full_bio`, `specialties`, `thumbnail_id`, `intro_audio_id`, ≥ 1 `tool_ids`, ≥ 1 ảnh bộ bài (ảnh của các công cụ trong `tool_ids` cộng `deck_photo_ids`). Thiếu thì 400, `fields` liệt kê từng trường thiếu |
| `expected_updated_at` | không gửi | bắt buộc | Mục 3.3 |

Reader mới được thêm vào cuối danh sách (`sort_order` lớn nhất + 1). Thứ tự đổi qua `sort-order` (mục 6.7).

**`DELETE /api/admin/readers/{id}`**: 409 `ACTIVE_CANNOT_DELETE` nếu Reader đang bật. Xoá Reader thì xoá theo các dòng `reader_tools`, `reader_deck_photos`, `offerings`; `admin_users.reader_id` về `null`. Media không bị xoá. Dòng `audit_log` của lần xoá ghi thêm `package_offerings` (các offering bị xoá theo). Hồ sơ bị sửa giữa lúc server đọc và lúc xoá → 409 `STALE_WRITE`, không xoá (ảnh chụp trong nhật ký luôn là bản bị xoá).

### 6.4. Gói

**Body gửi lên** (`POST` / `PUT`; dạng trả về gồm các trường này cộng `created_at`, `updated_at`, và `offerings` kèm `display_name` của Reader):

| Trường | Quy tắc | Mã yêu cầu |
|---|---|---|
| `id` | Như Reader (kể cả việc từ chối slug `new` vì trùng `/admin/packages/new`, D-20, theo quyết định của người bảo trì kỹ thuật (02/12/2026)); chỉ gửi khi `POST`; là đường dẫn `/dich-vu/<id>` | Q-C07 |
| `category_id` | Bắt buộc, phải tồn tại | |
| `name` | Bắt buộc, `LocText` | |
| `summary`, `description` | Tuỳ chọn; `description` là Markdown | |
| `method` | Bắt buộc: `tarot`, `astrology`, `mixed`, `other` | Q-C11 |
| `price_vnd` | Số nguyên > 0 hoặc `null` ("Liên hệ") | VAL-14, EX-11 |
| `max_questions` | Số nguyên > 0 hoặc `null` | VAL-22 |
| `deliverables` | Mảng giá trị trong `audio`, `pdf`, `spread_photo`, `summary`, `meditation`, không trùng | Q-C05 |
| `turnaround_days_min`, `turnaround_days_max` | Số nguyên ≥ 1, min ≤ max; mặc định 3 và 5 | VAL-21, Q-A09 |
| `follow_up_scope` | Tuỳ chọn, `LocText`, ≤ 600 ký tự (mục 3.8) | Q-M14 |
| `offerings` | Mảng `{ "reader_id": "meo", "is_active": true }`; mỗi `reader_id` tồn tại, không trùng | VAL-20, Q-M03 |
| `is_active` | Muốn `true` thì phải có `summary`, `description` và ≥ 1 `deliverables` | data-model.md |
| `expected_updated_at` | Bắt buộc với `PUT` | |

**`DELETE`**: 409 `ACTIVE_CANNOT_DELETE` nếu gói đang bật; xoá theo các offering của gói. Gói bị sửa giữa lúc server đọc và lúc xoá → 409 `STALE_WRITE`, không xoá.

### 6.5. Dòng chảy, công cụ, nhóm dịch vụ, chủ đề

| Tài nguyên | Trường | Ràng buộc khi xoá |
|---|---|---|
| `lineages` | `id` (POST), `name`, `figure` | 409 `IN_USE` nếu còn Reader; body lỗi có `usages` liệt kê các Reader đó |
| `tools` | `id` (POST), `name`, `type` (`tarot_deck`, `oracle_deck`, `i_ching`, `astrology`, `other`), `photo_ids` | 409 `IN_USE` nếu còn Reader dùng; body lỗi có `usages` |
| `categories` | `id` (POST), `name` | 409 `IN_USE` nếu còn gói; body lỗi có `usages` |
| `topics` | `id` (POST), `name` | Xoá tự do |

Body lỗi 409 `IN_USE` của các dòng trên có trường `usages` theo mục 3.4 (D-17, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).

`PUT` của cả bốn loại bắt buộc có `expected_updated_at`.

Sửa `photo_ids` của một công cụ mà làm một Reader đang bật không còn ảnh bộ bài nào (Reader đó dùng công cụ này và không có ảnh riêng) thì trả 400 `VALIDATION_FAILED`, `fields: [{ "path": "photo_ids", "code": "min_items" }]`, kèm tên Reader bị ảnh hưởng trong `message` (VAL-13).

**Chủ đề tình cảm** (VAL-15, BR-01): nếu `name.vi` hoặc `name.en` là chủ đề tình cảm theo `isRomanceTopic`, API trả 400 `VALIDATION_FAILED`, `fields: [{ "path": "name.vi", "code": "romance_topic" }]`. `isRomanceTopic` chuẩn hoá chuỗi (bỏ ký tự định dạng `\p{Cf}` như zero-width space, coi dấu câu và ký hiệu như `-`, `_`, `/` là khoảng trắng, chữ thường, bỏ dấu, `đ` → `d`), rồi kiểm tra các cụm: `tinh cam`, `tinh yeu`, `nguoi yeu`, `hen ho`, `tinh duyen`, `yeu duong`, `love`, `romance`, `romantic`, `dating`. Ba cụm `tinh duyen`, `yeu duong`, `romantic` và cách chuẩn hoá ký tự định dạng, dấu câu được thêm theo nguồn: phán quyết của controller khi review toàn nhánh (08/12/2026), thực thi chặt hơn quy tắc XN; người bảo trì kỹ thuật đã duyệt 09/12/2026. Danh sách cụm nằm trong `src/shared/` và có test. Cùng quy tắc áp cho "Sở trường" (`specialties`) của Reader (mục 6.3).

### 6.6. Hướng dẫn trải bài và nội dung chung

**`PUT /api/admin/draw-guides/{method}`**, `method` ∈ `tarot`, `astrology`, `i_ching`. Method khác trả 404.

*Ghi chú ánh xạ slug quản trị:* route trang quản trị dùng slug `tarot`, `ban-do-sao`, `kinh-dich` (`/admin/guides/[method]`), ánh xạ sang `method` của API là `tarot`, `astrology`, `i_ching`. Route trang quản trị nằm ở system-architecture.md mục 4.4, không thêm vào mục 4 của tài liệu này (D-04, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).

| Trường | Quy tắc |
|---|---|
| `title` | Bắt buộc, `LocText` |
| `author` | Tuỳ chọn, chuỗi ≤ 120 ký tự. Ghi "Mèo" cho Kinh Dịch, không ghi "Hiền Minh" (Q-C02); đây là quy ước nội dung, API không kiểm tra |
| `option_reader_draws`, `option_self_draw`, `body` | Tuỳ chọn, Markdown. `option_reader_draws = null` thì trang công khai ẩn mục này |
| `infographic_ids` | Mảng media loại `image` |
| `expected_updated_at` | Bắt buộc |

**`PUT /api/admin/site-content/{key}`**, `key` theo database-design.md mục 5.14. Key khác trả 404.

| Trường | Quy tắc |
|---|---|
| `value` | `LocMarkdown` hoặc `null` (ẩn phần đó trên web; riêng `scope_disclaimer` thì web hiện câu mặc định, mục 4) |
| `expected_updated_at` | Bắt buộc |

**`PUT /api/admin/site-settings`**: chỉ vai trò `owner` (mục 2.2). Sửa dòng duy nhất của `site_settings` (database-design.md mục 5.18). Trả 200 kèm bản ghi đầy đủ.

| Trường | Quy tắc | Mã yêu cầu |
|---|---|---|
| `booking_form_url` | Bắt buộc, URL `https://` hợp lệ | VAL-23, Q-M22 |
| `fanpage_url` | URL `https://` hoặc `null` (ẩn link) | VAL-23 |
| `messenger_url` | URL `https://` hoặc `null` (ẩn nút) | VAL-23, Q-A03 |
| `contact_email` | Email hợp lệ hoặc `null` | |
| `expected_updated_at` | Bắt buộc | |

Cả bốn trường link và email đều phải gửi (gửi `null` để ẩn); thiếu trường thì 400 `required`, không lặng lẽ xoá link. "URL `https://` hợp lệ" nghĩa là: bắt đầu bằng `https://` chữ thường, không khoảng trắng, không ký tự điều khiển hay ký tự ẩn (vd. ký tự rộng 0), parse được và không có tên đăng nhập, mật khẩu (`https://user:pass@...`); sai thì 400 `invalid_format`. Độ dài tối đa ở mục 3.8. Người dùng `reader` nhận 403 trước khi body được kiểm tra.

Lưu thành công thì xoá cache HTML như mọi thao tác ghi, nên mọi nút "Đặt lịch" dùng link mới ngay (EX-20). Gợi ý cho giao diện: cạnh ô link form có link "Mở thử" để chủ dự án kiểm tra ngay sau khi lưu.

### 6.7. `PUT /api/admin/sort-order/{collection}`

`collection` ∈ `readers`, `packages`, `categories`, `lineages`, `tools`, `topics`.

```json
{ "ids": ["lan-uyen", "meo", "jane"] }
```

`ids` phải chứa **đúng và đủ** mọi id hiện có của collection; thiếu hoặc thừa trả 400 `VALIDATION_FAILED`, các lỗi gom trong một lần trả: id không có trong collection → `ids.{i}` `not_found`; thiếu id của collection → `ids` `min_items` (câu "Danh sách thứ tự còn thiếu mục. Hãy tải lại trang rồi sắp lại."); id trùng → `ids.{i}` `duplicate`. Mảng không có trần số phần tử vì đã phải khớp đúng collection; body bị giới hạn bởi `LIMITS.jsonBodyBytes` (256 KB). Thành công trả 200 `{ "ids": [...] }` theo thứ tự đã lưu. Collection ngoài danh sách trên → 404 `NOT_FOUND`. `sort_order` của mỗi bản ghi đặt bằng vị trí trong mảng, đếm từ 0. Trang quản trị dùng nút lên/xuống, không kéo thả, cho dễ thao tác trên điện thoại. Mỗi id có `sort_order` thật sự đổi ghi một dòng `audit_log` với `action = update`; ảnh chụp của dòng này chỉ có `{ "sort_order": … }`, không phải bản đầy đủ (ngoại lệ của database-design.md mục 5.17). Không id nào đổi chỗ thì không ghi gì và không xoá cache, vẫn trả 200. Việc sắp thứ tự **không đổi `updated_at`** của bản ghi: đây là ngoại lệ của quy tắc "ứng dụng tự cập nhật `updated_at` khi sửa" ở database-design.md mục 2 (dòng Thời gian), để đổi thứ tự không làm hỏng kiểm tra `expected_updated_at` của form đang mở. Cả thao tác là một lệnh `UPDATE` dùng `json_each` trong `batch` D1 (F45). Không cần `expected_updated_at`; thứ tự gửi sau cùng được giữ. Nhật ký của thao tác này là ghi nhận gần đúng (đã chấp nhận, review toàn nhánh 08/12/2026): dòng audit dựng từ lần đọc `sort_order` trước batch, nên `before` có thể cũ nếu có người sắp lại cùng lúc, và id bị xoá giữa lần đọc đó với lúc ghi vẫn có dòng audit dù `UPDATE` không đổi gì. Theo chiều ngược lại, lệnh sửa bản ghi (`PUT`) không ghi đè `sort_order` vì câu `UPDATE` chỉ liệt kê các cột của form, nhưng ảnh chụp `after_json` của lệnh sửa và bản ghi trả về dựng từ lần đọc trước khi ghi: nếu có người sắp lại thứ tự giữa lần đọc đó và lúc ghi thì hai chỗ này mang `sort_order` cũ, còn D1 vẫn giữ thứ tự mới (giới hạn đã chấp nhận, WB5; database-design.md mục 5.17).

### 6.8. Thông điệp vũ trụ

| Endpoint | Body | Quy tắc |
|---|---|---|
| `POST /api/admin/blessings` | `text` (`LocText`, ≤ 1.000 ký tự), `is_active` (mặc định `true`) | Trả 201 kèm `id` |
| `PUT /api/admin/blessings/{id}` | `text`, `is_active`, `expected_updated_at` | Tắt thông điệp đang bật cuối cùng → 409 `LAST_ACTIVE_BLESSING` (VAL-17) |
| `DELETE /api/admin/blessings/{id}` | — | Xoá thông điệp đang bật cuối cùng → 409 `LAST_ACTIVE_BLESSING` |

Trang `/admin/blessings` phân trang phía server (`?filter=all|active|inactive&page=N`, trang cộng dồn N × 30 dòng, `LIMITS.blessingPage`). `page` có trần `LIMITS.blessingMaxPages` = 50, tức tối đa 1.500 thông điệp mới nhất của bộ lọc; số lớn hơn bị kéo về trần để một request không bao giờ đòi D1 trả số dòng không giới hạn (PG-20). Nhập nhiều thông điệp một lúc là việc của giao diện (gọi `POST` nhiều lần), không có API riêng.

### 6.9. Media

**`POST /api/admin/media`**, `multipart/form-data`:

| Trường | Bắt buộc | Mô tả |
|---|---|---|
| `file` | có | Tệp ảnh hoặc audio |
| `kind` | có | `image` hoặc `audio` |
| `width`, `height` | không | Kích thước ảnh, trình duyệt đọc được trước khi gửi |

Kiểm tra:

| Kiểm tra | Lỗi |
|---|---|
| Loại thật theo magic bytes: JPEG `FF D8 FF`; PNG `89 50 4E 47`; WebP `RIFF…WEBP`; MP3 bắt đầu bằng `ID3` hoặc header khung MPEG Layer III (bit layer `01`, chỉ số bitrate từ `0001` tới `1110`; Layer I, II và BOM UTF-16 `FF FE` bị từ chối); M4A có `ftyp` ở byte 4 với brand `M4A `, `isom` hoặc `mp42`. Phải khớp `kind` | 415 `UNSUPPORTED_FILE_TYPE` |
| Dung lượng: theo NFR-13 (ảnh ≤ 300 KB, audio ≤ 10 MB) nếu F-AD08 được duyệt; nếu chưa, chỉ áp trần kỹ thuật 20 MB mỗi file (TD-14) | 413 `FILE_TOO_LARGE` |

**201**: bản ghi media `{ id, url, kind, content_type, size_bytes, width, height, original_filename, uploaded_by, created_at }`.

Ghi R2 với key `images/<uuid>.<ext>` hoặc `audio/<uuid>.<mp3|m4a>`, `Content-Type` đúng loại (`audio/mpeg` hoặc `audio/mp4` với audio), `Cache-Control: public, max-age=31536000, immutable`. Upload xong media chưa gắn vào đâu; người dùng phải lưu form để gắn.

**`GET /api/admin/media?kind=image&page=1&page_size=30`**: danh sách, mới nhất trước, dạng phân trang ở mục 3.5. Mỗi item có thêm hai trường (D-08, theo quyết định của người bảo trì kỹ thuật (02/12/2026)):

| Trường | Mô tả |
|---|---|
| `used_in` | Mảng `Usage` (mục 3.4): các nơi đang dùng file này (thumbnail, audio, ảnh bộ bài, ảnh công cụ, infographic). Tính theo tập cho cả trang bằng một câu lệnh `UNION ALL` không có tham số trong batch đọc, lọc theo các file của trang trong bộ nhớ; không truy vấn từng file (chi tiết: database-design.md mục 7; theo quyết định của người bảo trì kỹ thuật (07/12/2026)) |
| `uploaded_by` | Email người upload (cột `media.uploaded_by`) |

`uploaded_by` cũng có trong response 201 của `POST` (bản ghi media ở trên).

**`DELETE /api/admin/media/{id}`**:
- 409 `IN_USE` nếu media còn được dùng: thumbnail, audio, ảnh bộ bài, ảnh công cụ, infographic. Body lỗi có `usages` liệt kê nơi đang dùng (D-17, theo quyết định của người bảo trì kỹ thuật (02/12/2026)); `fields` không dùng cho lỗi này.
- Nếu không còn dùng: xoá dòng D1 (ghi audit), rồi xoá object R2. Xoá R2 lỗi thì ghi log; object mồ côi không ảnh hưởng website.

## 7. Mã lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `INVALID_JSON` | Body không phải JSON hợp lệ |
| 400 | `VALIDATION_FAILED` | Sai schema hoặc vi phạm quy tắc VAL-; có `fields` |
| 401 | `UNAUTHENTICATED` | Thiếu JWT Access hoặc JWT không hợp lệ |
| 403 | `FORBIDDEN` | Email không có trong `admin_users` hoặc đã tắt; hoặc vai trò không đủ quyền (cài đặt chung) |
| 403 | `ORIGIN_MISMATCH` | Request ghi có `Origin` khác tên miền site |
| 404 | `NOT_FOUND` | Bản ghi, `method` hay `key` không tồn tại |
| 409 | `ID_TAKEN` | Slug đã có |
| 409 | `STALE_WRITE` | `expected_updated_at` không khớp; hoặc bản ghi bị sửa giữa lúc server đọc và lúc xoá (`DELETE` Reader, gói, thông điệp) |
| 409 | `IN_USE` | Xoá bản ghi còn được tham chiếu; body có `usages` (mục 3.4) |
| 409 | `ACTIVE_CANNOT_DELETE` | Xoá Reader hay gói đang bật |
| 409 | `LAST_ACTIVE_BLESSING` | Tắt hoặc xoá thông điệp đang bật cuối cùng |
| 413 | `PAYLOAD_TOO_LARGE` | Body JSON > 256 KB |
| 413 | `FILE_TOO_LARGE` | File vượt giới hạn |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` của request không được hỗ trợ |
| 415 | `UNSUPPORTED_FILE_TYPE` | File upload không phải JPEG, PNG, WebP, MP3 hay M4A |
| 500 | `INTERNAL_ERROR` | Lỗi không lường trước; chi tiết trong log |
| 503 | — | `/api/health` khi D1 không trả lời |

`fields[].code` dùng các mã: `required`, `too_long`, `invalid_format`, `not_found`, `wrong_media_kind`, `duplicate`, `min_items`, `out_of_range`, `romance_topic`.

## 8. Phiên bản API

Không gắn phiên bản (`/v1`). API quản trị chỉ phục vụ trang quản trị trong cùng ứng dụng; hai phía deploy cùng lúc, nên đổi API không làm gãy bên nào. Nếu sau này có bên ngoài dùng API (vd. chatbot, CON-03), lúc đó mới tách API công khai có phiên bản.
