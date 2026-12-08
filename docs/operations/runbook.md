# Sổ tay vận hành (runbook)

Phiên bản 0.2, ngày 08/12/2026 (0.2: thứ tự quay lui dữ liệu, đọc status smoke test). Tài liệu cho người bảo trì kỹ thuật (Việt Anh, Q-M19): dựng môi trường, deploy, quay lui, sao lưu. Mỗi task của milestone M7 bổ sung một mục (implementation-plan.md mục 6, M7). Bản này mới có mục "Deploy và quay lui" (T7.2); tài khoản Cloudflare chưa có (chờ Q-M23) nên các lệnh trong mục đó chưa chạy thử trên tài khoản thật.

Yêu cầu liên quan: TD-22, TD-23, system-architecture.md mục 8 và 9.5, NFR-11.

## 1. Dựng môi trường (chưa làm, chờ Q-M23)

Viết ở T7.1a, sau khi khách chốt tài khoản Cloudflare đứng tên ai (Q-M23): tạo D1 `tmt-content`, R2 `tmt-media`, ứng dụng Access, điền giá trị thật vào `wrangler.jsonc`.

## 2. Deploy và quay lui

### 2.1. Quy trình tự động

Job `deploy` trong `.github/workflows/ci.yml` (T7.2) chạy khi có push vào nhánh `main`, và chỉ khi:

- các job kiểm tra `check`, `e2e`, `budgets` đều xanh;
- repository variable `DEPLOY_ENABLED` bằng `true` (mục 2.3). Chưa bật thì job bị bỏ qua, CI không đỏ.

Các bước, theo thứ tự:

1. `npm ci`, `npm run build`. Build lỗi thì dừng, production chưa thay đổi gì.
2. `npx wrangler d1 migrations apply DB --remote -c wrangler.jsonc`: áp các migration chưa áp vào D1 production. Migration **luôn chạy trước** deploy, nên code mới không bao giờ chạy trên schema cũ.
3. `npx wrangler deploy`: đưa Worker đã build lên (wrangler đọc `dist/server/wrangler.json` do adapter Cloudflare sinh khi build).
4. `scripts/smoke.sh "$PRODUCTION_URL"`: `GET /` và `GET /api/health` phải trả 200. Mỗi route thử tối đa 5 lần, cách nhau 5 giây (Worker vừa deploy có thể chậm vài giây). Không đi theo chuyển hướng: nếu Access chuyển sang trang đăng nhập thì service token sai, smoke test đỏ.

Job có `concurrency` riêng (`deploy-production`) và không bao giờ bị huỷ giữa chừng; hai lần push liên tiếp vào `main` thì lần sau chờ lần trước xong (GitHub chỉ giữ một lần chờ; nhiều push dồn lại thì lần chờ cũ được thay bằng lần mới nhất). Ở mức workflow, push mới chỉ huỷ lần chạy cũ trên nhánh khác `main`.

Smoke test đỏ thì bản mới **đã** lên production. Đọc status script in ra trước khi quay lui, vì lỗi có thể nằm ở cấu hình chứ không ở bản mới:

| Status | Thường do | Làm gì |
|---|---|---|
| 302, 403 | Service token sai hoặc hết hạn, hay ứng dụng Access thiếu policy Service Auth (mục 2.2) | Sửa secret hoặc policy, chạy lại smoke test bằng tay. Không quay lui |
| 000 (kèm dòng `curl: (…)`) | `PRODUCTION_URL` sai, lỗi DNS, hoặc Worker không trả lời | Kiểm `PRODUCTION_URL` và mở URL trên trình duyệt; URL đúng mà vẫn 000 thì quay lui (mục 2.4) |
| 500, 503, 404 ở `/` hoặc `/api/health` | Bản mới lỗi | Quay lui ngay (mục 2.4; bản có migration thì mục 2.5) |

Chạy smoke test bằng tay (từ máy có bash và curl). Nhập service token bằng `read -rs` để giá trị không nằm trên dòng lệnh và không vào lịch sử shell:

```bash
read -rs -p 'CF-Access-Client-Id: ' CF_ACCESS_CLIENT_ID; echo; export CF_ACCESS_CLIENT_ID
read -rs -p 'CF-Access-Client-Secret: ' CF_ACCESS_CLIENT_SECRET; echo; export CF_ACCESS_CLIENT_SECRET
scripts/smoke.sh https://tmt-web.<tên-tài-khoản>.workers.dev
unset CF_ACCESS_CLIENT_ID CF_ACCESS_CLIENT_SECRET
```

Mã thoát 0: đạt; 1: có route không trả 200; 2: sai cách dùng (thiếu đối số, hoặc biến tuỳ chỉnh không phải số nguyên hợp lệ). Thiếu một trong hai biến service token thì script không gửi header Access nào. Biến tuỳ chỉnh (số nguyên): `SMOKE_ATTEMPTS` (≥ 1, mặc định 5), `SMOKE_DELAY_SECONDS` (≥ 0, mặc định 5), `SMOKE_TIMEOUT_SECONDS` (≥ 1, mặc định 10).

### 2.2. Secret và variable trên GitHub

Đặt ở Settings → Secrets and variables → Actions của repository. Không ghi giá trị nào vào repo.

| Tên | Loại | Giá trị |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Secret | API token Cloudflare quyền tối thiểu (bên dưới) |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Account ID của tài khoản Cloudflare chứa website (Q-M23) |
| `CF_ACCESS_CLIENT_ID` | Secret | Client ID của service token Access dùng cho smoke test |
| `CF_ACCESS_CLIENT_SECRET` | Secret | Client Secret của service token đó |
| `PRODUCTION_URL` | Variable | URL gốc của production, không có `/` cuối. Trước khi có tên miền: `https://tmt-web.<tên-tài-khoản>.workers.dev`; sau T7.4: tên miền riêng |
| `DEPLOY_ENABLED` | Variable | `true` để bật deploy tự động (mục 2.3) |

**Quyền của API token** (tạo bằng Custom token trên dashboard Cloudflare, giới hạn đúng một tài khoản; tên quyền theo trang [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)):

| Quyền (Account) | Dùng cho | Ghi chú |
|---|---|---|
| Workers Scripts Edit | `wrangler deploy`, `wrangler rollback`, `wrangler deployments list` | Bắt buộc |
| D1 Edit | `wrangler d1 migrations apply --remote`, `wrangler d1 time-travel` | Bắt buộc |
| Workers R2 Storage Edit | Job sao lưu hằng tuần ghi vào `tmt-backups` (T7.3) | GĐ: `wrangler deploy` có cần quyền R2 để gắn binding `MEDIA` hay không chưa kiểm được; kiểm khi chạy lần đầu ở T7.1a |
| Account Settings Read | wrangler đọc thông tin tài khoản | GĐ: chỉ thêm nếu wrangler báo thiếu quyền; khi đã đặt `CLOUDFLARE_ACCOUNT_ID` thường không cần |

Workers Routes Edit (quyền mức zone) chỉ cần khi gắn tên miền riêng (T7.4).

**Service token Access:** tạo ở Zero Trust → Access → Service credentials → Service Tokens, rồi thêm vào ứng dụng Access đang bảo vệ `workers.dev` một policy có action **Service Auth** cho token đó. Thiếu policy này thì Access chuyển request của smoke test sang trang đăng nhập và smoke test đỏ. Sau T7.4, `/` và `/api/health` trên tên miền riêng không còn sau Access; script vẫn gửi header nếu có biến, không ảnh hưởng.

### 2.3. Bật deploy tự động (sau T7.1a)

1. Làm xong T7.1a: `wrangler.jsonc` có `database_id`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `MEDIA_BASE_URL` thật, đã merge vào `main`.
2. Tạo API token và service token như mục 2.2; đặt bốn secret và variable `PRODUCTION_URL`.
3. Chạy smoke test bằng tay với URL `workers.dev` và service token (mục 2.1): phải ra mã 0.
4. Đặt variable `DEPLOY_ENABLED` = `true`.
5. Đẩy một commit nhỏ vào `main`, xem job `deploy` xanh đủ bốn bước.

Tắt tạm deploy tự động (vd. đang khôi phục dữ liệu): đổi `DEPLOY_ENABLED` sang giá trị khác `true`.

### 2.4. Quay lui code

Worker giữ các phiên bản đã deploy; quay lui không cần build lại.

```bash
npx wrangler deployments list           # 10 lần deploy gần nhất, kèm version id
npx wrangler versions list              # 10 phiên bản gần nhất
npx wrangler rollback                   # về phiên bản ngay trước bản đang chạy
npx wrangler rollback <version-id> -m "lý do quay lui"   # về một phiên bản cụ thể
```

Chạy ở thư mục gốc repo, với `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID` trong biến môi trường (hoặc đã `wrangler login`). Sau khi quay lui, chạy lại smoke test bằng tay (mục 2.1), rồi sửa lỗi trên `main`: lần push sau deploy bản mới đè lên bản đã quay lui.

Cách khác, chỉ khi commit lỗi không có migration: revert commit đó trên `main`; job `deploy` build và deploy lại.

**Không** quay lui bằng nút "Re-run" một lần chạy cũ của `main` trong tab Actions: lần chạy đó build và deploy lại commit cũ và chạy lại bước áp migration, nên dễ nhầm và chậm hơn. Dùng `wrangler rollback`.

### 2.5. Quay lui dữ liệu: D1 Time Travel

**Migration không tự quay lui theo code.** `wrangler rollback` chỉ đổi phiên bản Worker; schema và dữ liệu D1 giữ nguyên như sau migration. Migration của dự án viết tương thích ngược (system-architecture.md mục 8), nên code cũ vẫn chạy được trên schema mới và thường không cần đụng tới dữ liệu.

Chỉ quay lui dữ liệu khi migration hoặc thao tác ghi làm hỏng dữ liệu. Time Travel đưa **toàn bộ** database về một thời điểm trong 7 ngày gần nhất (gói Free): mọi nội dung Reader sửa sau thời điểm đó cũng mất. Báo trước cho người sửa nội dung.

Chỉ có một chiều được bảo đảm: code **cũ** chạy được trên schema **mới**. Code mới (build cho migration N) chạy trên schema cũ thì không, nên **không** khôi phục D1 về trước N khi Worker đang chạy vẫn là bản mới: site sẽ trả 500 tới lần deploy sau, và lần deploy đó lại áp N. Làm đúng thứ tự:

1. **Tắt deploy tự động:** đổi variable `DEPLOY_ENABLED` sang giá trị khác `true` (mục 2.3), để không push nào deploy hay áp lại N giữa chừng.
2. **Quay lui code trước:** `npx wrangler deployments list`, tìm phiên bản deploy cuối cùng **trước** commit chứa N, rồi `npx wrangler rollback <version-id> -m "quay lui migration N"`. Code cũ chạy được trên schema có N, nên site vẫn trả lời trong lúc làm bước 3.
3. **Khôi phục D1** về thời điểm ngay trước khi N được áp (giờ của bước "Áp migration D1 (remote)" trong log job `deploy`, đổi sang UTC):

   ```bash
   # Xem bookmark của thời điểm muốn quay về (RFC3339 hoặc Unix timestamp)
   npx wrangler d1 time-travel info tmt-content --timestamp 2026-12-08T03:00:00Z
   # Khôi phục về thời điểm đó (hoặc --bookmark <bookmark> lấy từ lệnh trên)
   npx wrangler d1 time-travel restore tmt-content --timestamp 2026-12-08T03:00:00Z
   ```

   Lệnh `restore` in ra bookmark của trạng thái ngay trước khi khôi phục ("To undo this operation…"); ghi lại để hoàn tác nếu cần (`restore --bookmark <bookmark đó>`).
4. **Chạy smoke test bằng tay** (mục 2.1): phải ra mã 0.
5. **Sửa trên `main`, rồi mới bật lại deploy tự động.** Bảng `d1_migrations` cũng đã quay về trước N, nên N vẫn còn trên `main` thì lần deploy sau sẽ áp lại N.
   - Lỗi ở code, còn N đúng: sửa code. Lần deploy sau áp lại N rồi deploy code đã sửa.
   - Lỗi ở chính N: sửa bằng **migration mới** (N+1); không sửa file của một migration đã áp ở production. Riêng trường hợp chạy lại N sẽ làm hỏng dữ liệu một lần nữa (N+1 không kịp cứu): lúc này N không còn áp ở production nên mới được thay nội dung N. Thay xong thì dựng lại D1 local từ migration.

   Sau đó đặt lại `DEPLOY_ENABLED` = `true` và theo dõi job `deploy` xanh.

Sửa nhầm một bản ghi thì không cần Time Travel: dựng lại từ bản trước trong `audit_log` (system-architecture.md mục 9.5; quy trình chi tiết ở mục 3, T7.3).

## 3. Sao lưu và khôi phục (chưa làm, chờ Q-M23)

Viết ở T7.3: workflow xuất D1 hằng tuần vào `tmt-backups`, khôi phục từ file SQL, khôi phục một bản ghi từ `audit_log`.
