# Phân tích yêu cầu

**Dự án:** The Masters Tarot, website / landing page
**Nguồn:** [website-spec.md](../website-spec.md). Trích dẫn theo §I–§IV, hoặc theo tên mục với các mục không đánh số ("Cách thức đăng ký cho Querent", "Dành cho Reader", "Nội dung chi tiết"). Ma trận truy vết ở mục 9 ghi kèm số dòng trong brief.
**Trạng thái:** v0.5 · cập nhật 30/11/2026 theo câu trả lời vòng 2 của khách hàng và kiến trúc đã duyệt ([docs/architecture/](../architecture/)) · các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng

## Cách đọc bộ tài liệu

Mỗi yêu cầu, tính năng, quy tắc và trường dữ liệu được gắn một trong ba nhãn:

| Nhãn | Nghĩa | Cách xử lý |
|---|---|---|
| **XN** (Xác nhận) | Có trong brief, hoặc khách hàng đã chốt | Làm theo |
| **GĐ** (Giả định) | Brief không nói rõ. Người phân tích suy ra để hiểu hoặc thực hiện một yêu cầu XN | Dùng tạm cho đến khi khách hàng xác nhận. Câu hỏi liên quan ghi kèm mã `Q-` |
| **ĐX** (Đề xuất) | Brief không yêu cầu. Người phân tích ghi lại để khách hàng cân nhắc | **Không triển khai** khi chưa được duyệt |

Trường kỹ thuật như `id` hay `sort_order` gắn nhãn **KT**: phục vụ việc lưu trữ, không phải yêu cầu nghiệp vụ.

Khi khách hàng chốt một mục GĐ hoặc ĐX, nhãn đổi thành XN kèm nguồn, vd. "XN (Q-A05, 30/11/2026)".

Từ v0.3, một số mục mang thêm dấu trạng thái; dấu "Chưa làm" có từ v0.4. Dấu đặt cạnh nhãn, không thay nhãn:

| Dấu | Nghĩa | Cách xử lý |
|---|---|---|
| **Khách tự làm** | Yêu cầu vẫn đúng (thường là XN từ brief), nhưng khách hàng tự thực hiện ngoài website: Google Form, Gmail, thanh toán, gửi kết quả qua email | Không thuộc phạm vi xây dựng website. Giữ để truy vết và để khách tham khảo. Viết dạng "XN · Khách tự làm (Q-M04)" |
| **Bỏ** | Khách hàng quyết không làm, hoặc mục không còn áp dụng | Không triển khai. Giữ dòng và mã để truy vết. Viết dạng "Bỏ (Q-M03, 30/11/2026)"; với đề xuất bị loại: "ĐX · Bỏ (Q-A07)" |
| **Chưa làm** | Yêu cầu vẫn đúng, nhưng không làm ở lần xây dựng này; khách hàng sẽ quyết sau. Vd. chatbot (Q-A02), dịch vụ riêng của Reader (Q-A13) | Không triển khai ở lần xây dựng này. Giữ dòng và mã để truy vết. Viết dạng "XN · Chưa làm (Q-A13)" |

Mã `Q-xx` trỏ tới [open-questions.md](open-questions.md).

| File | Nội dung |
|---|---|
| requirements-analysis.md | Bối cảnh, mục tiêu, phạm vi, ràng buộc, yêu cầu phi chức năng, tích hợp và API, phương án giải pháp, rủi ro kỹ thuật, giả định, ma trận truy vết brief |
| [user-roles.md](user-roles.md) | Nhóm người dùng, người có tên trong brief, ma trận phân quyền |
| [feature-list.md](feature-list.md) | Sơ đồ trang, tính năng theo từng trang, danh sách đề xuất ngoài brief |
| [user-flows.md](user-flows.md) | Luồng người dùng, vòng đời booking, quy tắc nghiệp vụ, trường hợp ngoại lệ |
| [data-model.md](data-model.md) | Thực thể, trường dữ liệu, quy tắc validation, dữ liệu khởi tạo |
| [open-questions.md](open-questions.md) | Yêu cầu còn thiếu, chưa rõ và mâu thuẫn |

Thiết kế kỹ thuật (từ v0.5): [docs/architecture/](../architecture/).

**Thay đổi so với v0.1:** bộ tài liệu chuyển từ `docs/01-…05-*.md` sang thư mục này. Mọi mã cũ được giữ nguyên. Các mục brief không yêu cầu được chuyển sang nhãn ĐX. Thêm mới: quy tắc BR-17 đến BR-19; tính năng F-O05 (XN) và các đề xuất F-G12, F-G13, F-AD12; quy tắc validation `VAL-`; trường hợp ngoại lệ `EX-`; câu hỏi Q-C11, Q-A15 đến Q-A20, Q-M21; ma trận truy vết brief (mục 9).

**Thay đổi so với v0.2:** cập nhật theo câu trả lời P1 của khách hàng ngày 30/11/2026. Website chỉ giới thiệu thông tin (CON-13). Các mục về form đăng ký và vận hành (email thông báo, label Gmail, thanh toán, gửi kết quả, đồng hành sau trải nghiệm) chuyển sang "Khách tự làm". Bỏ nhóm gói Chữa lành (Q-M03), khối mentor Minh Thư (Q-C01) và bộ chọn số trên website (Q-A07). Chưa làm chatbot, chỉ có nút Messenger (Q-A02). Loại phương án C (Q-M19). Mọi mã cũ được giữ nguyên. Mã mới: CON-13 đến CON-17, TR-18, VAL-24, Q-A21, Q-M22.

**Thay đổi so với v0.3:** cập nhật theo câu trả lời vòng 2 của khách hàng ngày 30/11/2026. Đăng ký dùng một Google Form chung, Querent tự chọn Reader trong form; mọi nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng một link, lưu một chỗ trong cài đặt chung (Q-M22). Theo đó bỏ trường `booking_url` của Reader, VAL-24, F-B02 (điền sẵn form) và mã Reader. Khách hàng chấp nhận các điều kiện của phương án A: không chặn quyền theo Reader, mỗi Reader dùng tài khoản GitHub miễn phí và chỉ sửa phần của mình, chủ dự án sửa phần chung (Q-A21); TR-18 là rủi ro khách đã chấp nhận. Người bảo trì kỹ thuật là Việt Anh (Q-M19). Nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ (Q-M15). Mục "Dành cho Reader" là quy trình nội bộ, không hiện trên website (Q-A20). Trang instabio không phải mẫu tham khảo giao diện (Q-A15). Dịch vụ riêng của Reader chưa làm (Q-A13). Chủ đề chỉ là nội dung (Q-A16). Thông điệp vũ trụ: mỗi ngày Querent nhận một thông điệp (Q-A08). Câu bước 1 trong 5 bước đăng ký bỏ "trên website" theo yêu cầu của khách hàng, là ngoại lệ duy nhất của phần nguyên văn. Pháp lý, thuế, phí tên miền và việc đứng tên các tài khoản do khách tự lo (Q-M20, Q-M10). Các quyết định khác thay đổi nội dung hiển thị: website có 5 mục, Trang chủ hiện mục 2–5 và "Nguyên tắc trải bài" (Q-C03); mỗi gói một trang riêng (Q-C07); hai trường audio của Reader (Q-A14); ranh giới tình cảm, còn mở quan hệ vợ chồng (Q-A01); website đăng quy định huỷ và hoàn tiền (Q-M08); 3–5 ngày kể từ ngày hoàn thành thanh toán (Q-A09); Mèo viết hướng dẫn Kinh Dịch, UP viết hướng dẫn bản đồ sao (Q-M05); 3 Reader viết thông điệp (Q-M07); một fanpage, một link m.me (Q-A03). Cài đặt chung do người bảo trì sửa trong cấu hình (F-AD10 vẫn ĐX). Thêm dấu "Chưa làm". Mọi mã cũ được giữ nguyên. Mã mới: Q-A22.

**Thay đổi so với v0.4:** cập nhật theo kiến trúc kỹ thuật đã duyệt ngày 30/11/2026 ([docs/architecture/](../architecture/)).
- **Phương án nền tảng:** ở bước chọn tech stack, người bảo trì kỹ thuật thay phương án A bằng **phương án F** (mục 6): website và trang quản trị riêng trên Cloudflare (Workers, D1, R2, Access). Lý do: Reader không rành kỹ thuật và không có tài khoản GitHub.
- **Hệ quả cho khách:** người sửa đăng nhập bằng email và mã OTP, không cần GitHub; sửa xong hiện lên website ngay.
- **Không đổi:** vẫn không chặn quyền theo Reader (Q-A21). CON-13 không đổi: backend chỉ phục vụ nội dung và trang quản trị, không xử lý đăng ký, thanh toán hay dữ liệu Querent.
- **Cài đặt chung:** chủ dự án sửa trên trang quản trị (F-AD10), và đây là phần duy nhất chỉ chủ dự án sửa được.
- **Lịch sử thay đổi:** lịch sử Git của phương án A được thay bằng nhật ký thay đổi trong cơ sở dữ liệu, D1 Time Travel và bản xuất hằng tuần.
- **Audio:** nhận thêm M4A (VAL-16, vẫn GĐ).

Hai mục ghi nguồn "theo quyết định của người bảo trì kỹ thuật": phương án F (mục 6) và F-AD10. Đây là quyết định của nhóm làm website, chưa phải khách chốt; khi khách xác nhận thì đổi nhãn thành XN. Mọi mã cũ được giữ nguyên. Mã mới: TR-19, TR-20, F-AD13, Q-M23, Q-M24, Q-A23. Tài liệu kiến trúc dùng thêm tiền tố TD- (quyết định kỹ thuật) và AR- (rủi ro kiến trúc).

## 1. Bối cảnh

The Masters Tarot là kênh phục vụ mới của một cộng đồng tâm linh (brief gọi là "gia đình" và "nhà Ba") để chạm đến những người bên ngoài (§I.1). Một nhóm nhỏ Reader nhận trải bài có thu phí: Tarot và bản đồ sao (chiêm tinh). Kinh Dịch là công cụ Mèo dùng trong các gói Tarot, không phải gói riêng (Q-C11). Nhóm cũng có các dịch vụ chuyên sâu hơn: gọi tên và tháo gỡ vòng lặp tâm thức, giải mã sứ mệnh và bài học linh hồn (§II). Brief còn có nhóm "Chữa lành"; khách hàng đã bỏ nhóm này (Q-M03). Hiện có 3 Reader nhận trải bài và được giới thiệu trên website: Mèo, Lan Uyên, Jane (CON-14). Minh Thư hỗ trợ các Reader nhưng không xuất hiện trên website (Q-C01). Toàn bộ phí thu được dùng cho phục vụ của nhà Ba. Tiền chuyển vào tài khoản do UP đứng tên và chịu trách nhiệm (§I.3).

Dịch vụ cốt lõi là **từ xa và không cần gặp trực tiếp**. Querent gửi yêu cầu, Reader trải bài riêng. Kết quả gửi qua email trong 3–5 ngày kể từ ngày Querent hoàn thành thanh toán: file ghi âm hoặc PDF tuỳ gói, kèm ảnh trải bài (§IV.4.3, Q-A09). Website chỉ giới thiệu thông tin và dẫn Querent tới một Google Form chung của khách hàng; Querent tự chọn Reader trong form (CON-13, Q-M22). Form đăng ký, email, thanh toán bằng chuyển khoản (Dành cho Reader §2) và gửi kết quả do khách hàng tự thiết lập và vận hành, ngoài website. Pháp lý, thuế, phí tên miền và việc đứng tên các tài khoản cũng do khách hàng tự lo (Q-M10, Q-M20).

### Mục tiêu kinh doanh

| ID | Mục tiêu | Loại | Nguồn |
|---|---|---|---|
| BO-01 | Cung cấp đủ thông tin để Querent tự chọn gói và Reader, giúp Reader bớt thời gian trả lời chat | XN | §III.1 |
| BO-02 | Mở một kênh phục vụ mới cho cộng đồng, chạm đến người bên ngoài | XN | §I.1 |
| BO-03 | Nhận đăng ký có thu phí và chuyển mỗi đăng ký đến đúng Reader qua một hộp thư chung. Khách tự làm bằng Google Form và Gmail; website chỉ dẫn Querent tới một form chung qua nút "Đặt lịch", Querent tự chọn Reader trong form (CON-13, Q-M22) | XN · Khách tự làm (Q-M04, Q-A04) | §III.8–9, Dành cho Reader |
| BO-04 | Đội ngũ tự thay ảnh, nội dung, audio và giá mà không cần lập trình viên. Mỗi Reader tự quản lý hồ sơ của mình (CON-17); chủ dự án sửa phần chung (Q-A21) | XN | §III.7, Q-A05, Q-A21 |
| BO-05 | Chi phí nền tảng và phí duy trì bằng 0. Nếu buộc phải có phí thì trình các phương án để chọn. Phí tên miền hằng năm là ngoại lệ được chấp nhận (CON-16), do khách tự lo (Q-M10) | XN | §III.6, Q-M10 |

### Chỉ số thành công (ĐX)

Brief không nêu chỉ số đo lường. Đề xuất để khách hàng cân nhắc:
- Tỷ lệ đăng ký gửi mà không cần nhắn Messenger trước (BO-01).
- Số đăng ký mỗi Reader mỗi tháng, và tỷ lệ trả kết quả đúng hạn 3–5 ngày (BO-03).
- Số lần admin tự cập nhật nội dung không cần lập trình viên (BO-04).

Hai chỉ số đầu lấy từ dữ liệu form và email do khách tự quản lý, ngoài website (CON-13).

## 2. Phạm vi

Website chỉ giới thiệu thông tin (CON-13). Đăng ký, thanh toán và gửi kết quả diễn ra ngoài website, do khách hàng tự làm.

### Trong phạm vi xây dựng website

| Hạng mục | Loại | Nguồn |
|---|---|---|
| Các trang ở §IV: Trang chủ, Về chúng tôi, Gói dịch vụ (mỗi gói một trang riêng, có mục ghi khách nhận được gì, Q-C05), Quy trình và hướng dẫn trải bài online, Thông điệp vũ trụ. Website có 5 mục; Trang chủ hiện mục 2–5 và "Nguyên tắc trải bài" (F-H06, Q-C03). Trang chủ hiện thẻ dẫn tới trang của từng gói (Q-C07). Hướng dẫn trải bài chỉ hiển thị nội dung; website không nhận và không kiểm tra số (Q-A07) | XN (Q-C03, Q-C07, 30/11/2026) | §IV |
| Hồ sơ Reader: ảnh thumb, mô tả kèm nút "chi tiết", ảnh bộ bài, audio giới thiệu, audio hướng dẫn kết nối (hai trường, Reader có thể tải cùng một file lên cả hai, Q-A14), nút "Đặt lịch". Hiện có 3 Reader: Mèo, Lan Uyên, Jane; thêm Reader không cần sửa code (CON-14). Dịch vụ riêng của Reader: Chưa làm (Q-A13, bảng "Ngoài phạm vi") | XN (Q-A14, 30/11/2026) | §IV.2.3, §IV.4.3.1, Q-C01 |
| Nút "Đặt lịch" dẫn link ra một Google Form chung của khách hàng, không nhúng form và không điền sẵn; Querent tự chọn Reader trong form. Mọi nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng link này; link lưu một chỗ trong cài đặt chung (`booking_form_url`, INT-03). Nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader ở trang Về chúng tôi. Form, thông báo về Gmail chung và tiêu đề email có tên hoặc mã Reader do khách tự làm (bảng dưới) | XN (Q-C06, Q-M04, Q-M22, 30/11/2026) | §III.8–9, Dành cho Reader |
| Trang admin để thay ảnh, nội dung mô tả, audio và giá. Mỗi Reader tự quản lý hồ sơ của mình (CON-17). Không chặn quyền theo Reader: mỗi Reader chỉ sửa phần của mình theo thoả thuận. Chủ dự án sửa phần chung: gói, giá, các trang chung, thông điệp vũ trụ (Q-A21), và cài đặt chung trên trang quản trị (F-AD10, theo quyết định của người bảo trì kỹ thuật, 30/11/2026) | XN (Q-A05, Q-A21, 30/11/2026) | §III.7, Q-A05, Q-A21 |
| Thiết kế giao diện dễ nhìn. Nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ (tên "The Masters Tarot" viết bằng font đã chọn); khách góp ý sau. Không làm logo đồ hoạ. Chữ nội dung màu đen (CON-15) | XN (Q-M15, 30/11/2026) · đề xuất cụ thể chờ khách góp ý | §III.5, Q-M15 |
| Tiếng Việt trước, tiếng Anh sau. Gọi phần tiếng Anh là "Giai đoạn 2" | XN · tên giai đoạn GĐ | §III.3 |

### Thuộc dự án nhưng không thuộc phần xây dựng website

| Hạng mục | Loại | Nguồn |
|---|---|---|
| Tạo fanpage. Một fanpage, một link m.me (Q-A03) | XN (Q-A03, 30/11/2026) | §III.10 |
| Infographic hướng dẫn và kịch bản trả lời tự động trên Messenger, do Đức phụ trách | XN | Ghi chú Fanpage (dòng 4) |
| Tạo tài khoản Gmail chung và cách các Reader dùng hộp thư chung (Q-C08) | XN · Khách tự làm (Q-A04, Q-C08) | §III.9 (Q-A04) |
| Google Form đăng ký: một form chung, Querent tự chọn Reader trong form (Q-M22); các trường trên form, đồng ý và quyền riêng tư, miễn trừ trách nhiệm; thông báo về Gmail chung; tiêu đề email có tên hoặc mã Reader; label Gmail theo Reader | XN · Khách tự làm (Q-M04, Q-M09, Q-M22) | §III.8–9, Dành cho Reader |
| Viết nội dung: Reader tự viết giới thiệu về mình và tự cập nhật trên trang admin (CON-17); Mèo viết hướng dẫn Kinh Dịch (brief ghi Hiền Minh; Hiền Minh là Mèo, Q-C02, khách xác nhận lại ở vòng 2); UP viết hướng dẫn bản đồ sao (Q-M05); 3 Reader viết các thông điệp vũ trụ, chỉ có chữ, số lượng chưa nói (Q-M07, Q-A08) | XN (Q-M05, Q-M07, 30/11/2026) | §IV.2.3, §IV.4, §IV.5 |
| Thiết kế infographic hướng dẫn trải bài để đăng lên web và fanpage. Người thiết kế và thời điểm xong chưa rõ (Q-M05, phần còn mở) | XN | §IV.4.3.2 |
| Vận hành: trao đổi email, gửi thông tin chuyển khoản, xác nhận thanh toán, trải bài, gửi kết quả, đồng hành sau trải nghiệm. Áp dụng quy định huỷ và hoàn tiền: huỷ đăng ký nếu sau 3 ngày chưa thanh toán, không hoàn tiền khi Reader đã bắt đầu trải bài (Q-M08); website chỉ đăng quy định. Reader tự làm việc với Querent về bốc bài, gửi số và thông tin ngày sinh (Q-C09, Q-C10, Q-A07) | XN · Khách tự làm (CON-13, Q-M08) | Dành cho Reader |
| Pháp lý và thuế của việc thu phí trải bài (TR-16) | XN · Khách tự làm (Q-M20, 30/11/2026) | Q-M20 |
| Phí tên miền hằng năm; ai trả phí và ai đứng tên các tài khoản tên miền, hosting, CMS (CON-16, TR-14). Với phương án F, tên miền phải dùng DNS của Cloudflare, và tài khoản Cloudflare đứng tên ai cần chốt trước khi tạo tài nguyên (Q-M23) | XN · Khách tự làm (Q-M10, 30/11/2026) | Q-M10, Q-M23 |

### Ngoài phạm vi

| Hạng mục | Loại | Ghi chú |
|---|---|---|
| Trải bài về tình cảm | XN | §II: "Không xem về tình cảm". Gia đình, bạn bè, đồng nghiệp được xem; người yêu và hẹn hò không xem; website ghi rõ ranh giới (Q-A01, 30/11/2026). Trường hợp vợ chồng: khách chưa nói rõ |
| Thanh toán online. Chuyển khoản ngân hàng là phương thức duy nhất | XN | Dành cho Reader §2 |
| Tài khoản hoặc đăng nhập cho Querent | GĐ | Brief không nhắc tới. Phù hợp với CON-13 |
| Lịch hẹn theo khung giờ | XN (Q-C06, 30/11/2026) | Nút "Đặt lịch" chỉ dẫn link ra Google Form |
| Trả kết quả qua website | XN (CON-13, 30/11/2026) | Kết quả gửi qua email, khách tự làm |
| Nhúng Google Form vào website | XN (Q-M04, 30/11/2026) | Website chỉ dẫn link ra ngoài (Q-A17 đã được trả lời) |
| Điền sẵn Reader hoặc gói vào form (F-B02); mỗi Reader một link đặt lịch riêng (`booking_url`, VAL-24) | Bỏ (Q-M22, 30/11/2026) | Một Google Form chung, Querent tự chọn Reader trong form. Nút "Đặt lịch" trên thẻ Reader và trang gói dùng một link trong cài đặt chung. Reader không cần mã (VAL-12: Bỏ) |
| Bộ chọn số, hiệu ứng bốc bài và kiểm tra số trên website (F-D05) | XN (Q-A07, 30/11/2026) | Không làm; đề xuất F-D05: ĐX · Bỏ. Reader tự làm việc với Querent về bốc bài và gửi số (Q-C09). Hướng dẫn trải bài vẫn hiển thị trên website |
| Chatbot trên website | XN · Chưa làm (Q-A02, 30/11/2026) | Chưa làm ở lần xây dựng này; chỉ có nút mở Messenger của fanpage (INT-07, INT-08). Nền tảng vẫn phải chèn được chatbot về sau (CON-03, §III.4) |
| Dịch vụ riêng của Reader, vd. trải bài trực tiếp, Reiki, coaching (F-S04) | XN · Chưa làm (Q-A13, 30/11/2026) | Brief có yêu cầu này (§II, §IV.3). Khách hàng: "Bỏ qua phần sản phẩm riêng. Chưa làm. Sẽ update sau". Không hiển thị ở thẻ Reader và trang gói ở lần xây dựng này |
| Hiển thị mục "Dành cho Reader" trên website | XN (Q-A20, 30/11/2026) | Quy trình nội bộ cho Reader. Các ý Querent cần biết (kết quả nhận được, đồng hành sau trải nghiệm) đã có ở trang gói và trang quy trình |
| Dùng trang instabio (dòng 2 của brief) làm mẫu giao diện | XN (Q-A15, 30/11/2026) | Trang instabio không phải mẫu tham khảo giao diện, chỉ để nội bộ biết nội dung |
| Logo đồ hoạ | XN (Q-M15, 30/11/2026: khách giao nhóm làm website đề xuất) · không làm logo đồ hoạ là đề xuất của nhóm, chờ khách góp ý | Khách nhờ nhóm làm website đề xuất; nhóm chỉ làm logo dạng chữ (bảng "Trong phạm vi"), khách góp ý sau |
| Khối giới thiệu Minh Thư (mentor, F-A07) | Bỏ (Q-C01, 30/11/2026) | Minh Thư không xuất hiện trên website |
| Nhóm gói 4 "Chữa lành" | Bỏ (Q-M03, 30/11/2026) | Brief có nhóm này (§II); khách hàng quyết không đưa lên website |

## 3. Ràng buộc từ brief và từ quyết định của khách hàng

Toàn bộ là **XN**. CON-01 đến CON-12 lấy từ brief. CON-13 đến CON-17 là quyết định của khách hàng ngày 30/11/2026; CON-15, CON-16 và CON-17 được cập nhật thêm nội dung theo câu trả lời vòng 2 (Q-M15, Q-M10, Q-A21). Ở v0.5, CON-17 cập nhật cách đăng nhập theo phương án F (mục 6). CON-07, CON-08 và CON-10 vẫn đúng nhưng do khách tự làm, không thuộc phạm vi xây dựng website.

| ID | Ràng buộc | Nguồn |
|---|---|---|
| CON-01 | Ưu tiên mobile, làm bản mobile trước. Bản web (desktop) có thể cần hoặc không | §III.2 |
| CON-02 | Tiếng Việt và tiếng Anh; tiếng Anh làm sau | §III.3 |
| CON-03 | Nền tảng tương thích với text, hình ảnh, file audio, link video và chatbot. Chatbot: Chưa làm (Q-A02, 30/11/2026), chỉ có nút mở Messenger của fanpage; nền tảng vẫn phải chèn được chatbot về sau | §III.4 |
| CON-04 | Màu chủ đạo: tím pastel, vàng kim, trắng. Chữ nội dung màu đen (CON-15). Mã màu cụ thể do nhóm làm website đề xuất (Q-M15) | §III.5 |
| CON-05 | Tốt nhất là miễn phí cả nền tảng lẫn phí duy trì hằng tháng. Nếu buộc dùng nền tảng có phí thì cân nhắc các phương án để lựa chọn. Ngoại lệ được chấp nhận: phí tên miền hằng năm (CON-16) | §III.6 |
| CON-06 | Có trang admin để tự thay ảnh, nội dung mô tả, file audio hoặc cập nhật giá. Mỗi Reader tự quản lý hồ sơ của mình (CON-17) | §III.7 |
| CON-07 | Một email duy nhất. Mỗi Reader có label riêng, dựa trên tiêu đề email theo tên hoặc mã Reader khi điền form. XN · Khách tự làm (Q-M04, Q-C08): khách tự thiết lập form, tiêu đề email và label Gmail; website không tham gia. Form chung, Querent tự chọn Reader trong form; website không lưu mã Reader (Q-M22) | §III.8, Dành cho Reader |
| CON-08 | Form điền thông tin dùng Google Forms, gửi thông báo về email chung. XN · Khách tự làm (Q-M04): khách có một Google Form chung, Querent tự chọn Reader trong form (Q-M22); website chỉ dẫn link tới form, không nhúng, không điền sẵn | §III.9 |
| CON-09 | Trao đổi giữa Querent và Reader trước khi quyết định trải bài qua Facebook Messenger, điều hướng về fanpage. Website chỉ có nút mở Messenger của fanpage (Q-A02). Một fanpage, một link m.me (Q-A03) | §III.8 (ghi chú) |
| CON-10 | Thanh toán bằng chuyển khoản ngân hàng, UP phụ trách. XN · Khách tự làm (CON-13) | Dành cho Reader §2 |
| CON-11 | Không xem về tình cảm | §II |
| CON-12 | Mỗi gói dịch vụ là một trang con, bên dưới hiển thị các Reader kèm dòng chảy, sở trường và công cụ. Reader nhận từng gói: Q-M03. Trang chủ hiện thẻ dẫn tới trang của từng gói (Q-C07) | §II, §IV.3 |
| CON-13 | Website chỉ giới thiệu thông tin. Đăng ký, đồng ý và quyền riêng tư, thanh toán, gửi kết quả diễn ra qua Google Form và email do khách tự thiết lập và vận hành; website chỉ dẫn link tới một form chung (Q-M22) | Q-M04, Q-M09, Q-M22 (30/11/2026) |
| CON-14 | Hiện có 3 Reader nhận trải bài: Mèo, Lan Uyên, Jane. Thêm hoặc bớt Reader không cần sửa code | Q-C01 (30/11/2026) |
| CON-15 | Giao diện dễ nhìn (Q-M15). Chữ nội dung màu đen để dễ đọc. Nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ (tên "The Masters Tarot" viết bằng font đã chọn), khách góp ý sau. Không làm logo đồ hoạ là đề xuất của nhóm, chờ khách góp ý | Q-M15 (30/11/2026) |
| CON-16 | Có mua tên miền riêng. Phí tên miền hằng năm là ngoại lệ được chấp nhận của CON-05 (chi phí vận hành $0). Phí tên miền và việc đứng tên các tài khoản do khách tự lo (Q-M10) | Q-M10 (30/11/2026) |
| CON-17 | Mỗi Reader tự quản lý nội dung hồ sơ của mình trên trang quản trị. Không chặn quyền theo Reader (Q-A21): mỗi Reader chỉ sửa phần của mình theo thoả thuận. Chủ dự án sửa phần chung: gói, giá, các trang chung, thông điệp vũ trụ, và cài đặt chung trên trang quản trị (F-AD10). Từ v0.5 (phương án F, mục 6): mỗi người sửa đăng nhập bằng email và mã OTP, không cần tài khoản GitHub; sửa xong hiện lên website ngay. Hai điều kiện cũ của phương án A (tài khoản GitHub, chờ vài phút) không còn áp dụng | Q-A05, Q-A21 (30/11/2026); phương án F (30/11/2026) |

## 4. Yêu cầu phi chức năng

Brief chỉ nêu yêu cầu ở mức định hướng. Mọi chỉ tiêu đo được trong bảng dưới là **ĐX**.

| ID | Lĩnh vực | Yêu cầu | Loại |
|---|---|---|---|
| NFR-01 | Ưu tiên mobile | Làm bản mobile trước (XN, §III.2). Chỉ tiêu: thiết kế cho chiều rộng 360–430 px, mọi thao tác dùng được bằng một tay; giao diện responsive lên desktop, không làm thiết kế desktop riêng trừ khi được yêu cầu (Q-A06) | XN · chỉ tiêu ĐX |
| NFR-02 | Hiệu năng | Largest Contentful Paint của Trang chủ ≤ 2,5 giây trên điện thoại tầm trung qua 4G. Ảnh nén và responsive. Audio chỉ tải khi bấm phát | ĐX |
| NFR-03 | Tương thích | iOS Safari, Android Chrome bản hiện hành, và trình duyệt trong ứng dụng Zalo, Facebook, Messenger. Querent và khách truy cập có thể vào từ link chia sẻ trên Zalo hoặc Facebook ([user-roles.md](user-roles.md)). Trang instabio trong brief chỉ để nội bộ biết nội dung (Q-A15), nên tham số `utm_source=zalo` trên link đó không phải căn cứ về nguồn truy cập | GĐ |
| NFR-04 | Khả năng tiếp cận | Độ tương phản chữ đạt WCAG 2.2 AA. Vùng chạm ≥ 44 × 44 px. Phần mở rộng "chi tiết" dùng được bằng bàn phím và trình đọc màn hình. Ảnh có alt text. Chữ nội dung màu đen (XN, CON-15) | ĐX · màu chữ XN (CON-15) |
| NFR-05 | Bản địa hoá | Font hỗ trợ đủ dấu tiếng Việt. Giá hiển thị theo VND (brief viết "99K"; đề xuất hiển thị "99.000đ"). Ngày theo dd/mm/yyyy | GĐ |
| NFR-06 | Đa ngôn ngữ | Có tiếng Việt và tiếng Anh (XN, §III.3). Cách làm: mọi chuỗi hiển thị và trường nội dung lưu theo từng ngôn ngữ, mặc định tiếng Việt, để thêm tiếng Anh không cần đổi cấu trúc | XN · cách làm GĐ |
| NFR-07 | Khả năng tự chỉnh sửa | Admin tự đổi ảnh, mô tả, audio và giá không cần code (XN, §III.7). Mỗi Reader tự sửa hồ sơ của mình; chủ dự án sửa phần chung (XN, CON-17, Q-A21). Khách đã chấp nhận mỗi lần sửa mất vài phút mới hiện lên website (XN, Q-A21); với phương án F (mục 6), sửa xong hiện ngay. Chỉ tiêu: thay đổi lên web trong vòng 1 phút | XN · chỉ tiêu ĐX |
| NFR-08 | Chi phí | Mục tiêu $0/tháng cho nền tảng và phí duy trì. Ngoại lệ được chấp nhận: phí tên miền hằng năm (CON-16). Mọi khoản có phí khác trình chủ dự án kèm chi phí để chọn | XN |
| NFR-09 | Bảo mật | Mỗi người sửa nội dung một tài khoản riêng (XN, CON-17, Q-A21). Với phương án F: đăng nhập bằng email và mã OTP qua Cloudflare Access, không có mật khẩu, không cần GitHub. Không chặn quyền theo Reader; rủi ro sửa nhầm khách đã chấp nhận (XN, Q-A21, TR-18). Riêng cài đặt chung chỉ chủ dự án sửa được (F-AD10). Khuyên mỗi người bật xác thực hai lớp cho hộp thư của mình. HTTPS toàn bộ | ĐX · tài khoản riêng và không chặn quyền XN (Q-A21, 30/11/2026) |
| NFR-10 | Quyền riêng tư | Đồng ý, chính sách quyền riêng tư và miễn trừ trách nhiệm làm trong Google Form, do khách tự làm (Q-M09). Website không có form nên không nhận dữ liệu đăng ký (CON-13). Đề xuất cũ (chỉ thu thập dữ liệu cần cho việc trải bài, phản hồi chỉ người xử lý đăng ký xem được) giữ để khách tham khảo khi làm form | XN · Khách tự làm (Q-M09, 30/11/2026) · các biện pháp cũ: ĐX · Bỏ (Q-M04) |
| NFR-11 | Vận hành | Người bảo trì kỹ thuật là Việt Anh (XN, Q-M19). Không tự quản lý server. Sao lưu nội dung website: với phương án F là D1 Time Travel (7 ngày) và bản xuất cơ sở dữ liệu hằng tuần. Sao lưu sheet phản hồi thuộc phần form khách tự làm, ngoài phạm vi website (Q-M04) | ĐX · người bảo trì XN (Q-M19, 30/11/2026) |
| NFR-12 | Chia sẻ / SEO | Tiêu đề và mô tả trang bằng tiếng Việt. Ảnh Open Graph để link hiển thị đẹp khi chia sẻ trên Zalo và Facebook | ĐX |
| NFR-13 | Giới hạn media | Ảnh ≤ 300 KB sau khi nén. Audio MP3 mono 64–96 kbps, ≤ 10 MB mỗi file | ĐX |

## 5. Yêu cầu tích hợp và API

**Kết luận:** website không cần API hay backend riêng cho đăng ký và thanh toán (XN, CON-13: website chỉ giới thiệu thông tin; đăng ký qua Google Form và thanh toán do khách tự làm). "API" trong dự án này là các điểm kết nối với dịch vụ bên ngoài, liệt kê dưới đây. Cổng thanh toán hay trang tra cứu trạng thái đăng ký sẽ cần backend, nhưng cả hai đều ngoài phạm vi.

Từ v0.5, website có backend riêng chỉ để phục vụ nội dung và trang quản trị (phương án F, mục 6). Backend không xử lý đăng ký, thanh toán hay dữ liệu Querent, nên CON-13 không đổi. Đặc tả: [api-specification.md](../architecture/api-specification.md).

| ID | Tích hợp | Yêu cầu | Loại |
|---|---|---|---|
| INT-01 | Cung cấp nội dung | Website đọc mọi thực thể nội dung trong [data-model.md](data-model.md): Reader, dòng chảy, công cụ, nhóm dịch vụ, gói, offering, chủ đề (chỉ là nội dung, Q-A16), hướng dẫn trải bài, thông điệp và cài đặt chung. Dịch vụ riêng: Chưa làm (Q-A13). Chỉ đọc, công khai | GĐ · cách làm: trang tạo phía server, đọc trực tiếp cơ sở dữ liệu (phương án F, mục 6) |
| INT-02 | Admin nội dung | Tạo, sửa, xoá có xác thực trên các tập dữ liệu trên, cùng upload ảnh và MP3. Kiểm tra trường bắt buộc, dung lượng và loại file (VAL-). Mỗi Reader tự sửa hồ sơ của mình, đăng nhập bằng email và mã OTP (CON-17, phương án F). Cách làm: trang quản trị và API quản trị riêng, nội dung trong D1, ảnh và audio trong R2 ([api-specification.md](../architecture/api-specification.md)). Không chặn quyền theo Reader: mỗi Reader chỉ sửa phần của mình theo thoả thuận; chủ dự án sửa phần chung (Q-A21). Rủi ro sửa nhầm: TR-18, khách đã chấp nhận | XN (có admin, §III.7; Reader tự quản lý hồ sơ, Q-A05; không chặn quyền, Q-A21, 30/11/2026) · cách làm GĐ |
| INT-03 | Chuyển sang form đăng ký | Nút "Đặt lịch" mở một Google Form chung của khách hàng bằng link ra ngoài, không nhúng form (Q-M04; Q-A17 đã được trả lời) và không điền sẵn. Querent tự chọn Reader trong form (Q-M22). Mọi nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng link này; link lưu một chỗ trong cài đặt chung (`booking_form_url`, bắt buộc, VAL-23). Nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader ở trang Về chúng tôi. Chủ dự án sửa link trên trang cài đặt của trang quản trị (F-AD10, theo quyết định của người bảo trì kỹ thuật, 30/11/2026); không phải deploy lại. Trường `booking_url` của Reader và VAL-24: Bỏ (Q-M22). Điền sẵn Reader và gói (F-B02) và entry ID của form (`form_entry_ids`): Bỏ (Q-M22). Website không gửi dữ liệu vào form | XN (Q-M04, Q-M22, 30/11/2026) |
| INT-04 | Phân luồng thông báo | Tiêu đề email thông báo phải có tên hoặc mã Reader (XN). Khách tự thiết lập trên Google Form và Gmail; website không tham gia và không lưu mã Reader (Q-M22). Khách dùng một form chung, Querent tự chọn Reader trong form (Q-M22). Ghi chú để khách tham khảo: thông báo có sẵn của Google Forms không đưa được câu trả lời vào tiêu đề. Cách thường dùng là trigger `onFormSubmit` viết bằng Apps Script, do tài khoản chung sở hữu, đọc Reader mà Querent chọn trong form rồi gửi email về hộp thư chung với tiêu đề có tên Reader đó, sau đó bộ lọc Gmail theo tên này gắn label cho từng Reader | XN (yêu cầu) · Khách tự làm (Q-M04) |
| INT-05 | Lưu đăng ký | Google Sheet liên kết với form lưu các phản hồi, do khách tự quản lý cùng form (Q-M04). Các cột theo dõi trạng thái, thanh toán, kết quả (F-B07) đã bỏ khỏi phạm vi | GĐ · Khách tự làm (Q-M04) · cột theo dõi ĐX · Bỏ (Q-M04) |
| INT-06 | Email xác nhận cho Querent | Script gửi email xác nhận đã nhận yêu cầu và nêu các bước tiếp theo. Gmail cá nhân có hạn mức gửi qua Apps Script khoảng 100 người nhận/ngày. Ngoài phạm vi website | ĐX · Bỏ (Q-M04): ngoài phạm vi website (F-B08) |
| INT-07 | Messenger | Link tới `https://m.me/<page-username>`. Meta đã ngừng Messenger Chat Plugin cho website từ năm 2024, nên không nhúng được khung chat Messenger vào website. Khách hàng chốt chỉ có nút mở Messenger của fanpage (Q-A02); một fanpage, một link m.me (Q-A03) | XN (link về fanpage, §III.8; Q-A02, Q-A03, 30/11/2026) |
| INT-08 | Chatbot | Brief yêu cầu nền tảng chèn được chatbot (§III.4). Khách hàng chốt: chưa làm chatbot ở lần xây dựng này, chỉ có nút mở Messenger của fanpage (INT-07). Nền tảng vẫn phải chèn được chatbot về sau | XN · Chưa làm (Q-A02, 30/11/2026) |
| INT-09 | Video | Nhúng theo URL (YouTube hoặc Facebook). Vị trí đặt video: Q-A18 | XN |
| INT-10 | Audio | Thẻ HTML5 `<audio>` phát MP3, có nút play, chỉ tải khi bấm | XN (nút play) · cách làm GĐ |
| INT-11 | Thông điệp vũ trụ | Mỗi ngày Querent vào trang nhận một thông điệp chọn ngẫu nhiên từ danh sách đã xuất bản; thông điệp không đổi mỗi lần mở trang (Q-A08). Thông điệp chỉ có chữ. Server chọn bằng một hàm tất định theo ngày (giờ Việt Nam) và một mã ngẫu nhiên của trình duyệt; trình duyệt nhớ thông điệp của ngày (kiến trúc TD-16). Trong một ngày mọi người thấy cùng một thông điệp hay mỗi người một thông điệp: Q-A22; mặc định mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó | XN (ngẫu nhiên, mỗi ngày một thông điệp, Q-A08, 30/11/2026) · cách chọn GĐ (Q-A22) · cách làm GĐ |
| INT-12 | Xem trước khi chia sẻ | Thẻ meta Open Graph trên mọi trang | ĐX (F-G10) |
| INT-13 | Analytics | Script analytics miễn phí, tôn trọng quyền riêng tư (Q-M17) | ĐX |

## 6. Các phương án giải pháp (phương án F, người bảo trì kỹ thuật chọn 30/11/2026, thay cho phương án A)

Khách hàng đã chấp nhận các điều kiện của phương án A (Q-M19, Q-A21, 30/11/2026): website riêng có người bảo trì kỹ thuật, cùng trang quản trị miễn phí dựa trên Git. Ở bước chọn tech stack (30/11/2026), người bảo trì kỹ thuật thay phương án A bằng **phương án F**, vì Reader không rành kỹ thuật và không có tài khoản GitHub.

F giữ các điều kiện cốt lõi của A: $0 cho nền tảng, website riêng, không chặn quyền theo Reader. F bỏ hai điều kiện bất tiện cho khách: tài khoản GitHub và chờ vài phút. Thiết kế chi tiết ở [docs/architecture/](../architecture/).

Phương án A, B, C, D, E không còn được cân nhắc; bảng dưới giữ để truy vết. Các yêu cầu XN sau thu hẹp lựa chọn:
- Chi phí vận hành $0 (CON-05), trừ phí tên miền hằng năm (CON-16).
- Người không biết kỹ thuật vẫn chỉnh sửa được (CON-06). Mỗi Reader tự quản lý hồ sơ của mình (CON-17).
- Nội dung có cấu trúc: mỗi Reader xuất hiện ở trang Về chúng tôi và ở mọi trang gói mà Reader đó nhận (CON-12), nên sửa một chỗ phải cập nhật tất cả. Thêm hoặc bớt Reader không cần sửa code (CON-14).
- Hỗ trợ audio, video, cả tiếng Việt lẫn tiếng Anh (CON-02, CON-03).
- Website chỉ giới thiệu thông tin, không có form hay backend xử lý đăng ký (CON-13).
- Người bảo trì kỹ thuật là Việt Anh; khách hàng chọn làm website riêng, không dùng Google Sites (Q-M19, 30/11/2026).
- Không chặn quyền theo Reader: mỗi Reader chỉ sửa phần của mình theo thoả thuận; chủ dự án sửa phần chung (Q-A21, 30/11/2026). Phương án A kèm thêm hai điều kiện (tài khoản GitHub, chờ vài phút); phương án F bỏ cả hai.

| Phương án | Cách hoạt động | Chi phí | Điểm mạnh | Điểm yếu |
|---|---|---|---|---|
| **A. Static site + CMS dựa trên Git** · XN (Q-A21, 30/11/2026) · Thay bằng F (người bảo trì kỹ thuật, 30/11/2026) | Trình tạo static site (vd. Astro) trên hosting tĩnh miễn phí (vd. Cloudflare Pages, Netlify, GitHub Pages), cùng trang admin mã nguồn mở dựa trên Git (vd. Decap hoặc Sveltia CMS) tại `/admin`. Công cụ cụ thể chọn ở bước tech stack | $0 cho nền tảng; phí tên miền hằng năm (CON-16), do khách tự lo (Q-M10) | Toàn quyền thiết kế. Sửa nội dung một lần, hiển thị mọi nơi. Thêm Reader không cần sửa code (CON-14). Có sẵn đa ngôn ngữ. Nhanh trên mobile. Không cần server. Nội dung lưu dạng file, dễ chuyển nền tảng. Lịch sử thay đổi cho biết ai sửa gì và khôi phục được | Cần lập trình viên thiết lập và bảo trì (người bảo trì: Việt Anh, Q-M19). Mỗi người sửa, gồm từng Reader, cần tài khoản GitHub miễn phí (Q-A21). Mỗi lần sửa phải build lại, mất vài phút (khách đã chấp nhận, Q-A21). Không phân quyền theo từng hồ sơ: ai có quyền sửa thì sửa được mọi nội dung (TR-18, khách đã chấp nhận, Q-A21) |
| **B. Website + headless CMS dạng dịch vụ** · Bỏ (Q-A21, 30/11/2026) | Cùng phần giao diện, nội dung nằm trên CMS dạng dịch vụ ở gói miễn phí (vd. Sanity, Contentful) | $0 trong giới hạn gói miễn phí. Chặn quyền theo từng Reader thường phải dùng gói có phí | Trình soạn thảo chuyên nghiệp, phân quyền, thư viện media. Từng là phương án thay thế nếu khách cần chặn quyền thật theo từng Reader (TR-18) | Giới hạn và điều khoản gói miễn phí có thể thay đổi. Tích hợp tốn công hơn. Phụ thuộc nhà cung cấp. Đã loại: khách hàng không chọn chặn quyền theo Reader (Q-A21) |
| **C. Google Sites** · Bỏ (Q-M19, 30/11/2026) | Công cụ dựng web không cần code; người sửa là cộng tác viên dùng tài khoản Google | $0 | Không cần lập trình viên. Nhúng sẵn Google Forms và audio trên Drive | Khó tuỳ biến giao diện nên khó đạt tông tím pastel và vàng kim. Không có nội dung cấu trúc, thông tin Reader phải gõ lại ở từng trang. Hỗ trợ song ngữ yếu. Audio bất tiện. Đã loại: khách hàng có người bảo trì và chọn làm website riêng, không dùng Google Sites |
| **D. Trình dựng web có phí** (vd. Wix, Webflow, LadiPage, WordPress managed) · Bỏ (Q-A21, 30/11/2026) | Trình dựng trực quan kèm hosting | Phí hằng tháng. Gói miễn phí có quảng cáo và tên miền phụ | Dễ chỉnh sửa, có sẵn mẫu | Chi phí định kỳ, trái với CON-05. Không còn được cân nhắc: khách hàng chấp nhận phương án A |
| **E. Công cụ link-in-bio** (dạng trang instabio ở dòng 2 của brief) · Bỏ (Q-A15, Q-A21, 30/11/2026) | Một trang gồm các link và khối nội dung | $0 hoặc thấp | Ra mắt nhanh nhất | Không chứa được trang con cho từng gói hay hồ sơ Reader chi tiết, nên không đạt CON-12 và BO-01. Trang instabio không phải mẫu tham khảo giao diện (Q-A15). Không còn được cân nhắc: khách hàng chấp nhận phương án A |
| **F. Website và trang quản trị riêng trên Cloudflare** · theo quyết định của người bảo trì kỹ thuật (30/11/2026) | Một ứng dụng Astro chạy trên Cloudflare Workers, gồm trang công khai, trang quản trị và API quản trị. Nội dung trong D1, ảnh và audio trong R2. Đăng nhập trang quản trị bằng email và mã OTP qua Cloudflare Access. Chi tiết: [docs/architecture/](../architecture/) | $0 cho nền tảng trong giới hạn gói miễn phí (TR-19); phí tên miền (CON-16), do khách tự lo (Q-M10) | Người sửa chỉ cần email, không cần GitHub. Sửa xong hiện ngay. Nội dung cấu trúc; thêm Reader không cần sửa code (CON-14). Đa ngôn ngữ. Nhanh trên mobile. Không có server phải tự quản lý. Cài đặt chung sửa trên trang quản trị (F-AD10). Chặn quyền theo Reader làm được nếu khách muốn (F-AD13, Q-A23) | Nhiều code phải bảo trì hơn A (TR-20). Phụ thuộc Cloudflare và giới hạn gói miễn phí (TR-19). Tên miền phải dùng DNS của Cloudflare (Q-M23). Lịch sử Git được thay bằng nhật ký thay đổi trong cơ sở dữ liệu |

**Kết luận: Phương án F** (người bảo trì kỹ thuật, 30/11/2026), thay cho phương án A. Khách đã chấp nhận các điều kiện của A (Q-A21); lý do thay là Reader không rành kỹ thuật và không có tài khoản GitHub.

F giữ các điều kiện cốt lõi khách đã chấp nhận:
- $0 cho nền tảng.
- Website riêng có người bảo trì (Q-M19).
- Không chặn quyền theo Reader (Q-A21); TR-18 vẫn là rủi ro khách đã chấp nhận.

F bỏ hai điều kiện bất tiện của A: người sửa không cần tài khoản GitHub, và sửa xong hiện ngay. Người bảo trì cấp quyền cho từng người sửa bằng email. Chủ dự án sửa phần chung: gói, giá, các trang chung, thông điệp vũ trụ, và cài đặt chung trên trang quản trị (F-AD10).

Các phương án khác:
- C bị loại vì khách có người bảo trì và chọn website riêng (Q-M19).
- B, D, E không phù hợp, lý do ở bảng trên.

Dù chọn phương án nào, đăng ký vẫn dùng một Google Form chung của khách hàng; website chỉ dẫn link tới form (CON-13, Q-M22). Báo khách về việc thay A bằng F hay không do người bảo trì kỹ thuật quyết định.

Giới hạn gói miễn phí hay thay đổi, nên cần kiểm tra lại các dịch vụ được chọn tại thời điểm quyết định.

## 7. Rủi ro kỹ thuật

Các rủi ro dưới đây là nhận định của người phân tích. K = khả năng xảy ra, Ả = mức ảnh hưởng (C = cao, TB = trung bình, T = thấp).

Từ v0.3, rủi ro thuộc phần form, Gmail và vận hành mang dấu "Khách tự làm": không còn là việc của phần xây dựng website, giữ để khách tham khảo khi tự thiết lập. Từ v0.4, rủi ro về tài khoản (TR-14), pháp lý và thuế (TR-16) cũng mang dấu này (Q-M10, Q-M20); TR-18 là rủi ro khách đã chấp nhận (Q-A21). Từ v0.5 thêm TR-19, TR-20 theo phương án F; rủi ro kiến trúc chi tiết (AR-) ở [system-architecture.md](../architecture/system-architecture.md) mục 11.

| ID | Rủi ro | K | Ả | Giảm thiểu |
|---|---|---|---|---|
| TR-01 | Khách tự làm (Q-M04). Thông báo có sẵn của Google Forms không đưa được Reader vào tiêu đề (CON-07), nên việc phân luồng phụ thuộc vào trigger Apps Script hoặc cách khác khách chọn. Script chạy dưới quyền người sở hữu và sẽ dừng nếu quyền của tài khoản đó thay đổi | C | C | Gợi ý cho khách: dùng script như ghi chú ở INT-04, do tài khoản chung sở hữu. Bật thông báo khi script lỗi. Ghi tài liệu cách thiết lập và cài lại (EX-21) |
| TR-02 | Reader, gói và chủ đề nằm ở cả CMS lẫn Google Form của khách. Sửa trên CMS không tự cập nhật form, nên form có thể hiện lựa chọn cũ. Link form đổi thì nút "Đặt lịch" có thể dẫn tới form lỗi | C | TB | Không đưa giá vào form. Thêm bước "cập nhật cả form" vào checklist của admin (UF-08); việc sửa form do khách tự làm. Link form chung (`booking_form_url`) bắt buộc và phải là URL https (VAL-23); link chỉ lưu một chỗ trong cài đặt chung nên đổi link chỉ sửa một chỗ (Q-M22). Chủ dự án sửa link trên trang cài đặt của trang quản trị (F-AD10). Thử lại nút sau mỗi lần đổi link (EX-20). VAL-24 (link riêng của từng Reader): Bỏ (Q-M22) |
| TR-03 | Khách tự làm (Q-M04). Giới hạn của Google Form: không lọc được lựa chọn theo Reader trừ khi dựng mục rẽ nhánh; trường điền sẵn vẫn hiện và sửa được (không có trường ẩn); chỉ tuỳ biến được ảnh đầu trang, màu và font; form nhúng iframe cuộn khó chịu trên mobile | C | TB | Website chỉ dẫn link ra form chung, không nhúng (Q-M04; Q-A17 đã được trả lời) và không điền sẵn (F-B02: Bỏ, Q-M22), nên giới hạn về trường điền sẵn và iframe không còn áp dụng. Các giới hạn còn lại thuộc form do khách tự làm; khách có thể dùng mục rẽ nhánh khi cần lọc |
| TR-04 | Khách tự làm (Q-A07, Q-C09). Quy tắc chọn số (0–77, số lượng theo chủ đề, không trùng) không kiểm tra trọn vẹn được bằng ô nhập text | TB | TB | Website không nhận và không kiểm tra số; quy tắc chỉ hiển thị trong hướng dẫn trải bài. Reader tự làm việc với Querent về bốc bài và gửi số. Nếu khách vẫn thu số trên form, gợi ý: mỗi chủ đề một câu hỏi checkbox có lựa chọn 0–77 và kiểm tra "chọn chính xác N", đi tới qua rẽ nhánh theo chủ đề. Bộ chọn số trên website (F-D05) đã bỏ (Q-A07) |
| TR-05 | Messenger Chat Plugin đã ngừng, nên "chatbot" (CON-03) không thể là Messenger nhúng trên website | C | T | Lần xây dựng này chỉ có nút mở Messenger (link m.me), chưa làm chatbot (Q-A02, 30/11/2026). Rủi ro áp dụng khi thêm chatbot về sau: bot trên website là công cụ bên thứ ba, có chi phí và mức hỗ trợ tiếng Việt riêng |
| TR-06 | Nhiều khách vào qua trình duyệt trong ứng dụng Zalo hoặc Facebook. Các trình duyệt này hay chặn đăng nhập Google. Form bắt buộc đăng nhập (email đã xác minh, upload file, giới hạn một phản hồi mỗi người) sẽ không gửi được | C | C | Cấu hình form: Khách tự làm (Q-M04); gợi ý thu email kiểu "người trả lời tự nhập", không cần đăng nhập (F-B10). Phía website: test trang và nút "Đặt lịch" trên Zalo và Facebook ở cả iOS và Android (NFR-03) |
| TR-07 | Khách tự làm (Q-A04, Q-C08). Nếu các Reader dùng chung một mật khẩu Gmail: ai cũng xem được mọi đăng ký, xác thực hai lớp gắn với một điện thoại, và không truy vết được ai làm gì | C | TB | Gợi ý cho khách: uỷ quyền Gmail cho tài khoản riêng của từng Reader, hoặc chuyển tiếp thư theo Reader bằng bộ lọc. Chủ tài khoản giữ mã dự phòng của xác thực hai lớp |
| TR-08 | Khách tự làm (Q-A04, CON-13). File đính kèm Gmail trên 25 MB sẽ thành link Drive. Tài khoản Google miễn phí có 15 GB dùng chung cho Gmail, Drive và Photos. Một file MP3 30 phút ở 128 kbps khoảng 29 MB. Brief ghi "dung lượng & số lượng email: lúc nào quá nhiều tính sau" (§III.8) | TB | TB | Gợi ý cho khách: xuất giọng nói ở mono 64 kbps (khoảng 14 MB cho 30 phút). Quy định cách chia sẻ link Drive. Dự trù chi phí Google One khi cần |
| TR-09 | Gói miễn phí có thể thay đổi giới hạn hoặc điều khoản | TB | TB | Với phương án F: cơ sở dữ liệu là SQLite chuẩn, xuất được dạng SQL hằng tuần; R2 tương thích S3; Astro có adapter chạy ở nơi khác nếu phải chuyển nền tảng (TR-19) |
| TR-10 | Người sửa không rành kỹ thuật có thể upload file quá lớn hoặc text quá dài làm vỡ giao diện. Mỗi Reader tự sửa hồ sơ (CON-17) nên số người sửa tăng | TB | T | Quy tắc validation (VAL-). Viết hướng dẫn admin một trang |
| TR-11 | Vàng kim (vd. #D4AF37) trên nền trắng có độ tương phản khoảng 2,1:1, tím pastel cũng tương tự. Cả hai không đạt WCAG AA (4,5:1) khi làm màu chữ. Nhiều font trang trí thiếu dấu tiếng Việt | C | TB | Dùng vàng kim và tím pastel làm điểm nhấn; chữ nội dung màu đen (CON-15). Chọn font có bộ ký tự tiếng Việt, kể cả font dùng cho logo dạng chữ. Màu và font do nhóm làm website đề xuất, khách góp ý (Q-M15) |
| TR-12 | Khách tự làm (Q-M09). Dữ liệu cá nhân (tên, email, có thể có ngày sinh, câu hỏi riêng tư về gia đình và tài chính) nằm trong một Sheet và một hộp thư nhiều người dùng chung. Quy định bảo vệ dữ liệu cá nhân của Việt Nam yêu cầu có sự đồng ý và biện pháp bảo vệ | TB | C | Khách hàng chốt: đồng ý, quyền riêng tư và miễn trừ trách nhiệm làm trong Google Form (Q-M09). Gợi ý cho khách: giới hạn quyền xem sheet, đặt thời hạn lưu trữ, xác nhận với tư vấn pháp lý |
| TR-13 | Khách tự làm (CON-13). Đăng ký xử lý thủ công không có theo dõi, dẫn đến sót đăng ký, trễ hạn và không đối chiếu được thanh toán | TB | TB | Thuộc vận hành khách tự làm. Các đề xuất cột trạng thái trong sheet (F-B07) và mã đăng ký trong nội dung chuyển khoản đã bỏ khỏi phạm vi (Q-M04); khách có thể tự áp dụng, cùng một quy ước label thống nhất |
| TR-14 | Khách tự làm (Q-M10, 30/11/2026). Điểm lỗi duy nhất: một tài khoản ngân hàng (UP) và một tài khoản Google nắm toàn bộ thanh toán, form, script và hộp thư. Website thêm các tài khoản tên miền (CON-16), hosting và CMS | TB | C | Khách hàng tự lo phí tên miền và việc đứng tên các tài khoản (Q-M10). Gợi ý cho khách: ghi lại ai sở hữu gì, thiết lập phương thức khôi phục, ít nhất hai người khôi phục được tài khoản. Phần Google và ngân hàng do khách tự làm |
| TR-15 | Việc ra mắt phụ thuộc vào nội dung chưa sẵn sàng: hồ sơ của 3 Reader (CON-14), 2 bản hướng dẫn (Kinh Dịch của Mèo, bản đồ sao của UP, Q-M05), infographic (người thiết kế và thời điểm xong còn mở, Q-M05), các bộ thông điệp vũ trụ do 3 Reader viết (Q-M07), file mô tả các gói khách sẽ gửi, và giá của mọi gói trừ Tarot basic | C | C | Checklist nội dung có người phụ trách từng mục. Cân nhắc ra mắt chỉ với các gói đã đủ thông tin |
| TR-16 | Khách tự làm (Q-M20, 30/11/2026). Quy định của Việt Nam hạn chế hoạt động "mê tín dị đoan". Trải bài có thu phí có thuộc diện này hay không tuỳ cách hiểu. Thu nhập vào tài khoản cá nhân có nghĩa vụ thuế | T | C | Khách hàng tự lo pháp lý và thuế (Q-M20). Gợi ý giữ để khách tham khảo: xin tư vấn pháp lý và thuế trước khi quảng bá dịch vụ thu phí |
| TR-17 | Nếu viết cứng nội dung tiếng Việt vào code, thêm tiếng Anh về sau sẽ phải làm lại | TB | TB | Mô hình nội dung hỗ trợ đa ngôn ngữ ngay từ đầu (NFR-06) |
| TR-18 | Rủi ro khách đã chấp nhận (Q-A21, 30/11/2026). Không chặn quyền theo Reader: ai có quyền sửa thì sửa được mọi nội dung, trừ cài đặt chung (chỉ chủ dự án, F-AD10). Mỗi Reader tự quản lý hồ sơ (CON-17) nên một Reader có thể sửa nhầm hồ sơ của Reader khác hoặc nội dung chung. Với phương án F, chặn theo Reader làm được nếu khách muốn (F-AD13, Q-A23) | TB | TB | Khách hàng chọn không chặn quyền theo Reader (Q-A21). Mỗi Reader chỉ sửa phần của mình theo thoả thuận; chủ dự án sửa phần chung. Nhật ký thay đổi ghi ai sửa gì, kèm bản trước và sau; khôi phục bằng nhật ký, D1 Time Travel hoặc bản xuất hằng tuần (thay cho lịch sử Git của phương án A) |
| TR-19 | Phương án F phụ thuộc Cloudflare (Workers, D1, R2, Access) và giới hạn gói miễn phí: 100.000 request/ngày, 10 ms CPU mỗi request, Access tối đa 50 người. Vượt giới hạn thì cần gói có phí (Workers Paid khoảng $5/tháng), phải trình khách theo CON-05 | T | TB | Cache trang ở edge; theo dõi dashboard; dữ liệu xuất được (TR-09). Chi tiết: kiến trúc AR-01 đến AR-04 |
| TR-20 | Phương án F có nhiều code hơn phương án A (trang quản trị, đăng nhập, upload, sao lưu), do một người bảo trì giữ (Q-M19) | C | TB | Ít thư viện, phân lớp rõ, test cho các quy tắc quan trọng, tài liệu vận hành (cấp quyền, khôi phục, đổi link form). Chi tiết: kiến trúc AR-05 |

## 8. Giả định

Toàn bộ là **GĐ**. Bộ tài liệu dùng các giả định này cho đến khi có câu trả lời. Từ v0.3, các giả định về đăng ký và vận hành qua email (A-01, A-04, A-05) thuộc phần khách tự làm (CON-13), chỉ giữ để tham khảo.

| ID | Giả định | Câu hỏi liên quan |
|---|---|---|
| A-01 | Khách tự làm (Q-M04). Mỗi đăng ký có một Reader, một gói và một chủ đề. Đăng ký nằm trong một Google Form chung của khách; Querent tự chọn Reader trong form (XN, Q-M22) | Q-A10 (P2). Q-M22 đã chốt |
| A-02 | Querent không cần tài khoản trên website (phù hợp với CON-13). Email là định danh duy nhất trong đăng ký | — |
| A-03 | Giá cố định theo VND, không có giảm giá hay mã khuyến mãi. Giá có khác theo Reader không: chưa trả lời, tạm coi là đồng giá | Q-M01. Q-M03 đã chốt Reader nhận gói nào |
| A-04 | Khách tự làm (CON-13). Lượng đăng ký thấp (vài chục mỗi tháng), nên xử lý thủ công bằng Gmail và Sheet là đủ. Brief ghi "lúc nào quá nhiều tính sau" (§III.8) | — |
| A-05 | Khách tự làm (Q-A04, Q-C08). Reader trả lời và gửi kết quả từ địa chỉ email chung, không dùng email cá nhân | Q-C08 |
| A-06 | Bản tiếng Anh dùng cùng cấu trúc với bản tiếng Việt | Q-M16 |

## 9. Ma trận truy vết brief

Mỗi dòng nội dung của [website-spec.md](../website-spec.md) và mã xử lý nó trong bộ tài liệu. Dòng nào trong brief cũng có ít nhất một mã. Từ v0.3, cột "Xử lý tại" ghi kèm dấu "Khách tự làm" hoặc "Bỏ" khi dòng brief thuộc phần khách tự làm hoặc đã bị bỏ, và ghi quyết định ngày 30/11/2026 khi câu hỏi liên quan đã được chốt. Từ v0.4 thêm dấu "Chưa làm" và các quyết định vòng 2.

| Dòng | Nội dung brief | Xử lý tại |
|---|---|---|
| 1 | Website / landing page cho The Masters Tarot | Mục 1, CON-13 |
| 2 | Trang tham khảo instabio, link có `utm_source=zalo` | Q-A15 (chốt: không phải mẫu tham khảo giao diện, chỉ để nội bộ biết nội dung), NFR-03, TR-06, mục 6 (phương án E: Bỏ) |
| 4 | Fanpage có infographic hướng dẫn, tự động trả lời Messenger theo kịch bản, nhờ Đức | Mục 2, UF-05, Q-M05 |
| 8 | Kênh phục vụ mới để chạm đến những linh hồn bên ngoài | BO-02 |
| 9 | "Hiện tại có 3 reader" | Q-C01 (chốt: 3 Reader Mèo, Lan Uyên, Jane), CON-14 |
| 10–12 | Mèo, Lan Uyên, Jane: dòng chảy và bộ bài | CON-14, [user-roles.md](user-roles.md) mục 2, [data-model.md](data-model.md) mục 7 |
| 13 | X-Factor Minh Thư: trụ năng lượng, support và trao truyền kinh nghiệm | Minh Thư không xuất hiện trên website (Q-C01). F-A07: Bỏ (Q-C01) |
| 15 | Có thu phí; phí dùng cho phục vụ nhà Ba; tài khoản do UP đứng tên | BR-09, BR-19, CON-10 (Khách tự làm), Q-A12 |
| 17–18 | Các chủ đề được xem (có dấu "…"); không xem tình cảm | BR-01, CON-11, VAL-15, F-S01, Q-A01 (chốt: gia đình, bạn bè, đồng nghiệp được xem; người yêu và hẹn hò không xem; website ghi rõ ranh giới; vợ chồng chưa nói rõ), Q-A16 (chốt: chủ đề dùng cho mọi gói và chỉ là nội dung, không cần chốt số chủ đề) |
| 20 | Nhóm 1: câu hỏi về vấn đề hiện tại hoặc dự báo tương lai | F-S01, [data-model.md](data-model.md) mục 7 |
| 21 | Tarot basic: 1–3 câu hỏi đơn giản và ngắn, 99K | BR-02, Q-C05 (chốt: MP3 và ảnh trải bài), Q-A10 (P2), Q-M03 (cả 3 Reader nhận) |
| 22 | Bản đồ sao cơ bản | Q-M01, Q-C10, Q-M03 (chỉ Lan Uyên nhận) |
| 23 | Tarot chuyên sâu | Q-M01, Q-A19 (P2), Q-M03 (cả 3 Reader nhận) |
| 24–26 | Nhóm 2–4: vòng lặp tâm thức, sứ mệnh và bài học linh hồn, chữa lành | Q-M02, Q-M03 (nhóm 2 và 3: cả 3 Reader nhận). Nhóm 4 "Chữa lành": Bỏ (Q-M03, 30/11/2026) |
| 28 | Mỗi SPDV một trang con, hiển thị Reader kèm dòng chảy, sở trường, công cụ | CON-12, BR-12, F-S02, F-S03, Q-C07 (chốt: mỗi gói một trang riêng, Trang chủ hiện thẻ dẫn tới) |
| 30–34 | Các gói riêng khác nhau ở: Reader, đối tượng phù hợp, dịch vụ đặc biệt; nhắc tới Hiền Minh | F-S04 (XN · Chưa làm, Q-A13), F-S05, Q-A11, Q-A13 (chốt: dịch vụ riêng chưa làm, sẽ cập nhật sau), Q-C02 (chốt, khách xác nhận lại ở vòng 2: Hiền Minh là Mèo, "Isis và Hiền Minh" là Jane và Mèo; không đưa tên Hiền Minh lên website) |
| 38 | Mục tiêu UX: đủ thông tin để tự quyết, hạn chế chat | BO-01 |
| 39 | Ưu tiên mobile, bản web có thể cần hoặc không | CON-01, F-G01, NFR-01, Q-A06 |
| 40 | Tiếng Việt và tiếng Anh, tiếng Anh làm sau | CON-02, F-G09, F-AD11, NFR-06, Q-M16 |
| 41 | Text, hình ảnh, audio, link video, chatbot | CON-03, F-G05, F-G07, F-G08, INT-09, Q-A18. Chatbot: XN · Chưa làm (Q-A02, 30/11/2026), chỉ có nút mở Messenger (INT-07, INT-08) |
| 42 | Tím pastel, vàng kim, trắng | CON-04, CON-15 (giao diện dễ nhìn, chữ nội dung màu đen), F-G02, TR-11, Q-M15 (chốt: nhóm làm website đề xuất màu, font, phong cách ảnh và logo dạng chữ, khách góp ý sau) |
| 43 | Phí nền tảng: ưu tiên miễn phí | CON-05, CON-16 (ngoại lệ phí tên miền), NFR-08, mục 6 |
| 44 | Trang admin thay ảnh, mô tả, audio, giá | CON-06, CON-17, BO-04, F-AD01 đến F-AD07, Q-A05 (chốt: mỗi Reader tự quản lý hồ sơ), Q-A21 (chốt: không chặn quyền theo Reader, chủ dự án sửa phần chung; phương án A, thay bằng F ở v0.5, mục 6), TR-18 (rủi ro khách đã chấp nhận) |
| 45–46 | Một email duy nhất; label theo Reader; tiêu đề theo tên/mã Reader khi điền form | Khách tự làm (Q-M04, Q-C08): CON-07, BR-06, BR-07, F-B05, F-B06, INT-04. Website không lưu mã Reader (VAL-12: Bỏ, Q-M22) |
| 47 | Dung lượng và số lượng email: tính sau | Khách tự làm: TR-08, A-04 |
| 49 | Trao đổi trước khi quyết định qua Messenger, "có 2 ứng dụng fb messenger", điều hướng về fanpage | CON-09, BR-08, UF-05, INT-07, Q-A02 (chốt: chỉ có nút mở Messenger), Q-A03 (chốt: một fanpage, một link m.me) |
| 51 | Google Form, thông báo về email chung, "mua Tk gmail" | Khách tự làm (Q-M04, Q-A04): CON-08, CON-13, F-B01. Q-M22 (chốt: một Google Form chung) |
| 52 | Tạo fanpage | Mục 2 |
| 54 | "Dự kiến có 4 sections/trang con" | Q-C03 (chốt: 5 mục) |
| 56–57 | Trang chủ hiển thị mục 2–6; mục 3 cân nhắc sổ ra hoặc trang con | F-H02 đến F-H05, Q-C03 (chốt: Trang chủ hiện mục 2–5 và "Nguyên tắc trải bài"), Q-C07 (chốt: mỗi gói một trang riêng, Trang chủ hiện thẻ dẫn tới) |
| 58–60 | Về chúng tôi: mục tiêu, triết lý | F-A01, F-A02 |
| 61 | Mỗi Reader tự viết và chuẩn bị nội dung giới thiệu | BR-18, CON-17, Q-M06 |
| 62 | Ảnh thumb thay được, thể hiện dòng chảy | F-A03 |
| 63 | Description, nút "chi tiết" | F-A03, F-A04, F-G06 |
| 64 | File audio giới thiệu, có nút play | F-A05, F-G05, Q-A14 (chốt: hai trường audio, có thể dùng cùng một file) |
| 65 | CTA "Đặt lịch" | F-A06, Q-C06 (chốt: không đặt lịch theo khung giờ, nút chỉ dẫn link ra Google Form), Q-M22 (chốt: một Google Form chung; nút trên thẻ Reader và trang gói mở cùng link trong cài đặt chung; nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader), INT-03, VAL-23. VAL-24: Bỏ (Q-M22) |
| 66 | Ảnh các bộ bài trong nội dung chi tiết | F-A04, BR-13 |
| 70 | Mỗi Reader tự đề xuất dịch vụ hỗ trợ khác | XN · Chưa làm (Q-A13, 30/11/2026): F-S04 |
| 72 | Mỗi SPDV một trang con (lặp lại dòng 28) | Như dòng 28 |
| 77 | Chọn gói và chủ đề | UF-01, F-P01, Q-A16 (chốt: chủ đề chỉ là nội dung) |
| 78–80 | Chọn Reader bằng trực giác, đoạn hướng dẫn in nghiêng | F-P02, BR-17 |
| 82 | Trải bài từ xa; kết quả audio hoặc PDF tuỳ gói + ảnh trải bài qua email; 3–5 ngày | F-P03, BR-10, Q-C05 (chốt: trang mỗi gói ghi khách nhận được gì), Q-A09 (chốt: 3–5 ngày kể từ ngày Querent hoàn thành thanh toán; ngày làm việc hay ngày lịch chưa nói rõ). Gửi kết quả qua email: Khách tự làm (F-O04) |
| 83 | Kết nối năng lượng bằng file hướng dẫn của Reader, rồi chọn số "ở bước ii" | F-P04, BR-14, Q-A14 (chốt: hai trường audio, giới thiệu và hướng dẫn kết nối; có thể dùng cùng một file), Q-C09 (chốt: Reader tự làm việc với Querent về bốc bài và gửi số) |
| 84–88 | Hướng dẫn trải bài online cho Tarot, bản đồ sao, Kinh Dịch; Option 1 và 2; infographic cho web và fanpage; 3 dịch vụ trên 1 trang, bấm để sổ ra | F-D01, F-D02, F-D04, Q-C10 (chốt: Reader tự làm việc với Querent về thông tin ngày sinh), Q-C11 (chốt: Kinh Dịch là công cụ của Mèo trong các gói Tarot; mục hướng dẫn vẫn giữ), Q-M05 (chốt một phần: Mèo viết hướng dẫn Kinh Dịch, UP viết hướng dẫn bản đồ sao; ai thiết kế infographic và khi nào xong còn mở) |
| 89–94 | Tarot 78 lá = 0–77; số lá theo chủ đề; không trùng số | F-D03, BR-03, BR-04, BR-05, Q-C04 (P2), Q-A19 (P2). Website chỉ hiển thị, không kiểm tra số (Q-A07); F-D05: ĐX · Bỏ (Q-A07) |
| 96–97 | Kinh Dịch: Hiền Minh viết hướng dẫn; Bản đồ sao: UP | F-D06, Q-M05 (chốt: Mèo viết hướng dẫn Kinh Dịch, UP viết hướng dẫn bản đồ sao), Q-C02 (chốt, khách xác nhận lại ở vòng 2: Hiền Minh là Mèo) |
| 99–100 | Thông điệp vũ trụ ngẫu nhiên dạng blessing | F-U01, F-H05, BR-15, Q-A08 (chốt một phần: thông điệp chỉ có chữ; mỗi ngày Querent nhận một thông điệp), Q-A22 (mọi người cùng một thông điệp hay mỗi người một thông điệp trong ngày), Q-M07 (chốt: 3 Reader viết, số lượng chưa nói). F-U02: ĐX · Bỏ (Q-A08) |
| 102–108 | Cách thức đăng ký cho Querent, 5 bước | F-P01, F-H04, BR-17, UF-07. Dùng nguyên văn, trừ bước 1 (dòng 103) |
| 103 | "Điền form đăng ký trên website" | Ngoại lệ duy nhất của phần nguyên văn: bỏ "trên website" (khách sửa ở vòng 2, 30/11/2026). Website hiển thị: "Bước 1: Chọn gói trải nghiệm, reader và điền form đăng ký." F-P01, Q-A17 (đã trả lời qua Q-M04: dẫn link ra Google Form, không nhúng), Q-M22 (một Google Form chung), INT-03 |
| 110–117 | Dành cho Reader: quy trình; form có tên, email, chủ đề/câu hỏi; tên Reader trong tiêu đề email | Q-A20 (chốt: quy trình nội bộ, không hiển thị trên website; các ý Querent cần biết đã có ở trang gói và trang quy trình). Khách tự làm (Q-M04): F-B01, BR-06, UF-07 |
| 119 | Xác nhận hoặc làm rõ yêu cầu qua email | Khách tự làm: UF-07 |
| 120 | Thanh toán: gửi thông tin chuyển khoản và xác nhận | Khách tự làm: UF-07. Q-M08 (chốt: huỷ đăng ký nếu sau 3 ngày chưa thanh toán, không hoàn tiền khi Reader đã bắt đầu trải bài; website chỉ đăng quy định). Q-M13; Q-M12 và Q-M21 ngoài phạm vi website |
| 121 | Reader trải bài và ghi âm luận giải riêng | Khách tự làm: UF-07 |
| 122 | Kết quả: MP3, bản tổng kết, bài thực hành thiền (nếu có) | BR-10, Q-C05. Gửi kết quả: Khách tự làm (F-O04) |
| 123 | Đồng hành sau trải nghiệm theo phạm vi từng gói | Khách tự làm: BR-11, F-O05. Q-M14 |
| 125–127 | Chuyển khoản ngân hàng, UP phụ trách | Khách tự làm (CON-13): CON-10, BR-09, F-O03 |
| 131 | "Bạn đang ở đúng nơi…" | F-H01 |
| 133 | "Nguyên tắc trải bài" (chưa có nội dung) | F-H06 (đặt ở Trang chủ, Q-C03), Q-M06 |
