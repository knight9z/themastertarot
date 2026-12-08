# Hướng dẫn dùng trang quản trị

Phiên bản 0.2, ngày 08/12/2026. Dành cho Reader và chủ dự án của The Masters Tarot. Viết cho người dùng điện thoại, không cần biết kỹ thuật.

Chữ in đậm trong hướng dẫn này là đúng tên nút, dòng chữ bạn thấy trên màn hình, vd. **Lưu**.

Ảnh minh hoạ chụp từ bản chạy thử với dữ liệu giả, nên tên, ảnh và email trong ảnh không phải thật. Trên trang thật, bạn sẽ thấy tên và ảnh của mình. Màn hình đăng nhập (mục 2) chưa có ảnh: sẽ bổ sung khi trang quản trị thật đã dựng xong.

## 1. Trước khi bắt đầu

Bạn cần:

- Một email đã được người bảo trì kỹ thuật cấp quyền. Không có mật khẩu: mỗi lần đăng nhập, hệ thống gửi một mã về email đó.
- Địa chỉ trang quản trị do người bảo trì gửi. Địa chỉ có dạng `<địa chỉ website>/admin`.

Mở địa chỉ này bằng Safari (iPhone) hoặc Chrome (Android), không mở ngay trong Zalo hay Messenger. Trình duyệt bên trong Zalo, Messenger hay quên phiên đăng nhập, nên bạn phải nhập mã nhiều lần hơn. Trong Zalo hoặc Messenger, bấm vào link rồi chọn mở bằng trình duyệt. Sau đó nên lưu trang vào màn hình chính để lần sau mở cho nhanh.

Bấm Lưu là nội dung lên website ngay, không cần ai duyệt.

## 2. Đăng nhập bằng mã gửi về email

Phần này viết theo tài liệu của Cloudflare (dịch vụ giữ cửa trang quản trị). Màn hình đăng nhập là của Cloudflare, chữ trên đó bằng tiếng Anh.

1. Mở địa chỉ trang quản trị.
2. Nhập email của bạn, bấm nút "Send login code" (gửi mã đăng nhập).
3. Mở hộp thư. Thư gửi từ `noreply@notify.cloudflare.com`, có một mã số.
4. Quay lại trang đăng nhập, nhập mã, bấm "Sign in" (đăng nhập).
5. Bạn vào trang đầu của trang quản trị (mục 4).

Lưu ý:

- Mã chỉ dùng được một lần và hết hạn sau 10 phút. Bấm gửi mã lần nữa thì mã cũ hết dùng được.
- Báo "This One-Time PIN has already been used" (mã đã được dùng): bấm "Request new code" để lấy mã mới.
- Sau khi đăng nhập, trình duyệt nhớ bạn trong một thời gian, nên không phải lần nào cũng nhập mã. Thời gian này người bảo trì sẽ báo khi cấp quyền. Hết thời gian đó thì đăng nhập lại như trên.

### Đánh dấu thư của Cloudflare là "không phải thư rác"

Thư chứa mã hay bị đưa vào mục Thư rác (Spam). Làm một lần, ngay lần đăng nhập đầu tiên:

1. Không thấy thư trong hộp thư đến thì mở mục Thư rác (Spam).
2. Mở thư của `noreply@notify.cloudflare.com`.
3. Bấm nút báo thư này không phải thư rác (trên Gmail: "Không phải thư rác" hoặc "Báo cáo không phải là thư rác").
4. Nên thêm `noreply@notify.cloudflare.com` vào danh bạ để lần sau thư vào thẳng hộp thư đến.

### Không nhận được thư

- Chờ một phút, xem cả Thư rác.
- Kiểm lại email đã gõ đúng chưa.
- Trang báo đã gửi mã nhưng không có thư nào: có thể email này chưa được cấp quyền. Vì lý do an toàn, trang đăng nhập không nói rõ điều này. Liên hệ người bảo trì kỹ thuật (mục 3).

## 3. Không vào được, mất quyền: liên hệ người bảo trì

Trang quản trị không có mật khẩu, nên cũng không có nút "Quên mật khẩu" hay tự khôi phục tài khoản. Mọi trường hợp không vào được, bạn nhắn người bảo trì kỹ thuật (Việt Anh). Người bảo trì cấp lại quyền cho email của bạn.

Nếu bạn đăng nhập được nhưng thấy trang dưới đây, email của bạn chưa được cấp quyền hoặc đã bị tắt:

![Trang "Tài khoản chưa được cấp quyền": ghi email đã đăng nhập, nút "Đăng xuất để dùng email khác" và link "Về website"](images/chua-cap-quyen.png)

- Gửi cho người bảo trì đúng email ghi trên trang này.
- Bạn có email khác đã được cấp quyền: bấm **Đăng xuất để dùng email khác**, rồi đăng nhập bằng email đó.

Đang dùng mà thấy **Phiên đăng nhập đã hết hạn**: bấm **Đăng nhập lại** và làm như mục 2. Nếu đang sửa dở, trang báo **Phiên đăng nhập đã hết hạn nên chưa lưu được**: bấm **Đăng nhập lại ở tab mới**, đăng nhập ở tab mới, rồi quay lại tab cũ bấm **Lưu**. Nội dung bạn đã gõ vẫn còn.

## 4. Trang đầu và menu

Sau khi đăng nhập, bạn thấy trang đầu:

![Trang đầu của Reader: lời chào, thẻ "Hồ sơ của tôi" có nút "Sửa hồ sơ của tôi" và "Xem trên website", lời nhắc thoả thuận, danh sách các mục](images/trang-dau.png)

- Thẻ **Hồ sơ của tôi** cho biết hồ sơ của bạn **Đang hiện trên website** hay **Đang ẩn khỏi website**.
- **Sửa hồ sơ của tôi** mở trang sửa hồ sơ (mục 6).
- **Xem trên website** mở thẻ của bạn trên website, ở tab mới.

Nếu thay cho thẻ **Hồ sơ của tôi**, trang đầu báo **Tài khoản của bạn chưa gắn với hồ sơ Reader nào**: bạn vẫn sửa được hồ sơ của mình.

1. Bấm **Mở danh sách Reader**.
2. Bấm vào tên của bạn để mở hồ sơ, sửa như mục 6.
3. Nhắn người bảo trì kỹ thuật gắn tài khoản với hồ sơ của bạn, để lần sau có thẻ **Hồ sơ của tôi**.

Bấm **Menu** ở góc trên để đi tới các mục khác. Bấm **Đóng** để tắt menu. Cuối menu có nút **Đăng xuất**.

![Menu đang mở: Trang đầu, Hồ sơ của tôi, Reader, Gói dịch vụ, Danh mục, Chủ đề, Hướng dẫn trải bài, Nội dung chung, Thông điệp vũ trụ, Thư viện ảnh và audio, Nhật ký thay đổi](images/menu.png)

## 5. Thoả thuận: mỗi người chỉ sửa phần của mình

Trang quản trị không khoá hồ sơ của người khác. Nhóm đã thoả thuận:

- Mỗi Reader chỉ sửa hồ sơ của mình. Mở nhầm hồ sơ người khác, trang sẽ nhắc: **Đây là hồ sơ của Jane. Theo thoả thuận của nhóm, mỗi Reader chỉ sửa hồ sơ của mình.** (tên thay theo hồ sơ bạn mở).
- Chủ dự án sửa phần chung: gói, giá, các trang chung, chủ đề, hướng dẫn trải bài, thông điệp vũ trụ. Riêng hướng dẫn Kinh Dịch do Mèo viết.
- **Cài đặt chung** (link Google Form, fanpage, Messenger, email liên hệ) chỉ tài khoản chủ dự án mở được (mục 11).

Mọi lần sửa đều ghi vào **Nhật ký thay đổi**: ai sửa, lúc nào, nội dung trước và sau. Lỡ sửa nhầm thì mở nhật ký để lấy lại nội dung cũ, hoặc nhờ người bảo trì.

## 6. Sửa hồ sơ của bạn

1. Ở trang đầu, bấm **Sửa hồ sơ của tôi**.
2. Sửa ô bạn muốn, vd. **Mô tả ngắn** hoặc **Giới thiệu chi tiết** trong khối **Giới thiệu**. Ô **Sở trường**: mỗi dòng một chủ đề, không ghi chủ đề tình cảm.
3. Thanh dưới cùng hiện **Có thay đổi chưa lưu**. Bấm **Lưu**.
4. Trang báo **Đã lưu. Nội dung đã lên website.** Bấm **Xem trên website** để xem lại trên website.

![Sau khi bấm Lưu: hộp xanh "Đã lưu. Nội dung đã lên website." kèm link "Xem trên website"; thanh dưới cùng ghi "Đã lưu lúc …"](images/da-luu.png)

Nếu trang báo **Đã lưu. Hồ sơ đang ẩn nên chưa hiện trên website.**: nội dung đã lưu rồi, nhưng thẻ của bạn đang ẩn nên website chưa hiện. Xem mục 9 để bật **Hiện trên website**.

Chưa bấm **Lưu** thì website chưa đổi gì. Rời trang khi còn **Có thay đổi chưa lưu**, phần vừa sửa sẽ mất.

## 7. Đổi ảnh đại diện

Ảnh đại diện nằm trong khung lá bài trên thẻ của bạn. Nên dùng ảnh dọc, chủ thể ở giữa, thể hiện dòng chảy của bạn. Nhận ảnh JPG, PNG hoặc WebP.

1. Mở hồ sơ (**Sửa hồ sơ của tôi**), kéo xuống khối **Ảnh đại diện**.

   ![Khối "Ảnh đại diện": ảnh hiện tại, nút "Tải ảnh khác", link "Chọn từ thư viện" và "Gỡ ảnh"](images/anh-dai-dien.png)

2. Bấm **Tải ảnh khác** (hồ sơ chưa có ảnh thì nút ghi **Tải ảnh lên**).
3. Chọn ảnh trong thư viện ảnh của điện thoại. Chờ thanh tiến độ chạy xong.
4. Ảnh mới hiện ra, kèm dòng **Ảnh mới sẽ lên website khi bạn bấm Lưu.** Thanh dưới cùng hiện **Có thay đổi chưa lưu**.

   ![Ảnh mới đã tải lên, chưa lưu: dòng "Ảnh mới sẽ lên website khi bạn bấm Lưu." và nút "Lưu" ở thanh dưới cùng](images/anh-moi-chua-luu.png)

5. Bấm **Lưu**. Thấy **Đã lưu. Nội dung đã lên website.** là xong. Nếu thấy **Đã lưu. Hồ sơ đang ẩn nên chưa hiện trên website.** thì ảnh đã lưu, nhưng hồ sơ đang ẩn (mục 9).

Ảnh đã từng tải lên thì bấm **Chọn từ thư viện** thay vì tải lại.

## 8. Tải audio

Kéo tới khối **Audio**. Nhận MP3 hoặc M4A (file ghi âm của điện thoại thường là M4A).

![Khối "Audio": file audio giới thiệu có nút nghe thử, nút "Tải file khác"; bên dưới là ba lựa chọn cho audio hướng dẫn kết nối](images/audio.png)

- **Audio giới thiệu**: Querent nghe trên thẻ của bạn. Bấm **Tải file khác** (chưa có file thì **Tải file lên**), chọn file, chờ tải xong. Bấm nút tròn để nghe thử.
- **Audio hướng dẫn kết nối**: Querent nghe trước khi bốc bài. Chọn một trong ba:
  - **Dùng cùng file giới thiệu**: website hiện một nút nghe.
  - **Dùng file riêng**: tải thêm một file khác.
  - **Chưa có**: website không hiện nút nghe hướng dẫn kết nối.
- Xong thì bấm **Lưu**.

**Ảnh bộ bài** làm tương tự ở khối cuối trang: ảnh của bộ bài bạn chọn ở khối Công cụ tự hiện; ảnh riêng thì bấm **Thêm ảnh** ở phần **Ảnh riêng của bạn**. Bấm **Lưu**.

## 9. Bật "Hiện trên website"

Khối **Hiển thị trên website** ở đầu trang hồ sơ quyết định thẻ của bạn có hiện trên website hay không.

![Khối "Hiển thị trên website": công tắc "Hiện trên website" đang bật, dòng "Hồ sơ đã đủ nội dung để hiện trên website"](images/hien-tren-website.png)

- Để bật, hồ sơ cần đủ: ảnh đại diện, mô tả ngắn, giới thiệu chi tiết, ít nhất một sở trường, audio giới thiệu, ít nhất một công cụ, ít nhất một ảnh bộ bài. Thiếu mục nào, trang ghi **Còn thiếu 2 mục nên chưa bật được Hiện trên website** (số thay theo hồ sơ); bấm vào dòng đó để xem thiếu gì.
- Đủ rồi thì gạt công tắc **Hiện trên website** sang bật, rồi bấm **Lưu**.
- Muốn tạm nghỉ: gạt công tắc sang tắt. Trang hỏi lại trước khi ẩn:

  ![Hộp hỏi "Ẩn Mèo khỏi website?" nhắc danh sách Reader trong Google Form không tự đổi theo; nút "Giữ hiển thị" và "Ẩn hồ sơ"](images/an-ho-so.png)

  Bấm **Ẩn hồ sơ**, rồi bấm **Lưu**. Nội dung hồ sơ vẫn được giữ, bật lại lúc nào cũng được. Đổi ý thì bấm **Giữ hiển thị**.

## 10. Nhớ sửa Google Form

Website và Google Form đăng ký là hai nơi riêng. Sửa trên website không tự sửa Google Form.

Khi thêm, ẩn hoặc bỏ một Reader, một gói hay một chủ đề, người quản lý Google Form (chủ dự án) phải tự sửa các lựa chọn trong form cho khớp. Reader tạm nghỉ thì báo chủ dự án để gỡ tên khỏi form.

## 11. Dành cho chủ dự án: đổi link Google Form

Mọi nút "Đặt lịch" trên thẻ Reader và trang gói mở cùng một Google Form. Link form lưu một chỗ, ở **Cài đặt chung**. Chỉ tài khoản chủ dự án mở được trang này.

![Trang "Cài đặt chung", khối "Đặt lịch": ô "Link Google Form đăng ký", nút "Mở thử", lời nhắc đổi link là đổi cho mọi nút Đặt lịch](images/cai-dat-chung.png)

1. Mở **Menu** → **Cài đặt chung**.
2. Ở ô **Link Google Form đăng ký**, dán link chia sẻ của form mới. Link phải bắt đầu bằng `https://`.
3. Bấm **Lưu**.
4. Bấm **Mở thử link form**: form phải mở đúng và đang nhận câu trả lời.
5. Mở website, bấm thử một nút "Đặt lịch" trên thẻ Reader.

Không cần nhờ người bảo trì, không phải chờ: lưu xong là website dùng link mới ngay. Tắt nhận câu trả lời của form cũ chỉ sau khi đã đổi link.

Ở cùng trang có **Link fanpage**, **Link Messenger**, **Email liên hệ**. Để trống ô nào thì website ẩn link đó.

## 12. Khi gặp thông báo lỗi

| Bạn thấy | Làm gì |
|---|---|
| **Chưa lưu được vì mất kết nối mạng** | Kiểm wifi hoặc 4G, rồi bấm **Lưu lại**. Nội dung đã gõ vẫn còn |
| **Phiên đăng nhập đã hết hạn nên chưa lưu được** | Bấm **Đăng nhập lại ở tab mới**, đăng nhập (mục 2), quay lại tab cũ bấm **Lưu** |
| **Nội dung này vừa được lưu ở nơi khác**, có ô **Phần bạn đã sửa** | Có người (hoặc chính bạn ở tab khác) vừa lưu bản mới hơn. Bấm **Sao chép phần đã sửa**, bấm **Tải lại bản mới nhất**, dán lại phần của bạn rồi bấm **Lưu** |
| **Nội dung này vừa được lưu ở nơi khác**, ghi **Phần bạn đổi không phải chữ (ảnh, lựa chọn hoặc thứ tự). Sau khi tải lại, hãy làm lại các thay đổi đó.** | Bạn vừa đổi ảnh, audio hay công tắc nên không có gì để sao chép. Bấm **Tải lại bản mới nhất**, làm lại thay đổi đó rồi bấm **Lưu** |
| **Chưa lưu được do lỗi hệ thống** (hộp báo lỗi trong trang sửa) | Nội dung vẫn còn trên trang. Chờ ít phút rồi bấm **Lưu lại**. Vẫn lỗi thì chụp màn hình hộp báo lỗi, hoặc ghi lại mã sau dòng **Nếu vẫn lỗi, gửi mã này cho người bảo trì kỹ thuật:**, rồi gửi cho người bảo trì |
| **Trang quản trị đang gặp lỗi** (cả trang là trang lỗi) | Bấm **Tải lại trang** sau ít phút. Vẫn lỗi thì bấm **Sao chép mã** và gửi mã đó cho người bảo trì |
| **Tài khoản chưa được cấp quyền** | Xem mục 3 |
