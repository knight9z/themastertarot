-- Dữ liệu cho E2E (T6.2): nạp sau `npm run db:migrate:local` vào D1 local vừa xoá. Dựa trên dữ liệu
-- khởi tạo của migrations/0001_initial_content.sql (3 Reader, 5 gói, chủ đề, hướng dẫn, cài đặt chung)
-- và chỉ thêm phần còn thiếu để trang công khai có nội dung thật. Media trỏ https://media.test/...
-- (MEDIA_BASE_URL của E2E); Playwright trả file mẫu trong tests/e2e/fixtures/media/ theo tiền tố.
-- Mọi giá trị đa ngôn ngữ dựng bằng json_object('vi', ...). Không có chủ đề tình cảm (BR-01).
-- Mô tả dài của Jane có link YouTube, của Lan Uyên có link video Facebook (video.spec.ts).

-- Ảnh đại diện và audio giới thiệu của 3 Reader, một ảnh bộ bài của Mèo, audio hướng dẫn kết nối
-- riêng của Jane.
INSERT INTO media (id, r2_key, kind, content_type, size_bytes, width, height, original_filename, uploaded_by) VALUES
	('e2e-meo-thumb', 'images/e2e-meo-thumb.jpg', 'image', 'image/jpeg', 1206, 60, 90, 'meo.jpg', 'e2e-owner@example.test'),
	('e2e-lan-uyen-thumb', 'images/e2e-lan-uyen-thumb.jpg', 'image', 'image/jpeg', 1206, 60, 90, 'lan-uyen.jpg', 'e2e-owner@example.test'),
	('e2e-jane-thumb', 'images/e2e-jane-thumb.jpg', 'image', 'image/jpeg', 1206, 60, 90, 'jane.jpg', 'e2e-owner@example.test'),
	('e2e-meo-deck', 'images/e2e-meo-deck.jpg', 'image', 'image/jpeg', 1206, 60, 90, 'bo-bai-meo.jpg', 'e2e-owner@example.test'),
	('e2e-meo-intro', 'audio/e2e-meo-intro.mp3', 'audio', 'audio/mpeg', 4032, NULL, NULL, 'meo.mp3', 'e2e-owner@example.test'),
	('e2e-lan-uyen-intro', 'audio/e2e-lan-uyen-intro.mp3', 'audio', 'audio/mpeg', 4032, NULL, NULL, 'lan-uyen.mp3', 'e2e-owner@example.test'),
	('e2e-jane-intro', 'audio/e2e-jane-intro.mp3', 'audio', 'audio/mpeg', 4032, NULL, NULL, 'jane.mp3', 'e2e-owner@example.test'),
	('e2e-jane-connect', 'audio/e2e-jane-connect.mp3', 'audio', 'audio/mpeg', 4032, NULL, NULL, 'jane-ket-noi.mp3', 'e2e-owner@example.test');
--> statement-breakpoint
-- 35 audio không dùng ở đâu (thư viện media, T5.16): hơn một trang 30 file để có "Xem thêm", và có
-- file để xoá. Ngày tạo cũ hơn file của Reader để trang đầu của bộ lọc Audio là các file này.
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 35)
INSERT INTO media (id, r2_key, kind, content_type, size_bytes, original_filename, uploaded_by, created_at)
SELECT
	printf('e2e-unused-%02d', i),
	printf('audio/e2e-unused-%02d.mp3', i),
	'audio', 'audio/mpeg', 4032,
	printf('khong-dung-%02d.mp3', i),
	'e2e-owner@example.test',
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now', printf('-%d minutes', 100 - i))
FROM n;
--> statement-breakpoint
UPDATE readers SET
	short_bio = json_object('vi', 'Mèo đồng hành cùng bạn bằng Tarot Kinh Dịch, nhẹ nhàng và rõ ràng.'),
	full_bio = json_object('vi', 'Mèo theo dòng chảy Trung Hoa.

Mèo dùng Tarot Kinh Dịch và bộ bài Buddha để nhìn rõ vấn đề công việc và gia đình.'),
	specialties = json_object('vi', json_array('Công việc', 'Phát triển bản thân')),
	thumbnail_id = 'e2e-meo-thumb',
	intro_audio_id = 'e2e-meo-intro',
	connection_audio_id = 'e2e-meo-intro',
	is_active = 1
WHERE id = 'meo';
--> statement-breakpoint
UPDATE readers SET
	short_bio = json_object('vi', 'Lan Uyên kết hợp Tarot với bản đồ sao, gần gũi với bạn trẻ.'),
	full_bio = json_object('vi', 'Lan Uyên theo dòng chảy Hy Lạp, kết hợp Tarot và chiêm tinh.

https://www.facebook.com/themasterstarot/videos/1234567890'),
	specialties = json_object('vi', json_array('Định hướng bản thân', 'Học tập')),
	thumbnail_id = 'e2e-lan-uyen-thumb',
	intro_audio_id = 'e2e-lan-uyen-intro',
	is_active = 1
WHERE id = 'lan-uyen';
--> statement-breakpoint
UPDATE readers SET
	short_bio = json_object('vi', 'Jane dùng Tarot Rider cùng Isis Oracle, thẳng thắn và ấm áp.'),
	full_bio = json_object('vi', 'Jane theo dòng chảy Ai Cập, đồng hành cùng leader và dân công sở.

https://www.youtube.com/watch?v=e2eVideo123'),
	specialties = json_object('vi', json_array('Công việc', 'Tài chính')),
	thumbnail_id = 'e2e-jane-thumb',
	intro_audio_id = 'e2e-jane-intro',
	connection_audio_id = 'e2e-jane-connect',
	is_active = 1
WHERE id = 'jane';
--> statement-breakpoint
INSERT INTO reader_deck_photos (reader_id, media_id, sort_order) VALUES ('meo', 'e2e-meo-deck', 1);
--> statement-breakpoint
UPDATE packages SET
	description = json_object('vi', 'Gói dành cho 1–3 câu hỏi đơn giản và ngắn về hiện tại hoặc tương lai gần.'),
	is_active = 1
WHERE id = 'tarot-basic';
--> statement-breakpoint
UPDATE draw_guides SET
	option_reader_draws = json_object('vi', 'Mèo gieo quẻ cho bạn.'),
	option_self_draw = json_object('vi', 'Bạn tự gieo ba đồng xu sáu lần rồi ghi lại kết quả từng lần.'),
	body = json_object('vi', 'Kinh Dịch giúp bạn nhìn sự việc theo sự vận động của âm dương.')
WHERE method = 'i_ching';
--> statement-breakpoint
INSERT INTO blessings (text, is_active) VALUES
	(json_object('vi', 'Hôm nay bạn đang ở đúng nơi bạn cần ở.'), 1),
	(json_object('vi', 'Hãy tin vào nhịp bước chậm rãi của chính mình.'), 1),
	(json_object('vi', 'Một điều nhỏ tử tế sẽ mở ra một ngày đẹp.'), 1);
--> statement-breakpoint
UPDATE site_settings SET
	booking_form_url = 'https://forms.gle/e2e-booking',
	fanpage_url = 'https://www.facebook.com/e2e.fanpage',
	messenger_url = 'https://m.me/e2e.fanpage',
	contact_email = 'lien-he@example.test'
WHERE id = 1;
--> statement-breakpoint
INSERT INTO admin_users (email, display_name, role, reader_id, is_active) VALUES
	('e2e-owner@example.test', 'Chủ dự án E2E', 'owner', NULL, 1);
