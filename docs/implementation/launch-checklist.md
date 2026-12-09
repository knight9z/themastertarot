# Kiểm tra trước ra mắt

Phiên bản 0.3, ngày 08/12/2026 (T7.5; 0.2: vòng sửa 1; 0.3: thêm các mục còn mở của review toàn nhánh). Tài liệu cho người bảo trì kỹ thuật (Việt Anh, Q-M19) và chủ dự án. Chỉ ra mắt website công khai khi **mọi ô** dưới đây đã có dấu, và chủ dự án xác nhận ở mục 9.

Trạng thái khi viết: **chưa ra mắt, mọi ô còn trống.** Chưa có tài khoản Cloudflare và tên miền (Q-M23), nên T7.1a, T7.1b, T7.4 chưa làm; nội dung thật chưa có (Q-M06, TR-15). Phần trong repo của T7.2, T7.3, T7.5 đã xong.

Cách đánh dấu: đổi `[ ]` thành `[x]`, ghi ngày và người kiểm ở cuối dòng. Mục không áp dụng thì ghi lý do, không xoá dòng.

Yêu cầu liên quan: TR-15, TR-02, EX-20, NFR-11, CON-17, AR-05, AR-06, system-architecture.md mục 8, 9.5; implementation-plan.md mục 6, M7.

## 1. Câu hỏi mở chặn ra mắt

Theo [open-questions.md](../requirements/open-questions.md), các câu P2 còn mở là câu chặn ra mắt. Danh sách dưới đây chỉ để theo dõi, không trả lời thay khách. Khi khách trả lời, cập nhật open-questions.md và các tài liệu liên quan theo CLAUDE.md, rồi đánh dấu ở đây.

- [ ] Q-M23: tài khoản Cloudflare đứng tên ai; tên miền mua ở đâu, đã trỏ nameserver về Cloudflare chưa. Chặn T7.1a, T7.1b, T7.4.
- [ ] Q-M24: có duyệt F-AD08 và NFR-13 (nén ảnh trước khi tải lên, ảnh ≤ 300 KB, audio ≤ 10 MB) không. Nên chốt trước khi Reader nhập nội dung.
- [ ] Q-M06: ai chuẩn bị nội dung còn thiếu, khi nào xong (mục tiêu, triết lý, nguyên tắc trải bài, hồ sơ, ảnh, audio của từng Reader).
- [ ] Q-M01: giá, số câu hỏi, kết quả nhận được, phạm vi đồng hành của các gói trừ Tarot basic.
- [ ] Q-M02: nội dung nhóm 2 và nhóm 3 (Gọi tên vòng lặp tâm thức; Giải mã sứ mệnh và bài học linh hồn).
- [ ] Q-M05 (phần còn mở): ai làm infographic, khi nào các hướng dẫn bản đồ sao và Kinh Dịch xong.
- [ ] Q-C04: số lá cho chủ đề kinh doanh và gia đình.
- [ ] Q-A10: Tarot basic 1 hay 3 câu cùng giá; một bộ số cho mỗi câu hay không.
- [ ] Q-A19: số lá theo chủ đề áp dụng cho mọi gói Tarot hay chỉ Tarot basic.
- [ ] Q-A22: thông điệp vũ trụ trong ngày giống nhau cho mọi người hay riêng từng người.
- [ ] Q-A01 (phần còn mở): quan hệ vợ chồng có được xem không.
- [ ] Q-A08 (phần còn mở): hỏi tiếp ở Q-A22.

Mặc định của Q-M01 trong open-questions.md có hai phần:

- gói chưa có giá thì website hiện "Liên hệ" cho tới khi có giá;
- cân nhắc ra mắt chỉ với các gói đã đủ thông tin.

Mỗi gói đồng giá cho mọi Reader. Khách chọn cách nào thì ghi ở mục 4, phần Gói.

## 2. Hạ tầng và triển khai (kiểm tay trên tài khoản thật)

Các bước kiểm tay của từng task M7 (implementation-plan.md mục 6), ghi kết quả vào runbook ở mục tương ứng.

- [ ] T7.1a: tài nguyên Cloudflare đã tạo trên tài khoản giữ lâu dài:
  - D1 `tmt-content` (location hint `apac`), R2 `tmt-media` và `tmt-backups`;
  - đã bật Workers Observability;
  - đã bật truy cập công khai `r2.dev` cho `tmt-media`.
  - Deploy đầu chạy ở `workers.dev`.
  - Chưa đăng nhập thì gặp trang đăng nhập Access. Ảnh tải lên R2 bằng tay đọc được qua `MEDIA_BASE_URL`. `/api/admin/me` không cookie bị chặn.
  - Lifecycle rule của `tmt-backups` có trong `wrangler r2 bucket lifecycle list`.
  - `ACCESS_TEAM_DOMAIN` đúng dạng `https://<team>.cloudflareaccess.com`. Không token nào nằm trong repo. Test đọc vars đã commit của T1.2 vẫn xanh sau khi điền giá trị thật.
  - Runbook mục 1 đã viết đủ để làm lại.
- [ ] T7.1a: đã đặt thời hạn phiên của ứng dụng Access (đề xuất 30 ngày, GĐ, system-architecture.md mục 5.2), kiểm lại sau khi đăng nhập thật. Ghi con số này vào runbook mục 4.1, để người bảo trì báo Reader khi gửi hướng dẫn.
- [ ] T7.1b: chủ dự án và ba Reader được cấp quyền theo runbook mục 4.1; email có trong Access nhưng không có trong `admin_users` thấy trang 403 kèm email; `/api/admin/me` trả đúng vai trò.
- [ ] T7.2: bật deploy tự động theo runbook mục 2.3; smoke test bằng tay với service token ra mã 0 trên `workers.dev`; một commit nhỏ vào `main` deploy xanh đủ các bước (kiểm `wrangler.jsonc`, build, migration, deploy, smoke test); `wrangler rollback` về bản trước chạy được (runbook mục 2.4).
- [ ] Smoke production sau T7.1a (trên `workers.dev` hoặc tên miền riêng), ghi kết quả vào runbook:
  - thêm một thông điệp vũ trụ (`POST /api/admin/blessings`, trên trang quản trị): lưu được, log không có cảnh báo `blessing_id_sequence_unavailable` (D1 production cho đọc `sqlite_sequence`; có cảnh báo thì id lấy theo `max(id) + 1`, vẫn chạy nhưng ghi lại);
  - sửa vài mục trên trang quản trị: website đổi ngay, log không có `cache_purge_failed` (nhất là "purge timed out after 1500 ms"). Có timeout thì ghi độ trễ thật và chỉnh `PURGE_CALL_TIMEOUT_MS` (`src/server/lib/cache.ts`). Phần xoá cache theo tag chỉ kiểm được đủ sau T7.4.
- [ ] T7.3: làm đủ runbook mục 3.9 (sao lưu chạy bằng `workflow_dispatch`, khôi phục thử vào database thử, Time Travel, lifecycle rule); ghi thời gian vào bảng mục 3.8, RTO ≤ 1 giờ. Sửa các mục GĐ của mục 3 theo kết quả.
- [ ] T7.4: đã kiểm giới hạn hiện hành của Workers Cache (AR-03). Nếu không phù hợp: đã báo lại và dùng phương án dự phòng của TD-15.
- [ ] T7.4: website chạy trên tên miền riêng.
  - `curl -I` hai lần: lần hai phục vụ từ cache. Sửa một Reader thì website đổi ngay (xoá cache theo tag).
  - `/admin` trên tên miền riêng đòi đăng nhập Access. `workers.dev` và preview URL không truy cập được.
  - `MEDIA_BASE_URL` = `https://media.<tên-miền>`, `ACCESS_AUD` mới. Test vars đã commit của T1.2 vẫn xanh.
  - Ảnh và audio tải từ `media.<tên-miền>` với `Cache-Control: immutable`; audio tua được (Range).
  - Dữ liệu nhập trước đó còn nguyên.
  - Đã đổi variable `PRODUCTION_URL`. Runbook mục 7 đã viết.
  - `curl -I https://<tên-miền>/favicon.ico`: ghi status và việc request có chạy Worker không (dòng log request). Trình duyệt không hỗ trợ favicon SVG (DS-140, GĐ) vẫn gọi `/favicon.ico`; nếu mỗi lần gọi dựng trang 404 đọc D1 thì báo lại để quyết có thêm file `.ico` tĩnh không.
- [ ] Các mục GĐ của runbook đã kiểm trên tài khoản thật và sửa lại:
  - mục 2.2: quyền của token deploy;
  - mục 3.5: deploy một phiên bản Worker mới có làm HTML công khai trong cache hết hiệu lực không (tài liệu Workers Cache ghi khoá cache mặc định gồm phiên bản Worker; kiểm sau T7.4 khi Workers Cache bật), rồi đổi câu GĐ theo kết quả; cùng kết quả đó, giữ hoặc bỏ bước xoá cache HTML ở mục 3.6 bước 6 (deploy lên database mới);
  - mục 2.4: sau `wrangler rollback`, HTML của phiên bản cũ còn trong cache không, và xoá cache theo tag lúc phiên bản mới chạy có xoá cả mục của phiên bản cũ không. Theo kết quả, giữ hoặc bỏ bước xoá cache sau quay lui ở mục 2.4;
  - mục 4: tên menu dashboard, revoke session;
  - mục 6: tên menu dashboard, hành vi khi vượt hạn mức.

## 3. CI: mục còn mở tới lần chạy đầu trên GitHub

Chưa có lần chạy CI nào trên GitHub cho các phần dưới đây; kiểm ở lần chạy đầu sau khi push.

- [ ] E2E trên `mobile-webkit` xanh (máy phát triển mới chạy `mobile-chromium`; test-report.md dòng CSP và island).
- [ ] Job `budgets` (`npm run check:budgets`) xanh trên CI.
- [ ] ShellCheck trong job `check` xanh cho `scripts/smoke.sh` và `scripts/backup.sh`.
- [ ] Job `e2e` chạy dưới 5 phút (tiêu chí của T6.2).
- [ ] Job `check` gồm `npm run test:backup` xanh.
- [ ] Job `check` gồm `npm run db:check` (schema Drizzle khớp migration) và `npm run lint:sh` xanh.
- [ ] Lỗi chỉ có trên WebKit (nếu có) đã sửa, hoặc ghi lý do vào test-report.md mục 4.

## 4. Nội dung thật (TR-15, Q-M06)

Kiểm trên trang quản trị của production. Mọi nội dung do Reader và chủ dự án nhập, không viết thay khách.

**Cài đặt chung** (chỉ chủ dự án sửa, runbook mục 5):

- [ ] Link Google Form chung là link thật của khách, không còn `https://forms.gle/placeholder` (dữ liệu khởi tạo, migration 0001). Bấm "Mở thử link form": form mở và đang nhận câu trả lời.
- [ ] Link fanpage thật.
- [ ] Link Messenger thật (dạng `https://m.me/…`).
- [ ] Email liên hệ thật.
- [ ] Google Form có đủ lựa chọn Reader, gói, chủ đề khớp với website (khách tự làm, TR-02).

**Reader** (ba Reader: Mèo, Lan Uyên, Jane):

- [ ] Mèo: đủ nội dung (ảnh đại diện, mô tả ngắn, giới thiệu chi tiết, sở trường, audio giới thiệu, công cụ, ảnh bộ bài), "Hiện trên website" đang bật.
- [ ] Lan Uyên: như trên.
- [ ] Jane: như trên.
- [ ] Mỗi Reader có tài khoản gắn đúng hồ sơ của mình (runbook mục 4.1). Minh Thư không có hồ sơ trên website; tên Hiền Minh không xuất hiện.

**Gói** (Q-M01, Q-M02):

- [ ] Tarot basic: giá 99.000đ, mô tả, kết quả nhận được, Reader nhận gói đúng Q-M03, đang bật.
- [ ] Mỗi gói còn lại (Bản đồ sao cơ bản, Tarot chuyên sâu, Gọi tên vòng lặp tâm thức, Giải mã sứ mệnh và bài học linh hồn) ở một trong ba trạng thái, ghi trạng thái cạnh tên gói:
  - đủ nội dung, có giá, đang bật;
  - đang bật, chưa có giá (website hiện "Liên hệ") theo mặc định Q-M01, và khách đồng ý;
  - đang ẩn khi ra mắt (ra mắt chỉ với các gói đã đủ thông tin, Q-M01), và khách đồng ý.

**Nội dung chung và hướng dẫn:**

- [ ] Sứ mệnh, triết lý, nguyên tắc trải bài đã có (dữ liệu khởi tạo để trống).
- [ ] Các bước đăng ký đúng nguyên văn đã chốt (bước 1: "Chọn gói trải nghiệm, reader và điền form đăng ký.").
- [ ] Quy định huỷ và hoàn tiền (Q-M08) hiện ở trang Quy trình.
- [ ] Hướng dẫn trải bài: Tarot đúng quy tắc 0–77, 4/5/7 số, không trùng; bản đồ sao (UP viết) và Kinh Dịch (Mèo viết) đã có, hoặc mục đó đang ẩn có chủ đích.
- [ ] Danh sách chủ đề không có chủ đề tình cảm; dòng ranh giới chủ đề hiện đúng.
- [ ] Thông điệp vũ trụ: có thông điệp do ba Reader viết, đang bật.

**Bỏ nội dung tạm:**

- [ ] Không còn nội dung thử, thông điệp thử, ảnh hay audio thử trên website; Thư viện ảnh và audio không còn file thử (xoá file không dùng).
- [ ] Không còn tài khoản thử trong `admin_users` (runbook mục 4.2, lệnh xem người dùng); tài khoản thử đã tắt và gỡ khỏi Access.

## 5. Kiểm thử phi chức năng và trên thiết bị thật (T6.3)

Theo [test-report.md](test-report.md). Mọi dòng của bảng mục 2 phải "Đạt"; lỗi tìm được ghi vào mục 4 và sửa trước ra mắt.

- [ ] Bước A (mục 3.6): trình duyệt trong Zalo, Facebook, Messenger trên iOS và Android; Safari iOS; Chrome Android. Hiển thị đúng, audio phát được, thông điệp hiện, nút Đặt lịch mở Google Form.
- [ ] Bước B: bàn phím qua mọi trang, kể cả các vùng chạm mục 3.4 chưa đo.
- [ ] Bước C: VoiceOver và TalkBack trên thẻ Reader, `<details>`, audio.
- [ ] Bước D: Lighthouse mobile trên bản build; đo lại LCP Trang chủ trên production (T7.4) và ghi số.
- [ ] CPU render Trang chủ trên production dưới 10 ms (Workers Observability, trung vị và p99; dòng "Chưa kết luận" của bảng mục 2). Cần T7.4.
- [ ] Trên điện thoại thật (Android và iPhone), trang quản trị chọn được ảnh từ thư viện ảnh và file ghi âm M4A để tải lên (tiêu chí của T5.9, chưa kiểm qua `npm run dev` trong mạng LAN).
- [ ] Trên Safari iPhone và Chrome Android, với Access thật (sau T7.1a): khi phiên đăng nhập đã hết hạn, bấm Lưu hồ sơ và tải một ảnh lên đều báo "Phiên đăng nhập đã hết hạn", không báo mất mạng. E2E chỉ giả được 302 của Access trên Chromium; WebKit của Playwright không trả được mã redirect từ `route.fulfill`.
- [ ] Nhật ký kiểm tay (mục 5 của test-report.md) có đủ các dòng.

## 6. Sao lưu

- [ ] Sao lưu tuần đầu có file: object `d1/backup-<ngày>.sql` có trong `tmt-backups` từ lần chạy theo lịch (không chỉ lần chạy tay), job xanh (runbook mục 3.1).
- [ ] Một lần khôi phục thử thành công, ghi ở runbook mục 3.8.

## 7. Hướng dẫn sử dụng và vận hành

- [ ] Một Reader làm theo [admin-guide.md](../operations/admin-guide.md) trên điện thoại của mình, tự đổi ảnh đại diện mà không cần hỏi thêm (test case của T7.5). Ghi tên Reader, điện thoại, ngày.
- [ ] Bản hướng dẫn gửi Reader (`npm run docs:guide`, runbook mục 4.1 bước 4) mở được trên điện thoại và thấy đủ ảnh. Thử cả file PDF và file HTML, mở từ Zalo hoặc Messenger trên iOS và Android.
- [ ] Hướng dẫn có ghi thời hạn phiên đăng nhập thật (đặt ở T7.1a), hoặc người bảo trì đã báo con số này cho từng Reader khi gửi hướng dẫn.
- [ ] Đã bổ sung ảnh màn hình đăng nhập Access thật vào admin-guide.md mục 2 (sau T7.1a) và kiểm lại chữ trên màn hình (nút "Send login code", địa chỉ gửi thư).
- [ ] Mọi người sửa nội dung đã đánh dấu thư của `noreply@notify.cloudflare.com` là "không phải thư rác" (AR-06).
- [ ] Ảnh trong admin-guide.md chụp lại bằng `npm run docs:screenshots` nếu giao diện quản trị đã đổi.

## 8. Ngay sau ra mắt

- [ ] Smoke test production ra mã 0 (runbook mục 2.1).
- [ ] Bấm thử nút "Đặt lịch" trên thẻ Reader và trang gói: mở đúng Google Form chung. Nút đặt lịch ở Trang chủ và trang Quy trình dẫn tới danh sách Reader.
- [ ] Xem dashboard ngày đầu (runbook mục 6): request, lỗi, CPU, dòng đọc D1 dưới hạn mức gói Free.

## 9. Xác nhận ra mắt

- [ ] Chủ dự án xác nhận ra mắt. Người xác nhận: … Ngày: …
