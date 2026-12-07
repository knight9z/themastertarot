-- Dữ liệu khởi tạo (T2.3, D-13): viết tay, tạo bằng `npx drizzle-kit generate --custom`.
-- Nguồn: data-model.md mục 7, database-design.md mục 5.14 và 5.18, brief (website-spec.md).
-- Mọi giá trị đa ngôn ngữ dựng bằng json_object('vi', ...), không ghép chuỗi JSON tay.
-- Reader và gói đều is_active = 0: chủ dự án bật sau khi đủ nội dung (VAL-13).
-- Nội dung khách chưa gửi để NULL (Q-M06, Q-M01, Q-M02, Q-M05); không tự viết thay khách.

INSERT INTO lineages (id, name, figure, sort_order) VALUES
	('greek', json_object('vi', 'Hy Lạp'), json_object('vi', 'Athena'), 1),
	('egyptian', json_object('vi', 'Ai Cập'), json_object('vi', 'Isis'), 2),
	('chinese', json_object('vi', 'Trung Hoa'), json_object('vi', 'Trương Quả Lão'), 3);
--> statement-breakpoint
INSERT INTO tools (id, name, type, sort_order) VALUES
	('tarot-kinh-dich', json_object('vi', 'Tarot Kinh Dịch'), 'tarot_deck', 1),
	('buddha', json_object('vi', 'Bộ bài Buddha'), 'tarot_deck', 2),
	('tarot', json_object('vi', 'Tarot'), 'tarot_deck', 3),
	('chiem-tinh', json_object('vi', 'Chiêm tinh, bản đồ sao'), 'astrology', 4),
	('tarot-rider', json_object('vi', 'Tarot Rider'), 'tarot_deck', 5),
	('isis-oracle', json_object('vi', 'Isis Oracle'), 'oracle_deck', 6);
--> statement-breakpoint
INSERT INTO readers (id, display_name, lineage_id, suited_audience, is_active, sort_order) VALUES
	('meo', 'Mèo', 'chinese', json_object('vi', json_array('Leader, dân công sở')), 0, 1),
	('lan-uyen', 'Lan Uyên', 'greek', json_object('vi', json_array('Querent trẻ')), 0, 2),
	('jane', 'Jane', 'egyptian', json_object('vi', json_array('Leader, dân công sở')), 0, 3);
--> statement-breakpoint
INSERT INTO reader_tools (reader_id, tool_id, sort_order) VALUES
	('meo', 'tarot-kinh-dich', 1),
	('meo', 'buddha', 2),
	('lan-uyen', 'tarot', 1),
	('lan-uyen', 'chiem-tinh', 2),
	('jane', 'tarot-rider', 1),
	('jane', 'isis-oracle', 2);
--> statement-breakpoint
INSERT INTO categories (id, name, sort_order) VALUES
	('cau-hoi-hien-tai-tuong-lai', json_object('vi', 'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai'), 1),
	('vong-lap-tam-thuc', json_object('vi', 'Gọi tên vòng lặp tâm thức & hỗ trợ tháo gỡ bẻ khoá vòng lặp'), 2),
	('su-menh-linh-hon', json_object('vi', 'Giải mã sứ mệnh và bài học linh hồn'), 3);
--> statement-breakpoint
INSERT INTO packages (id, category_id, name, summary, method, price_vnd, max_questions, deliverables, is_active, sort_order) VALUES
	('tarot-basic', 'cau-hoi-hien-tai-tuong-lai', json_object('vi', 'Tarot basic'), json_object('vi', '1–3 câu hỏi đơn giản và ngắn'), 'tarot', 99000, 3, json_array('audio', 'spread_photo'), 0, 1),
	('ban-do-sao-co-ban', 'cau-hoi-hien-tai-tuong-lai', json_object('vi', 'Bản đồ sao cơ bản'), NULL, 'astrology', NULL, NULL, '[]', 0, 2),
	('tarot-chuyen-sau', 'cau-hoi-hien-tai-tuong-lai', json_object('vi', 'Tarot chuyên sâu'), NULL, 'tarot', NULL, NULL, '[]', 0, 3),
	('goi-ten-vong-lap-tam-thuc', 'vong-lap-tam-thuc', json_object('vi', 'Gọi tên vòng lặp tâm thức'), NULL, 'other', NULL, NULL, '[]', 0, 1),
	('giai-ma-su-menh-linh-hon', 'su-menh-linh-hon', json_object('vi', 'Giải mã sứ mệnh và bài học linh hồn'), NULL, 'other', NULL, NULL, '[]', 0, 1);
--> statement-breakpoint
-- Q-M03: Bản đồ sao cơ bản chỉ Lan Uyên nhận; bốn gói còn lại cả ba Reader nhận.
INSERT INTO offerings (reader_id, package_id) VALUES
	('meo', 'tarot-basic'),
	('lan-uyen', 'tarot-basic'),
	('jane', 'tarot-basic'),
	('lan-uyen', 'ban-do-sao-co-ban'),
	('meo', 'tarot-chuyen-sau'),
	('lan-uyen', 'tarot-chuyen-sau'),
	('jane', 'tarot-chuyen-sau'),
	('meo', 'goi-ten-vong-lap-tam-thuc'),
	('lan-uyen', 'goi-ten-vong-lap-tam-thuc'),
	('jane', 'goi-ten-vong-lap-tam-thuc'),
	('meo', 'giai-ma-su-menh-linh-hon'),
	('lan-uyen', 'giai-ma-su-menh-linh-hon'),
	('jane', 'giai-ma-su-menh-linh-hon');
--> statement-breakpoint
-- BR-01: không bao giờ có chủ đề tình cảm.
INSERT INTO topics (id, name, sort_order) VALUES
	('self-development', json_object('vi', 'Phát triển bản thân'), 1),
	('work', json_object('vi', 'Công việc'), 2),
	('business', json_object('vi', 'Kinh doanh'), 3),
	('family', json_object('vi', 'Gia đình'), 4),
	('relationships', json_object('vi', 'Các mối quan hệ'), 5),
	('finance', json_object('vi', 'Tài chính'), 6);
--> statement-breakpoint
-- Tarot theo brief (F-D03, D-07: giữ dạng danh sách để parser T4.4 đọc); bản đồ sao (UP) và
-- Kinh Dịch (Mèo) chưa viết (Q-M05).
INSERT INTO draw_guides (method, title, author, option_reader_draws, option_self_draw) VALUES
	('tarot', json_object('vi', 'Tarot'), NULL, json_object('vi', 'Reader rút bài cho bạn.'), json_object('vi', 'Bộ bài có 78 lá tương ứng với các con số từ 0–77. Bạn chọn con số bất kỳ nào xuất hiện trong đầu, lá bài bạn chọn sẽ tương ứng với con số đó.

1. Công việc – tài chính: 4 số tương ứng với 4 lá
2. Mối quan hệ: 5 số tương ứng với 5 lá
3. Phát triển bản thân: 7 số tương ứng với 7 lá

Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.')),
	('astrology', json_object('vi', 'Bản đồ sao'), 'UP', NULL, NULL),
	('i_ching', json_object('vi', 'Kinh Dịch'), 'Mèo', NULL, NULL);
--> statement-breakpoint
-- Link form tạm; thay link thật khách cung cấp trước khi ra mắt (database-design.md mục 5.18).
INSERT INTO site_settings (id, booking_form_url, fanpage_url, messenger_url, contact_email) VALUES
	(1, 'https://forms.gle/placeholder', NULL, NULL, NULL);
--> statement-breakpoint
INSERT INTO site_content (key, value) VALUES
	('tagline', json_object('vi', 'Bạn đang ở đúng nơi,
làm đúng việc bạn cần làm,
và gặp đúng người mà bạn cần gặp.')),
	('mission', NULL),
	('philosophy', NULL),
	('reading_principles', NULL),
	('process_steps', json_object('vi', '- Bước 1: Chọn gói trải nghiệm, reader và điền form đăng ký.
- Bước 2: Chúng mình sẽ liên hệ với bạn qua email để trao đổi và xác nhận nội dung.
- Bước 3: Hoàn tất thanh toán theo hướng dẫn.
- Bước 4: Reader chuẩn bị nội dung và ghi âm phần luận giải riêng cho bạn.
- Bước 5: Nhận file ghi âm và tài liệu qua email.

Bạn có thể nghe lại bất cứ lúc nào và dành thời gian để thực hành những điều đã nhận ra.')),
	('reader_choice_guidance', json_object('vi', 'Chọn Reader mà bạn được chạm vì bất cứ điều gì:

*Bí quyết là chú ý vào cảm nhận của trực giác và trái tim ngay lập tức thay vì dùng lý trí để cân nhắc lựa chọn. Bởi vì đôi khi điều bạn nghĩ mình cần ban đầu lại chưa thực sự là điều mà bạn tìm kiếm. Vì thế hãy để vũ trụ dẫn dắt bạn từng bước và tin rằng mọi thứ đều chính xác và ích lợi*')),
	('result_delivery', json_object('vi', 'Nhóm thực hiện trải bài online từ xa và gửi trả kết quả là file audio hoặc PDF (tuỳ từng gói) kèm ảnh trải bài qua email, để bạn có thể nghe lại bất kỳ lúc nào. Thời gian gửi trả kết quả là 3–5 ngày kể từ ngày bạn hoàn thành thanh toán.')),
	('energy_connection', json_object('vi', 'Sau khi chọn được Reader, bạn hãy kết nối năng lượng với Reader bằng cách nghe file hướng dẫn của Reader đó, suy nghĩ về vấn đề mà bạn muốn xem, rồi bốc bài theo hướng dẫn trải bài online.')),
	('payment_summary', json_object('vi', 'Thanh toán bằng chuyển khoản ngân hàng theo hướng dẫn gửi qua email.

Đăng ký sẽ bị huỷ nếu sau 3 ngày chưa thanh toán. Không hoàn tiền khi Reader đã bắt đầu trải bài.')),
	('scope_disclaimer', json_object('vi', 'Không xem về tình cảm. Chúng mình xem về các mối quan hệ gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò.'));
