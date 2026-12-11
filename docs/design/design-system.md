# Hệ thống thiết kế

**Dự án:** The Masters Tarot, website giới thiệu dịch vụ trải bài
**Trạng thái:** v1.0 · đã duyệt nội bộ 02/12/2026 · chờ khách góp ý (Q-M15)
**Nguồn:** [website-spec.md](../website-spec.md), bộ yêu cầu v0.5 trong [docs/requirements/](../requirements/), kiến trúc v1.0 trong [docs/architecture/](../architecture/)
**Tài liệu cùng bộ:** [design-summary.md](design-summary.md) (bản tóm tắt cho khách) · [component-library.md](component-library.md) (thành phần, mã `CMP-`) · [page-specifications.md](page-specifications.md) (trang, mã `PG-`) · bản mẫu giao diện: [prototype/home.html](prototype/home.html), khung trang [prototype/_template.html](prototype/_template.html), quản trị [prototype/admin/index.html](prototype/admin/index.html)
**Style dùng chung của bản mẫu:** [prototype/assets/public.css](prototype/assets/public.css), [prototype/assets/admin.css](prototype/assets/admin.css)

## Cách đọc

- Tài liệu này mô tả **quy tắc chung** (màu, chữ, khoảng cách, trạng thái, giọng văn). Từng thành phần nằm ở [component-library.md](component-library.md), từng trang ở [page-specifications.md](page-specifications.md).
- Mỗi quy tắc có mã `DS-` (design system). Hai tài liệu cùng bộ dùng `CMP-` cho thành phần và `PG-` cho trang. Ba tiền tố này mới. Các mã yêu cầu (F-, EX-, Q-, VAL-, BR-, NFR-, CON-...) và mã kiến trúc (TD-, AR-) giữ nguyên nghĩa.
- Nhãn như bộ yêu cầu: **XN** (có trong brief hoặc khách đã chốt), **GĐ** (giả định của nhóm thiết kế, chờ duyệt), **ĐX** (đề xuất ngoài brief, không làm khi chưa được duyệt). Hướng thiết kế "Lá bài giữa ban ngày" đã được người dùng duyệt qua bản mẫu Trang chủ. Ngày 02/12/2026 người bảo trì kỹ thuật duyệt nội bộ bộ tài liệu này cùng các quyết định ở mục 17. Khách chưa xem thiết kế và góp ý màu, font, logo chữ sau (Q-M15), nên quyết định đã duyệt mang nhãn **GĐ · đã duyệt nội bộ 02/12/2026**, chưa phải XN; quyết định không được duyệt giữ mã và mang dấu **Bỏ**.
- Bản mẫu là HTML tĩnh, **không phải code ứng dụng**. Khi bản mẫu và tài liệu khác nhau, bản mẫu là nguồn đúng về giao diện; tài liệu này ghi lại lý do.

## 1. Mục đích và phạm vi

Tài liệu giúp hai nhóm người:

- **Lập trình viên** dựng ứng dụng Astro: biết token nào đưa vào `src/styles/tokens.css`, quy tắc nào component phải tuân theo, phần nào của bản mẫu chỉ để duyệt.
- **Chủ dự án và khách**: xem nhóm thiết kế đã chọn gì, vì sao, và những điểm nào còn chờ quyết.

Phạm vi:

| Trong phạm vi | Ngoài phạm vi |
|---|---|
| Trang công khai: Trang chủ, Về chúng tôi, Gói dịch vụ, trang gói, Cách đăng ký, Hướng dẫn trải bài, Thông điệp vũ trụ, trang lỗi | Google Form, Gmail, thanh toán, gửi kết quả (khách tự làm, CON-13) |
| Trang quản trị `/admin*` (cùng hệ thống, biến thể riêng ở mục 15) | Fanpage và kịch bản Messenger (Đức phụ trách) |
| Token, chữ, icon, chuyển động, trạng thái, khả năng truy cập, giọng văn | Logo đồ hoạ (không làm, Q-M15); chỉ có logo chữ (wordmark) |
| Tiếng Việt trước; cấu trúc sẵn cho tiếng Anh (NFR-06) | Bản tiếng Anh của nội dung (F-AD11, P2) |

## 2. Người dùng và mục đích website

### 2.1. Ai dùng website

| Nhóm | Họ là ai | Họ cần gì từ giao diện | Nguồn |
|---|---|---|---|
| Khách truy cập | Công chúng, chủ yếu dùng điện thoại, mở link chia sẻ từ Zalo hoặc Facebook, thường trong trình duyệt của ứng dụng | Hiểu ngay đây là gì, có hợp với mình không; nhận thông điệp vũ trụ mỗi ngày | [user-roles.md](../requirements/user-roles.md) §1, NFR-03 |
| Querent | Khách truy cập muốn đăng ký trải bài | Chọn gói, chủ đề, Reader; biết giá, cách nhận kết quả, quy định thanh toán; mở Google Form chung | F-A06, F-S03, Q-M22 |
| Reader (Mèo, Lan Uyên, Jane) | Người trải bài, **không rành kỹ thuật**, sửa hồ sơ trên điện thoại | Sửa ảnh, mô tả, audio của mình; biết bấm Lưu là lên web ngay | CON-17, Q-A21, F-AD02 |
| Chủ dự án (vai trò `owner`) | Người sửa phần chung | Sửa gói, giá, nội dung chung, thông điệp vũ trụ, cài đặt chung | F-AD03..F-AD07, F-AD10 |

Không có tài khoản Querent, không có form trên website (CON-13).

### 2.2. Việc chính của Querent

1. Hiểu nhóm là ai và cách nhóm đọc bài (Trang chủ, Về chúng tôi).
2. Xem các gói, giá, chủ đề được hỏi và ranh giới không xem tình cảm (Gói dịch vụ, trang gói, BR-01).
3. Chọn Reader: nghe audio giới thiệu, xem dòng chảy, công cụ, sở trường (Về chúng tôi, trang gói).
4. Bấm "Đặt lịch" để mở Google Form chung (F-A06, F-S03, Q-M22).
5. Đọc cách đăng ký, thời gian nhận kết quả, quy định thanh toán và huỷ (Cách đăng ký, F-P01..F-P05).
6. Nếu tự bốc bài: đọc hướng dẫn (Hướng dẫn trải bài, F-D01..F-D06).
7. Hỏi thêm qua Messenger khi cần (F-G08).

### 2.3. Bối cảnh dùng

- Điện thoại 360–430 px, dùng một tay (NFR-01). Desktop chỉ là bản co giãn, không có thiết kế riêng (Q-A06).
- Trình duyệt trong ứng dụng Zalo, Facebook, Messenger (NFR-03). Các trình duyệt này xử lý "mở tab mới" khác nhau; mọi link ra ngoài vẫn đặt `target="_blank" rel="noopener"` và phải được thử trên cả hai ứng dụng (TR-06).
- Mạng 4G không ổn định: trang công khai gần như không có JavaScript, audio chỉ tải khi bấm (NFR-02, INT-10).

### 2.4. Thế nào là thành công

Querent **tự quyết định được mà không phải nhắn hỏi Reader** (mục tiêu của brief). Hệ quả cho thiết kế:

- Thông tin quyết định (giá, kết quả nhận được, thời gian, Reader nhận gói, ranh giới chủ đề) hiện ngay, không giấu sau thao tác.
- Khi thiếu thông tin (giá chưa có, gói chưa có Reader), giao diện nói rõ và đưa một đường đi tiếp (EX-10, EX-11).
- Reader và chủ dự án sửa nội dung mà không cần hỏi người bảo trì kỹ thuật.

## 3. Định hướng thiết kế "Lá bài giữa ban ngày"

Hình ảnh gốc: cuốn sách nhỏ trắng (Little White Book) đi kèm một bộ bài Tarot. Giấy trắng phẳng, dải tím nhạt, mép mạ vàng. Huyền học được gợi bằng **hình dáng của lá bài**, không bằng hiệu ứng.

### 3.1. Nguyên tắc

| Mã | Nguyên tắc | Cách áp dụng | Nhãn |
|---|---|---|---|
| DS-01 | Giấy trắng phẳng và dải tím nhạt | Nền `--paper`; các phần xen kẽ dùng dải `.band` (`--lilac-50`). Không gradient | GĐ (theo F-G02) |
| DS-02 | Vàng là mép mạ, không phải chữ | Vàng chỉ dùng cho viền lá bài, đường kẻ, khung số của lá bài nhỏ, nền nút chính. **Không bao giờ dùng vàng cho chữ** (mục 4.3) | GĐ |
| DS-03 | Hình dáng đến từ ý nghĩa | Reader là lá bài tỉ lệ 7:12 khung vàng kép (TarotFrame); gói là một dòng trong bảng giá (PackageCard); các bước là sợi chỉ nối lá bài nhỏ mang số; thông điệp vũ trụ là một lá bài (BlessingBlock); số lá cần bốc vẽ thành N lá bài nhỏ | GĐ |
| DS-04 | Chữ đen để đọc | Chữ nội dung luôn `--ink` #000 (CON-15, F-G02). Chữ phụ dùng `--ink-soft` | XN (màu chữ) |
| DS-05 | Mỗi website một khoảnh khắc nổi bật | Chỉ khối mở đầu Trang chủ có hiệu ứng lớn: ba lá bài được chia ra (mục 10). Các trang khác yên tĩnh | GĐ |
| DS-06 | Nội dung thật hoặc chỗ trống trung tính | Không lorem ipsum; nội dung chưa có dùng câu trung tính ("Mô tả gói đang được cập nhật.") và trong bản mẫu gắn `data-ph` | GĐ |
| DS-07 | Mỗi màn hình một việc (quản trị) | Form sửa một bản ghi, danh sách chỉ để chọn; đổi thứ tự là một chế độ riêng | GĐ |

### 3.2. Những gì không dùng và lý do

| Không dùng | Lý do |
|---|---|
| Gradient, glassmorphism | Làm mất cảm giác giấy in; khó giữ tương phản chữ đen |
| Clip-art sao, trăng, tia lấp lánh | Sáo mòn của các trang Tarot; nhóm muốn nghiêm túc, gần gũi |
| Nút tím đậm, chữ vàng | Tím đậm lệch khỏi "tím pastel" của brief; chữ vàng không đủ tương phản (2,40:1) |
| Nhãn IN HOA nhỏ phía trên tiêu đề | Khó đọc với dấu tiếng Việt; trông như mẫu có sẵn |
| Dòng meta dạng "a · b · c" | Dấu chấm giữa không có nghĩa với trình đọc màn hình; dùng câu hoặc `dl` |
| Mũi tên gắn sau chữ link ("Xem thêm →") | Mũi tên là chữ, bị đọc lên; hướng đi đã thể hiện bằng chevron đặt riêng hoặc gạch chân |
| Emoji | Không hợp giọng văn; hiển thị khác nhau giữa các máy |
| Lưới thẻ giống hệt nhau | Mọi mục thành hộp bo tròn như nhau thì mất ý nghĩa; mỗi loại nội dung có hình riêng (DS-03) |
| Lorem ipsum | Duyệt bố cục cần độ dài thật của tiếng Việt |

Đầu trang (`.site-header`) dùng nền trắng 95% kèm làm mờ nhẹ phía sau để chữ cuộn bên dưới không lẫn vào menu. Đây không phải glassmorphism trang trí; nếu chủ dự án thấy không cần, thay bằng nền trắng đặc (DS-08, GĐ).

## 4. Màu sắc

### 4.1. Token màu

Mọi màu đi qua token. Không thêm mã màu thô; cần màu mới thì thêm token.

| Token | Hex | Vai trò | Dùng chung |
|---|---|---|---|
| `--paper` | #FFFFFF | Nền chính, nền lá bài, nền nút viền | Công khai, quản trị |
| `--lilac-50` | #F7F3FC | Dải nền xen kẽ (`.band`), nền vùng nội dung quản trị, hover nhẹ | Công khai, quản trị |
| `--lilac-100` | #EFE8F9 | Nền trình phát audio, khung xương đang tải, nút bị tắt, mục menu đang chọn (quản trị) | Công khai, quản trị |
| `--lilac-200` | #E2D6F4 | Lõi lá bài (nền ảnh), kẻ giữa dòng `.facts`, viền panel quản trị | Công khai, quản trị |
| `--lilac-300` | #C9B6EA | Kẻ giữa dòng gói, viền nút Menu, viền đứt trạng thái trống, rãnh thanh tiến độ audio | Công khai, quản trị |
| `--gold-300` | #E9D7A6 | Đường mạ vàng bên trong (viền thứ hai của lá bài, PageIntro, chân trang) | Công khai |
| `--gold-400` | #D3AE57 | Nền nút vàng khi rê chuột | Công khai, quản trị |
| `--gold-500` | #C9A24B | Nền nút vàng; viền ngoài lá bài; gạch chân link; đường kẻ nhóm gói; sợi chỉ các bước | Công khai, quản trị |
| `--gold-600` | #B88F35 | Nền nút vàng khi nhấn; vòng quay đang tải của audio | Công khai, quản trị |
| `--gold-700` | #8A6A1F | Icon nhỏ, chevron, số trong lá bài nhỏ, marker danh sách, thanh tiến độ audio, nét vẽ ảnh tạm dòng chảy | Công khai, quản trị |
| `--ink` | #000000 | Chữ nội dung, viền focus, nút phát audio, nút viền | Công khai, quản trị |
| `--ink-soft` | #554E61 | Chữ phụ (meta, nhãn `dt`, thời gian audio), nút audio khi lỗi | Công khai, quản trị |

Token riêng của trang quản trị (đặt trong [admin.css](prototype/assets/admin.css), mục 15):

| Token | Giá trị | Vai trò |
|---|---|---|
| `--gold-50` | #FBF6E9 | Nền thông báo cảnh báo (409, gói chưa có Reader), hàng vừa đổi chỗ |
| `--line-strong` | #857C93 | Viền ô nhập (cần ≥ 3:1, WCAG 1.4.11) |
| `--danger-700` / `--danger-50` | #A4262C / #FCEFEF | Lỗi: chữ và viền / nền thông báo |
| `--success-700` / `--success-50` | #1F6B3D / #EEF6F0 | Thành công: chữ, chấm trạng thái / nền thông báo |
| `--overlay` | rgba(20, 10, 40, .45) | Nền mờ sau hộp thoại |

Màu riêng của công cụ duyệt bản mẫu (viền cam `#D9480F` của "Đánh dấu nội dung tạm", bảng "Bản mẫu") không thuộc hệ thống, không mang sang code.

### 4.2. Độ tương phản

Tính theo công thức độ chói tương đối của WCAG 2.x, bằng script trên đúng các mã hex ở trên (không ước lượng). Ngưỡng: chữ thường 4,5:1; chữ lớn (≥ 24 px, hoặc ≥ 18,66 px đậm) và thành phần giao diện không phải chữ 3:1.

**Chữ trên nền**

| Chữ / nền | `--paper` | `--lilac-50` | `--lilac-100` | `--lilac-200` | `--gold-50` |
|---|---|---|---|---|---|
| `--ink` | 21,00 | 19,18 | 17,58 | 15,16 | 19,46 |
| `--ink-soft` | 7,93 | 7,24 | 6,64 | 5,72 | — |
| `--gold-700` | 5,05 | 4,61 | 4,22 | 3,64 | 4,68 |
| `--danger-700` | 7,26 | 6,63 | — | — | — |
| `--success-700` | 6,50 | 5,94 | — | — | — |

Cặp riêng: `--danger-700` trên `--danger-50` 6,48; `--success-700` trên `--success-50` 5,91.

**Chữ trên nền màu đặc**

| Cặp | Tỉ lệ | Dùng ở |
|---|---|---|
| `--ink` trên `--gold-500` | 8,75 | Nút vàng (bình thường) |
| `--ink` trên `--gold-400` | 9,96 | Nút vàng khi rê chuột |
| `--ink` trên `--gold-600` | 7,02 | Nút vàng khi nhấn |
| `--paper` trên `--ink` | 21,00 | Skip link, toast, nút phát audio, `.btn-ink` (quản trị), mục chọn của bộ lọc |
| `--paper` trên `--ink-soft` | 7,93 | Nút audio khi lỗi; `.btn-ink` khi rê chuột |
| `--ink-soft` trên `--lilac-100` | 6,64 | Chữ nút bị tắt |

**Màu không dùng cho chữ, chỉ để trang trí hoặc làm viền**

| Màu trên `--paper` | Tỉ lệ | Hệ quả |
|---|---|---|
| `--gold-500` | 2,40 (trên `--lilac-50`: 2,19) | Không dùng cho chữ, không dùng cho icon mang nghĩa. Viền lá bài là trang trí: lá bài vẫn đọc được khi bỏ viền |
| `--gold-600` | 2,99 | Chỉ cho vòng quay đang tải; trạng thái đang tải còn được nói bằng chữ hoặc `aria-busy` |
| `--gold-400` | 2,11 | Chỉ là nền nút |
| `--gold-300` | 1,43 | Chỉ là đường kẻ trong |
| `--lilac-300` | 1,85 (trên `--lilac-50`: 1,69) | Đường kẻ, viền đứt trạng thái trống, viền nút Menu (nút có chữ "Menu" nên không cần viền để nhận ra). **Không dùng làm viền ô nhập** |
| `--line-strong` | 3,96 (trên `--lilac-50`: 3,62) | Viền ô nhập quản trị, đạt 3:1 |
| `--gold-700` trên `--lilac-300` | 2,73 | Thanh tiến độ audio. Chấp nhận vì thời gian phát hiện bằng chữ ngay dưới (`.audio-time`) |

### 4.3. Quy tắc dùng màu

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-10 | Chữ nội dung luôn `--ink`. Chữ phụ `--ink-soft`. Không có màu chữ thứ ba ở trang công khai | XN (CON-15) |
| DS-11 | **Vàng không bao giờ là màu chữ.** `--gold-700` chỉ cho icon nhỏ, chevron, marker danh sách và số trong lá bài nhỏ (Fraunces 21 px), và chỉ đặt trên `--paper`, `--lilac-50` hoặc `--gold-50` (≥ 4,6:1). Trên `--lilac-100`, `--lilac-200` chỉ dùng cho icon (≥ 3:1). Ngoại lệ duy nhất: số La Mã trang trí trên lá thông điệp (`.bcard-no`, Fraunces 18 px, `aria-hidden`, 5,05:1 trên nền giấy), cùng loại với số trong lá bài nhỏ. Chữ cần đọc (vd. số thứ tự khi đổi thứ tự ở quản trị, `.ent-pos`) dùng `--ink-soft` | GĐ |
| DS-12 | Nền vàng `--gold-500` chỉ dành cho **một loại nút chính**: ở trang công khai là Đặt lịch / Chọn Reader và đặt lịch / Xem cách đăng ký; ở quản trị là nút Lưu. Trang lỗi không có nút vàng | GĐ |
| DS-13 | Trên dải `.band` (`--lilac-50`), khối cần nổi lên (trình phát audio, `.rule-note`, `.empty`, `.boundary`) đổi sang nền `--paper` | GĐ |
| DS-14 | Màu không là kênh duy nhất: trạng thái luôn có chữ hoặc hình đi kèm (vd. "Đang hiện" kèm chấm đặc, "Đang ẩn" kèm chấm rỗng; thao tác Thêm / Sửa / Xoá trong nhật ký có chữ) | GĐ (NFR-04) |
| DS-15 | Xanh và đỏ (success, danger) chỉ có ở trang quản trị. Trang công khai không có lỗi do người xem gây ra, nên không cần đỏ | GĐ |
| DS-16 | Ảnh tạm dòng chảy (`#art-greek`, `#art-egyptian`, `#art-chinese`) trong bản mẫu ghi mã hex thô trong SVG. Khi chuyển sang code, nét vẽ dùng `currentColor` hoặc biến token | GĐ |

## 5. Typography

### 5.1. Font

| Vai trò | Font | Dự phòng | Lý do |
|---|---|---|---|
| Hiển thị (tiêu đề, tên Reader, tên gói, giá ở trang gói, số trong lá bài nhỏ, logo chữ) | **Fraunces** (variable: `wght`, `opsz`, `SOFT`; có nghiêng) | "Iowan Old Style", "Times New Roman", serif | Chữ có chân, dáng sách in cũ, hợp với "cuốn sách nhỏ của bộ bài". Trục `SOFT` làm nét mềm, bớt lạnh. Có tập ký tự Vietnamese |
| Nội dung (đoạn văn, nút, nhãn, form) | **Be Vietnam Pro** | system-ui, -apple-system, "Segoe UI", Roboto, sans-serif | Thiết kế cho tiếng Việt: dấu chồng (ế, ặ, ữ) cân và không chạm dòng trên khi giãn dòng 1,65. Dễ đọc ở 14–16 px trên điện thoại |

Độ đậm đang dùng:

- Be Vietnam Pro: 400, 500, 600, nghiêng 400.
- Fraunces: 340–520 (variable). Tiêu đề lớn 340–380, tên và tiêu đề nhỏ 420–460, logo chữ 520. `SOFT` 50 cho tiêu đề thường, 100 cho câu mở đầu, tiêu đề trang và logo chữ. Nghiêng 340 cho thông điệp vũ trụ và đoạn chọn Reader bằng trực giác.

Cách nạp font:

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-20 | Bản mẫu nạp font từ Google Fonts. **Bản thật tự host** trong Static Assets, chỉ lấy tập ký tự Latin và Vietnamese (`unicode-range`), định dạng woff2, `font-display: swap` (system-architecture §9.2) | XN (kiến trúc) |
| DS-21 | Tiền tải (`preload`) font nội dung Be Vietnam Pro 400 (system-architecture §9.2). Có tiền tải thêm Fraunces thẳng (cho h1) hay không thì quyết khi đo trên bản build. Fraunces nghiêng chỉ nạp khi trang dùng | GĐ · đã duyệt nội bộ 02/12/2026 |
| DS-22 | Thiết kế dùng **hai họ font**: Fraunces cho tiêu đề, Be Vietnam Pro cho nội dung. Kiến trúc đã sửa theo: "một font nội dung và một font tiêu đề", chỉ các độ đậm đang dùng (system-architecture §9.2). Phần nặng thêm mới là số ước tính, chưa đo; nếu file Fraunces variable quá nặng so với NFR-02, thay bằng các bản tĩnh 340, 420, 460 và nghiêng 340 | GĐ · đã duyệt nội bộ 02/12/2026 |

### 5.2. Thang cỡ chữ

Token: `--fs-12` 12, `--fs-14` 14, `--fs-16` 16, `--fs-18` 18, `--fs-21` 21, `--fs-24` 24, `--fs-30` 30, `--fs-36` 36, `--fs-48` 48 (px; khai báo bằng rem).

| Dùng cho | Class bản mẫu | Font / độ đậm | Cỡ | Giãn dòng |
|---|---|---|---|---|
| Câu mở đầu Trang chủ (h1) | `.tagline` | Fraunces 340, SOFT 100 | clamp(28 px … 56 px) | 1,12 |
| Tiêu đề trang con (h1) | `.page-title` | Fraunces 340, SOFT 100 | clamp(36 px … 56 px) | 1,1 |
| Tiêu đề phần (h2) | `.h2` | Fraunces 380 | clamp(30 px … 48 px) | 1,15 |
| h2 trong cột hẹp hoặc hai cột | `.value-title` | Fraunces 400 | 30 | 1,15 |
| Tên Reader (Trang chủ) | `.reader-name` | Fraunces 400 | 30 | 1,15 |
| Tiêu đề nhỏ (h3), tên mục hướng dẫn | `.h3`, `.xp-title` | Fraunces 420 | 24 | 1,2 |
| Mục menu điện thoại | `.nav-item` | Fraunces 400 | 24 | — |
| Tên gói, tiêu đề phụ, h3 trong Markdown | `.pkg-name`, `.sub-title`, `.prose h3` | Fraunces 440 | 21 | 1,25 |
| Thông điệp vũ trụ | `.bcard-text` | Fraunces nghiêng 340 | clamp(21 px … 28 px); thông điệp dài 18 px đứng | 1,42 |
| Đoạn chọn Reader bằng trực giác | `.intuition blockquote` | Fraunces nghiêng 340 | 21 | 1,5 |
| Số trong lá bài nhỏ | `.step-no`, `.mini-card` | Fraunces 450, số lining | 21 | 1 |
| Logo chữ | `.wordmark` | Fraunces 520, SOFT 100 | 19 (chân trang 36) | 1 |
| Câu dẫn, nội dung nhấn | `.lead`, `.page-lead`, `.step-text` | Be Vietnam Pro 400 | 18 | 1,5–1,65 |
| Nội dung | `body` | Be Vietnam Pro 400 | 16 | 1,65 (quản trị 1,6) |
| Nút | `.btn` | Be Vietnam Pro 600 | 16 (`.btn-sm` 14) | 1,2 |
| Chữ phụ, nhãn `dt`, nhãn audio | `.meta`, `.facts dt`, `.audio-label` | Be Vietnam Pro 400–500 | 14 | 1,3–1,65 |
| Dòng chảy dưới tên trên lá bài, thời gian audio | `.tcard-lineage`, `.audio-time` | Be Vietnam Pro 400 | 12 | 1,2–1,35 |

### 5.3. Quy tắc chữ

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-23 | **Viết hoa đầu câu** mọi nơi: tiêu đề, nút, menu, nhãn. Không IN HOA. Câu mở đầu brief viết in hoa ("BẠN ĐANG Ở ĐÚNG NƠI…") được hiển thị viết hoa đầu câu, ngắt ba dòng theo ba vế (F-H01) | GĐ |
| DS-24 | Độ rộng dòng chữ tối đa `--measure` 36rem (khoảng 65–75 ký tự tiếng Việt ở 16 px) cho đoạn văn, câu dẫn, nội dung Markdown | GĐ |
| DS-25 | Tiêu đề dùng `text-wrap: balance`, đoạn văn `text-wrap: pretty` để tránh một chữ mồ côi ở dòng cuối | GĐ |
| DS-26 | Giá, số, thời gian dùng số đều cột (`font-variant-numeric: tabular-nums`) để cột giá thẳng hàng | GĐ |
| DS-27 | Cỡ 56 px trong `clamp()` của `.tagline` và `.page-title` đang là giá trị thô. Khi chuyển sang code, thêm token `--fs-56` | GĐ |
| DS-28 | Chữ nhỏ nhất 12 px, chỉ cho thông tin phụ có bản đầy đủ ở chỗ khác (dòng chảy trên lá bài, thời gian audio). Nội dung cần đọc không dưới 14 px | GĐ |

## 6. Khoảng cách và lưới bố cục

### 6.1. Thang khoảng cách

Lưới 4 px. Mọi khoảng cách dùng token, không dùng số lẻ.

| Token | Giá trị | Dùng điển hình |
|---|---|---|
| `--sp-1` | 4 px | Khoảng giữa nhãn và giá trị sát nhau |
| `--sp-2` | 8 px | Icon và chữ trong nút, khoảng giữa các link chân trang |
| `--sp-3` | 12 px | Khoảng trong dòng `.facts`, giữa các thông báo |
| `--sp-4` | 16 px | Khoảng chuẩn giữa các phần tử trong một khối; lề trong panel trên điện thoại |
| `--sp-5` | 24 px | Giữa các khối nhỏ; lề trong panel |
| `--sp-6` | 32 px | Giữa các nhóm trong một phần |
| `--sp-7` | 48 px | Dưới tiêu đề phần; giữa các Reader |
| `--sp-8` | 64 px | Giữa hai cột lớn; đệm chân trang |
| `--sp-9` | 96 px | Khoảng cột ở màn rộng |

### 6.2. Nhịp và khung

| Token / class | Giá trị | Ý nghĩa |
|---|---|---|
| `--gutter` | clamp(16 px, 5vw, 40 px) | Lề hai bên trang. 16 px ở 360 px (yêu cầu tối thiểu) |
| `--section-y` | clamp(56 px, 10vw, 112 px) | Đệm trên và dưới mỗi phần `.section` |
| `--measure` | 36rem | Độ rộng tối đa của chữ (DS-24) |
| `--header-h` | 56 px | Chiều cao đầu trang dính; dùng cho `scroll-padding-top` để anchor không bị che |
| `.wrap` | tối đa 72rem | Khung nội dung trang công khai |
| `.page` / `.page--wide` (quản trị) | 46rem / 52rem | Khung form và danh sách quản trị |
| `--admin-nav-w` | 264 px | Menu bên trái quản trị từ 1024 px |

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-30 | Mobile là một cột. Lưới nhiều cột chỉ từ 1024 px, dùng tỉ lệ không đều (5fr/7fr, 6fr/5fr, 4fr/8fr, 7fr/4fr) để có cột chính và cột phụ rõ ràng; không chia ba cột bằng nhau cho nội dung chữ dài | GĐ |
| DS-31 | Các phần xen kẽ nền giấy và dải lilac. Khi một phần bị ẩn vì nội dung NULL, nhịp xen kẽ tính lại theo các phần còn hiện | GĐ |
| DS-32 | Ngăn các mục lớn cùng loại (Reader trên Về chúng tôi, Reader trên trang gói) bằng **hai đường mạ vàng** (`--gold-500` ngoài, `--gold-300` trong, cách 3 px), như viền lá bài (`.gilt-list`). Ngăn dòng nhỏ dùng kẻ lilac | GĐ |

## 7. Bo góc

Bo góc theo vật thể, không dùng một giá trị cho mọi thứ.

| Token | Giá trị | Vật thể |
|---|---|---|
| `--r-card` | 14 px | Lá bài: TarotFrame, lá thông điệp vũ trụ |
| `--r-card-inner` | 9 px | Lõi ảnh bên trong lá bài |
| `--r-panel` | 10 px | Khối giấy: ranh giới chủ đề, ghi chú quy tắc, trạng thái trống, toast, skip link; panel, thông báo, hộp thoại quản trị |
| `--r-mini` | 4 px | Lá bài nhỏ mang số, lá bài nhỏ ở tiêu đề mục hướng dẫn |
| `--r-pill` | 999 px | Nút, trình phát audio, nút Menu, nhãn "Sắp ra mắt", thanh lưu nổi (quản trị), bộ lọc |
| `--r-field` (quản trị) | 8 px | Ô nhập, mục menu quản trị |

DS-40 (GĐ): ảnh trong lưới (ảnh bộ bài, infographic) dùng `--r-panel`; ảnh không bao giờ bo tròn hoàn toàn (không có ảnh đại diện hình tròn, vì ảnh Reader luôn đặt trong khung lá bài).

## 8. Đổ bóng

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--shadow-lying` | 0 1px 0 rgba(138,106,31,.18), 0 10px 18px -14px rgba(58,36,104,.45) | Lá bài nằm trên mặt bàn: lá bài Reader ở Trang chủ, lá thông điệp, lá bài nhỏ ở tiêu đề hướng dẫn, ví dụ bốc bài |
| `--shadow-lifted` | 0 2px 4px rgba(58,36,104,.10), 0 26px 40px -22px rgba(58,36,104,.55) | Lá bài được nhấc lên: ba lá ở khối mở đầu, lá thông điệp trên trang riêng |
| `--shadow-chip` | 0 1px 3px rgba(58,36,104,.25) | Huy hiệu tròn "mở ảnh gốc" (`.deck-photo-open`) đặt trên ảnh bộ bài và infographic, để tách khỏi ảnh (giá trị của bản mẫu; ngoại lệ nhỏ của DS-45, thêm khi review toàn nhánh 08/12/2026) |
| `--shadow-bar` (quản trị) | 0 -10px 18px -14px rgba(58,36,104,.40) | Thanh lưu dính đáy |
| `--shadow-dialog` (quản trị) | 0 24px 48px -16px rgba(20,10,40,.45) | Hộp thoại xác nhận |

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-45 | Ở trang công khai **chỉ lá bài có bóng**. Nút, khối chữ, ảnh, chip Reader không có bóng. Bóng ngả tím (58,36,104) để hợp màu nền | GĐ |
| DS-46 | Quản trị không dùng hai bóng lá bài; chỉ bóng của thanh lưu và hộp thoại để tách lớp | GĐ |

## 9. Icon

### 9.1. Quy tắc

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-50 | Icon vẽ trên lưới 24 × 24, nét `stroke-width` 1,6, đầu nét tròn, màu `currentColor`. Icon đặc chỉ cho phát/tạm dừng | GĐ |
| DS-51 | Cỡ hiển thị: 24 px mặc định; 20 px trong nút và hàng link; 18 px trong nút phát audio | GĐ |
| DS-52 | Icon trang trí luôn `aria-hidden="true"`; nghĩa nằm ở chữ đi kèm. Không có nút chỉ có icon ở trang công khai, trừ nút phát audio (có `aria-label` nêu tên Reader) | GĐ |
| DS-53 | Màu icon: `--gold-700` cho icon dẫn hướng và icon minh hoạ nhỏ; `--ink` cho icon trong nút; theo màu trạng thái trong thông báo quản trị | GĐ |
| DS-54 | Bản mẫu chép sprite SVG vào từng file. Bản thật dùng **một sprite chung** trong layout Astro (hoặc component Icon), mỗi trang không lặp lại | GĐ |

### 9.2. Bộ icon trang công khai

| Icon | Nghĩa | Dùng ở |
|---|---|---|
| `i-menu`, `i-close` | Mở, đóng menu điện thoại | Đầu trang |
| `i-play`, `i-pause` | Phát, tạm dừng audio | AudioPlayer |
| `i-chevron-right` | Dòng này dẫn sang trang khác | Dòng gói, hàng link đi tiếp, breadcrumb, menu điện thoại |
| `i-chevron-down` | Mở rộng / thu gọn (xoay 180° khi mở) | "Chi tiết", mục hướng dẫn |
| `i-chat` | Messenger | Nút Messenger, "Liên hệ" của gói chưa có giá |
| `i-mail` | Email liên hệ | Chân trang |
| `i-external` | Mở trang ngoài ở tab mới | Nút Đặt lịch, ảnh bộ bài, infographic, link Messenger trong hàng link |
| `i-page` | Tài liệu, PDF | Chân trang, "Bạn nhận được gì" |
| `i-wave` | File ghi âm | "Bạn nhận được gì" |
| `i-spread` | Ảnh trải bài | "Bạn nhận được gì" |
| `i-boundary` | Ranh giới, điều không làm | Ghi chú không xem tình cảm |
| `i-info` | Ghi chú, lưu ý | Ghi chú quy tắc |

Bộ icon quản trị (41 symbol, thống nhất trên mọi trang trong `admin/`) gồm thêm: `i-chevron-left`, `i-arrow-up`, `i-arrow-down`, `i-user`, `i-tag`, `i-layers`, `i-list`, `i-book`, `i-quote`, `i-image`, `i-music`, `i-settings`, `i-history`, `i-logout`, `i-check`, `i-dot`, `i-alert`, `i-plus`, `i-trash`, `i-upload`, `i-lock`, `i-link`, `i-copy`, `i-refresh`, `i-eye`, `i-home`, `i-pencil`, `i-reorder`. Mỗi mục menu một icon riêng; không hai mục chung một icon.

### 9.3. Hình tượng dòng chảy và ảnh tạm

| Symbol | Hình | Dùng làm |
|---|---|---|
| `#art-greek` | Vòng tròn có tia (bánh xe chiêm tinh), viền hoa văn meander | Ảnh tạm của Reader dòng Hy Lạp (Lan Uyên); biểu tượng mục Bản đồ sao |
| `#art-egyptian` | Ankh và đôi cánh, đĩa mặt trời | Ảnh tạm của Reader dòng Ai Cập (Jane) |
| `#art-chinese` | Các hào của quẻ Kinh Dịch trong vòng tròn | Ảnh tạm của Reader dòng Trung Hoa (Mèo); biểu tượng mục Kinh Dịch |
| `#art-tarot` | Ba lá bài xoè | Biểu tượng mục Tarot |
| `#ph-deck` | Ba lá bài úp xoè | Ảnh tạm của ảnh bộ bài |
| `#art-infographic` | Khung ảnh có chữ | Ảnh tạm của infographic |

DS-55 (GĐ): các symbol `art-*` là **ảnh tạm** cho tới khi Reader gửi ảnh thật (Q-M06). Ảnh thật của Reader đọc từ R2 (`thumbnail_id`), không viết cứng. Riêng `#art-tarot`, `#art-greek`, `#art-chinese` ở tiêu đề mục hướng dẫn là trang trí cố định, giữ lại trong bản thật.

## 10. Chuyển động

| Chuyển động | Thời lượng | Đường cong | Ở đâu |
|---|---|---|---|
| Chia ba lá bài (khoảnh khắc nổi bật duy nhất) | 0,7 s, mỗi lá trễ 110 ms, bắt đầu sau 200 ms | cubic-bezier(.2, .8, .2, 1) | Khối mở đầu Trang chủ |
| Nhấc lá bài khi rê chuột / focus | 0,25 s, nhấc 10 px | cubic-bezier(.2, .8, .2, 1) | Ba lá ở khối mở đầu |
| Menu điện thoại hiện ra | 0,18 s, trượt 8 px + mờ dần | ease-out | Nav sheet (công khai và quản trị) |
| Nội dung "Chi tiết" hiện ra | 0,3 s, mờ dần | ease-out | `details.more` |
| Thông điệp vũ trụ hiện chữ | 0,6 s, mờ dần | ease-out | BlessingBlock |
| Đổi màu nền nút, màu gạch chân link | 0,15 s | ease | Nút, link |
| Chevron dịch 3 px / xoay 180° | 0,2 s | ease | Dòng gói, hàng link, phần mở rộng |
| Toast hiện / ẩn | 0,2 s | ease | Toast (bản mẫu), snackbar (quản trị) |
| Khung xương nhấp nháy | 1,4 s lặp | ease-in-out | Đang tải |
| Vòng quay đang tải | 0,8 s lặp | linear | Audio, nút đang lưu |

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-60 | Chỉ khối mở đầu Trang chủ có hiệu ứng lớn. Không thêm hiệu ứng cuộn, parallax, hay hiệu ứng vào trang ở trang khác | GĐ |
| DS-61 | Mọi animation và mọi chuyển động theo hover (nhấc lá bài ở khối mở đầu) đặt trong `@media (prefers-reduced-motion: no-preference)`. Chuyển tiếp còn lại (chevron dịch hoặc xoay, toast và snackbar trượt, công tắc, đổi màu) bị đưa về tức thì bằng một quy tắc chung `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: .01ms !important } }` ở cả `public.css` và `admin.css`. Khi người dùng bật giảm chuyển động: lá bài hiện ngay ở vị trí cuối và không nhấc khi hover, không cuộn mượt, khung xương không nhấp nháy, nội dung hiện không mờ dần, chevron và toast đổi trạng thái tức thì. Vòng quay đang tải (audio, video, nút lưu) vẫn quay vì nó báo trạng thái | GĐ (NFR-04) |
| DS-62 | Hiệu ứng không được làm trễ nội dung: lá bài vẫn bấm được ngay, chữ có sẵn trong HTML | GĐ |

## 11. Responsive

### 11.1. Điểm ngắt

Thiết kế từ điện thoại lên (`min-width`). Chiều rộng gốc là 360 px; không có cuộn ngang ở 360 px.

| Điểm ngắt | Thay đổi chung |
|---|---|
| < 600 px | Một cột. Nút chính rộng hết cột (`.btn-block`). Nhãn `dt` nằm trên giá trị. Chủ đề hai cột. Lá bài Reader nhỏ (92–104 px) bên trái tên |
| ≥ 600 px | Nút về độ rộng tự nhiên. `dt`/`dd` thành hai cột (nhãn 8–9,5rem). Lá bài Reader thành cột trái (120–136 px). Lưới ảnh 3 cột. Hộp thoại quản trị xếp nút ngang |
| ≥ 768 px | Lá bài lớn hơn (160–168 px). Chân trang ba cột. Quản trị: email người dùng lên thanh trên; thanh lưu thành viên nổi bo tròn |
| ≥ 1024 px | Menu ngang thay nút Menu. Lưới hai cột tỉ lệ không đều (DS-30). Cột phụ dính khi cuộn (chủ đề ở Gói dịch vụ, cột "Trước và sau khi bốc bài"). Quản trị: menu bên trái 264 px |

Ngoại lệ dạng `max-width` chỉ có ở quản trị: dưới 390 px thu nhỏ logo chữ trên thanh trên; dưới 420 px nút lên/xuống/xoá của ListEditor xuống dưới ô.

### 11.2. Vùng chạm

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-70 | Mọi vùng bấm ≥ 44 × 44 px (NFR-04). Nút chính công khai cao 52 px; nút nhỏ 44 px; nút quản trị 48 px; ô nhập 48 px; hàng link đi tiếp ≥ 64 px; tiêu đề mục hướng dẫn 84 px | GĐ |
| DS-71 | Link chữ trong đoạn văn được phép thấp hơn 44 px vì nằm trong dòng chữ (ngoại lệ của WCAG 2.5.8). Link đứng riêng (một mình một dòng, trong hàng link nhảy, cạnh nút, trong khối trống, danh sách "Dùng ở" của thư viện, "Hiện ở" của form quản trị, link ở trang chặn) không được miễn: `display: inline-flex; min-height: 44px` (danh sách lớp ở CMP-05). Công tắc 52 × 32 px đạt vùng chạm nhờ nhãn bấm được cao ≥ 44 px (CMP-66) | GĐ |
| DS-72 | Chỉ còn hai chỗ trong bản mẫu dưới 44 px, cần sửa khi làm thật: link chân trang cao 36 px (cách nhau 8 px, bước 44 px) và link menu ngang desktop khoảng 39 px (chỉ hiện từ 1024 px). Đề xuất nâng lên 44 px. Mọi link đứng riêng khác đã đạt 44 px (DS-71) | GĐ |
| DS-73 | Ở điện thoại, thao tác chính nằm ở nửa dưới màn hình khi có thể (nút Đặt lịch cuối thẻ Reader, thanh lưu dính đáy ở quản trị) | GĐ (NFR-01) |

## 12. Trạng thái chung

Năm trạng thái dùng **một ngôn ngữ hình ảnh** ở cả trang công khai và quản trị. Bản mẫu có bảng "Bản mẫu" ở góc dưới mỗi trang để chuyển qua từng trạng thái.

| Trạng thái | Ngôn ngữ hình ảnh | Trang công khai | Quản trị |
|---|---|---|---|
| **Đang tải** | Khung xương `--lilac-100` nhấp nháy nhẹ, giữ đúng chỗ của nội dung thật; vòng quay `--gold-600` cho nút; kèm chữ cho trình đọc màn hình ("Đang mở thông điệp hôm nay", `aria-busy`) | Thông điệp vũ trụ (khung xương 3 vạch); nút phát audio (vòng quay quanh nút); ảnh hướng dẫn. Trang render phía server nên không có trạng thái đang tải cả trang | Khung xương form và danh sách khi tải lại; nút Lưu "Đang lưu" có vòng quay, cả form bị khoá; thanh tiến độ khi tải file lên |
| **Trống** | Khung viền đứt `--lilac-300` (`.empty`, `.list-blank`), một câu nói điều gì đang thiếu, một đường đi tiếp. Viền đứt nghĩa là "chỗ này còn trống". Nhãn "Đang cập nhật" chữ `--ink-soft` chỉ cho dữ liệu còn thiếu bên trong một mục đang hiện (số lá Kinh doanh, Gia đình, Q-C04); mục hướng dẫn chưa có nội dung thì ẩn, không hiện "Đang cập nhật" (DS-134 đã bỏ); nhãn "Sắp ra mắt" viên viền vàng cho gói chưa có Reader | Không có Reader nào (kèm nút Messenger); không có gói; gói chưa có Reader (EX-10, không có nút Đặt lịch); hướng dẫn chưa viết (ẩn mục); thông điệp trống (EX-13: Trang chủ ẩn khối, trang riêng hiện lá bài trống). Trường nội dung NULL thì ẩn cả phần, không hiện tiêu đề rỗng | Danh sách chưa có mục (kèm nút Thêm); bộ lọc không khớp (kèm "Bỏ lọc"); ô ảnh chưa có ảnh (viền đứt + "Tải ảnh lên") |
| **Lỗi** | Nói việc gì chưa được, không đổ lỗi cho người dùng, kèm một việc làm tiếp (Thử lại, Tải lại). Ở quản trị: nền `--danger-50`, viền và chữ `--danger-700`, icon `i-alert`; thông báo lỗi nhận focus | Audio không phát được (nút xám `--ink-soft`, câu báo `role="alert"`); thông điệp không tải được (nút "Thử lại"); trang 404 và 500 (lá bài úp, hàng link đi tiếp; 500 có mã sự cố) | Lỗi từng ô (viền đỏ + câu dưới ô) và tóm tắt đầu form có link nhảy tới ô; mất mạng; lỗi máy chủ (mã request); hết phiên (Đăng nhập lại ở tab mới); lỗi tải file (sai loại, quá 20 MB) |
| **Cảnh báo / đụng độ** | Nền `--gold-50`, viền `--gold-500`, icon `--gold-700`. Bình tĩnh hơn lỗi: không phải người dùng làm sai | — | 409 STALE_WRITE (giữ phần đã sửa để sao chép, nút "Tải lại bản mới nhất"); gói không có Reader; tên chủ đề là chủ đề tình cảm (VAL-15, viền ô `--gold-700` thay cho đỏ) |
| **Thành công** | Nền `--success-50`, viền `--success-700`, icon `i-check`; không lấy focus. Câu chuẩn: "Đã lưu. Nội dung đã lên website." kèm "Xem trên website" | Trang công khai không có thao tác ghi nên không có trạng thái thành công. Toast trong bản mẫu chỉ báo đích của link ra ngoài | Sau khi lưu: thanh lưu ghi "Đã lưu lúc HH:MM", thông báo đầu form; snackbar cho thao tác phụ (đã gỡ ảnh, đã sao chép) |
| **Bị tắt** | Nền `--lilac-100`, chữ `--ink-soft`, không bóng, con trỏ `not-allowed`. Luôn có lý do bằng chữ ở gần (`aria-describedby`) | Hầu như không có: thay vì tắt nút, trang **không hiện** nút (gói chưa có Reader không có nút Đặt lịch). Nút Đặt lịch không bao giờ bị tắt vì link form là bắt buộc (VAL-23) | Nút Lưu khi chưa sửa; công tắc "Hiện trên website" khi hồ sơ chưa đủ (VAL-13, kèm danh sách mục còn thiếu); nút Xoá khi bản ghi đang hiện (409 ACTIVE_CANNOT_DELETE); thông điệp đang bật duy nhất (VAL-17) |

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-80 | Trạng thái trống luôn có một câu giải thích và nhiều nhất một thao tác chính | GĐ |
| DS-81 | Ẩn hơn là tắt ở trang công khai: thứ Querent không làm được thì không hiện | GĐ |
| DS-82 | Tắt ở quản trị luôn đi kèm lý do và cách gỡ (vd. "Tắt Hiện trên website, bấm Lưu, rồi quay lại đây") | GĐ |
| DS-83 | Thông báo lỗi và cảnh báo đặt ở đầu form và nhận focus; thành công không cướp focus | GĐ |
| DS-84 | Nội dung người dùng đã gõ không bao giờ mất vì lỗi: mất mạng, hết phiên, 409 đều giữ nguyên chữ trên trang | GĐ |

## 13. Khả năng truy cập

Mục tiêu WCAG 2.2 AA (NFR-04).

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-90 | Mỗi trang đúng một `<h1>`; tiêu đề theo thứ tự, không nhảy cấp. Trang chặn quản trị (401, 403) thay hẳn khung để DOM chỉ còn một `<h1>` | GĐ |
| DS-91 | Landmark: `header`, `nav` (có `aria-label`; hai nav chính cùng nhãn "Điều hướng chính", nav chân trang "Chân trang"), `main`, `footer`. Có skip link "Bỏ qua tới nội dung chính" tới `#main` | GĐ |
| DS-92 | Trang hiện tại đánh dấu `aria-current="page"` ở cả ba vùng điều hướng; trang con (vd. `/dich-vu/<id>`) dùng `aria-current="true"` cho mục cha | GĐ |
| DS-93 | Focus nhìn thấy được: viền 2 px `--ink`, cách 3 px (ô nhập quản trị cách 2 px). Không bỏ viền focus | GĐ |
| DS-94 | Nút lặp lại có tên riêng nêu Reader hoặc gói: "Đặt lịch với Mèo (mở form đăng ký ở tab mới)", "Chi tiết về Mèo", "Nghe hướng dẫn kết nối của Jane". Tên truy cập bắt đầu bằng chữ hiển thị (WCAG 2.5.3) | GĐ |
| DS-95 | Phần mở rộng dùng `<details>`/`<summary>` thật; chạy được không cần JavaScript. JS chỉ thêm việc tự mở mục khi URL có anchor trùng id | GĐ (F-G06) |
| DS-96 | Link mở tab mới có chữ ẩn "(mở ở tab mới)" và icon `i-external` | GĐ |
| DS-97 | Ảnh mang nghĩa có `alt` (vd. "Ảnh đại diện của Mèo", "Ảnh bộ bài của Lan Uyên"); ảnh trang trí `aria-hidden`. Bảng media không có cột alt: alt tự sinh theo ngữ cảnh. Cột mô tả ảnh là đề xuất F-AD14 (ĐX, không làm ở lần này; mục 17.1) | GĐ |
| DS-98 | Thông tin thay đổi động dùng vùng thông báo: thông điệp vũ trụ `aria-live="polite"`, lỗi audio `role="alert"`, trạng thái lưu `role="status"`, đổi thứ tự đọc "Đã đưa Jane tới vị trí 2 trên 3" | GĐ |
| DS-99 | Hộp thoại dùng `<dialog>` + `showModal()`, nút an toàn đứng trước và nhận focus, Esc để đóng, focus trả về nút đã mở | GĐ |
| DS-100 | Menu điện thoại: `aria-expanded`, `aria-controls`, Esc để đóng, khoá cuộn trang khi mở, focus vào link đầu | GĐ |
| DS-101 | Tôn trọng `prefers-reduced-motion` (DS-61). Cỡ chữ theo rem để phóng to trình duyệt không vỡ bố cục | GĐ |

## 14. Giọng văn và microcopy

### 14.1. Giọng

- Xưng **"bạn"** với Querent; nhóm tự gọi là **"chúng mình"**. Ấm, ngắn, rõ; không thần bí hoá, không hứa hẹn kết quả.
- Giữ các từ khách dùng: "Reader", "dòng chảy", "trải bài", "gói". Chuỗi giao diện nói "bạn", không dùng từ "Querent" (Reader vẫn có thể dùng từ này trong nội dung tự viết).
- Nội dung đã chốt dùng **nguyên văn**: 5 bước đăng ký (bước 1 theo câu khách sửa), đoạn chọn Reader bằng trực giác, quy định huỷ và hoàn tiền, quy tắc tự bốc bài (BR-17, Q-M08).
- Ranh giới chủ đề nói thẳng và bình tĩnh: "Không xem về tình cảm." Không nói gì về quan hệ vợ chồng cho tới khi Q-A01 được chốt.
- Câu lỗi không đổ lỗi: "Chưa phát được. Kiểm tra kết nối rồi bấm phát lại.", "Trang chưa tải được… không phải do thao tác của bạn."

### 14.2. Động từ trên nút

| Nhãn | Ý nghĩa | Ở đâu |
|---|---|---|
| Đặt lịch | Mở Google Form chung ở tab mới | Thẻ Reader, khối Reader trên trang gói |
| Chọn Reader và đặt lịch | Tới danh sách Reader `/ve-chung-toi#reader` (Q-M22) | Trang chủ, Gói dịch vụ, Cách đăng ký, Hướng dẫn trải bài |
| Xem các gói, Xem cách đăng ký, Xem hồ sơ đầy đủ | Đi tới trang khác | Link |
| Nghe giới thiệu, Nghe hướng dẫn kết nối | Phát audio (F-A05, F-P04) | AudioPlayer |
| Chi tiết / Thu gọn | Mở / đóng nội dung đầy đủ | `details.more` |
| Nhắn qua Messenger | Mở m.me của fanpage | Chân trang, trạng thái trống |
| Thử lại, Tải lại trang | Làm lại việc vừa lỗi | Lỗi |
| Lưu, Tạo hồ sơ, Tạo gói, Lưu thứ tự | Ghi dữ liệu (quản trị) | Thanh lưu |
| Tải lại bản mới nhất, Sao chép phần đã sửa | Xử lý 409 | Thông báo đụng độ |

Quy tắc: nút bắt đầu bằng động từ; không dùng "OK", "Gửi", "Xác nhận" chung chung; không mũi tên trong chữ.

### 14.3. Định dạng

| Loại | Cách viết | Ví dụ |
|---|---|---|
| Giá | Số nguyên VND, dấu chấm ngăn nghìn, "đ" viết liền (NFR-05). Tạo bằng `formatVnd` trong `src/shared/format.ts` (tự nhóm chữ số, không dùng `Intl`) | 99.000đ |
| Giá chưa có | "Liên hệ", kèm link Messenger nếu có (EX-11) | Liên hệ |
| Khoảng số | Gạch nối en (–), không khoảng trắng | 3–5 ngày, 1–3 câu hỏi, 0–77 |
| Số thập phân | Dấu phẩy | 3,9:1; 20 MB |
| Ngày | dd/mm/yyyy (NFR-05) | 02/12/2026 |
| Giờ | HH:MM, 24 giờ | Đã lưu lúc 15:42 |
| Múi giờ | Asia/Ho_Chi_Minh cho mọi ngày giờ hiển thị và cho ngày của thông điệp vũ trụ | "Thông điệp mới có từ 0 giờ ngày hôm sau, theo giờ Việt Nam" |
| Ngày gần | "Hôm nay", "Hôm qua" trong nhật ký quản trị | Hôm nay |

### 14.4. Chuỗi giao diện và i18n

| Mã | Quy tắc | Nhãn |
|---|---|---|
| DS-105 | Mọi chữ cố định của giao diện (nhãn nút, tiêu đề phần, câu lỗi) nằm trong `src/i18n/vi.json` (sau này `en.json`), theo khoá (vd. `reader.details`, `package.maxQuestions`, `package.turnaround`, `deliverable.*`). Không viết cứng trong component | XN (CLAUDE.md, NFR-06) |
| DS-106 | Nội dung do admin quản lý (mô tả, giá, sứ mệnh, hướng dẫn) đọc từ D1, không phải chuỗi i18n | XN |
| DS-107 | Câu dẫn, tiêu đề phần và dòng phụ do nhóm thiết kế viết là chuỗi i18n **GĐ**, chờ khách duyệt câu chữ | GĐ |
| DS-108 | Thiết kế chừa chỗ cho chữ tiếng Anh dài hơn khoảng 30%: nút không cố định chiều rộng, tên gói được xuống dòng | GĐ |

## 15. Biến thể trang quản trị

Trang quản trị dùng cùng token, cùng font, cùng quy tắc trạng thái, nhưng là **công cụ làm việc**, không phải trang giới thiệu. Bản mẫu: [admin/index.html](prototype/admin/index.html), [admin/reader-edit.html](prototype/admin/reader-edit.html).

| Mã | Khác với trang công khai | Lý do | Nhãn |
|---|---|---|---|
| DS-110 | Nền vùng làm việc `--lilac-50`; nội dung đặt trong panel trắng viền `--lilac-200`, bo `--r-panel` | Phân rõ từng khối trường trên form dài | GĐ |
| DS-111 | Vàng chỉ còn ở: nền nút Lưu, icon nhỏ `--gold-700`, vạch trái của mục menu đang chọn, chấm "có thay đổi chưa lưu". Các nút chính khác dùng `.btn-ink` (nền mực, chữ trắng) | Một màu cho một hành động: vàng là "lưu lên website" | GĐ |
| DS-112 | Không trang trí lá bài, trừ logo chữ và ảnh xem trước (ảnh đại diện trong khung tỉ lệ lá bài) | Người dùng đến để làm việc | GĐ |
| DS-113 | Ô nhập: cao 48 px, viền `--line-strong`, bo `--r-field` 8 px, nhãn phía trên ô, gợi ý và bộ đếm ký tự dưới ô (giới hạn theo api-specification §3.8) | Viền đạt 3:1; nhãn trên ô đọc tốt trên điện thoại | GĐ |
| DS-114 | Thanh lưu dính đáy (dải trắng dưới 768 px, viên nổi từ 768 px). Lưu là lên web ngay; không có bản nháp hay trang xem trước khi xuất bản (F-AD09 là ĐX). Tab "Xem trước" trong ô Markdown (DS-139) chỉ cho thấy chữ sẽ hiện thế nào. Lưu xong không kéo người dùng lên đầu form | Reader không rành kỹ thuật cần biết lúc nào đã lưu | GĐ |
| DS-115 | Đổi thứ tự bằng nút lên/xuống, không kéo thả. Xác nhận bằng hộp thoại cho thao tác ẩn và xoá | Kéo thả khó trên điện thoại và với trình đọc màn hình | GĐ |
| DS-116 | Menu: sheet toàn màn hình dưới 1024 px, sidebar 264 px từ 1024 px. Mục chỉ chủ dự án thấy (Cài đặt chung) ẩn với vai trò `reader`; trang tự mở thì hiện thẻ chặn (F-AD10) | Một khung cho mọi cỡ màn hình | GĐ |
| DS-117 | Trường tiếng Anh nằm trong phần mở rộng "Thêm bản tiếng Anh (không bắt buộc)" ngay dưới ô tiếng Việt | Không làm rối form khi chưa làm F-AD11 | GĐ |
| DS-118 | Giọng văn quản trị giải thích hậu quả bằng lời thường ("Trang /dich-vu/tarot-basic sẽ báo không tìm thấy"), không dùng mã lỗi trừ mã request để gửi người bảo trì | Người dùng không rành kỹ thuật | GĐ |

## 16. Chuyển sang code

### 16.1. Token

- Khối `:root` của [public.css](prototype/assets/public.css) chuyển nguyên vào `src/styles/tokens.css` (TD-06). Bản mẫu `admin.css` chép lại khối này để chạy độc lập; bản thật chỉ có **một** file token, dùng chung cho trang công khai và quản trị.
- Token riêng của quản trị (`--line-strong`, `--danger-*`, `--success-*`, `--gold-50`, `--r-field`, `--admin-nav-w`, `--savebar-h`, `--overlay`, `--shadow-bar`, `--shadow-dialog`) đặt trong cùng `tokens.css`, nhóm riêng có chú thích, hoặc trong style của AdminLayout. Chọn khi dựng khung.
- Thêm `--fs-56` (DS-27). Đổi mã hex trong symbol `art-*` sang `currentColor` / token (DS-16).
- Style của từng thành phần đi theo component Astro (`<style>` trong component); `global.css` chỉ giữ phần nền tảng (reset, `body`, focus, `.sr-only`, `[hidden]`).

### 16.2. Ngân sách

| Mục | Ngân sách | Bản mẫu hiện tại (gzip -9) |
|---|---|---|
| CSS mỗi trang công khai | ≤ 30 KB sau nén (system-architecture §9.2) | `public.css` 12,2 KB; style riêng mỗi trang 0,6–2 KB |
| JS mỗi trang công khai | ≤ 20 KB sau nén | `public.js` 4,3 KB, gồm cả phần chỉ dành cho bản mẫu |
| Font | Tự host, Latin + Vietnamese, `font-display: swap` (DS-20..DS-22) | Bản mẫu nạp từ Google Fonts |
| Ảnh | `width`/`height` luôn có; `loading="lazy"` trừ ảnh đầu trang | Bản mẫu dùng SVG tạm |

Số đo của bản mẫu chỉ để tham khảo; đo lại trên bản build thật.

### 16.3. JavaScript trang công khai cần mang sang

Ngoài framework (trang công khai không dùng framework, TD-05), chỉ có vài script nhỏ:

- Menu điện thoại (mở, đóng, Esc, khoá cuộn).
- Trình phát audio: `<audio preload="none">`, mỗi lúc chỉ phát một file, đổi `data-state` và `aria-label`.
- BlessingBlock: gọi `GET /api/blessing/today`, đặt `data-state` (loading, ready, error, empty) và `data-length` (short ≤ 160 ký tự, medium ≤ 420, long).
- Mở `<details>` khi URL có anchor trùng id (và khi bấm lại link anchor hiện tại).

### 16.4. Phần chỉ có trong bản mẫu (không mang sang)

| Phần | Vì sao chỉ ở bản mẫu |
|---|---|
| Định tuyến bản mẫu trong `public.js` (link `/…` → file `.html`; link có `data-route` hiện toast thay vì mở trang ngoài) | Bản thật dùng URL thật; Google Form, m.me, mailto mở trực tiếp |
| Toast báo đích của link ra ngoài | Chỉ để người duyệt biết link sẽ đi đâu |
| Bảng "Bản mẫu" (`.proto`), công tắc vai trò owner/reader lưu trong `sessionStorage`, tham số URL chọn trạng thái (`?goi=`, `?ma=`, `?readers=none`…) | Công cụ duyệt trạng thái |
| `data-ph` và `body.show-ph [data-ph]` (viền cam) | Đánh dấu nội dung tạm |
| Audio mô phỏng (`data-duration`), danh sách `BLESSINGS` mẫu, dữ liệu mẫu trong form quản trị | Bản thật đọc từ D1, R2 và API |
| Chữ "(bản mẫu)" trong `<title>` | — |
| Script dựng trang trong thư mục scratchpad | Công cụ của nhóm thiết kế |

## 17. Quyết định thiết kế

Ngày 02/12/2026 người bảo trì kỹ thuật (Việt Anh) đã xét các quyết định dưới đây. Khách chưa xem thiết kế và còn góp ý màu, font, logo chữ (Q-M15), nên quyết định được duyệt mang nhãn **GĐ · đã duyệt nội bộ 02/12/2026**, chưa phải XN. Quyết định không được duyệt giữ mã và mang dấu **Bỏ**. Sáu mục DS-129 đến DS-132, DS-135 và DS-138 được duyệt ở lượt hỏi bổ sung cùng ngày. Bản tóm tắt cho khách: [design-summary.md](design-summary.md).

### 17.1. Quyết định chung

Quyết định riêng của từng trang và thành phần nằm ở [page-specifications.md](page-specifications.md) và [component-library.md](component-library.md). Bảng dưới là các quyết định cắt ngang nhiều trang.

| Mã | Quyết định | Lý do | Nhãn | Liên quan |
|---|---|---|---|---|
| DS-120 | Thứ tự Trang chủ: khối mở đầu (câu mở đầu + ba lá bài Reader + "Chọn Reader và đặt lịch") → Thông điệp vũ trụ → Về chúng tôi → Gói dịch vụ (kèm chủ đề và ranh giới) → Cách đăng ký (kèm tóm tắt hướng dẫn bốc bài) → Nguyên tắc trải bài → chân trang. Brief liệt kê Về chúng tôi, Gói, Quy trình, Thông điệp | Thông điệp vũ trụ ngắn, là lý do quay lại mỗi ngày nên đặt sớm; phần dài (quy trình) xuống dưới | GĐ · đã duyệt nội bộ 02/12/2026 | F-H01..F-H06, Q-C03 |
| DS-121 | Reader ở Trang chủ là bản rút gọn: lá bài, tên, dòng chảy, công cụ, audio giới thiệu, link "Xem hồ sơ và đặt lịch". Không có nút Đặt lịch trên Trang chủ | Trang chủ dẫn tới hồ sơ đầy đủ để Querent chọn có đủ thông tin | GĐ · đã duyệt nội bộ 02/12/2026 | F-H02, Q-M22 |
| DS-122 | Nút đặt lịch ở trang không gắn Reader (Trang chủ, Cách đăng ký) mang nhãn **"Chọn Reader và đặt lịch"**, dẫn tới `/ve-chung-toi#reader`, không phải "Đặt lịch". Kế hoạch Foundation đã sửa nhãn và test của ReaderListLink | "Đặt lịch" ở đây sẽ gây hiểu là mở form ngay, trong khi nút dẫn tới danh sách Reader | GĐ · đã duyệt nội bộ 02/12/2026 | Q-M22, F-H04, F-P01 |
| DS-123 | Câu mở đầu hiển thị viết hoa đầu câu, ba dòng theo ba vế (brief viết in hoa). Seed `tagline` của kế hoạch đã sửa theo (Task 4) | DS-23 | GĐ · đã duyệt nội bộ 02/12/2026 | F-H01 |
| DS-124 | Nhóm gói chỉ có một gói thì không hiện tên nhóm (nhóm 2, 3 trùng gần hết tên gói); tên vẫn có trong DOM cho `aria-labelledby` | Tránh lặp chữ | GĐ · đã duyệt nội bộ 02/12/2026 | F-S01 |
| DS-125 | Nút mở rộng viết "Chi tiết" (hoa đầu câu), mở ra đổi thành "Thu gọn". Kế hoạch đã đổi khoá `reader.details` thành "Chi tiết", thêm `reader.collapse` "Thu gọn" và sửa test | DS-23 | GĐ · đã duyệt nội bộ 02/12/2026 | F-A04, F-G06 |
| DS-126 | Dưới nút Đặt lịch có dòng phụ "Form đăng ký dùng chung cho cả nhóm. Bạn chọn <tên> ngay trong form." (trang gói: chọn Reader và gói). **Không duyệt:** ở thẻ Reader và trang gói chỉ có nút "Đặt lịch", không có dòng phụ. Bản mẫu đã bỏ dòng này và lớp `.booking-note` | Đề xuất để tránh chọn nhầm trong form; không được duyệt | GĐ · Bỏ (02/12/2026) | Q-M22, CMP-15 |
| DS-127 | Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ Reader (không giấu trong "Chi tiết"), thứ tự thống nhất ở mọi trang. Kế hoạch Task 12 đã chuyển ba trường ra ngoài `<details>`. "Phù hợp với" vẫn theo phương án mặc định của Q-A11 (còn mở với khách) | Querent tự quyết định không cần hỏi | GĐ · đã duyệt nội bộ 02/12/2026 | F-A03, F-S03, Q-A11 |
| DS-128 | Audio giới thiệu và audio hướng dẫn kết nối cùng một file (Q-A14): một trình phát, nhãn "Nghe giới thiệu và hướng dẫn kết nối". Kế hoạch đã thêm cờ `introIsConnection` vào `ReaderView` (Task 8, 12, 13) | Querent được dẫn tới đây để tìm hướng dẫn kết nối | GĐ · đã duyệt nội bộ 02/12/2026 | F-P04, Q-A14 |
| DS-129 | Ảnh bộ bài và infographic: bấm mở ảnh gốc ở tab mới, không có lightbox (lightbox là ĐX) | Không cần JS | GĐ · đã duyệt nội bộ 02/12/2026 | F-A04, F-D04 |
| DS-130 | Một kiểu nhãn "Sắp ra mắt" (viên nền giấy viền vàng, chữ mực) ở mọi nơi; gói chưa có Reader không có nút Đặt lịch | EX-10 | GĐ · đã duyệt nội bộ 02/12/2026 | EX-10 |
| DS-131 | Một kiểu "hàng link đi tiếp" (NextLinks) cho mọi chỗ dẫn sang trang khác: tiêu đề Fraunces, một dòng mô tả, chevron vàng | Nhất quán với dòng gói | GĐ · đã duyệt nội bộ 02/12/2026 | — |
| DS-132 | Trang 404 có biến thể cho đường dẫn gói; trang 500 hiện mã sự cố (X-Request-Id) để gửi qua Messenger. Trang lỗi không có nút vàng | Querent biết đi đâu tiếp; người bảo trì tìm được log | GĐ · đã duyệt nội bộ 02/12/2026 | api-specification §3 |
| DS-133 | Thông điệp vũ trụ: trên trang riêng, danh sách trống hiện lá bài trống kèm lời nhắn thay vì ẩn khối (Trang chủ vẫn ẩn, EX-13); số La Mã của ngày ở đầu lá là trang trí. Đã ghi ngoại lệ vào EX-13 và api-specification §4, §5.1 | Ẩn khối sẽ để trang rỗng | GĐ · đã duyệt nội bộ 02/12/2026 | EX-13, Q-A22, Q-M15 |
| DS-134 | Hướng dẫn Bản đồ sao và Kinh Dịch chưa có nội dung: hiện mục "Đang cập nhật" thay vì ẩn. **Không duyệt:** mục chưa có nội dung bị ẩn cùng link nhảy tới mục đó (database-design §5.11), ở cả `/huong-dan-trai-bai` lẫn bản gọn ở Trang chủ. Bản mẫu đã gỡ lựa chọn này khỏi bảng Bản mẫu | Đề xuất để anchor `#ban-do-sao`, `#kinh-dich` luôn tới được; không được duyệt, giữ đúng database-design §5.11 | ĐX · Bỏ (02/12/2026) | F-D06, Q-M05 |
| DS-135 | Quản trị: vàng chỉ cho nút Lưu; nút chính khác dùng `.btn-ink`; thêm các token riêng của quản trị (mục 4.1) | DS-111 | GĐ · đã duyệt nội bộ 02/12/2026 | — |
| DS-136 | Quản trị: công tắc "Hiện trên website" bị khoá khi hồ sơ hoặc gói chưa đủ nội dung, kèm danh sách mục còn thiếu là link nhảy tới ô; API vẫn kiểm tra lại | Reader cần biết vì sao chưa bật được | GĐ · đã duyệt nội bộ 02/12/2026 | VAL-13, packages_active_complete |
| DS-137 | Quản trị: màn 409 giữ phần đã sửa trong ô chỉ đọc để sao chép, khoá Lưu tới khi bấm "Tải lại bản mới nhất". Đã sửa api-specification §3.3 và system-architecture §5.3 theo | DS-84 | GĐ · đã duyệt nội bộ 02/12/2026 | api-specification §3.3 |
| DS-138 | Đầu trang công khai nền trắng 95% có làm mờ nhẹ phía sau (DS-08) | Chữ cuộn dưới không lẫn với menu | GĐ · đã duyệt nội bộ 02/12/2026 | — |
| DS-139 | Quản trị: mỗi ô Markdown có hai tab "Soạn" / "Xem trước" ngay trong ô. Tab Xem trước hiện chữ như trên website, dùng cùng hàm render và cùng quy tắc an toàn (`markdown-it`, HTML thô tắt); dòng link video chỉ hiện khung chờ. Đây không phải trang xem trước khi xuất bản (F-AD09 vẫn là ĐX); Lưu vẫn là lên web ngay | Reader không rành Markdown cần thấy chữ sẽ hiện thế nào trước khi lưu | GĐ · đã duyệt nội bộ 02/12/2026 | TD-10, system-architecture §7.3, CMP-64 |
| DS-140 | Favicon tối giản `public/favicon.svg`: chữ "M" màu `--gold-700` trên ô vuông bo góc nền `--lilac-100`, viền `--gold-500`; font serif của hệ thống (không tải Fraunces cho icon). Cả trang công khai, quản trị và trang chặn khai báo `<link rel="icon" href="/favicon.svg">`, nên trình duyệt không gọi `/favicon.ico` (yêu cầu đó sẽ chạy Worker và đọc D1 để dựng trang 404) | Thiết kế chưa đặc tả favicon; file tĩnh tránh thêm request Worker và lượt đọc D1 mỗi người xem (system-architecture §9.3). Thêm khi review toàn nhánh (08/12/2026) | GĐ, chờ khách góp ý (Q-M15) | Q-M15, system-architecture §4.3, §9.3 |

Quyết định ở các mục khác cũng được xét ngày 02/12/2026:

| Mã | Quyết định | Nhãn | Liên quan |
|---|---|---|---|
| DS-21, DS-22 | Giữ hai họ font: Fraunces cho tiêu đề, Be Vietnam Pro cho nội dung. Tự host, chỉ Latin + Vietnamese, chỉ các độ đậm đang dùng, tiền tải font nội dung | GĐ · đã duyệt nội bộ 02/12/2026 | system-architecture §9.2, NFR-02, Q-M15 |
| DS-97 | Cột mô tả ảnh (alt) cho bảng media: không làm ở lần này, ghi thành đề xuất F-AD14. Bản thật dùng alt tự sinh theo ngữ cảnh như bản mẫu | ĐX (F-AD14) | NFR-04, feature-list §11 |

### 17.2. Điểm lệch với tài liệu khác

**Đã xử lý ngày 02/12/2026.** Các tài liệu dưới đây đã sửa theo quyết định của người bảo trì kỹ thuật (02/12/2026).

| Điểm lệch | Quyết định | Đã sửa ở |
|---|---|---|
| Hai họ font, kiến trúc ghi "một font chữ nội dung" (DS-22) | Giữ hai họ font | system-architecture §9.2 ("một font nội dung và một font tiêu đề", tiền tải font nội dung; phần nặng thêm là số ước tính, chưa đo); kế hoạch Foundation Task 11 |
| Nhãn ReaderListLink (DS-122) | "Chọn Reader và đặt lịch" | Kế hoạch Task 11, 14 (khoá `booking.readerListCta`, test); api-specification §4; system-architecture §5.6 |
| "Chi tiết" / "Thu gọn" (DS-125) | Duyệt | Kế hoạch Task 11 (`reader.details`, `reader.collapse`), Task 12 (test `summary`) |
| Công cụ, sở trường, đối tượng phù hợp ngoài "Chi tiết" (DS-127) | Duyệt | Kế hoạch Task 12 |
| Audio cùng một file (DS-128) | Một trình phát, nhãn gộp | Kế hoạch Task 8 (`introIsConnection`), Task 12, 13; api-specification §4 |
| Dòng phụ dưới nút Đặt lịch (DS-126) | Bỏ | Bản mẫu `ve-chung-toi.html`, `dich-vu-goi.html`, `public.css`; kế hoạch (ràng buộc chung, test BookingButton không có `<p>`); CMP-15, CMP-27, CMP-36 |
| Hướng dẫn chưa có nội dung hiện "Đang cập nhật" (DS-134) | Bỏ ĐX, giữ "ẩn mục" | Bản mẫu `huong-dan-trai-bai.html`, `home.html`, `public.css` (bỏ `.xp-state`, `?pending=1`); kế hoạch Task 10, 14; database-design §5.11 không cần sửa |
| Trang thông điệp riêng hiện trạng thái trống (DS-133) | Duyệt | user-flows EX-13; api-specification §4, §5.1; system-architecture §5.5; kế hoạch Task 15 |
| `scope_disclaimer` NULL | Hiện câu mặc định trong i18n, không bao giờ ẩn ranh giới | api-specification §4, §6.6; database-design §5.14; kế hoạch Task 9, 13 |
| Trang chủ và `/dich-vu` đọc `result_delivery`, `payment_summary` | Ba trang `/`, `/dich-vu`, `/quy-trinh` render cùng một khoá | api-specification §4; database-design §5.14, §8; kế hoạch Task 9, 10, 13, 14 |
| Trình soạn Markdown không có khung xem trước | Thêm tab "Soạn" / "Xem trước" (DS-139) | Bản mẫu `admin.js`, `admin.css` (mọi ô Markdown); system-architecture §3.1, §4.3 (hàm render chuyển vào `src/shared/`), §4.4, §7.3; technical-decisions TD-10; CMP-64 |
| Câu chữ màn 409 (DS-137) | Theo bản mẫu | api-specification §3.3; system-architecture §5.3 |
| `follow_up_scope` chưa có giới hạn độ dài | 600 ký tự, như `summary` | api-specification §3.8, §6.4; database-design §5.8 (ứng dụng kiểm tra, không thêm CHECK); bản mẫu `admin/package-edit.html` (bộ đếm, lời báo lỗi) |
| Bảng media không có cột mô tả ảnh (DS-97) | Giữ ĐX, không làm | feature-list §11 (F-AD14); database-design §10 |
| Cỡ 56 px chưa là token (DS-27) | Thêm `--fs-56` | Kế hoạch Task 11 (`tokens.css`) |
| Seed `tagline` còn in hoa như brief (DS-123) | Viết hoa đầu câu, ba dòng theo ba vế; chữ giữ nguyên | Kế hoạch Task 4 (seed ba dòng, `breaks: true` của Task 7 cho ra `<br>`), Task 14 (`h1.tagline` bỏ `<p>` bao ngoài) |

**Còn mở.**

| Điểm | Tài liệu bị ảnh hưởng | Đề xuất |
|---|---|---|
| Ngắt dòng trong Markdown: kế hoạch Foundation Task 7 đã đặt `markdown-it` với `breaks: true` (một lần xuống dòng thành `<br>`, khớp gợi ý "Viết như tin nhắn bình thường"); tab Xem trước của bản mẫu làm theo (DS-139). Tài liệu kiến trúc chưa ghi cấu hình này | system-architecture §7.3, TD-10 | Ghi `breaks: true` vào system-architecture §7.3 và TD-10 khi duyệt kế hoạch, hoặc đổi cả kế hoạch lẫn gợi ý dưới ô nếu muốn giữ mặc định `breaks: false` |
| AudioPlayer: test của kế hoạch còn kiểm tra thuộc tính `controls`; CMP-48 dùng nút tự dựng và `<audio>` ẩn | Kế hoạch Task 11 | Chốt một cách rồi sửa test |
| `PackageCardView` thiếu số câu hỏi, kết quả nhận được, danh sách Reader; `PackagePageView` chưa có chủ đề và ranh giới | Kế hoạch Task 9, 13 | Bổ sung view và truy vấn (component-library mục 10) |
| Hai chỗ vùng chạm dưới 44 px (DS-72) | Bản mẫu | Nâng lên 44 px khi làm thật |

Các điểm cần chốt khác (ràng buộc `packages_active_complete`, slug nhóm 3, giới hạn `display_name`, quy ước Markdown cho `process_steps`, route `/admin/guides`, nơi dùng của media, `isRomanceTopic`, trang 500 khi D1 lỗi, thông điệp khi không có JavaScript) nằm ở [page-specifications.md](page-specifications.md) mục 5.3 và [component-library.md](component-library.md) mục 12.

Các câu hỏi còn mở ảnh hưởng tới giao diện nhưng thiết kế đã tránh nói thay khách: Q-A01 (vợ chồng), Q-A22 (thông điệp chung hay riêng), Q-A11 (công khai đối tượng phù hợp), Q-M01, Q-M02 (giá và mô tả các gói), Q-M06 (nội dung còn thiếu), Q-M24 (giới hạn dung lượng media), Q-M15 (khách góp ý màu, font, logo chữ).
