# Câu hỏi mở: yêu cầu còn thiếu, chưa rõ và mâu thuẫn

**Nguồn:** [website-spec.md](../website-spec.md) · **Trạng thái:** v0.4 · cập nhật 30/11/2026 theo câu trả lời vòng 2 của khách hàng · các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng

**Mức ưu tiên**
- **P1**: chặn việc thiết kế hoặc xây dựng.
- **P2**: chặn việc ra mắt (nội dung hoặc vận hành).
- **P3**: có thể quyết sau khi ra mắt.

Cột "Mặc định đề xuất" là **GĐ**: bộ tài liệu dùng tạm cho đến khi có câu trả lời. Mặc định không thêm chức năng ngoài brief; chức năng ngoài brief nằm ở [feature-list.md](feature-list.md) mục 11. Khi khách hàng chốt một câu, thay nội dung cột này bằng quyết định và cập nhật các tài liệu liên quan.

**Trạng thái câu hỏi** (từ v0.3) ghi ở đầu cột "Mặc định đề xuất". Câu không có dấu là câu còn mở.
- **Đã chốt (ngày):** khách đã trả lời. Nội dung cột là quyết định (XN), không còn là mặc định.
- **Đã chốt (ngày), ngoài phạm vi website:** khách trả lời rằng việc này do khách tự làm ngoài website (Google Form, Gmail, thanh toán, làm việc trực tiếp với Querent). Website chỉ giới thiệu thông tin và dẫn link tới form (CON-13).
- **Ngoài phạm vi website (ngày):** khách không trả lời trực tiếp, nhưng câu hỏi chỉ liên quan việc vận hành khách tự làm (CON-13). Giữ để tham khảo, tài liệu không chờ câu trả lời.
- **Chốt một phần (ngày):** phần đã chốt là XN. Phần **Còn mở** vẫn dùng mặc định GĐ. Mức ưu tiên ghi theo phần còn mở.
- **Hoãn (ngày):** khách sẽ trả lời sau. Mặc định tạm vẫn là GĐ.

Khách trả lời hai vòng trong cùng ngày 30/11/2026. Câu chốt ở vòng 1 ghi "(30/11/2026)"; câu chốt ở vòng 2 ghi "(30/11/2026, vòng 2)".

Không xoá câu nào, mã giữ nguyên. Câu đã đóng (đã chốt hoặc ngoài phạm vi) giữ mức ưu tiên và lý do lúc hỏi. Ở các tài liệu khác, mục chịu ảnh hưởng mang dấu "Khách tự làm" hoặc "Bỏ" cạnh nhãn. Từ v0.4 có thêm dấu "Chưa làm": yêu cầu vẫn đúng nhưng không làm ở lần xây dựng này, khách sẽ quyết sau (vd. Q-A02, Q-A13).

**Tổng số:** 55 câu. Đã chốt 24 (9 ở vòng 1, gồm Q-A17; 15 ở vòng 2). Ngoài phạm vi website 11 (7 câu P1 khách trả lời ở vòng 1, Q-M12, Q-M21, cùng Q-M10 và Q-M20 ở vòng 2). Chốt một phần 3. Hoãn 3. Còn mở 14. Số câu còn phải trả lời (còn mở, hoãn và phần còn mở của câu chốt một phần) là 19: 0 P1, 9 P2, 10 P3. Phần còn mở của Q-A08 được hỏi ở Q-A22 nên chỉ tính một lần. Câu mới trong v0.4: Q-A22 (v0.3: Q-A21, Q-M22; v0.2: Q-C11, Q-A15 đến Q-A20, Q-M21).

## Cần quyết trước khi bắt đầu thiết kế (P1 còn mở)

Không còn câu P1 nào mở. Ba câu P1 còn mở ở v0.3 đã chốt ở vòng 2 (30/11/2026): Q-M15 (nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ), Q-A21 (phân quyền trên trang quản trị, phương án A) và Q-M22 (một Google Form chung). Các câu còn lại là P2 (chặn ra mắt) hoặc P3.

## Khách đã trả lời ngày 30/11/2026

Khách trả lời hai vòng trong ngày 30/11/2026. Quyết định của từng câu ghi ở cột "Mặc định đề xuất" trong mục 1–3.

### Vòng 1

Khách trả lời cả 22 câu P1 của v0.2.

| Nhóm | Câu | Ghi chú |
|---|---|---|
| Đã chốt (8) | Q-C01, Q-C02, Q-C05, Q-C06, Q-C11, Q-A02, Q-A05, Q-M03 | Phần chưa trả lời của Q-A05 chuyển sang Q-A21 (mới ở v0.3, chốt ở vòng 2). Phần giá theo Reader của Q-M03 chuyển sang Q-M01 |
| Chốt là ngoài phạm vi website (7) | Q-C08, Q-C09, Q-C10, Q-A04, Q-A07, Q-M04, Q-M09 | Khách tự làm form, Gmail, quyền riêng tư; Reader tự làm việc với Querent về bốc bài (CON-13). Theo đó Q-A17 (P2) đã có câu trả lời; Q-M12, Q-M21 (P2) chuyển thành ngoài phạm vi. Nút "Đặt lịch" dẫn tới form nào: Q-M22 (mới ở v0.3, chốt ở vòng 2) |
| Chốt một phần (4) | Q-A16, Q-M10, Q-M19, Q-M15 | Phần còn mở của Q-A16, Q-M10, Q-M19 hạ xuống P2. Phần còn mở của Q-M15 vẫn là P1. Cả bốn câu đã đóng ở vòng 2 |
| Hoãn (3) | Q-C04, Q-A10, Q-A19 | Khách sẽ gửi file mô tả các gói. Hạ xuống P2 vì website không kiểm tra số. Vẫn hoãn ở v0.4 |

### Vòng 2

Khách trả lời trang câu hỏi vòng 2: một mục xác nhận cách hiểu vòng 1 và 21 câu.

**Xác nhận cách hiểu vòng 1:** khách xác nhận đúng 12/13 điểm, trong đó có: Hiền Minh là Mèo (Q-C02), Minh Thư không xuất hiện trên website (Q-C01), bỏ nhóm 4 "Chữa lành" (Q-M03), Q-C05. Điểm 8 khách sửa: câu bước 1 trong "Cách thức đăng ký cho Querent" đổi từ "Chọn gói trải nghiệm, reader và điền form đăng ký trên website." thành "Chọn gói trải nghiệm, reader và điền form đăng ký." (bỏ "trên website"). [website-spec.md](../website-spec.md) không sửa. Đây là **ngoại lệ duy nhất** của phần nội dung dùng nguyên văn; nguồn: khách sửa ở vòng 2, 30/11/2026.

| Nhóm | Câu | Ghi chú |
|---|---|---|
| Đã chốt (14) | Q-C03, Q-C07, Q-A03, Q-A09, Q-A14, Q-A15, Q-A16, Q-A20, Q-A21, Q-M07, Q-M08, Q-M15, Q-M19, Q-M22 | Hết câu P1 còn mở. Q-A21: phương án A, TR-18 là rủi ro khách đã chấp nhận. Q-M22: một Google Form chung; bỏ `booking_url`, VAL-24, `form_entry_ids`, F-B02 và mã Reader. Q-A16: chủ đề chỉ là nội dung |
| Chốt là ngoài phạm vi website (2) | Q-M10, Q-M20 | Khách trả lời "Không cần quan tâm": phí tên miền, người đứng tên các tài khoản, pháp lý và thuế do khách tự lo (TR-14, TR-16) |
| Chốt là chưa làm (1) | Q-A13 | Dịch vụ riêng của Reader chưa làm ở lần xây dựng này, khách sẽ cập nhật sau. Các tài liệu khác ghi dấu "Chưa làm (Q-A13)" |
| Chốt một phần (3) | Q-A01, Q-A08, Q-M05 | Phần còn mở của Q-A01: quan hệ vợ chồng. Phần còn mở của Q-A08 chuyển sang Q-A22 (mới). Phần còn mở của Q-M05: ai thiết kế infographic, khi nào các phần hướng dẫn xong |
| Chưa trả lời (1) | Q-M06 | Giữ là câu còn mở |

Các câu chờ file mô tả gói (Q-C04, Q-A10, Q-A19, Q-M01, Q-M02, Q-M14) không đổi ở vòng 2.

## 1. Mâu thuẫn

| ID | Ưu tiên | Câu hỏi | Vì sao quan trọng | Mặc định đề xuất |
|---|---|---|---|---|
| Q-C01 | P1 | Có bao nhiêu Reader? Brief ghi "hiện tại có 3 reader" nhưng liệt kê 4, người thứ 4 là "X-Factor: Minh Thư … support và trao truyền kinh nghiệm Tarot". Querent có đăng ký với Minh Thư được không? | Bố cục trang Về chúng tôi, lựa chọn trong form, label Gmail | **Đã chốt (30/11/2026):** chỉ Mèo, Lan Uyên và Jane được giới thiệu trên website và nhận trải bài. Minh Thư không xuất hiện trên website; bỏ khối mentor (F-A07). Thiết kế để sau này thêm được Reader (CON-14) |
| Q-C02 | P1 | **Hiền Minh** là ai? Được nhắc là phù hợp với nhóm leader ("Isis và Hiền Minh") và là người viết hướng dẫn Kinh Dịch, nhưng không có trong danh sách Reader. Mèo là Reader dùng Tarot Kinh Dịch. Hiền Minh là tên thật của Mèo, hay là người thứ 5? | Danh sách Reader, ghi tên tác giả hướng dẫn, nội dung đối tượng phù hợp | **Đã chốt (30/11/2026):** Hiền Minh là Mèo. Không đưa tên Hiền Minh lên website. Chỗ brief nhắc Hiền Minh hiểu là Mèo: hướng dẫn Kinh Dịch do Mèo viết; "Isis và Hiền Minh có thể phù hợp với nhóm Leaders, công sở" nghĩa là Jane và Mèo |
| Q-C03 | P2 | §IV ghi "dự kiến có 4 sections/trang con" nhưng liệt kê 5. Trang chủ được yêu cầu hiển thị "các trang/sections 2, 3, 4, 5, 6", nhưng không có mục 6. Có dự định mục thứ 6 không (vd. nguyên tắc trải bài, FAQ, liên hệ)? | Điều hướng, bố cục Trang chủ | **Đã chốt (30/11/2026, vòng 2):** 5 mục. Trang chủ hiển thị mục 2–5. "Nguyên tắc trải bài" đặt ở Trang chủ (F-H06) |
| Q-C04 | P2 | Chủ đề (§II) gồm phát triển bản thân, công việc, kinh doanh, gia đình, các mối quan hệ và tài chính. Số lá (§IV.4) chỉ có cho công việc – tài chính (4), mối quan hệ (5) và phát triển bản thân (7). **Kinh doanh** và **gia đình** chọn bao nhiêu số? Công việc và tài chính là một chủ đề hay hai? | Nội dung hướng dẫn bốc bài trên website. Website chỉ hiển thị, không kiểm tra số (Q-A07) | **Hoãn (30/11/2026):** khách sẽ gửi file mô tả gói. Mặc định tạm: kinh doanh → 4, gia đình → 5; công việc và tài chính tách riêng nhưng đều là 4 |
| Q-C05 | P1 | Kết quả trả về được mô tả khác nhau giữa các mục. §IV.4.3: "audio hoặc pdf (tuỳ từng gói) + ảnh trải bài". Bước 5 của Querent: "file ghi âm và tài liệu". Dành cho Reader: "file MP3, bản tổng kết và bài thực hành thiền (nếu có)". Gói nào trả kết quả gì? | Trang gói, kỳ vọng của khách, khối lượng việc của Reader | **Đã chốt (30/11/2026):** trang mỗi gói có mục riêng ghi khách nhận được gì. Tarot basic: file ghi âm MP3 và ảnh trải bài. Các gói còn lại: chờ file mô tả gói khách sẽ gửi (Q-M01) |
| Q-C06 | P1 | Nút ghi **"Đặt lịch"**, nhưng dịch vụ là từ xa, không có giờ hẹn. Có dịch vụ nào cần khung giờ không (trải bài trực tiếp, Reiki, coaching)? | Có cần công cụ lịch hẹn hay không | **Đã chốt (30/11/2026):** không có đặt lịch theo khung giờ. Nút "Đặt lịch" chỉ dẫn link ra Google Form. Link của từng nút: Q-M22 |
| Q-C07 | P2 | §II và §IV.3 ghi mỗi gói có trang con riêng. §IV.1 lại ghi "cân nhắc" sổ thông tin chi tiết ngay ở Trang chủ *hoặc* làm trang con | Sơ đồ trang, số lượng trang | **Đã chốt (30/11/2026, vòng 2):** mỗi gói một trang con riêng. Trang chủ hiện thẻ dẫn tới các trang đó |
| Q-C08 | P1 | "1 email duy nhất", nhưng mỗi Reader chỉ xử lý Querent của mình. Các Reader có dùng chung một mật khẩu không? | Bảo mật, quyền riêng tư (TR-07) | **Đã chốt (30/11/2026), ngoài phạm vi website:** tài khoản Gmail chung và cách các Reader dùng hộp thư do khách tự làm |
| Q-C09 | P1 | §IV.4 sắp các bước: gói và chủ đề → Reader → nghe audio → chọn số. Các bước của Querent lại là: gói, Reader, form, không có bước bốc bài. Các số được gửi **trong form đăng ký** hay gửi sau qua email? (§IV.4.3.1 cũng ghi "chọn số ở bước ii", nhưng bước ii là chọn Reader.) | Thiết kế form, luồng | **Đã chốt (30/11/2026), ngoài phạm vi website:** Reader tự làm việc với Querent về bốc bài và gửi số. Website không nhận số, không có bộ chọn số và không kiểm tra số. Nội dung hướng dẫn bốc bài trong brief (Option 1/Option 2, 78 lá ứng với 0–77, 4/5/7 số theo chủ đề, không trùng số) vẫn hiển thị trên website |
| Q-C10 | P1 | "Bản đồ sao cơ bản" nằm trong nhóm trải bài theo câu hỏi, và Option 1/Option 2 bốc bài cũng được mô tả cho bản đồ sao. Bản đồ sao cần thông tin ngày sinh, không phải bốc bài. Option 2 hoạt động thế nào với bản đồ sao và Kinh Dịch? | Trường trên form theo từng phương pháp, nội dung hướng dẫn | **Đã chốt (30/11/2026), ngoài phạm vi website:** Reader tự làm việc với Querent về bốc bài và thông tin ngày sinh (bản đồ sao, Kinh Dịch). Website chỉ hiển thị hướng dẫn của từng phương pháp. Nội dung hướng dẫn bản đồ sao và Kinh Dịch: Q-M05 |
| Q-C11 | P1 | Hướng dẫn trải bài có 3 dịch vụ "Tarot, bản đồ sao và Kinh Dịch" (§IV.4.3.2), nhưng danh sách gói (§II) không có gói Kinh Dịch. Mèo dùng bộ "Tarot Kinh Dịch". Kinh Dịch là một gói riêng, hay là công cụ Mèo dùng trong các gói Tarot? | Danh mục gói, lựa chọn trên form, nội dung hướng dẫn | **Đã chốt (30/11/2026):** Kinh Dịch là công cụ Mèo dùng trong các gói Tarot, không phải gói riêng. Mục hướng dẫn Kinh Dịch vẫn giữ trên website |

## 2. Chưa rõ

| ID | Ưu tiên | Câu hỏi | Vì sao quan trọng | Mặc định đề xuất |
|---|---|---|---|---|
| Q-A01 | P2 | "Các mối quan hệ" được xem, nhưng "tình cảm" thì không. Ranh giới ở đâu? Vợ/chồng, người yêu cũ, người mình thích? | Câu chữ trên website, việc Reader từ chối yêu cầu | **Chốt một phần (30/11/2026, vòng 2):** gia đình, bạn bè và đồng nghiệp được xem; người yêu và hẹn hò thì không. Website ghi rõ ranh giới này. Câu chữ trên form do khách tự làm (Q-M04). **Còn mở:** quan hệ vợ chồng (khách để trống ô ghi chú). Mặc định cho phần còn mở: website chỉ ghi ranh giới đã chốt, không nêu riêng trường hợp vợ chồng; Reader tự quyết khi nhận câu hỏi |
| Q-A02 | P1 | §III.4 yêu cầu chèn được "chatbot". Chatbot nào? Meta đã ngừng plugin chat Messenger cho website từ năm 2024 | Phạm vi xây dựng, chi phí | **Đã chốt (30/11/2026):** chỉ có nút mở Messenger của fanpage (link m.me). Chưa làm chatbot trên website |
| Q-A03 | P2 | "Có 2 ứng dụng fb messenger": hai ứng dụng Messenger? Hai trang? Hai tài khoản? | Đích của link | **Đã chốt (30/11/2026, vòng 2):** một fanpage, một link m.me |
| Q-A04 | P1 | "Mua Tk gmail". Gmail là miễn phí. Ý là Google Workspace (email theo tên miền riêng, có phí), dung lượng Google One, hay tạo một Gmail miễn phí mới? | Chi phí, dung lượng (TR-08), uỷ quyền | **Đã chốt (30/11/2026), ngoài phạm vi website:** tài khoản Gmail do khách tự làm |
| Q-A05 | P1 | Ai dùng trang admin (§III.7)? Một người, vài người, hay mọi Reader? Reader có tự sửa hồ sơ của mình không? | Chọn CMS, phân quyền ([user-roles.md](user-roles.md) mục 3) | **Đã chốt (30/11/2026):** mỗi Reader tự quản lý nội dung hồ sơ của mình trên trang quản trị (CON-17). Ai sửa nội dung chung và có cần chặn Reader sửa hồ sơ của nhau không: chuyển sang Q-A21 |
| Q-A06 | P3 | "Bản web có thể cần hoặc không" | Khối lượng thiết kế | Giao diện responsive; không làm thiết kế desktop riêng |
| Q-A07 | P1 | Querent tự bốc bài chỉ là đọc hướng dẫn rồi nhập số vào form, hay cần bộ chọn số / hiệu ứng bốc bài tương tác trên website? | Phạm vi xây dựng. Dù chọn cách nào, phần kiểm tra số đều phải có test (CLAUDE.md) | **Đã chốt (30/11/2026), ngoài phạm vi website:** Reader tự làm việc với Querent về bốc bài. Website không có bộ chọn số, hiệu ứng bốc bài hay kiểm tra số; bỏ F-D05. Hướng dẫn bốc bài trong brief vẫn hiển thị trên website, chỉ hiển thị, không kiểm tra. CLAUDE.md đã bỏ test kiểm tra số |
| Q-A08 | P2 | Thông điệp vũ trụ: khi nào đổi (mỗi lần bấm, mỗi lượt truy cập, mỗi ngày một lần)? Bao nhiêu thông điệp, ai viết, có ảnh không? | Cách hoạt động, khối lượng nội dung | **Chốt một phần (30/11/2026, vòng 2):** thông điệp chỉ có chữ. Ba Reader viết nhiều bộ thông điệp (Q-M07). Mỗi ngày Querent vào trang nhận một thông điệp, không đổi mỗi lần mở trang như mặc định cũ. Danh sách thông điệp là nội dung chung, chủ dự án sửa trên trang quản trị (Q-A21). Nút rút thông điệp khác (F-U02, ĐX): Bỏ, vì trái với "mỗi ngày một thông điệp". **Còn mở:** trong một ngày mọi người thấy cùng một thông điệp, hay mỗi người một thông điệp riêng: hỏi ở Q-A22 (mới). Mặc định cho phần còn mở (Q-A22): mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó |
| Q-A09 | P2 | "3–5 ngày": ngày làm việc hay ngày lịch? Tính từ lúc đăng ký, lúc xác nhận hay lúc thanh toán? | Kỳ vọng của khách, theo dõi hạn | **Đã chốt (30/11/2026, vòng 2):** 3–5 ngày tính từ ngày Querent hoàn thành thanh toán. Ngày làm việc hay ngày lịch: khách không nói. Website ghi "3–5 ngày" theo brief, kèm "kể từ ngày hoàn thành thanh toán", nên website không cần câu trả lời phần này |
| Q-A10 | P2 | Tarot basic là "1–3 câu hỏi … 99K". Cùng giá cho 1 và 3 câu? Với 3 câu thuộc các chủ đề khác nhau, Querent chọn một bộ số cho mỗi câu? | Cách hiển thị giá và mô tả gói Tarot basic | **Hoãn (30/11/2026):** khách sẽ gửi file mô tả gói. Mặc định tạm: đồng giá 99.000đ. Mỗi đăng ký một chủ đề, nên một bộ số |
| Q-A11 | P3 | Đối tượng phù hợp (vd. Jane (Isis) và Mèo hợp với leader và dân công sở, Q-C02; Lan Uyên (Athena) hợp với Querent trẻ): công khai hay chỉ dùng nội bộ? | Nội dung thẻ Reader | Hiển thị nhẹ nhàng, vd. "Phù hợp với…" |
| Q-A12 | P3 | Website có nói phí được dùng cho phục vụ nhà Ba không? Câu chữ thế nào? | Niềm tin, nội dung Về chúng tôi | Một câu ở trang Về chúng tôi; chủ dự án viết |
| Q-A13 | P2 | Querent có đăng ký các dịch vụ riêng của Reader (trải bài trực tiếp, Reiki, coaching) qua cùng form không? Có giá niêm yết không? | Nội dung trang gói và thẻ Reader, mô hình dữ liệu | **Đã chốt (30/11/2026, vòng 2):** khách viết "Bỏ qua phần sản phẩm riêng. Chưa làm. Sẽ update sau". Dịch vụ riêng của Reader (F-S04 và mọi chỗ hiển thị dịch vụ riêng) không làm ở lần xây dựng này; các tài liệu khác ghi dấu "Chưa làm (Q-A13)". Khách sẽ quyết lại sau |
| Q-A14 | P2 | Audio giới thiệu (§IV.2.3.3) và file hướng dẫn kết nối (§IV.4.3.1): một file hay hai? | Khối lượng nội dung, mô hình dữ liệu | **Đã chốt (30/11/2026, vòng 2):** hai trường audio, một cho giới thiệu, một cho hướng dẫn kết nối. Reader có thể tải cùng một file lên cả hai |
| Q-A15 | P2 | Trang instabio (dòng 2 của brief) được tham khảo ở điểm nào: phong cách hình ảnh, cách sắp xếp các khối, hay hình thức một trang link-in-bio? Brief yêu cầu nhiều trang con (§II, §IV.3) nên không thể chỉ là một trang link-in-bio | Hướng thiết kế giao diện | **Đã chốt (30/11/2026, vòng 2):** trang instabio không phải mẫu tham khảo giao diện, chỉ để nội bộ biết nội dung. Hướng thiết kế do nhóm làm website đề xuất (Q-M15). Cấu trúc nhiều trang theo §IV |
| Q-A16 | P2 | Danh sách chủ đề ở §II kết thúc bằng "…". Ngoài 6 chủ đề đã nêu còn chủ đề nào không? Các chủ đề này có áp dụng cho nhóm 2–4 (vòng lặp tâm thức, sứ mệnh linh hồn, chữa lành) không? | Danh sách chủ đề trên website, trang gói | **Đã chốt (30/11/2026, vòng 2):** khách viết "chủ đề không quan trọng, nó sẽ chỉ là content. Bỏ qua". Không cần chốt số chủ đề. Danh sách chủ đề chỉ là nội dung, sửa như nội dung chung (Q-A21); không cần cấu trúc dữ liệu riêng để phục vụ form hay kiểm tra số. Vòng 1 (30/11/2026): các chủ đề dùng cho tất cả các gói (nhóm 1–3; nhóm 4 Chữa lành đã bỏ, Q-M03), không chỉ nhóm 1. Quy tắc không bao giờ có chủ đề tình cảm vẫn giữ (VAL-15) |
| Q-A17 | P2 | Bước 1 ghi "điền form đăng ký trên website". Form nhúng ngay trong trang, hay bấm nút để mở Google Form? | Thiết kế phần đăng ký. Form nhúng cuộn khó trên mobile (TR-03) | **Đã chốt (30/11/2026) theo Q-M04:** nút "Đặt lịch" dẫn link ra Google Form của khách, không nhúng form vào website. Ở vòng 2 khách sửa câu bước 1 thành "Chọn gói trải nghiệm, reader và điền form đăng ký." (bỏ "trên website"), ngoại lệ duy nhất của phần nguyên văn |
| Q-A18 | P3 | §III.4 yêu cầu chèn được link video, nhưng không nói video đặt ở đâu và nói về gì (giới thiệu nhóm, giới thiệu Reader, hướng dẫn trải bài?) | Vị trí và trường dữ liệu cho video | Nền tảng hỗ trợ nhúng video; chưa đặt vị trí nào cho đến khi có video cụ thể |
| Q-A19 | P2 | Số lá theo chủ đề (4 / 5 / 7) áp dụng cho mọi gói Tarot, hay chỉ cho Tarot basic? Tarot chuyên sâu có bốc nhiều lá hơn không? | Nội dung hướng dẫn bốc bài và trang gói. Website chỉ hiển thị, không kiểm tra số (Q-A07) | **Hoãn (30/11/2026):** khách sẽ gửi file mô tả gói. Mặc định tạm: áp dụng cùng số lá cho mọi gói Tarot |
| Q-A20 | P2 | Mục "Dành cho Reader" có hiển thị trên website không, hay chỉ là quy trình nội bộ cho Reader? CLAUDE.md ghi đây là nội dung chốt, dùng nguyên văn | Nội dung trang quy trình | **Đã chốt (30/11/2026, vòng 2):** mục "Dành cho Reader" là quy trình nội bộ, không hiển thị trên website. Các ý Querent cần biết (kết quả nhận được, đồng hành sau trải nghiệm) đã có ở trang gói và trang quy trình |
| Q-A21 | P1 | Mỗi Reader tự quản lý nội dung của mình (Q-A05). Có cần chặn để Reader không sửa được hồ sơ của Reader khác không? Ai sửa nội dung chung (gói, giá, các trang chung, thông điệp vũ trụ)? | Chọn CMS, phương án A hay B ([requirements-analysis.md](requirements-analysis.md) mục 6), chi phí (TR-18) | **Đã chốt (30/11/2026, vòng 2):** không chặn quyền theo Reader; dùng trang quản trị miễn phí. Mỗi Reader tự tạo một tài khoản GitHub miễn phí và chỉ sửa phần của mình theo thoả thuận. Mỗi lần sửa mất vài phút mới hiện lên website. Chủ dự án sửa phần chung: gói, giá, các trang chung, thông điệp vũ trụ. Cài đặt chung (link form) do người bảo trì sửa trong cấu hình (F-AD10 vẫn ĐX). Như vậy khách chấp nhận các điều kiện của phương án A (website riêng và trang quản trị dựa trên Git); TR-18 là rủi ro khách đã chấp nhận. Công cụ cụ thể (vd. Astro, Decap hoặc Sveltia, nơi đặt website) chưa chọn, để tới bước chọn tech stack |
| Q-A22 | P2 | Thông điệp vũ trụ "mỗi ngày một thông điệp" (Q-A08): trong một ngày mọi người xem thấy cùng một thông điệp, hay mỗi người bốc ngẫu nhiên một thông điệp và giữ nguyên tới hết ngày? | Cách chọn thông điệp (F-U01), test thông điệp vũ trụ trong CLAUDE.md | Mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó. Lưu ý: website chỉ nhớ được theo từng trình duyệt, nên cùng một người mở bằng hai trình duyệt (vd. trình duyệt trong Zalo và Chrome) có thể thấy hai thông điệp khác nhau |

## 3. Còn thiếu

| ID | Ưu tiên | Câu hỏi | Vì sao quan trọng | Mặc định đề xuất |
|---|---|---|---|---|
| Q-M01 | P2 | Giá, số câu hỏi tối đa, kết quả trả về và phạm vi đồng hành của mọi gói trừ Tarot basic. Giá của cùng một gói có khác theo Reader không (phần chưa trả lời của Q-M03)? | Chưa hoàn thiện được trang gói | Hiện "Liên hệ" cho đến khi có giá; cân nhắc ra mắt chỉ với các gói đã đủ thông tin. Mỗi gói đồng giá cho mọi Reader. Khách sẽ gửi file mô tả các gói (30/11/2026) |
| Q-M02 | P2 | Nhóm 2 và 3 gồm những gì (Gọi tên vòng lặp tâm thức; Giải mã sứ mệnh và bài học linh hồn)? Hình thức, thời lượng, phương pháp. Reader nhận từng gói đã chốt ở Q-M03; nhóm 4 "Chữa lành" đã bỏ (Q-M03) | Nội dung gói | — (khách sẽ gửi file mô tả các gói, 30/11/2026) |
| Q-M03 | P1 | Reader nào nhận gói nào? Giá có khác theo Reader không? | Offering, rẽ nhánh form | **Đã chốt (30/11/2026):** Mèo nhận Tarot basic, Tarot chuyên sâu, Gọi tên vòng lặp tâm thức (nhóm 2), Giải mã sứ mệnh và bài học linh hồn (nhóm 3). Lan Uyên nhận Tarot basic, Bản đồ sao cơ bản, Tarot chuyên sâu, nhóm 2, nhóm 3. Jane nhận Tarot basic, Tarot chuyên sâu, nhóm 2, nhóm 3. Bản đồ sao cơ bản chỉ Lan Uyên nhận. Bỏ nhóm 4 "Chữa lành" dù brief có. Giá có khác theo Reader không: chưa trả lời, chuyển sang Q-M01 (mặc định đồng giá) |
| Q-M04 | P1 | Form cần trường nào ngoài tên, email, chủ đề và câu hỏi: số điện thoại hoặc Zalo dự phòng? Ngày, giờ, nơi sinh cho bản đồ sao? Tuổi hoặc giới tính? | Thiết kế form, quyền riêng tư | **Đã chốt (30/11/2026), ngoài phạm vi website:** khách có Google Form riêng. Website chỉ dẫn link ra ngoài, không nhúng form (Q-A17). Các trường trên form không thuộc phạm vi |
| Q-M05 | P2 | Hướng dẫn Kinh Dịch (Mèo viết; brief ghi Hiền Minh, Q-C02) và bản đồ sao (UP) chưa viết. Ai thiết kế infographic, khi nào xong? Bản đồ sao cơ bản nay chỉ Lan Uyên nhận (Q-M03): hướng dẫn bản đồ sao vẫn do UP viết như brief, hay Lan Uyên viết? | Trang hướng dẫn trải bài | **Chốt một phần (30/11/2026, vòng 2):** Mèo viết hướng dẫn Kinh Dịch; UP viết hướng dẫn bản đồ sao (như brief). **Còn mở:** ai thiết kế infographic, khi nào các phần hướng dẫn xong. Mặc định cho phần còn mở: chưa có |
| Q-M06 | P2 | Nội dung còn phải viết: mục tiêu, triết lý, "Nguyên tắc trải bài", phần còn lại của "Nội dung chi tiết", cùng giới thiệu, ảnh, ảnh bộ bài và audio của từng Reader | Ra mắt | Checklist nội dung có người phụ trách (TR-15) |
| Q-M07 | P2 | Bản thân các thông điệp vũ trụ: ai viết, bao nhiêu thông điệp? | Thông điệp vũ trụ | **Đã chốt (30/11/2026, vòng 2):** ba Reader (Mèo, Lan Uyên, Jane) viết thông điệp. Số lượng: khách chưa nói, chỉ ghi "nhiều bộ text". Cách thông điệp hiển thị: Q-A08, Q-A22 |
| Q-M08 | P2 | Quy định huỷ, hoàn tiền, đăng ký chưa thanh toán, và hạn thanh toán | Nội dung trên website. Vận hành do khách tự làm (CON-13) | **Đã chốt (30/11/2026, vòng 2):** huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài. Website chỉ đăng quy định này. 3 ngày tính từ lúc nào và việc Querent tự huỷ: khách không ghi; vận hành do khách tự làm (CON-13). Website đăng nguyên câu khách đã chốt, không diễn giải thêm (GĐ) |
| Q-M09 | P1 | Chính sách quyền riêng tư, câu chữ phần đồng ý, thời hạn lưu dữ liệu, ai được xem phản hồi, và tuyên bố trải bài không phải tư vấn y tế, pháp lý hay tài chính | Tuân thủ pháp luật (TR-12) | **Đã chốt (30/11/2026), ngoài phạm vi website:** sự đồng ý, quyền riêng tư và miễn trừ trách nhiệm làm trong Google Form của khách. Khách viết: "Website chỉ có chức năng là giới thiệu thông tin" (CON-13). Không làm tuyên bố miễn trừ trên website; bỏ F-G13 |
| Q-M10 | P2 | Tên miền, ai trả phí (hằng năm), và ai sở hữu lâu dài các tài khoản hosting, Gmail, Form và CMS | Thiết lập, khôi phục (TR-14) | **Đã chốt (30/11/2026, vòng 2), ngoài phạm vi website:** khách tự lo. Khách trả lời "Không cần quan tâm": ai trả phí tên miền và ai đứng tên các tài khoản tên miền, hosting và CMS do khách tự lo (Khách tự làm). Liên quan TR-14. Vòng 1 (30/11/2026): có mua tên miền riêng (CON-16); Gmail và Form do khách tự làm |
| Q-M11 | P3 | Năng lực của Reader: số đăng ký tối đa, ngày nghỉ, tạm dừng nhận | Trường trạng thái, vận hành | Chưa có cơ chế tạm dừng; tính năng tạm dừng là ĐX (F-AD12, UF-09) |
| Q-M12 | P2 | UP báo cho Reader thế nào khi đã nhận tiền? | Vòng đời đăng ký | **Ngoài phạm vi website (30/11/2026):** khách tự vận hành |
| Q-M13 | P3 | Hiện thông tin tài khoản hoặc mã QR trên website, hay chỉ gửi qua email? Nội dung chuyển khoản ghi gì? | Nội dung phần thanh toán | Chỉ gửi qua email, không hiện trên website. Nội dung chuyển khoản do khách tự quyết (CON-13); gợi ý: tên Querent và tên gói |
| Q-M14 | P3 | Phạm vi đồng hành sau trải nghiệm của từng gói: bao nhiêu câu hỏi thêm, trong bao lâu? | Trang gói, khối lượng việc của Reader | — |
| Q-M15 | P1 | Logo, mã màu chính xác, font, phong cách ảnh | Thiết kế giao diện | **Đã chốt (30/11/2026, vòng 2):** khách nhờ nhóm làm website đề xuất rồi góp ý sau; yêu cầu: dễ nhìn. Nhóm làm website đề xuất mã màu, font, phong cách ảnh và logo dạng chữ (tên "The Masters Tarot" viết bằng font đã chọn); không làm logo đồ hoạ. Vòng 1 (30/11/2026): chữ nội dung giữ màu đen để dễ đọc (CON-15). Câu này không còn chặn thiết kế |
| Q-M16 | P3 | Tiếng Anh: khi nào, ai dịch, nội dung nào trước? | Kế hoạch Giai đoạn 2 | — |
| Q-M17 | P3 | Có cần analytics và mục tiêu SEO không? | Thiết lập theo dõi | Không có analytics cho đến khi được duyệt (INT-13 là ĐX) |
| Q-M18 | P3 | Reader phải phản hồi đăng ký mới trong bao lâu? | Kỳ vọng của Querent | Trong 24 giờ |
| Q-M19 | P2 | Ai bảo trì kỹ thuật cho website sau khi ra mắt? | Chọn phương án nền tảng (phương án C đã loại, 30/11/2026) | **Đã chốt (30/11/2026, vòng 2):** người bảo trì kỹ thuật là Việt Anh. Vòng 1 (30/11/2026): có người bảo trì; làm website riêng, không dùng Google Sites (loại phương án C) |
| Q-M20 | P2 | Đã ai kiểm tra khía cạnh pháp lý và thuế của việc công khai bán dịch vụ trải bài chưa, vd. quy định của Việt Nam về mê tín dị đoan và thuế với thu nhập vào tài khoản cá nhân? | TR-16 | **Đã chốt (30/11/2026, vòng 2), ngoài phạm vi website:** khách tự lo. Khách trả lời "Không cần quan tâm": pháp lý và thuế do khách tự lo (TR-16: Khách tự làm, Q-M20) |
| Q-M21 | P2 | Ai gửi thông tin chuyển khoản cho Querent: Reader hay UP? Brief ghi "Thanh toán: Gửi thông tin chuyển khoản và xác nhận thanh toán" nhưng không nói ai gửi | Vòng đời đăng ký, quyền gửi email ([user-roles.md](user-roles.md) mục 3) | **Ngoài phạm vi website (30/11/2026):** khách tự vận hành |
| Q-M22 | P1 | Nút "Đặt lịch" của mỗi Reader dẫn tới đâu: một Google Form chung (khách tự chọn Reader trong form), mỗi Reader một form, hay form chung có điền sẵn tên Reader? Nút "Đặt lịch" trên trang gói dẫn tới đâu? Nút đặt lịch ở trang Quy trình và Trang chủ (không gắn với Reader nào) dẫn tới đâu? | Trường dữ liệu của Reader (`booking_url`), F-A06, F-B02, F-P01, F-H04, F-G12 | **Đã chốt (30/11/2026, vòng 2):** một Google Form chung; Querent tự chọn Reader trong form. Mọi nút "Đặt lịch" (thẻ Reader, trang gói) mở cùng link này. Nút ở trang Quy trình và Trang chủ dẫn tới danh sách Reader ở trang Về chúng tôi (khách để trống ô ghi chú nên đồng ý đề xuất). Link form chỉ lưu một chỗ trong cài đặt chung (`booking_form_url`, bắt buộc, VAL-23). Bỏ (Q-M22): trường `booking_url` của Reader và VAL-24; `form_entry_ids` và việc điền sẵn (F-B02); mã Reader (trường `code`, VAL-12). Trang cài đặt cho admin sửa link (F-AD10) vẫn là ĐX; khi chưa duyệt, người bảo trì sửa link trong cấu hình |

## 4. Hỏi ai

Brief có nêu tên những người dưới đây. Người phụ trách từng câu hỏi chỉ là gợi ý. Bảng chỉ liệt kê câu còn phải trả lời: câu còn mở, câu hoãn và phần còn mở của câu chốt một phần.

| Người / vai trò | Câu hỏi |
|---|---|
| Chủ dự án | Q-A06, Q-A12, Q-A18, Q-A22 (phần còn mở của Q-A08), Q-M06, Q-M16, Q-M17 |
| Các Reader (Mèo, Lan Uyên, Jane) | Q-C04, Q-A01 (quan hệ vợ chồng), Q-A10, Q-A11, Q-A19, Q-A22 (phần còn mở của Q-A08), Q-M01, Q-M02, Q-M11, Q-M14, Q-M18 |
| Mèo (brief gọi là Hiền Minh) | khi nào xong hướng dẫn Kinh Dịch (Q-M05) |
| UP | Q-M13, khi nào xong hướng dẫn bản đồ sao (Q-M05) |
| Đức | infographic (Q-M05) |

Minh Thư không còn câu nào: Q-C01 đã chốt Minh Thư không xuất hiện trên website.
