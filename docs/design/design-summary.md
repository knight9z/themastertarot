# Tóm tắt thiết kế giao diện

**Dành cho:** nhóm The Masters Tarot (các Reader và chủ dự án)
**Phiên bản:** 1.0, nhóm làm website duyệt nội bộ ngày 02/12/2026. Đây là đề xuất, đang chờ nhóm góp ý.

Bản này tóm tắt giao diện website để nhóm xem nhanh và góp ý về màu, font chữ, logo chữ và ảnh. Phần lớn nội dung trong ảnh chụp (mô tả Reader, mô tả gói, thông điệp, hình vẽ trên lá bài) là **nội dung tạm**, chỉ để xem bố cục. Khi nhóm gửi nội dung thật, website sẽ dùng nội dung đó.

## 1. Ý tưởng chung: "Lá bài giữa ban ngày"

Ý tưởng lấy từ cuốn sách nhỏ màu trắng đi kèm mỗi bộ bài Tarot: giấy trắng, dải tím nhạt, mép mạ vàng. Cảm giác huyền học đến từ hình dáng lá bài, không đến từ nền tối, sao lấp lánh hay hiệu ứng. Mỗi Reader hiện như một lá bài có khung vàng, thông điệp vũ trụ cũng là một lá bài, các bước đăng ký là những lá bài nhỏ mang số. Trang sáng, chữ đen, dễ đọc trên điện thoại, để người xem tập trung vào nội dung và tự quyết định được mà không cần nhắn hỏi.

## 2. Màu

![Bảng màu: trắng, ba sắc tím, ba sắc vàng và đen](screenshots/bang-mau.png)

| Màu | Mã | Dùng cho |
|---|---|---|
| Trắng giấy | #FFFFFF | Nền chính, nền lá bài |
| Tím rất nhạt | #F7F3FC | Dải nền xen kẽ giữa các phần |
| Tím pastel | #E2D6F4 | Lòng lá bài (phía sau ảnh Reader), nền trình phát audio |
| Tím viền | #C9B6EA | Đường kẻ mảnh, viền nút Menu |
| Vàng nhạt | #E9D7A6 | Đường viền thứ hai bên trong lá bài |
| Vàng kim | #C9A24B | Viền lá bài, gạch chân link, nền nút chính ("Đặt lịch") |
| Vàng đậm | #8A6A1F | Icon nhỏ, số trên lá bài nhỏ |
| Đen | #000000 | Toàn bộ chữ nội dung |

Chữ nội dung luôn màu đen, chữ phụ (ngày giờ, nhãn nhỏ) màu xám tím đậm. **Vàng không bao giờ dùng làm màu chữ**, vì chữ vàng trên nền trắng rất khó đọc, nhất là ngoài trời. Vàng chỉ làm viền, đường kẻ và nền nút; chữ trên nút vàng vẫn là chữ đen.

## 3. Chữ

![Mẫu chữ: logo chữ, tiêu đề, thông điệp vũ trụ và đoạn nội dung](screenshots/mau-chu.png)

Website dùng hai font, đều miễn phí và hiển thị đúng dấu tiếng Việt:

- **Fraunces** cho logo chữ, tiêu đề, tên Reader, tên gói và thông điệp vũ trụ (kiểu nghiêng). Đây là font có chân, dáng như chữ in trong sách cũ, hợp với ý tưởng cuốn sách nhỏ của bộ bài.
- **Be Vietnam Pro** cho đoạn văn, nút và nhãn. Font này được thiết kế cho tiếng Việt: dấu chồng như "ế", "ặ", "ữ" rõ và không chạm dòng trên, dễ đọc ở cỡ nhỏ trên điện thoại.

Logo là **logo chữ** "The Masters Tarot" viết bằng Fraunces, không có hình vẽ. Mọi tiêu đề và nút chỉ viết hoa chữ đầu câu, không viết IN HOA, vì chữ in hoa có dấu tiếng Việt khó đọc.

## 4. Các trang có gì

**Trang công khai**

- **Trang chủ:** câu mở đầu, ba lá bài Reader, nút "Chọn Reader và đặt lịch", thông điệp vũ trụ hôm nay, giới thiệu nhóm, các gói, cách đăng ký và nguyên tắc trải bài.
- **Về chúng tôi:** sứ mệnh và triết lý của nhóm, sau đó mỗi Reader một thẻ: ảnh, dòng chảy, audio giới thiệu, công cụ, sở trường, phù hợp với ai, phần "Chi tiết" (mô tả dài, ảnh bộ bài) và nút "Đặt lịch".
- **Gói dịch vụ:** các chủ đề được xem, dòng ghi rõ "Không xem về tình cảm", danh sách gói kèm giá, kết quả nhận được và Reader nhận gói.
- **Trang từng gói:** giá, số câu hỏi, thời gian nhận kết quả, "Bạn nhận được gì", các Reader nhận gói và nút "Đặt lịch".
- **Cách đăng ký:** năm bước đăng ký (giữ nguyên văn của nhóm), đoạn chọn Reader bằng trực giác, kết nối năng lượng, thanh toán, nhận kết quả, quy định huỷ và hoàn tiền.
- **Hướng dẫn trải bài:** Tarot, bản đồ sao và Kinh Dịch trên một trang, mỗi mục bấm để mở ra. Mục nào chưa có nội dung thì tạm ẩn.
- **Thông điệp vũ trụ:** một lá bài với thông điệp của ngày hôm nay.
- **Trang lỗi:** khi link sai hoặc gói đã tắt, trang chỉ cho người xem đi tiếp ở đâu.

Nút "Đặt lịch" trên thẻ Reader và trang gói mở Google Form chung của nhóm ở tab mới. Nút "Chọn Reader và đặt lịch" ở Trang chủ và trang Cách đăng ký dẫn tới danh sách Reader, để người xem chọn Reader trước.

**Trang quản trị cho Reader và chủ dự án**

Mỗi Reader tự sửa hồ sơ của mình ngay trên điện thoại: thay ảnh, mô tả, audio, công cụ, sở trường và ảnh bộ bài. Đăng nhập bằng email: nhập email, nhận mã gồm vài chữ số trong hộp thư rồi nhập mã, không cần mật khẩu. Bấm "Lưu" là nội dung lên website ngay, không phải chờ ai duyệt. Ô soạn đoạn văn dài có thẻ "Xem trước" để xem chữ sẽ hiện ra trên website như thế nào. Nếu hồ sơ còn thiếu nội dung bắt buộc, công tắc "Hiện trên website" chưa bật được và trang liệt kê các mục còn thiếu. Nếu hai người cùng sửa một mục, phần mình vừa gõ được giữ lại để chép, không bị mất. Chủ dự án sửa thêm phần chung: gói và giá, các trang chung, thông điệp vũ trụ, link Google Form, fanpage, Messenger và email liên hệ.

## 5. Ảnh chụp màn hình

Ảnh chụp từ bản mẫu, khổ điện thoại (rộng 390 điểm ảnh) và hai ảnh khổ máy tính. Hình vẽ trên lá bài là ảnh tạm thể hiện dòng chảy của từng Reader (Trung Hoa, Hy Lạp, Ai Cập) và sẽ được thay bằng ảnh thật.

**Trang chủ.** Câu mở đầu, ba lá bài Reader và nút chính.

![Trang chủ trên điện thoại](screenshots/trang-chu-dien-thoai.png)

**Về chúng tôi, thẻ Reader.** Thông tin chính hiện ngay trên thẻ; bấm "Chi tiết" để xem thêm.

![Thẻ Reader trên trang Về chúng tôi, điện thoại](screenshots/ve-chung-toi-dien-thoai.png)

**Gói dịch vụ.** Chủ đề được xem, ranh giới về tình cảm và danh sách gói. Chỉ Tarot basic có giá thật; các gói khác đang chờ mô tả và giá.

![Trang Gói dịch vụ trên điện thoại](screenshots/dich-vu-dien-thoai.png)

**Trang một gói (Tarot basic).**

![Trang gói Tarot basic trên điện thoại](screenshots/trang-goi-dien-thoai.png)

**Cách đăng ký.** Năm bước là năm lá bài nhỏ nối bằng một sợi chỉ vàng.

![Các bước đăng ký trên điện thoại](screenshots/cach-dang-ky-dien-thoai.png)

**Thông điệp vũ trụ.** Thông điệp trong ảnh là câu mẫu.

![Trang Thông điệp vũ trụ trên điện thoại](screenshots/thong-diep-vu-tru-dien-thoai.png)

**Trang quản trị: trang đầu.** Mỗi việc một dòng, có mô tả ngắn.

![Trang đầu của trang quản trị trên điện thoại](screenshots/quan-tri-trang-dau-dien-thoai.png)

**Trang quản trị: sửa hồ sơ Reader.** Thanh "Lưu" luôn nằm ở đáy màn hình.

![Màn hình sửa hồ sơ Reader trên điện thoại](screenshots/quan-tri-sua-ho-so-dien-thoai.png)

**Trang chủ trên máy tính.**

![Trang chủ trên máy tính](screenshots/trang-chu-may-tinh.png)

**Gói dịch vụ trên máy tính.**

![Trang Gói dịch vụ trên máy tính](screenshots/dich-vu-may-tinh.png)

## 6. Nhóm cần góp ý hoặc gửi

**Góp ý về giao diện**

1. Màu tím pastel, vàng kim và trắng như trên đã đúng ý nhóm chưa? Có muốn tím đậm hơn hoặc vàng ấm hơn không?
2. Hai font chữ (Fraunces cho tiêu đề, Be Vietnam Pro cho nội dung) có hợp với nhóm không?
3. Logo chữ "The Masters Tarot" như trên có dùng được không?
4. Ảnh Reader nên theo phong cách nào: ảnh chân dung, ảnh tay cầm bài, hay ảnh bộ bài và vật phẩm thể hiện dòng chảy? Ảnh sẽ nằm trong khung lá bài dọc, nên chụp ảnh dọc.

**Nội dung cần gửi**

- Ảnh thật của từng Reader và ảnh các bộ bài.
- Audio giới thiệu của từng Reader (và audio hướng dẫn kết nối, nếu khác file giới thiệu).
- Mô tả ngắn, mô tả dài, sở trường của từng Reader; tên bộ bài của Lan Uyên.
- Giá, số câu hỏi, mô tả và kết quả nhận được của các gói, trừ Tarot basic.
- Sứ mệnh, triết lý trải bài và nguyên tắc trải bài của nhóm.
- Hướng dẫn bản đồ sao (UP viết), hướng dẫn Kinh Dịch (Mèo viết) và ảnh infographic nếu có.
- Danh sách thông điệp vũ trụ do ba Reader viết.
- Link Google Form thật, link fanpage, Messenger và email liên hệ.

**Câu hỏi còn mở có ảnh hưởng tới giao diện**

| Mã | Câu hỏi |
|---|---|
| Q-M15 | Nhóm góp ý màu, font, logo chữ và phong cách ảnh (các câu 1 đến 4 ở trên). |
| Q-A01 | Website có nên ghi rõ quan hệ vợ chồng được xem hay không được xem? Hiện website chỉ ghi: xem về gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò. |
| Q-A22 | Trong một ngày, mọi người cùng thấy một thông điệp vũ trụ, hay mỗi người nhận một thông điệp riêng? |
| Q-A11 | Có công khai dòng "Phù hợp với" trên thẻ Reader không (ví dụ Mèo và Jane hợp người làm lãnh đạo, dân công sở; Lan Uyên hợp người trẻ)? |
| Q-M01, Q-M02 | Giá và mô tả các gói còn lại là gì? |
| Q-M06 | Ai chuẩn bị các nội dung còn thiếu ở trên, và khi nào xong? |

## 7. Cách xem bản mẫu

1. Mở file `docs/design/prototype/home.html` bằng trình duyệt (Chrome, Safari hoặc Edge). Máy cần có mạng để tải font chữ. Từ đó bấm menu để sang các trang khác.
2. Trang quản trị: mở `docs/design/prototype/admin/index.html`. Bản mẫu không cần đăng nhập và không lưu thật.
3. Trên điện thoại, hoặc thu hẹp cửa sổ trình duyệt, để xem bản điện thoại.
4. Nút "Bản mẫu" ở góc dưới bên trái mở bảng chọn các tình huống, ví dụ chưa có thông điệp, chỉ có một Reader, audio lỗi. Ô "Đánh dấu nội dung tạm" viền cam những chỗ đang là nội dung tạm, chờ nhóm gửi nội dung thật. Nút này chỉ có trong bản mẫu, không có trên website thật.

Tài liệu chi tiết cho người lập trình: [design-system.md](design-system.md), [component-library.md](component-library.md), [page-specifications.md](page-specifications.md).
