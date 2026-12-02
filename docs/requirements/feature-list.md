# Danh sách tính năng

**Nguồn:** [website-spec.md](../website-spec.md) · **Trạng thái:** v0.5 · cập nhật 30/11/2026 theo câu trả lời vòng 2 của khách hàng và kiến trúc đã duyệt ([docs/architecture/](../architecture/)) · các mục GĐ, ĐX và câu hỏi mở vẫn chờ khách hàng
Nhãn XN / GĐ / ĐX: xem [requirements-analysis.md](requirements-analysis.md#cách-đọc-bộ-tài-liệu). `Q-xx` → [open-questions.md](open-questions.md).

Mục 2–10 chỉ gồm tính năng **XN** và **GĐ**. Tính năng **ĐX** nằm riêng ở mục 11 và không thuộc phạm vi xây dựng cho đến khi khách hàng duyệt.

Từ v0.3, website chỉ giới thiệu thông tin (CON-13). Mục 8 và 10 là phần khách tự làm, không thuộc phạm vi xây dựng. F-B02 (điền sẵn Reader trên form) bị bỏ vì khách chọn một Google Form chung, Querent tự chọn Reader trong form (Q-M22, 30/11/2026). Ba dấu trạng thái đặt cạnh nhãn, không thay nhãn:
- **Khách tự làm**: yêu cầu vẫn đúng nhưng khách tự thực hiện ngoài website (Google Form, Gmail, thanh toán, gửi kết quả qua email).
- **Bỏ**: khách quyết không làm, hoặc không còn áp dụng.
- **Chưa làm** (từ v0.4): yêu cầu vẫn đúng nhưng không làm ở lần xây dựng này, khách sẽ quyết sau, vd. dịch vụ riêng của Reader (Q-A13).

Dòng mang một trong ba dấu này vẫn giữ lại để truy vết.

**Mức ưu tiên** là ĐX vì brief không xếp hạng tính năng:
- **M**: Bắt buộc, cho MVP.
- **S**: Nên có; đưa vào MVP nếu kịp.
- **C**: Có thể có.
- **P2**: Giai đoạn 2 (tiếng Anh).
- **—**: Không xây dựng (Bỏ, Khách tự làm hoặc Chưa làm).

Một ô "Loại" có hai nhãn, vd. "XN · vị trí GĐ", nghĩa là tính năng có trong brief nhưng chi tiết được nêu sau dấu chấm là giả định.

## 1. Sơ đồ trang

| Trang | Đường dẫn (ĐX) | Loại | Nguồn |
|---|---|---|---|
| Trang chủ | `/` | XN | §IV.1 |
| Về chúng tôi | `/ve-chung-toi` | XN | §IV.2 |
| Gói dịch vụ, chia theo 3 nhóm | `/dich-vu` | GĐ. Brief chỉ yêu cầu trang con cho từng gói (Q-C07); trang danh mục chung là giả định. Nhóm 4 "Chữa lành" của brief: Bỏ (Q-M03, 30/11/2026) | §II, §IV.3 |
| Trang con của từng gói | `/dich-vu/<gói>` | XN. Mỗi gói một trang riêng; Trang chủ hiện thẻ dẫn tới các trang đó (Q-C07, 30/11/2026) | §II, §IV.3 |
| Quy trình và cách thức đăng ký | `/quy-trinh` | XN | §IV.4 |
| Hướng dẫn trải bài online: Tarot, Bản đồ sao, Kinh Dịch | `/huong-dan-trai-bai` | XN (một trang, chỉ hiển thị nội dung, Q-A07). Tách khỏi `/quy-trinh` hay gộp vào: GĐ | §IV.4.3.2 |
| Thông điệp vũ trụ | `/thong-diep-vu-tru` | XN (mục riêng). Trang riêng hay chỉ là khối trên Trang chủ: GĐ | §IV.5 |
| Trang admin | `/admin` | XN | §III.7 |
| Bản tiếng Anh | `/en/...` | XN | §III.3 |
| Bên ngoài: Google Form chung của khách, `m.me/<fanpage>` | — | XN. Nút "Đặt lịch" dẫn link ra Google Form, không nhúng form (Q-C06, Q-M04, 30/11/2026). Một Google Form chung cho mọi Reader (Q-M22, 30/11/2026). Một fanpage, một link m.me (Q-A03, 30/11/2026) | §III.8–9 |

Brief ghi "dự kiến có 4 sections/trang con" nhưng liệt kê 5, và Trang chủ hiển thị "2, 3, 4, 5, 6". Khách chốt 5 mục; Trang chủ hiển thị mục 2–5; "Nguyên tắc trải bài" đặt ở Trang chủ (XN, Q-C03, 30/11/2026; F-H06).

Nút "Đặt lịch" (XN, Q-M22, 30/11/2026):
- Nút trên thẻ Reader (F-A06) và trên trang gói (F-S03) đều mở cùng một Google Form chung; Querent tự chọn Reader trong form. Link form chỉ lưu một chỗ trong cài đặt chung.
- Nút đặt lịch ở Trang chủ (F-H04) và trang Quy trình (F-P01) không gắn với Reader nào, nên dẫn tới danh sách Reader ở trang Về chúng tôi để Querent chọn Reader.

Mục "Dành cho Reader" của brief là quy trình nội bộ, không hiển thị trên website (XN, Q-A20, 30/11/2026). Các ý Querent cần biết đã có ở trang gói (F-S02) và trang quy trình (F-P03, F-P05).

Trang Về chúng tôi không có khối mentor: Minh Thư không xuất hiện trên website (Q-C01, F-A07).

## 2. Chung toàn site

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-G01 | Giao diện ưu tiên mobile | Làm bản mobile trước. Bản desktop có thể có hoặc không (Q-A06). Giao diện tự co giãn lên desktop là GĐ | XN | M | §III.2 |
| F-G02 | Màu chủ đạo | Tím pastel, vàng kim, trắng. Yêu cầu chung: dễ nhìn. Chữ nội dung màu đen để dễ đọc (XN, Q-M15, CON-15). Nhóm làm website đề xuất mã màu, font, phong cách ảnh và logo dạng chữ (tên "The Masters Tarot" viết bằng font đã chọn), khách góp ý sau; không làm logo đồ hoạ (XN, Q-M15, 30/11/2026). Font có dấu tiếng Việt và chỉ dùng vàng kim làm điểm nhấn là GĐ (TR-11). Trang instabio không phải mẫu tham khảo giao diện, chỉ để nội bộ biết nội dung (XN, Q-A15, 30/11/2026) | XN | M | §III.5 |
| F-G03 | Điều hướng giữa các trang | Menu dẫn tới các trang ở §IV. Brief không mô tả điều hướng, nhưng website có nhiều trang con nên cần có | GĐ | M | §IV |
| F-G04 | Chân trang | Link fanpage và Messenger (XN, §III.8; một fanpage, một link m.me, Q-A03). Email liên hệ chung (GĐ) | GĐ | M | §III.8 |
| F-G05 | Trình phát audio | Nút play cho file audio. Không tự phát và mỗi lúc chỉ phát một file là GĐ | XN | M | §IV.2.3.3 |
| F-G06 | Mở rộng/thu gọn ("chi tiết") | Dùng cho thẻ Reader (§IV.2.3.2) và 3 mục hướng dẫn trải bài (§IV.4.3.2). Không dùng cho gói ở Trang chủ: mỗi gói là một thẻ dẫn tới trang riêng của gói (Q-C07, 30/11/2026) | XN | M | §IV.2.3.2, §IV.4 |
| F-G07 | Nhúng video | Nền tảng chèn được link video. Vị trí đặt video chưa rõ (Q-A18) | XN | M | §III.4 |
| F-G08 | Điểm vào chat | Nút Messenger dẫn về fanpage. Một fanpage, một link m.me (Q-A03, 30/11/2026). Chưa làm chatbot trên website (Q-A02) | XN (Q-A02, Q-A03, 30/11/2026) | M | §III.4, §III.8 |
| F-G09 | Chuyển ngôn ngữ VI/EN | Tiếng Anh làm sau | XN | P2 | §III.3 |
| F-G11 | Thông báo không xem tình cảm | Ghi rõ "Không xem về tình cảm" ở nơi liệt kê chủ đề, kèm ranh giới với "các mối quan hệ": gia đình, bạn bè, đồng nghiệp được xem; người yêu và hẹn hò không xem (XN, Q-A01, 30/11/2026). Quan hệ vợ chồng: khách chưa nói rõ (Q-A01) | XN | M | §II |

## 3. Trang chủ

Brief yêu cầu Trang chủ hiển thị nội dung các mục 2–6 của §IV (§IV.1), nhưng không có mục 6. Khách chốt Trang chủ hiển thị mục 2–5 (XN, Q-C03, 30/11/2026).

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-H01 | Khối mở đầu | Tên The Masters Tarot và câu "BẠN ĐANG Ở ĐÚNG NƠI, LÀM ĐÚNG VIỆC BẠN CẦN LÀM, VÀ GẶP ĐÚNG NGƯỜI MÀ BẠN CẦN GẶP" | XN (nội dung) · vị trí GĐ | M | Nội dung chi tiết |
| F-H02 | Phần Về chúng tôi | Nội dung mục 2. Rút gọn kèm link sang trang đầy đủ là GĐ | XN | M | §IV.1 |
| F-H03 | Phần gói dịch vụ | Nội dung mục 3. Mỗi gói một thẻ dẫn tới trang riêng của gói, không sổ chi tiết tại chỗ (XN, Q-C07, 30/11/2026) | XN | M | §IV.1 |
| F-H04 | Phần quy trình | Nội dung mục 4, gồm 5 bước đăng ký (bước 1 theo câu khách sửa, xem F-P01). Rút gọn hay đầy đủ là GĐ. Nút đặt lịch ở phần này dẫn tới danh sách Reader ở trang Về chúng tôi để Querent chọn Reader (XN, Q-M22, 30/11/2026) | XN | M | §IV.1, Cách thức đăng ký cho Querent |
| F-H05 | Phần thông điệp vũ trụ | Nội dung mục 5 | XN | M | §IV.1, §IV.5 |
| F-H06 | Nguyên tắc trải bài | Brief có tiêu đề "Nguyên tắc trải bài" nhưng chưa có nội dung (Q-M06). Đặt ở Trang chủ (Q-C03, 30/11/2026) | XN (Q-C03, 30/11/2026) | S | Nội dung chi tiết |

## 4. Về chúng tôi (About readers)

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-A01 | Mục tiêu | Đoạn mô tả ngắn về mục tiêu và mục đích phục vụ của nhóm | XN | M | §IV.2.1 |
| F-A02 | Triết lý / phương châm | Triết lý, phương châm xem bài tại The Masters Tarot | XN | M | §IV.2.2 |
| F-A03 | Thẻ Reader | Mỗi Reader nhận trải bài một thẻ. Hiện có 3 thẻ: Mèo, Lan Uyên, Jane (Q-C01). Thêm hoặc bớt Reader không cần sửa code (CON-14). Ảnh thumb thay được, thể hiện dòng chảy năng lượng của Reader; mô tả ngắn có nút "chi tiết". Hiện tên dòng chảy trên thẻ là GĐ | XN | M | §IV.2.3.1–2 |
| F-A04 | Chi tiết Reader | Bấm "chi tiết" thì sổ ra nội dung đầy đủ, **có ảnh các bộ bài** Reader dùng. Đưa thêm sở trường, công cụ và đối tượng phù hợp vào phần này là GĐ (lấy theo danh sách thông tin ở §II). Dịch vụ riêng của Reader: Chưa làm (Q-A13, F-S04). Đối tượng phù hợp ghi theo tên Reader, không dùng tên Hiền Minh: câu "Isis và Hiền Minh … phù hợp với nhóm Leaders, công sở" của brief nghĩa là Jane và Mèo (Q-C02; khách xác nhận lại Hiền Minh là Mèo ở vòng 2, 30/11/2026) | XN | M | §IV.2.3.2 + lưu ý |
| F-A05 | Audio giới thiệu Reader | File audio giới thiệu, có nút play. Là trường riêng, tách với file hướng dẫn kết nối (F-P04); Reader có thể tải cùng một file lên cả hai (Q-A14, 30/11/2026) | XN | M | §IV.2.3.3 |
| F-A06 | Nút "Đặt lịch" | Nút CTA trên mỗi thẻ Reader. Bấm thì mở Google Form của khách ở ngoài website; không nhúng form, không đặt lịch theo khung giờ (Q-C06, Q-M04). Mọi nút "Đặt lịch" (thẻ Reader, trang gói) mở cùng một Google Form chung; Querent tự chọn Reader trong form (Q-M22). Link form chỉ lưu một chỗ trong cài đặt chung (`booking_form_url`, VAL-23). Reader không có link đặt lịch riêng: `booking_url`, VAL-24: Bỏ (Q-M22). Cần test theo CLAUDE.md: nút "Đặt lịch" trên thẻ Reader và trang gói mở đúng link Google Form chung lấy từ cấu hình (VAL-23); nút ở Trang chủ và trang Quy trình dẫn tới danh sách Reader | XN (Q-C06, Q-M22, 30/11/2026) | M | §IV.2.3.4 |
| F-A07 | Khối mentor (X-Factor) | v0.2 giả định một khối giới thiệu vai trò của Minh Thư, tách khỏi các Reader nhận đăng ký. Khách chốt Minh Thư không xuất hiện trên website, nên không làm khối này | GĐ · Bỏ (Q-C01, 30/11/2026) | — | §I.2.4 |

## 5. Gói dịch vụ

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-S01 | Danh mục gói | 3 nhóm dịch vụ và các gói ở §II. Nhóm 4 "Chữa lành" của brief: Bỏ (Q-M03, 30/11/2026). Không có gói Kinh Dịch riêng; Kinh Dịch là công cụ Mèo dùng trong các gói Tarot (Q-C11). Mỗi gói một trang riêng (F-S02); Trang chủ hiện thẻ dẫn tới các trang đó (Q-C07, 30/11/2026). Liệt kê các chủ đề được xem, áp dụng cho mọi gói (Q-A16), và ghi rõ không xem tình cảm (F-G11). Danh sách chủ đề chỉ là nội dung, sửa như nội dung chung (F-AD05); không cần chốt số chủ đề (XN, Q-A16, 30/11/2026) | XN | M | §II |
| F-S02 | Trang con của gói | Mỗi gói một trang riêng (XN, Q-C07, 30/11/2026). Nội dung: giá (chỉ có Tarot basic, Q-M01; giá giống nhau giữa các Reader là GĐ, Q-M01); số câu hỏi (chỉ có Tarot basic); mục riêng "khách nhận được gì" (XN, Q-C05): Tarot basic là file ghi âm MP3 và ảnh trải bài, các gói còn lại chờ file mô tả gói khách sẽ gửi; thời gian trả kết quả 3–5 ngày kể từ ngày Querent hoàn thành thanh toán (XN, Q-A09, 30/11/2026); phạm vi đồng hành sau trải nghiệm (Q-M14). Mô tả gói phù hợp với ai là GĐ | XN | M | §II, §IV.3, §IV.4.3, Dành cho Reader |
| F-S03 | Reader trên trang con của gói | Các Reader nhận gói đó (XN, Q-M03): Tarot basic, Tarot chuyên sâu, Gọi tên vòng lặp tâm thức (nhóm 2) và Giải mã sứ mệnh và bài học linh hồn (nhóm 3) do Mèo, Lan Uyên và Jane nhận; Bản đồ sao cơ bản chỉ Lan Uyên nhận. Mỗi Reader kèm dòng chảy năng lượng (Hy Lạp / Ai Cập / Trung Hoa), sở trường / chủ đề chuyên sâu, công cụ, đối tượng phù hợp. Dịch vụ riêng: Chưa làm (Q-A13, F-S04). Audio giới thiệu là GĐ. Nút "Đặt lịch" trên trang gói mở cùng link Google Form chung như F-A06 (XN, Q-M22, 30/11/2026). Mỗi Reader trên trang gói có một nút, mọi nút mở cùng link chung (GĐ) | XN | M | §II, §IV.3 |
| F-S04 | Dịch vụ riêng của Reader | Mỗi Reader tự đề xuất dịch vụ ngoài các gói tiêu chuẩn, vd. trải bài trực tiếp, Reiki, coaching. Khách quyết bỏ qua phần này ở lần xây dựng này, sẽ cập nhật sau (Q-A13, 30/11/2026). Mọi chỗ hiển thị dịch vụ riêng (F-A04, F-S03, F-S05, F-AD02) cũng chưa làm | XN · Chưa làm (Q-A13) | — | §II, §IV.3 |
| F-S05 | Các gói khác nhau ở điểm gì | Khác biệt đến từ Reader (công cụ, dòng chảy, năng lượng, kinh nghiệm), đối tượng phù hợp và dịch vụ riêng. Phần dịch vụ riêng: Chưa làm (Q-A13). Trình bày thành một khối riêng là GĐ | XN (nội dung) · cách trình bày GĐ | S | §II |

## 6. Quy trình và hướng dẫn trải bài

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-P01 | Các bước đăng ký | Bước 1–5 nguyên văn từ "Cách thức đăng ký cho Querent", kèm câu "Bạn có thể nghe lại bất cứ lúc nào…". Ngoại lệ duy nhất của phần nguyên văn: bước 1 dùng câu "Chọn gói trải nghiệm, reader và điền form đăng ký." (bỏ "trên website"), khách sửa ở vòng 2, 30/11/2026; brief vẫn giữ câu cũ. Form ở bước 1 là Google Form chung của khách, Querent tự chọn Reader trong form, mở bằng nút "Đặt lịch" (Q-M04, Q-M22). Nút đặt lịch ở trang này dẫn tới danh sách Reader ở trang Về chúng tôi để Querent chọn Reader (XN, Q-M22, 30/11/2026) | XN | M | Cách thức đăng ký cho Querent |
| F-P02 | Chọn Reader bằng trực giác | Đoạn in nghiêng ở §IV.4.2, nguyên văn | XN | M | §IV.4.2 |
| F-P03 | Cách nhận kết quả | Trải bài online từ xa. Kết quả audio hoặc PDF tuỳ gói, kèm ảnh trải bài, gửi qua email để nghe lại bất kỳ lúc nào. Thời gian 3–5 ngày kể từ ngày hoàn thành thanh toán (XN, Q-A09, 30/11/2026); ngày làm việc hay ngày lịch khách chưa nói, website ghi "3–5 ngày" theo brief. Website chỉ hiển thị nội dung này; gửi kết quả là phần khách tự làm (F-O04) | XN | M | §IV.4.3 |
| F-P04 | Bước kết nối năng lượng | Nghe file hướng dẫn của Reader đã chọn, nghĩ về vấn đề muốn xem, rồi bốc bài. File hướng dẫn kết nối là trường riêng, tách với audio giới thiệu (F-A05); Reader có thể tải cùng một file lên cả hai (Q-A14, 30/11/2026). Website chỉ hiển thị hướng dẫn. Việc gửi số đã bốc do Reader tự làm việc với Querent (Q-C09, Q-A07) | XN | M | §IV.4.3.1 |
| F-P05 | Thanh toán | Chuyển khoản ngân hàng. Website chỉ ghi phương thức; việc thanh toán là phần khách tự làm (F-O03). Thông tin tài khoản chỉ gửi qua email, không đăng trên website, là GĐ (Q-M13). Website đăng quy định: huỷ đăng ký nếu sau 3 ngày chưa thanh toán; không hoàn tiền khi Reader đã bắt đầu trải bài (XN, Q-M08, 30/11/2026). Mốc bắt đầu tính 3 ngày và việc Querent tự huỷ: khách chưa nói. Đăng quy định ở phần thanh toán của trang quy trình là GĐ. Việc huỷ và hoàn tiền là phần khách tự làm (F-O03) | XN | M | Dành cho Reader §2, bước 3 của Querent |
| F-D01 | Trang hướng dẫn trải bài | Hướng dẫn cho Tarot, bản đồ sao và Kinh Dịch trên một trang; bấm vào mục nào thì sổ ra chi tiết mục đó | XN | M | §IV.4.3.2 |
| F-D02 | Hai cách bốc bài | Option 1: Reader rút bài cho Querent. Option 2: Querent tự bốc. Website chỉ hiển thị nội dung. Với bản đồ sao và Kinh Dịch, Reader tự làm việc với Querent về cách bốc bài và thông tin ngày sinh (Q-C10, 30/11/2026) | XN | M | §IV.4.3.2 |
| F-D03 | Quy tắc Tarot | 78 lá tương ứng các số 0–77; chọn số bất kỳ xuất hiện trong đầu. Công việc – tài chính 4 số, mối quan hệ 5, phát triển bản thân 7. Không chọn trùng số trong cùng một chủ đề. Đây là nội dung hiển thị; website không kiểm tra số (Q-A07, Q-C09). Kinh doanh và gia đình: Q-C04. Tarot chuyên sâu: Q-A19 | XN | M | §IV.4.3.2 |
| F-D04 | Infographic hướng dẫn | Hướng dẫn trải bài thiết kế dạng infographic, đăng lên web và fanpage. Ai thiết kế infographic và khi nào xong: Q-M05 | XN | M | §IV.4.3.2 |
| F-D06 | Hướng dẫn bản đồ sao và Kinh Dịch | UP viết phần bản đồ sao, Mèo viết phần Kinh Dịch (XN, Q-M05, 30/11/2026; brief ghi "Hiền Minh", là Mèo: Q-C02); website không ghi tên Hiền Minh. Mục Kinh Dịch giữ trên trang hướng dẫn (Q-C11). Hiện chưa có; khi nào xong: Q-M05 | XN | M | §IV.4 |

## 7. Thông điệp vũ trụ

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-U01 | Thông điệp mỗi ngày | Querent nhận một thông điệp dạng blessing trên trang. Mỗi ngày Querent vào trang nhận một thông điệp, không đổi mỗi lần mở trang; thông điệp chỉ có chữ (XN, Q-A08, 30/11/2026). Ba Reader viết nhiều bộ thông điệp; số lượng chưa nói (XN, Q-M07, 30/11/2026). Chủ dự án quản lý danh sách trên trang quản trị (F-AD07, Q-A21). Trong một ngày mọi người xem thấy cùng một thông điệp, hay mỗi người bốc ngẫu nhiên một thông điệp và giữ nguyên tới hết ngày: Q-A22; mặc định mỗi người xem bốc ngẫu nhiên một thông điệp, giữ nguyên tới hết ngày trên trình duyệt đó (GĐ). Cần test theo CLAUDE.md: luôn trả về một thông điệp hợp lệ từ danh sách; trong cùng một ngày trả về cùng một thông điệp (Q-A22) | XN (Q-A08, 30/11/2026) · cách chọn thông điệp GĐ (Q-A22) | M | §IV.5 |

## 8. Đăng ký và thông báo (Google Form, khách tự làm)

Khách có Google Form riêng và tự thiết lập form, email thông báo, label Gmail (Q-M04, Q-A04, Q-C08, CON-13). Website chỉ có nút "Đặt lịch" dẫn link tới form, không nhúng form (F-A06, Q-A17). Khách dùng một Google Form chung, Querent tự chọn Reader trong form (Q-M22, 30/11/2026). Các dòng dưới đây giữ lại để truy vết yêu cầu của brief. F-B02 (điền sẵn Reader) bị bỏ theo Q-M22.

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-B01 | Form đăng ký | Google Form của khách, một form chung cho mọi Reader; Querent tự chọn Reader trong form (Q-M22, 30/11/2026). Website dẫn link tới form, không nhúng (Q-M04, Q-A17). Các trường trên form không thuộc phạm vi (Q-M04); brief ghi form có tên, email, chủ đề/câu hỏi và tên Reader. Đồng ý và quyền riêng tư làm trong form (Q-M09). Trường và validation của form ở v0.2, giữ để tham khảo: [data-model.md](data-model.md) mục 4–5 | XN · Khách tự làm (Q-M04) | — | §III.9, Dành cho Reader |
| F-B02 | Điền sẵn Reader và gói | v0.3 giả định nút "Đặt lịch" có thể mở form đã điền sẵn Reader, và cả gói nếu bấm từ trang gói (INT-03). Khách chọn một Google Form chung, Querent tự chọn Reader trong form, nên không điền sẵn và không cần entry ID của form (F-AD10) | GĐ · Bỏ (Q-M22, 30/11/2026) | — | §IV.2.3.4 |
| F-B03 | Kiểm tra số trên form | v0.2 giả định form rẽ nhánh theo chủ đề, mỗi chủ đề một câu hỏi "chọn chính xác N" trong khoảng 0–77 (TR-04). Form do khách tự làm (Q-M04). Reader tự làm việc với Querent về số đã bốc (Q-A07, Q-C09). Website không kiểm tra số; quy tắc vẫn hiển thị trên website (F-D03) | GĐ · Khách tự làm (Q-M04, Q-A07, Q-C09) | — | §IV.4.3.2 |
| F-B04 | Không có chủ đề tình cảm trên form | Danh sách chủ đề trên form không có tình cảm. Form do khách tự làm. Trên website, F-G11 và F-S01 vẫn ghi rõ không xem tình cảm | XN · Khách tự làm (Q-M04) | — | §II |
| F-B05 | Tên/mã Reader trong tiêu đề email thông báo | Email thông báo về hộp thư chung, tiêu đề chứa tên hoặc mã Reader mà Querent chọn trong form chung (Q-M22). Khách tự thiết lập, vd. bằng Apps Script (INT-04). Website không cần lưu mã Reader (Q-M22) | XN · Khách tự làm (Q-M04) | — | §III.8, Dành cho Reader |
| F-B06 | Label Gmail theo Reader | Mỗi Reader một label, lọc theo tên hoặc mã Reader trong tiêu đề. Khách tự thiết lập | XN · Khách tự làm (Q-A04, Q-C08) | — | §III.8 |
| F-B10 | Form không cần đăng nhập | Lưu ý cho khách khi tự cấu hình form: thu email kiểu "người trả lời tự nhập" để form gửi được trong trình duyệt của Zalo và Facebook (TR-06) | GĐ · Khách tự làm (Q-M04) | — | TR-06 |

## 9. Admin (quản lý nội dung)

Mỗi Reader tự quản lý nội dung hồ sơ của mình trên trang quản trị (XN, Q-A05, CON-17). Khách chốt cách quản trị (XN, Q-A21, 30/11/2026):
- Trang quản trị miễn phí, không chặn quyền theo Reader.
- Mỗi Reader chỉ sửa phần của mình theo thoả thuận; chủ dự án sửa phần chung (gói, giá, các trang chung, thông điệp vũ trụ).
- Rủi ro sửa nhầm: TR-18, khách đã chấp nhận.

Từ v0.5, nền tảng là phương án F ([requirements-analysis.md](requirements-analysis.md) mục 6; thiết kế ở [docs/architecture/](../architecture/)). Người bảo trì kỹ thuật chọn phương án này ngày 30/11/2026, thay cho phương án A:
- Trang quản trị riêng của website, dùng tốt trên điện thoại. Người sửa đăng nhập bằng email và mã OTP, không cần tài khoản GitHub. Người bảo trì cấp quyền bằng email.
- Sửa xong hiện lên website ngay.
- Chủ dự án sửa cài đặt chung (link Google Form chung, fanpage, Messenger, email liên hệ) trên trang quản trị (F-AD10, mục 11). Đây là phần duy nhất có chặn quyền: chỉ chủ dự án sửa được.
- Mọi thay đổi được ghi vào nhật ký: ai sửa, lúc nào, bản trước và sau.

Người bảo trì kỹ thuật là Việt Anh (XN, Q-M19, 30/11/2026).

| ID | Tính năng | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-AD01 | Đăng nhập admin | Cần đăng nhập để người ngoài không sửa được nội dung. Các Reader đăng nhập để tự sửa hồ sơ của mình (Q-A05). Đăng nhập bằng email và mã OTP gửi về email; không có mật khẩu, không cần tài khoản GitHub. Người bảo trì kỹ thuật cấp quyền bằng cách thêm email (phương án F, v0.5). Không chặn Reader sửa hồ sơ của Reader khác, mỗi Reader chỉ sửa phần của mình theo thoả thuận (XN, Q-A21, 30/11/2026; TR-18) | XN (Q-A05, Q-A21, 30/11/2026) · cách đăng nhập theo phương án F (v0.5) | M | §III.7 |
| F-AD02 | Quản lý Reader | Mỗi Reader tự sửa hồ sơ của mình (XN, Q-A05, CON-17); không chặn quyền theo Reader (XN, Q-A21). Thay ảnh, mô tả, file audio (XN); hai file audio là giới thiệu và hướng dẫn kết nối, có thể tải cùng một file (Q-A14). Sửa ảnh bộ bài, sở trường, công cụ, đối tượng phù hợp (GĐ). Dịch vụ riêng: Chưa làm (Q-A13). Reader không có link đặt lịch riêng (`booking_url`, VAL-24: Bỏ, Q-M22) và không cần mã Reader (VAL-12: Bỏ, Q-M22); link Google Form chung nằm ở `booking_form_url` trong cài đặt chung, chủ dự án sửa trên trang quản trị (F-AD10). Audio nhận MP3 và M4A (VAL-16). Thêm hoặc bớt Reader không cần sửa code (CON-14) | XN (Q-A05, Q-A21, 30/11/2026) | M | §III.7 |
| F-AD03 | Quản lý gói và giá | Cập nhật giá (XN). Sửa mô tả gói và Reader nào nhận gói nào (GĐ). Người sửa là chủ dự án (XN, Q-A21, 30/11/2026) | XN | M | §III.7 |
| F-AD05 | Quản lý nội dung trang | Sửa nội dung mô tả: mục tiêu, triết lý, nguyên tắc trải bài, các bước quy trình, đoạn chọn Reader bằng trực giác, danh sách chủ đề (Q-A16). Người sửa là chủ dự án (XN, Q-A21, 30/11/2026) | XN | M | §III.7 |
| F-AD06 | Quản lý hướng dẫn trải bài và infographic | Thay nội dung hướng dẫn và ảnh infographic. Người sửa là chủ dự án, vì trang hướng dẫn là trang chung (XN, Q-A21, 30/11/2026). Mèo viết phần Kinh Dịch, UP viết phần bản đồ sao (Q-M05) | XN (Q-A21, 30/11/2026) | M | §III.7, §IV.4 |
| F-AD07 | Quản lý thông điệp vũ trụ | Thêm, sửa thông điệp; tắt thông điệp là GĐ. Cần cho F-U01. Ba Reader viết thông điệp (Q-M07); người sửa trên trang quản trị là chủ dự án (XN, Q-A21, 30/11/2026) | XN (Q-A21, 30/11/2026) | M | §IV.5 |
| F-AD11 | Trường tiếng Anh | Ngôn ngữ thứ hai cho mọi trường cần dịch | XN | P2 | §III.3 |

## 10. Vận hành (khách tự làm, không có code website)

Khách tự vận hành qua Gmail và email (CON-13, Q-A04, Q-C08). Các dòng dưới đây giữ lại để truy vết yêu cầu của brief. Website chỉ hiển thị nội dung liên quan: kết quả nhận được (F-P03, F-S02), phương thức thanh toán và quy định huỷ, hoàn tiền (F-P05, Q-M08), phạm vi đồng hành (F-S02).

| ID | Hạng mục | Chi tiết | Loại | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| F-O01 | Gmail chung và cách cấp quyền | Một email chung. Tài khoản Gmail và cách các Reader dùng hộp thư chung do khách tự làm (Q-A04, Q-C08). Rủi ro khi dùng chung mật khẩu (TR-07) giữ để khách tham khảo | XN · Khách tự làm (Q-A04, Q-C08) | — | §III.8–9 |
| F-O03 | Thanh toán | Gửi thông tin chuyển khoản; UP xác nhận đã nhận tiền. Ai gửi thông tin chuyển khoản (Q-M21) do khách tự vận hành. Huỷ đăng ký quá hạn thanh toán và xử lý hoàn tiền theo quy định đăng trên website (F-P05, Q-M08) cũng do khách tự làm | XN · Khách tự làm (CON-13) | — | Dành cho Reader §1–2 |
| F-O04 | Gửi kết quả | Gửi qua email: MP3 hoặc PDF, ảnh trải bài, bản tổng kết, bài thực hành thiền nếu có. Khách nhận gì theo từng gói hiển thị ở trang gói (F-S02, Q-C05). File trên 25 MB gửi bằng link Drive: lưu ý để khách tham khảo (TR-08) | XN · Khách tự làm (CON-13) | — | §IV.4.3, Dành cho Reader |
| F-O05 | Đồng hành sau trải nghiệm | Querent phản hồi hoặc gửi câu hỏi bổ sung qua email, trong phạm vi từng gói. Phạm vi của từng gói hiển thị ở trang gói (F-S02, Q-M14) | XN · Khách tự làm (CON-13) | — | Dành cho Reader |

## 11. Đề xuất ngoài brief (ĐX)

Brief không yêu cầu các mục dưới đây. Chỉ đưa vào phạm vi khi khách hàng duyệt từng mục. Mục ghi **ĐX · Bỏ** là đề xuất khách đã loại hoặc không còn áp dụng; giữ lại để truy vết. Ngoại lệ: F-AD10 được làm theo quyết định của người bảo trì kỹ thuật (30/11/2026, phương án F), khi khách chưa duyệt trực tiếp.

| ID | Đề xuất | Lý do đề xuất | Liên quan |
|---|---|---|---|
| F-G10 | Xem trước khi chia sẻ: tiêu đề, mô tả, ảnh Open Graph | Khách vào từ link chia sẻ trên Zalo và Facebook | NFR-12, INT-12 |
| F-G12 | Nút "Đặt lịch" luôn hiện trên mobile (tách từ F-G03 của v0.1). Nếu được duyệt, đích của nút theo Q-M22: trên thẻ Reader hoặc trang gói thì mở form chung; ở trang không gắn Reader thì dẫn tới danh sách Reader ở trang Về chúng tôi | Bớt thao tác cuộn để tới form trên màn hình nhỏ | F-G03, F-A06, Q-M22 |
| F-G13 | **ĐX · Bỏ (Q-M09).** Tuyên bố trải bài để chiêm nghiệm, không thay thế tư vấn y tế, pháp lý hay tài chính (tách từ F-G11 của v0.1) | Giảm rủi ro pháp lý. Khách chốt quyền riêng tư và miễn trừ làm trong Google Form; website chỉ giới thiệu thông tin (CON-13). Pháp lý và thuế do khách tự lo (Q-M20, 30/11/2026) | Q-M09, Q-M20, TR-16 |
| F-D05 | **ĐX · Bỏ (Q-A07).** Bộ chọn số Tarot trên website: nhập N số, kiểm tra khoảng 0–77, trùng lặp và số lượng, rồi chuyển sang form | Google Form khó kiểm tra số (TR-04). Khách chốt website không có bộ chọn số; Reader tự làm việc với Querent về số đã bốc (Q-C09) | Q-A07 |
| F-U02 | **ĐX · Bỏ (Q-A08).** Rút thông điệp vũ trụ khác | Người xem muốn nhận thêm thông điệp. Khách chốt mỗi ngày một thông điệp (F-U01), nên không làm nút rút thêm | Q-A08 |
| F-U03 | Chia sẻ thông điệp dạng ảnh hoặc link | Lan toả qua Zalo và Facebook | — |
| F-B07 | **ĐX · Bỏ (Q-M04).** Sheet phản hồi có cột theo dõi: mã đăng ký, trạng thái, thanh toán, gửi kết quả | Tránh sót đăng ký và đối chiếu được thanh toán (TR-13). Ngoài phạm vi website (Q-M04) | UF-07, INT-05 |
| F-B08 | **ĐX · Bỏ (Q-M04).** Email tự động gửi Querent xác nhận đã nhận yêu cầu, nêu các bước tiếp theo | Querent biết yêu cầu đã tới. Ngoài phạm vi website (Q-M04) | INT-06 |
| F-B09 | **ĐX · Bỏ (Q-M04).** Form mang nhận diện thương hiệu: ảnh đầu trang, màu chủ đạo | Thống nhất với website. Ngoài phạm vi website (Q-M04) | CON-04 |
| F-AD04 | **ĐX · Bỏ (Q-A16).** Admin sửa danh sách chủ đề và số lá Tarot của từng chủ đề | Brief không yêu cầu admin sửa chủ đề. Khách chốt chủ đề chỉ là nội dung: danh sách chủ đề sửa như nội dung chung (F-AD05); số lá theo chủ đề là nội dung hướng dẫn (F-D03, F-AD06), không cần trường riêng | Q-C04, Q-A16 |
| F-AD08 | Upload media có giới hạn dung lượng và loại file, ảnh tự nén | Tránh file quá lớn làm chậm trang (TR-10). Nên chốt trước khi Reader bắt đầu nhập nội dung, để Reader không phải upload lại | NFR-13, Q-M24 |
| F-AD09 | Xem trước khi xuất bản | Kiểm tra trước khi lên web. Với phương án F, bấm lưu là lên web ngay | — |
| F-AD10 | **ĐX · làm theo quyết định của người bảo trì kỹ thuật (30/11/2026).** Trang cài đặt: URL Google Form chung (`booking_form_url`), URL fanpage, URL m.me, email liên hệ. Chỉ chủ dự án sửa được. Entry ID điền sẵn: Bỏ (Q-M22, F-B02) | Đổi link không cần lập trình viên, không phải deploy lại. Link form chung chỉ lưu một chỗ trong cài đặt chung (Q-M22, 30/11/2026). Khách chưa duyệt trực tiếp; khi khách xác nhận thì đổi nhãn thành XN | INT-03, Q-M22, Q-A21, TD-17 |
| F-AD12 | Tạm dừng nhận đăng ký của một Reader | Đội ngũ có thể thay đổi ("hiện tại có 3 reader") | UF-09, Q-M11, CON-14 |
| F-AD13 | Chặn quyền theo Reader: tài khoản của Reader chỉ sửa được hồ sơ của chính mình; gói, giá và nội dung chung chỉ chủ dự án sửa | Giảm rủi ro sửa nhầm (TR-18). Ở Q-A21 khách chọn không chặn khi phương án A không làm được; với phương án F việc này tốn ít công. Hỏi lại khách: Q-A23 | Q-A21, Q-A23, TR-18, TD-12 |
| F-AD14 | Mô tả ảnh (alt) cho media: thêm ô "Mô tả ảnh" trong thư viện media, lưu ở cột `media.alt_text` (đa ngôn ngữ); để trống thì dùng alt tự sinh từ ngữ cảnh như hiện nay. Ghi thành đề xuất theo quyết định của người bảo trì kỹ thuật (02/12/2026); không làm khi chưa được duyệt | Khả năng tiếp cận (NFR-04): infographic hướng dẫn trải bài có chữ, alt tự sinh không thay được nội dung ảnh cho người dùng trình đọc màn hình | NFR-04, F-D04, DS-97 |
| F-O02 | **ĐX · Bỏ (Q-M04).** Mẫu email: xác nhận, hướng dẫn thanh toán, gửi kết quả, từ chối câu hỏi ngoài phạm vi | Trả lời nhanh và thống nhất. Ngoài phạm vi website (Q-M04) | UF-07 |

Các đề xuất khác nằm ở tài liệu tương ứng: chỉ số thành công và chỉ tiêu NFR ([requirements-analysis.md](requirements-analysis.md)), INT-12, INT-13, logic hiển thị ([user-flows.md](user-flows.md) mục 5). INT-06, mã đăng ký và tên các trạng thái của vòng đời đăng ký (UF-07) gắn với form và vận hành, nay ngoài phạm vi website (Q-M04).

## 12. Không thuộc lần xây dựng này

| Hạng mục | Loại |
|---|---|
| Tạo fanpage, kịch bản trả lời tự động Messenger, đăng infographic lên Facebook (Đức) | XN |
| Thanh toán online | XN |
| Trả kết quả qua website | XN (CON-13, 30/11/2026) |
| Tài khoản Querent | GĐ (A-02), phù hợp CON-13 |
| Lịch hẹn theo khung giờ (Q-C06) | XN (Q-C06, 30/11/2026) |
| Hiệu ứng bốc bài tương tác, bộ chọn số và kiểm tra số trên website (Q-A07; đề xuất F-D05: ĐX · Bỏ) | XN (Q-A07, 30/11/2026) |
| Chatbot trên website (F-G08): chưa làm ở lần xây dựng này; nền tảng vẫn phải chèn được chatbot về sau (CON-03) | XN · Chưa làm (Q-A02, 30/11/2026) |
| Dịch vụ riêng của Reader, vd. trải bài trực tiếp, Reiki, coaching (F-S04); khách sẽ cập nhật sau | XN · Chưa làm (Q-A13, 30/11/2026) |
| Logo đồ hoạ; chỉ làm logo dạng chữ (F-G02) | XN (Q-M15, 30/11/2026: khách giao nhóm làm website đề xuất) · chỉ làm logo dạng chữ, không làm logo đồ hoạ là đề xuất của nhóm, chờ khách góp ý |
| Hiển thị mục "Dành cho Reader" trên website; đây là quy trình nội bộ | XN (Q-A20, 30/11/2026) |
| Link đặt lịch riêng và mã của từng Reader (`booking_url`, VAL-24, VAL-12), điền sẵn Reader và gói trên form (F-B02; nút F-A06 vẫn làm) | GĐ · Bỏ (Q-M22, 30/11/2026) |
| Nút rút thông điệp vũ trụ khác (F-U02) | ĐX · Bỏ (Q-A08) |
| Admin sửa số lá Tarot theo từng chủ đề (F-AD04) | ĐX · Bỏ (Q-A16) |
| Phí tên miền và người đứng tên các tài khoản; pháp lý và thuế | XN · Khách tự làm (Q-M10, Q-M20, 30/11/2026) |
| Khối giới thiệu Minh Thư (X-Factor) trên website (F-A07) | Bỏ (Q-C01, 30/11/2026) |
| Nhóm 4 "Chữa lành" (F-S01) | Bỏ (Q-M03, 30/11/2026) |
| Gói Kinh Dịch riêng; Kinh Dịch là công cụ trong các gói Tarot (F-S01) | XN (Q-C11, 30/11/2026) |
| Nhúng Google Form vào trang (F-B01, Q-A17) | XN (Q-M04, 30/11/2026) |
| Google Form: các trường, đồng ý và quyền riêng tư, không có chủ đề tình cảm (F-B01, F-B04) | XN · Khách tự làm (Q-M04, Q-M09) |
| Google Form: kiểm tra số, cấu hình không cần đăng nhập (F-B03, F-B10) | GĐ · Khách tự làm (Q-M04) |
| Email thông báo có tên/mã Reader trong tiêu đề, label Gmail theo Reader, tài khoản Gmail và cách các Reader dùng hộp thư chung (F-B05, F-B06, F-O01) | XN · Khách tự làm (Q-M04, Q-A04, Q-C08) |
| Thanh toán chuyển khoản, gửi kết quả, đồng hành sau trải nghiệm qua email (F-O03, F-O04, F-O05) | XN · Khách tự làm (CON-13) |
| Tuyên bố miễn trừ trên website (F-G13) | ĐX · Bỏ (Q-M09) |
| Sheet theo dõi, email tự động cho Querent, form mang nhận diện thương hiệu, mẫu email (F-B07, F-B08, F-B09, F-O02) | ĐX · Bỏ (Q-M04) |
