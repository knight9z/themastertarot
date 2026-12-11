# Luồng người dùng và quy tắc nghiệp vụ

**Nguồn:** [website-spec.md](../website-spec.md) · **Trạng thái:** v0.5 · cập nhật 30/11/2026 theo câu trả lời vòng 2 của khách hàng và kiến trúc đã duyệt ([docs/architecture/](../architecture/)) · các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng
Nhãn XN / GĐ / ĐX: xem [requirements-analysis.md](requirements-analysis.md#cách-đọc-bộ-tài-liệu). Mã tính năng (F-xx) → [feature-list.md](feature-list.md). Quy tắc validation (VAL-xx) → [data-model.md](data-model.md) mục 5. `Q-xx` → [open-questions.md](open-questions.md).
Dấu trạng thái, đặt cạnh nhãn: **Khách tự làm** (từ v0.3) là yêu cầu vẫn đúng nhưng khách tự thực hiện ngoài website (Google Form, Gmail, thanh toán, gửi kết quả qua email), không thuộc phạm vi xây dựng. **Bỏ** (từ v0.3) là khách quyết không làm hoặc không còn áp dụng. **Chưa làm** (từ v0.4) là yêu cầu vẫn đúng nhưng không làm ở lần xây dựng này, khách sẽ quyết sau (vd. dịch vụ riêng của Reader, Q-A13).

## 1. Tổng quan hành trình

```mermaid
flowchart TD
    E["Điểm vào: link chia sẻ trên Zalo/Facebook, fanpage"] --> H[Trang chủ]
    H -->|"xem Reader, Đặt lịch"| AB["Về chúng tôi: danh sách Reader"]
    H --> SV["Gói dịch vụ"]
    H --> PR["Quy trình và hướng dẫn trải bài"]
    H --> UM["Thông điệp vũ trụ"]
    SV --> PK["Trang con của gói: các Reader của gói"]
    PR -->|"Đặt lịch"| AB
    H -.->|"Hỏi thêm"| M["Messenger → fanpage"]
    M -.-> H
    subgraph KTL["Khách tự làm, ngoài website (CON-13)"]
        F["Google Form chung của khách: Querent chọn Reader"] --> N["Thông báo về Gmail chung, label theo Reader"]
        N --> CF["Trao đổi, xác nhận nội dung qua email"]
        CF --> PY["Chuyển khoản · UP xác nhận"]
        PY --> RD["Reader trải bài, ghi âm"]
        RD --> DL["Kết quả qua email trong 3–5 ngày kể từ ngày hoàn thành thanh toán"]
        DL --> FU["Đồng hành sau trải nghiệm qua email"]
    end
    AB -->|"Đặt lịch"| F
    PK -->|"Đặt lịch"| F
```

Các trang, form, Messenger và các bước sau khi gửi form đều có trong brief (XN). Cách các trang dẫn sang nhau là GĐ, trừ các nút "Đặt lịch" (XN, Q-M22, 30/11/2026): nút trên thẻ Reader và trên trang gói mở cùng một Google Form chung; nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader ở trang Về chúng tôi.

Phạm vi website kết thúc khi Querent bấm "Đặt lịch" và được dẫn ra Google Form của khách (XN, CON-13, Q-M04). Website không nhúng form, không có đặt lịch theo khung giờ (Q-C06) và không có chatbot (Q-A02). Google Form và mọi bước sau đó là **Khách tự làm**. Khách dùng một Google Form chung, Querent tự chọn Reader trong form (XN, Q-M22, 30/11/2026). Link form lưu một chỗ trong cài đặt chung (`booking_form_url`, VAL-23); không có link riêng của từng Reader và không điền sẵn Reader hay gói.

## 2. Luồng của Querent

Brief mô tả hai thứ tự bước khác nhau: §IV.4 (gói và chủ đề → Reader → nghe file hướng dẫn → bốc bài) và "Cách thức đăng ký cho Querent" (gói, Reader, điền form, không có bước bốc bài). Khách đã chốt (Q-C09, Q-C10, Q-A07, 30/11/2026): Reader tự làm việc với Querent về bốc bài, gửi số và thông tin ngày sinh. Website chỉ hiển thị hướng dẫn trải bài, không có bộ chọn số, hiệu ứng bốc bài hay kiểm tra số. Luồng dưới đây theo §IV.4.

### UF-01 · Đăng ký bắt đầu từ gói (luồng chính)

**Kích hoạt:** Querent đã biết mình cần loại hỗ trợ nào. **Nguồn:** §IV.4, Cách thức đăng ký cho Querent.

| Bước | Hành động | Loại |
|---|---|---|
| 1 | Mở website, thường từ link trong trình duyệt của Zalo hoặc Facebook | GĐ |
| 2 | Vào Gói dịch vụ, mở trang con của một gói (Q-C07). Đọc mô tả, giá, mục "khách nhận được gì" (Q-C05) và thời gian trả kết quả: 3–5 ngày kể từ ngày hoàn thành thanh toán (F-S02, Q-A09) | XN (Q-C07, Q-A09, 30/11/2026) |
| 3 | Chọn chủ đề trong danh sách được phép, không có tình cảm (BR-01). Danh sách chủ đề trên website chỉ là nội dung, dùng cho mọi gói (Q-A16). Querent ghi chủ đề hoặc câu hỏi trong Google Form ở bước 9 | XN (Q-A16, 30/11/2026) |
| 4 | Xem các Reader nhận gói này, theo Q-M03 (F-S03). Có thể mở "chi tiết" và nghe audio giới thiệu | XN |
| 5 | Chọn Reader bằng trực giác, theo đoạn hướng dẫn ở §IV.4.2 (F-P02) | XN |
| 6 | Nghe file hướng dẫn kết nối của Reader đó, nghĩ về vấn đề muốn xem (F-P04). Đây là trường audio riêng, Reader có thể tải cùng một file với audio giới thiệu (Q-A14) | XN (Q-A14, 30/11/2026) |
| 7 | Đọc hướng dẫn trải bài và chọn cách bốc bài: Option 1, Reader rút bài (UF-04); Option 2, tự bốc (UF-03). Website chỉ hiển thị hướng dẫn. Querent báo lựa chọn và gửi số cho Reader ngoài website (Q-C09, Q-A07) | XN · gửi số: Khách tự làm (Q-C09) |
| 8 | Bấm "Đặt lịch". Website dẫn link ra Google Form chung của khách, không nhúng form (Q-M04), không chọn khung giờ (Q-C06). Mọi nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng link này (Q-M22). Không có link riêng của từng Reader và không điền sẵn Reader hay gói (F-B02: Bỏ, Q-M22). **Phần trên website kết thúc ở bước này** | XN (Q-M04, Q-C06, Q-M22, 30/11/2026) |
| 9 | Điền Google Form và gửi. Theo brief, form có tên, email, chủ đề/câu hỏi. Querent tự chọn Reader trong form (Q-M22). Các trường khác, phần đồng ý và quyền riêng tư do khách quyết trong form (Q-M04, Q-M09) | XN · Khách tự làm (Q-M04) |
| 10 | Thấy trang xác nhận của Google Form. Email xác nhận tự động (F-B08) đã bỏ vì ngoài phạm vi website (Q-M04) | GĐ · Khách tự làm (Q-M04) |
| 11 | Chờ nhóm liên hệ qua email để trao đổi và xác nhận nội dung (bước 2 của Querent). Tiếp tục ở UF-07 | XN · Khách tự làm (Q-M04) |

**Kết quả:** trên website, Querent được dẫn tới Google Form chung của khách (XN, Q-M22). Phần sau là Khách tự làm (CON-13): một email thông báo gửi về hộp thư chung, tiêu đề có tên hoặc mã của Reader mà Querent đã chọn trong form (XN, BR-06), và một dòng mới trong sheet phản hồi của form (GĐ).

**Luồng thay thế**
- 7a. Gói bản đồ sao (chỉ Lan Uyên nhận, Q-M03): Querent gửi thông tin ngày sinh cho Reader, Reader tự làm việc với Querent ngoài website (XN · Khách tự làm, Q-C10). Kinh Dịch là công cụ Mèo dùng trong các gói Tarot (Q-C11) và cũng làm như vậy. Website chỉ hiển thị hướng dẫn (F-D01).
- 9a. Google Form kiểm tra những gì là việc của khách (Khách tự làm, Q-M04). Website không kiểm tra số; Reader tự làm việc với Querent khi số chưa hợp lệ (EX-15, Q-A07).
- 9b. Querent sửa Reader hoặc gói đã điền sẵn (EX-17). **Bỏ (Q-M22):** form chung không điền sẵn Reader hay gói, nên không còn trường hợp này. Querent tự chọn Reader trong form; Khách tự làm.

### UF-02 · Đăng ký bắt đầu từ Reader

**Kích hoạt:** Querent cảm thấy được chạm bởi một Reader trước. **Nguồn:** §IV.2.3.

| Bước | Hành động | Loại |
|---|---|---|
| 1 | Vào Về chúng tôi, đọc thẻ Reader (hiện có Mèo, Lan Uyên, Jane, CON-14), mở "chi tiết", xem ảnh bộ bài, nghe audio giới thiệu | XN |
| 2 | Bấm "Đặt lịch" trên thẻ Reader. Website dẫn link ra Google Form chung của khách (Q-M04, Q-C06), cùng link với nút "Đặt lịch" trên trang gói (Q-M22) | XN (Q-M22, 30/11/2026) |
| 3 | Google Form mở ra, không điền sẵn Reader (F-B02: Bỏ, Q-M22). Querent tự chọn Reader trong form, cùng gói và chủ đề. Form có lọc gói theo Reader hay không là việc của khách (TR-03) | chọn Reader XN (Q-M22) · chọn gói trong form GĐ · Khách tự làm (Q-M04) |
| 4 | Querent có thể quay lại website để làm bước 6–7 của UF-01 (nghe file hướng dẫn, đọc hướng dẫn trải bài); bỏ qua bước 8 vì form đã mở. Từ bước 9 là Khách tự làm | XN · từ bước 9: Khách tự làm (Q-M04) |

### UF-03 · Tarot: Querent tự bốc bài (Option 2)

**Nguồn:** §IV.4.3.2.

Website chỉ hiển thị nội dung hướng dẫn ở bước 1–4 (XN, F-D03). Website không có bộ chọn số và không kiểm tra số (F-D05 bỏ, Q-A07). Reader tự làm việc với Querent về các số (Q-C09).

| Bước | Hành động | Loại |
|---|---|---|
| 1 | Đọc mục Tarot trong hướng dẫn trải bài: bộ bài có 78 lá, tương ứng các số 0–77 | XN |
| 2 | Nghĩ về vấn đề, chọn những con số bất kỳ xuất hiện trong đầu | XN |
| 3 | Chọn đủ số lượng theo chủ đề: công việc – tài chính **4**; mối quan hệ **5**; phát triển bản thân **7**. Kinh doanh và gia đình chưa có số lượng (Q-C04). Có áp dụng cho Tarot chuyên sâu không: Q-A19. Hai câu này chờ file mô tả gói của khách | XN |
| 4 | Không chọn trùng số trong cùng một chủ đề | XN |
| 5 | Gửi các số cho Reader. Gửi qua form hay email, và kiểm tra số thế nào, do Reader tự làm việc với Querent (F-B03). Website không kiểm tra số | XN · Khách tự làm (Q-C09, Q-A07) |

**Còn mở (P2):** Tarot basic có 1–3 câu hỏi; chọn một bộ số cho mỗi câu hay cho cả đăng ký (Q-A10)? Câu trả lời chỉ đổi nội dung hướng dẫn, không đổi chức năng website. Hướng dẫn Kinh Dịch do Mèo viết (brief ghi Hiền Minh; Hiền Minh là Mèo, Q-C02) và hướng dẫn bản đồ sao do UP viết (XN, Q-M05, 30/11/2026); hai phần này chưa có. Ai thiết kế infographic và khi nào các phần xong: Q-M05 còn mở. Với bản đồ sao và Kinh Dịch, Reader tự làm việc với Querent (Q-C10, Q-C11).

### UF-04 · Reader rút bài (Option 1)

Querent chọn Option 1 (XN), Reader rút bài khi trải bài. Querent báo lựa chọn này cho Reader qua form hoặc email; Reader tự làm việc với Querent (XN · Khách tự làm, Q-C09, Q-A07).

### UF-05 · Hỏi trước khi đăng ký

**Nguồn:** §III.8 (ghi chú), ghi chú Fanpage.

| Bước | Hành động | Loại |
|---|---|---|
| 1 | Bấm nút Messenger (F-G08), mở `m.me/<fanpage>`. Một fanpage, một link m.me (Q-A03). Website chỉ có nút này, không có chatbot (Q-A02) | XN (Q-A02, Q-A03, 30/11/2026) |
| 2 | Kịch bản trả lời tự động và infographic do Đức phụ trách trả lời các câu hỏi thường gặp. Câu khác do người trả lời | XN (tự động) · người trả lời GĐ |
| 3 | Querent quay lại website để đăng ký | GĐ |

Mục tiêu là luồng này càng ít người dùng càng tốt (BO-01).

### UF-06 · Nhận thông điệp vũ trụ

**Nguồn:** §IV.5, Q-A08.

| Bước | Hành động | Loại |
|---|---|---|
| 1 | Mở mục Thông điệp vũ trụ, trên Trang chủ (Trang chủ hiện mục 2–5, Q-C03) hoặc trang riêng | XN (Q-C03, 30/11/2026) |
| 2 | Một thông điệp ngẫu nhiên dạng blessing, chỉ có chữ, hiện ra (F-U01). Mỗi ngày Querent nhận một thông điệp; mở lại trang trong cùng ngày vẫn thấy thông điệp đó, không đổi mỗi lần mở trang (Q-A08) | XN (Q-A08, 30/11/2026) |
| | Trong một ngày mọi người xem thấy cùng một thông điệp, hay mỗi người một thông điệp riêng: Q-A22. Mặc định: mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó | GĐ (Q-A22) |
| 3 | Chia sẻ thông điệp (F-U03), chỉ khi đề xuất này được duyệt | ĐX |
| | Rút thông điệp khác (F-U02): không làm vì trái với "mỗi ngày một thông điệp" | ĐX · Bỏ (Q-A08) |

Các thông điệp do 3 Reader viết, số lượng chưa có (XN, Q-M07, 30/11/2026). Chủ dự án nhập và sửa danh sách thông điệp trên trang quản trị, như các nội dung chung khác (XN, Q-A21, 30/11/2026).

## 3. Luồng vận hành nội bộ

Luồng vận hành qua Google Form, Gmail, thanh toán và gửi kết quả là **Khách tự làm** (CON-13, Q-M04): khách tự thiết lập và vận hành, website không xây dựng gì cho phần này. UF-07 giữ để tham khảo. UF-08 và UF-09 có phần thuộc website.

### UF-07 · Vòng đời đăng ký (Reader và UP)

**Nguồn:** Dành cho Reader §1–2, Cách thức đăng ký cho Querent. **Phạm vi:** XN · Khách tự làm (Q-M04, Q-A04, Q-C08). Mục "Dành cho Reader" là quy trình nội bộ, không hiển thị trên website (XN, Q-A20, 30/11/2026).

| Bước | Diễn biến | Loại |
|---|---|---|
| 1. **Đã gửi** | Querent gửi Google Form chung. Email thông báo về hộp thư chung, tiêu đề có tên hoặc mã của Reader mà Querent chọn trong form (Q-M22); Gmail gắn label của Reader | XN · Khách tự làm (Q-M04) |
| | Script cấp mã đăng ký, vd. `TMT-2026-0001` | ĐX · Bỏ (Q-M04): ngoài phạm vi website |
| 2. **Đang làm rõ** | Nhóm liên hệ Querent qua email để trao đổi thêm và xác nhận nội dung | XN · Khách tự làm |
| | Reader là người gửi email này | GĐ ("chúng mình" ở bước 2 của Querent) · Khách tự làm |
| | Thời hạn phản hồi đầu tiên | GĐ (Q-M18) · Khách tự làm |
| 3. **Chờ thanh toán** | Gửi thông tin chuyển khoản cho Querent | XN · Khách tự làm |
| | Ai gửi thông tin chuyển khoản (Q-M21) | GĐ (Q-M21) · Khách tự làm |
| | Ghi mã đăng ký trong nội dung chuyển khoản (F-B07) | ĐX · Bỏ (Q-M04): ngoài phạm vi website |
| 4. **Đã thanh toán** | UP thấy tiền về và xác nhận thanh toán | XN · Khách tự làm |
| | Cách UP báo cho Reader | GĐ (Q-M12) · Khách tự làm |
| 5. **Đang thực hiện** | Reader trải bài và ghi âm phần luận giải riêng cho Querent. Chuẩn bị kết quả theo mục "khách nhận được gì" của gói: Tarot basic là file ghi âm MP3 và ảnh trải bài; các gói khác chờ file mô tả gói, có thể gồm PDF hoặc bản tổng kết, bài thực hành thiền nếu có | XN (Q-C05) · Khách tự làm |
| 6. **Đã gửi kết quả** | Gửi kết quả qua email trong 3–5 ngày kể từ ngày Querent hoàn thành thanh toán. Ngày làm việc hay ngày lịch: khách chưa nói | XN (Q-A09, 30/11/2026) · Khách tự làm |
| | File trên 25 MB gửi bằng link Drive | GĐ · Khách tự làm |
| 7. **Đồng hành** | Querent phản hồi hoặc gửi câu hỏi bổ sung qua email, trong phạm vi của gói | XN (Q-M14) · Khách tự làm |
| 8. **Đã đóng / Đã huỷ** | Kết thúc đăng ký. Huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài. Mốc tính 3 ngày và việc Querent tự huỷ: khách chưa nói. Website chỉ đăng quy định | XN (Q-M08, 30/11/2026) · Khách tự làm |

Tên các trạng thái và việc theo dõi chúng trong sheet là **ĐX · Bỏ** (F-B07, Q-M04): ngoài phạm vi website. Sơ đồ dưới đây chỉ để tham khảo; khách tự theo dõi đăng ký theo cách của mình. Giá trị lưu trong sheet: [data-model.md](data-model.md) mục 4. Tên trạng thái trong sơ đồ viết không dấu do giới hạn của Mermaid.

```mermaid
stateDiagram-v2
    [*] --> DaGui
    DaGui --> DangLamRo: nhóm email cho Querent
    DaGui --> ChoThanhToan: yêu cầu đã rõ
    DangLamRo --> ChoThanhToan: đã xác nhận nội dung, gửi thông tin chuyển khoản
    DangLamRo --> DaHuy: ngoài phạm vi hoặc Querent rút lại
    ChoThanhToan --> DaThanhToan: UP xác nhận tiền về
    ChoThanhToan --> DaHuy: sau 3 ngày chưa thanh toán (Q-M08)
    DaThanhToan --> DangThucHien: Reader bắt đầu
    DangThucHien --> DaGuiKetQua: đã email kết quả
    DaGuiKetQua --> DongHanh: Querent hỏi thêm trong phạm vi gói
    DongHanh --> DaDong
    DaGuiKetQua --> DaDong
    DaHuy --> [*]
    DaDong --> [*]
```

### UF-08 · Cập nhật nội dung (admin)

Admin tự thay ảnh, mô tả, audio và giá là XN (§III.7). Mỗi Reader tự quản lý nội dung hồ sơ của mình trên trang quản trị (XN, Q-A05, CON-17). Khách đã chốt (XN, Q-A21, 30/11/2026):
- Trang quản trị miễn phí, không chặn quyền theo Reader. Mỗi Reader chỉ sửa phần của mình theo thoả thuận. Việc một Reader vẫn sửa được hồ sơ của Reader khác là rủi ro khách đã chấp nhận (TR-18).
- Chủ dự án sửa nội dung chung: gói, giá, các trang chung, thông điệp vũ trụ (Q-A21). Danh sách chủ đề chỉ là nội dung, sửa như nội dung chung (Q-A16).

Từ v0.5, nền tảng là phương án F ([requirements-analysis.md](requirements-analysis.md) mục 6; thiết kế ở [docs/architecture/](../architecture/)). Người bảo trì kỹ thuật (Việt Anh, Q-M19) chọn phương án này ngày 30/11/2026, thay cho phương án A. Các bước dưới đây theo phương án F:

1. Reader hoặc chủ dự án mở trang quản trị, nhập email, nhận mã OTP qua email rồi nhập mã. Không có mật khẩu, không cần tài khoản GitHub. Phiên đăng nhập giữ khoảng 30 ngày (GĐ).
2. Sửa một mục. Reader sửa hồ sơ của mình, ví dụ thay ảnh, mô tả, audio. Reader không có link đặt lịch riêng để sửa (Q-M22). Chủ dự án sửa nội dung chung, ví dụ đổi giá gói hoặc thêm thông điệp vũ trụ (Q-A21).
3. Bấm lưu. Thay đổi hiện lên website ngay; mở link "Xem trên website" để kiểm tra trên điện thoại. Mọi thay đổi được ghi vào nhật ký: ai sửa, lúc nào, bản trước và sau.
4. **Nếu Reader, gói hoặc chủ đề thay đổi, khách tự cập nhật các lựa chọn trong Google Form cho khớp** (Khách tự làm, TR-02). Nếu link form đổi, chủ dự án sửa `booking_form_url` trên trang cài đặt của trang quản trị (F-AD10) rồi thử lại các nút "Đặt lịch" (EX-20). Chỉ chủ dự án sửa được cài đặt chung.

### UF-09 · Thêm hoặc tạm dừng một Reader

Brief ghi "hiện tại có 3 reader". Khách đã chốt: hiện có 3 Reader nhận trải bài là Mèo, Lan Uyên, Jane (XN, Q-C01); Minh Thư không xuất hiện trên website. Thêm hoặc bớt Reader không cần sửa code (XN, CON-14). Thêm một Reader (GĐ) cần:
- Trên website:
  - một mục Reader. Không cần mã Reader (trường `code`, VAL-12: Bỏ, Q-M22)
  - các gói Reader đó nhận
  - link đặt lịch riêng của Reader: **Bỏ** (VAL-24, Q-M22). Nút "Đặt lịch" của Reader mới dùng link form chung trong cài đặt chung, không phải nhập gì thêm
  - quyền vào trang quản trị: người bảo trì kỹ thuật thêm email của Reader (phương án F) để Reader tự sửa hồ sơ (CON-17, Q-A21)
- Ngoài website, **Khách tự làm** (Q-M04, Q-A04):
  - một lựa chọn Reader trong Google Form chung (Q-M22), cùng mục rẽ nhánh nếu có dùng
  - một bộ lọc và label Gmail
  - quyền truy cập hộp thư

Tạm dừng một Reader (ĐX, F-AD12): ẩn nút đặt lịch của Reader trên website. Gỡ Reader khỏi form là Khách tự làm. Q-M11 hỏi có cần tính năng này không.

## 4. Quy tắc nghiệp vụ

| ID | Quy tắc | Loại | Nguồn | Áp dụng tại |
|---|---|---|---|---|
| BR-01 | Không xem về tình cảm. Chủ đề được xem: phát triển bản thân, công việc, kinh doanh, gia đình, các mối quan hệ, tài chính. Danh sách chủ đề chỉ là nội dung, dùng cho mọi gói; không cần chốt số chủ đề (XN, Q-A16, 30/11/2026). Ranh giới: quan hệ gia đình, bạn bè, đồng nghiệp được xem; người yêu và hẹn hò không xem; website ghi rõ ranh giới này (XN, Q-A01, 30/11/2026). Quan hệ vợ chồng: khách chưa nói rõ | XN | §II, Q-A01 | Nội dung trang (VAL-15), Reader sàng lọc. Lựa chọn trong form: Khách tự làm (Q-M04) |
| BR-02 | Tarot basic gồm 1–3 câu hỏi đơn giản và ngắn, giá 99K | XN | §II.1.1 | Dữ liệu gói, Reader sàng lọc |
| BR-03 | Bộ Tarot có 78 lá, tương ứng các số 0–77 | XN | §IV.4.3.2 | Nội dung hướng dẫn trải bài, chỉ hiển thị. Website không kiểm tra số (Q-A07); Reader tự làm việc với Querent (Q-C09) |
| BR-04 | Số lượng số cần chọn theo chủ đề: công việc – tài chính 4, mối quan hệ 5, phát triển bản thân 7 | XN | §IV.4.3.2 | Nội dung hướng dẫn trải bài, chỉ hiển thị (Q-A07). Kinh doanh, gia đình và Tarot chuyên sâu: Q-C04, Q-A19 |
| BR-05 | Không chọn hai số trùng nhau cho cùng một chủ đề | XN | §IV.4.3.2 | Nội dung hướng dẫn trải bài, chỉ hiển thị. Website không kiểm tra (Q-A07); Reader tự làm việc với Querent (Q-C09) |
| BR-06 | Mỗi đăng ký chỉ định một Reader, và tiêu đề email thông báo có tên hoặc mã của Reader đó | XN · Khách tự làm (Q-M04) | §III.8, Dành cho Reader | Querent chọn Reader trong Google Form chung (Q-M22); thông báo email do khách tự thiết lập (INT-04). Phía website: nút "Đặt lịch" trên thẻ Reader và trang gói mở đúng link form chung lấy từ cấu hình (`booking_form_url`, VAL-23). Link riêng của từng Reader (VAL-24): Bỏ (Q-M22) |
| BR-07 | Querent và Reader trao đổi qua một địa chỉ email chung duy nhất | XN · Khách tự làm (Q-A04, Q-C08) | §III.8 | Vận hành |
| BR-08 | Trao đổi trước khi quyết định trải bài qua Messenger, điều hướng về fanpage | XN | §III.8 | Link trên website. Không có chatbot (Q-A02) |
| BR-09 | Thanh toán bằng chuyển khoản vào tài khoản do UP đứng tên (XN). Chỉ trải bài sau khi đã xác nhận thanh toán (GĐ, suy từ thứ tự bước 3–4 của Querent). Huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài (XN, Q-M08, 30/11/2026). Mốc tính 3 ngày và việc Querent tự huỷ: khách chưa nói | XN · thứ tự GĐ · Khách tự làm (Q-M04) | Dành cho Reader §2, Cách thức đăng ký cho Querent, Q-M08 | Vận hành. Website chỉ đăng quy định huỷ và hoàn tiền (Q-M08) |
| BR-10 | Kết quả gửi qua email trong 3–5 ngày kể từ ngày Querent hoàn thành thanh toán (XN, Q-A09, 30/11/2026): audio hoặc PDF tuỳ gói, kèm ảnh trải bài; có thể có bản tổng kết và bài thực hành thiền. Tarot basic: file ghi âm MP3 và ảnh trải bài; các gói khác chờ file mô tả gói (Q-C05). Ngày làm việc hay ngày lịch: khách chưa nói; website ghi "3–5 ngày" theo brief | XN · gửi kết quả: Khách tự làm (Q-M04) | §IV.4.3, Dành cho Reader, Q-A09 | Mục "khách nhận được gì" và thời gian trả kết quả trên trang gói (Q-C05, Q-A09). Gửi kết quả: vận hành |
| BR-11 | Querent được phản hồi hoặc hỏi bổ sung qua email, trong phạm vi của từng gói | XN · Khách tự làm (Q-M04) | Dành cho Reader | Vận hành (Q-M14) |
| BR-12 | Mỗi gói có trang con riêng, liệt kê các Reader nhận gói đó (theo Q-M03). Trang chủ hiện thẻ dẫn tới các trang gói (Q-C07) | XN (Q-C07, 30/11/2026) | §II, §IV.3 | Website |
| BR-13 | Mỗi thẻ Reader có ảnh thay được, phần chi tiết mở rộng kèm ảnh bộ bài, audio giới thiệu và nút "Đặt lịch". Nút mở link Google Form chung, giống nút "Đặt lịch" trên trang gói (Q-M22); không có đặt lịch theo khung giờ (Q-C06) | XN (Q-M22, 30/11/2026) | §IV.2.3 | Website, admin |
| BR-14 | Querent kết nối năng lượng với Reader bằng cách nghe file hướng dẫn của Reader trước khi bốc bài. File hướng dẫn kết nối là trường audio riêng, Reader có thể tải cùng một file với audio giới thiệu (Q-A14) | XN (Q-A14, 30/11/2026) | §IV.4.3.1 | Nội dung trang |
| BR-15 | Thông điệp vũ trụ là ngẫu nhiên, dạng blessing, chỉ có chữ. Mỗi ngày Querent nhận một thông điệp, không đổi mỗi lần mở trang (XN, Q-A08, 30/11/2026). Ba Reader viết các thông điệp, số lượng chưa có (XN, Q-M07). Trong ngày mọi người thấy cùng một thông điệp hay mỗi người một thông điệp riêng: Q-A22; mặc định là mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó (GĐ) | XN · chung hay riêng GĐ (Q-A22) | §IV.5, Q-A08 | Website (F-U01). Chủ dự án quản lý danh sách thông điệp (Q-A21) |
| BR-16 | Admin tự thay ảnh, mô tả, audio và giá không cần lập trình viên. Mỗi Reader tự quản lý hồ sơ của mình (Q-A05, CON-17). Không chặn quyền theo Reader: mỗi Reader chỉ sửa phần của mình theo thoả thuận (TR-18 là rủi ro khách đã chấp nhận). Chủ dự án sửa nội dung chung: gói, giá, các trang chung, thông điệp vũ trụ (XN, Q-A21, 30/11/2026), và cài đặt chung trên trang quản trị (F-AD10, theo quyết định của người bảo trì kỹ thuật). Người sửa đăng nhập bằng email và mã OTP (phương án F, v0.5) | XN | §III.7, Q-A21 | Admin |
| BR-17 | Hiển thị nguyên văn 5 bước "Cách thức đăng ký cho Querent" và đoạn hướng dẫn chọn Reader bằng trực giác. Ngoại lệ duy nhất: bước 1 hiển thị "Chọn gói trải nghiệm, reader và điền form đăng ký." (bỏ "trên website"), do khách sửa ở vòng 2, 30/11/2026; website-spec.md giữ nguyên câu cũ. Mục "Dành cho Reader" là quy trình nội bộ, không hiển thị trên website (XN, Q-A20, 30/11/2026) | XN | CLAUDE.md (nội dung chốt), §IV.4.2, khách sửa bước 1 (vòng 2, 30/11/2026) | Trang quy trình, Trang chủ |
| BR-18 | Mỗi Reader tự viết và chuẩn bị nội dung giới thiệu về mình | XN | §IV.2.3 | Reader tự nhập trên trang quản trị (Q-A05, CON-17). Nội dung còn thiếu: Q-M06 |
| BR-19 | Toàn bộ phí thu được dùng cho phục vụ của nhà Ba; tài khoản nhận phí do UP đứng tên và chịu trách nhiệm | XN | §I.3 | Vận hành, khách tự làm. Pháp lý và thuế: khách tự lo (Khách tự làm, Q-M20, TR-16). Có công bố trên website không: Q-A12 |

## 5. Logic hiển thị và phân luồng

| Chủ đề | Logic | Loại |
|---|---|---|
| Trang chủ | Website có 5 mục; Trang chủ hiện mục 2–5. "Nguyên tắc trải bài" đặt ở Trang chủ (F-H06) | XN (Q-C03, 30/11/2026) |
| Reader trên website | Chỉ hiện Mèo, Lan Uyên, Jane. Không hiện Minh Thư (Q-C01) và không đưa tên Hiền Minh lên website; Hiền Minh là Mèo (Q-C02) | XN (Q-C01, Q-C02, 30/11/2026) |
| | Danh sách Reader đọc từ nội dung; thêm hoặc bớt Reader không cần sửa code (CON-14) | XN (Q-C01, 30/11/2026) |
| | Dịch vụ riêng của Reader (trải bài trực tiếp, Reiki, coaching; F-S04) chưa hiển thị trên thẻ Reader và trang gói; khách sẽ cập nhật sau | XN · Chưa làm (Q-A13) |
| Danh mục gói | Nhóm 1 (Tarot basic, Bản đồ sao cơ bản, Tarot chuyên sâu), nhóm 2 (Gọi tên vòng lặp tâm thức), nhóm 3 (Giải mã sứ mệnh và bài học linh hồn) | XN (Q-M03, 30/11/2026) |
| | Mỗi gói một trang riêng; Trang chủ hiện thẻ dẫn tới các trang gói | XN (Q-C07, 30/11/2026) |
| | Không hiện nhóm 4 "Chữa lành" dù brief có | Bỏ (Q-M03, 30/11/2026) |
| | Không có gói Kinh Dịch riêng. Kinh Dịch là công cụ Mèo dùng trong các gói Tarot; mục hướng dẫn Kinh Dịch vẫn giữ | XN (Q-C11, 30/11/2026) |
| Reader trên trang gói | Hiện các Reader nhận gói đó: Tarot basic, Tarot chuyên sâu, nhóm 2, nhóm 3 có Mèo, Lan Uyên, Jane; Bản đồ sao cơ bản chỉ có Lan Uyên | XN (Q-M03, 30/11/2026) |
| | Chỉ hiện Reader đang nhận đăng ký (F-AD12) | ĐX |
| | Không có Reader nào nhận gói: EX-10 | GĐ |
| Chủ đề | Danh sách chủ đề chỉ là nội dung hiển thị, dùng cho mọi gói, không có tình cảm (BR-01, VAL-15). Không cần chốt số chủ đề; chủ dự án sửa như nội dung chung (Q-A16, Q-A21). Website ghi rõ ranh giới với tình cảm (Q-A01) | XN (Q-A16, Q-A01, 30/11/2026) |
| Kết quả nhận được | Mỗi trang gói có mục riêng ghi khách nhận được gì. Tarot basic: file ghi âm MP3 và ảnh trải bài. Các gói khác: chờ file mô tả gói của khách | XN (Q-C05, 30/11/2026) |
| | Thời gian trả kết quả ghi "3–5 ngày" theo brief, kèm "kể từ ngày hoàn thành thanh toán" | XN (Q-A09, 30/11/2026) |
| Quy định huỷ và hoàn tiền | Website đăng quy định: huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài. Vận hành do khách tự làm | XN (Q-M08, 30/11/2026) |
| Trang quy trình | Hiện nguyên văn 5 bước đăng ký, riêng bước 1 theo câu khách đã sửa (BR-17) | XN (vòng 2, 30/11/2026) |
| | Không hiện mục "Dành cho Reader" vì là quy trình nội bộ. Các ý Querent cần biết (kết quả nhận được, đồng hành sau trải nghiệm) đã có ở trang gói và trang quy trình | XN (Q-A20, 30/11/2026) |
| Giá | Hiển thị theo VND, vd. `99.000đ` (brief viết "99K") | GĐ |
| | Mọi Reader nhận cùng một gói thì đồng giá | GĐ (Q-M01) |
| | Gói chưa có giá: EX-11 | GĐ |
| Nút đặt lịch trên thẻ Reader | Mở link Google Form chung của khách ra ngoài website: không nhúng form, không chọn khung giờ (Q-M04, Q-C06). Querent tự chọn Reader trong form | XN (Q-M04, Q-C06, Q-M22, 30/11/2026) |
| | Dùng link form chung lấy từ cài đặt chung (`booking_form_url`, VAL-23). Không dùng link riêng của Reader (VAL-24) và không điền sẵn Reader (F-B02) | XN (Q-M22, 30/11/2026) · VAL-24, F-B02: Bỏ (Q-M22) |
| Nút đặt lịch trên trang gói | Mở cùng link Google Form chung như nút trên thẻ Reader. Không điền sẵn gói và Reader (F-B02: Bỏ); Querent chọn Reader trong form | XN (Q-M22, 30/11/2026) |
| Nút đặt lịch ở Trang chủ và trang Quy trình | Dẫn tới danh sách Reader ở trang Về chúng tôi để Querent chọn Reader, rồi bấm "Đặt lịch" trên thẻ Reader | XN (Q-M22, 30/11/2026) |
| Tiêu đề email thông báo | Có tên hoặc mã Reader | XN · Khách tự làm (Q-M04) |
| | Định dạng `[TMT][<READER_CODE>] <gói> · <tên Querent>`; mã viết bằng chữ không dấu (vd. `MEO`, `LANUYEN`, `JANE`) để bộ lọc Gmail không bị ảnh hưởng bởi dấu. Mã này là giá trị khách tự đặt cho lựa chọn Reader trong form; website không lưu mã Reader (trường `code`: Bỏ, Q-M22). Chỉ là gợi ý để khách tham khảo khi thiết lập | GĐ · Khách tự làm (Q-M04) |
| | Thêm mã đăng ký vào cuối tiêu đề (F-B07) | ĐX · Bỏ (Q-M04): ngoài phạm vi website |
| Thông điệp vũ trụ | Chọn ngẫu nhiên một thông điệp, chỉ có chữ. Mỗi ngày một thông điệp: mở lại trang trong cùng ngày không đổi thông điệp (Q-A08) | XN (Q-A08, 30/11/2026) |
| | Trong ngày mọi người thấy cùng một thông điệp, hay mỗi người một thông điệp riêng: Q-A22. Mặc định: mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó | GĐ (Q-A22) |
| | Chỉ chọn trong các thông điệp đang bật | GĐ |
| | Tránh lặp lại thông điệp đã hiện ngày hôm trước | ĐX |
| | Nút rút thông điệp khác (F-U02) | ĐX · Bỏ (Q-A08) |

## 6. Trường hợp ngoại lệ

Cách xử lý dưới đây là của người phân tích. Cột "Loại" là loại của **cách xử lý**: GĐ nếu suy ra từ một yêu cầu XN, ĐX nếu là cơ chế mới. Từ v0.3, ngoại lệ thuộc Google Form, email và thanh toán là **Khách tự làm** (CON-13): giữ để khách tham khảo, website không xử lý. Từ v0.4, ngoại lệ về link riêng của từng Reader và điền sẵn form là **Bỏ** (Q-M22), vì nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng một Google Form chung.

| ID | Tình huống | Cách xử lý | Loại | Liên quan |
|---|---|---|---|---|
| EX-01 | Querent gửi form hai lần | Có hai dòng trong sheet. Reader gộp lại dựa vào email và thời gian gửi | GĐ · Khách tự làm (Q-M04) | — |
| EX-02 | Reader không nhận gói Querent đã chọn | Website chỉ hiện Reader nhận gói đó (Q-M03). Querent tự chọn Reader và gói trong Google Form chung (Q-M22); form không phải lúc nào cũng chặn được (TR-03). Reader làm rõ qua email | GĐ · Khách tự làm (Q-M04) | Q-M03, Q-M22 |
| EX-03 | Câu hỏi tình cảm gửi dưới chủ đề "các mối quan hệ" | Website ghi rõ ranh giới: người yêu và hẹn hò không xem (Q-A01). Nếu vẫn gửi, Reader từ chối, hoặc gợi ý Querent đổi hướng câu hỏi, qua email | GĐ · Khách tự làm | BR-01, Q-A01 |
| EX-04 | Không thấy tiền về | Huỷ đăng ký nếu sau 3 ngày chưa thanh toán (XN, Q-M08). Có nhắc Querent trước khi huỷ không và mốc tính 3 ngày: khách chưa nói | XN (Q-M08, 30/11/2026) · Khách tự làm | Q-M08 |
| EX-05 | Chuyển khoản thiếu mã đăng ký hoặc sai số tiền | UP không đối chiếu được. Email hướng dẫn thanh toán yêu cầu ghi mã đăng ký trong nội dung chuyển khoản. Mã đăng ký do script cấp (F-B07) đã bỏ; khách tự đối chiếu | ĐX · Bỏ (Q-M04): ngoài phạm vi website | F-B07, Q-M13 |
| EX-06 | Email của Querent gõ sai, thư bị trả về | Không liên hệ được, trừ khi form thu thêm số điện thoại hoặc Zalo. Form thu trường nào do khách quyết | GĐ · Khách tự làm (Q-M04) | Q-M04 |
| EX-07 | File kết quả trên 25 MB | Gmail gửi dạng link Drive. Quyền chia sẻ phải cho Querent mở được | GĐ · Khách tự làm | TR-08 |
| EX-08 | Reader tạm thời không nhận được (bận, nghỉ) | Chưa có cơ chế. Đề xuất tính năng tạm dừng (F-AD12) | ĐX | Q-M11 |
| EX-09 | Form mở trong trình duyệt của Zalo hoặc Facebook | Form không bắt buộc đăng nhập Google. Khách tự cấu hình form | GĐ · Khách tự làm (Q-M04) | F-B10, TR-06 |
| EX-10 | Gói chưa có Reader nào nhận | Trang gói hiện "Sắp ra mắt", không có nút đặt lịch. Hiện mọi gói đều có Reader nhận (Q-M03) | GĐ | Q-M03 |
| EX-11 | Gói chưa có giá | Hiện "Liên hệ" và dẫn tới Messenger | GĐ | Q-M01 |
| EX-12 | Audio không phát được (mạng yếu, trình duyệt trong ứng dụng chặn) | Hiện thông báo ngắn kèm link mở file trực tiếp | ĐX | F-G05 |
| EX-13 | Danh sách thông điệp vũ trụ trống hoặc tất cả đều tắt | Trang chủ ẩn khối thông điệp. Ngoại lệ: trang Thông điệp vũ trụ (`/thong-diep-vu-tru`) không ẩn mà hiện lá thông điệp trống kèm lời nhắn, để trang không bị rỗng (theo quyết định của người bảo trì kỹ thuật (02/12/2026), DS-133). Admin không được tắt thông điệp cuối cùng (VAL-17) | GĐ | F-U01, DS-133 |
| EX-14 | Querent chọn Option 1 nhưng vẫn muốn nhập số, hoặc chọn Option 2 mà không nhập số | Reader tự làm việc với Querent để thống nhất cách bốc (Q-C09, Q-A07). Website không có phần nhập số. Form có rẽ nhánh hay không là việc của khách | GĐ · Khách tự làm (Q-A07) | F-B03, VAL-07, VAL-08 |
| EX-15 | Số ngoài 0–77, sai số lượng theo chủ đề, hoặc có số trùng | Website không kiểm tra số. Reader tự làm việc với Querent để chọn lại (Q-C09, Q-A07) | GĐ (quy tắc XN) · Khách tự làm (Q-A07) | BR-03 đến BR-05, VAL-08 |
| EX-16 | Querent tự bốc cho chủ đề chưa có số lá (kinh doanh, gia đình) | Hướng dẫn trên website chưa ghi số lá cho hai chủ đề này. Reader tự làm việc với Querent (Q-C09). Bổ sung hướng dẫn khi có file mô tả gói | GĐ (Q-C04) · Khách tự làm (Q-C09) | Q-C04 |
| EX-17 | Querent sửa Reader đã điền sẵn sang Reader khác | Không còn xảy ra: form chung không điền sẵn Reader (Q-M22). Querent tự chọn Reader trong form; tiêu đề email lấy theo giá trị Querent gửi | GĐ · Bỏ (Q-M22) | BR-06, TR-03, Q-M22 |
| EX-18 | Tarot basic có 2–3 câu hỏi thuộc các chủ đề khác nhau | Mỗi đăng ký một chủ đề; Reader làm rõ qua email | GĐ · Khách tự làm | Q-A10, A-01 |
| EX-19 | Quá 5 ngày kể từ ngày hoàn thành thanh toán (Q-A09) chưa gửi kết quả | Reader email báo Querent thời gian dự kiến | ĐX · Bỏ (Q-M04): ngoài phạm vi website | Q-A09 |
| EX-20 | Link form thay đổi hoặc form đã đóng nhận phản hồi | Mọi nút "Đặt lịch" trên thẻ Reader và trang gói dẫn tới form lỗi vì dùng chung một link (Q-M22). Chủ dự án sửa `booking_form_url` trên trang cài đặt của trang quản trị (F-AD10) và thử lại các nút sau mỗi thay đổi form; không phải deploy lại | GĐ | TR-02, F-AD10, VAL-23, Q-M22 (VAL-24: Bỏ) |
| EX-21 | Apps Script lỗi (hết hạn mức, mất quyền) | Chỉ áp dụng nếu khách dùng Apps Script để đưa tên hoặc mã Reader vào tiêu đề email. Không có email gắn tên hoặc mã Reader, nhưng phản hồi vẫn lưu trong sheet. Bật thông báo lỗi của script và kiểm tra sheet định kỳ | GĐ · Khách tự làm (Q-M04) | TR-01, INT-04 |
| EX-22 | Câu hỏi về sức khoẻ, pháp lý hoặc đầu tư | Reader giới hạn câu trả lời trong phạm vi chiêm nghiệm. Miễn trừ trách nhiệm nằm trong Google Form do khách tự làm (Q-M09); website không có tuyên bố riêng (F-G13 bỏ) | ĐX · Bỏ (Q-M09) | F-G13, Q-M09 |
| EX-23 | Querent muốn huỷ hoặc hoàn tiền sau khi đã chuyển khoản | Không hoàn tiền khi Reader đã bắt đầu trải bài (XN, Q-M08). Trước khi Reader bắt đầu và cách Querent tự huỷ: khách chưa nói. Website chỉ đăng quy định | XN (Q-M08, 30/11/2026) · Khách tự làm | Q-M08 |
| EX-24 | Querent không nghe được file hướng dẫn trước khi bốc bài | Vẫn đăng ký được. Website và form không kiểm tra bước nghe | GĐ | BR-14 |
