# Sổ tay vận hành (runbook)

Phiên bản 0.5, ngày 08/12/2026 (0.2: thứ tự quay lui dữ liệu, đọc status smoke test; 0.3: mục 3 "Sao lưu và khôi phục", T7.3; 0.4: mục 4–7, T7.5; 0.5: bản hướng dẫn gửi Reader, cấu hình wrangler của admin-user, T7.5 vòng sửa 1). Tài liệu cho người bảo trì kỹ thuật (Việt Anh, Q-M19): dựng môi trường, deploy, quay lui, sao lưu, cấp quyền, đổi link form, theo dõi hạn mức. Mỗi task của milestone M7 bổ sung một mục (implementation-plan.md mục 6, M7). Bản này có mục "Deploy và quay lui" (T7.2), "Sao lưu và khôi phục" (T7.3), "Cấp và thu quyền quản trị", "Đổi link Google Form", "Theo dõi dashboard và hạn mức gói Free" (T7.5). Tài khoản Cloudflare chưa có (chờ Q-M23), nên các lệnh `--remote` và các bước trên dashboard chưa chạy thử trên tài khoản thật.

Hướng dẫn cho Reader và chủ dự án: [admin-guide.md](admin-guide.md). Kiểm tra trước ra mắt: [launch-checklist.md](../implementation/launch-checklist.md).

Yêu cầu liên quan: TD-22, TD-23, system-architecture.md mục 5.2, 8, 9.4 và 9.5, NFR-11, AR-05, AR-06, AR-07, EX-20, TR-02, UF-09, CON-05, D-01.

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
| `CLOUDFLARE_BACKUP_API_TOKEN` | Secret | API token riêng của job sao lưu, quyền tối thiểu ở mục 3.2 |
| `BACKUP_ENABLED` | Variable | `true` để bật sao lưu hằng tuần (mục 3.1) |

**Quyền của API token** (tạo bằng Custom token trên dashboard Cloudflare, giới hạn đúng một tài khoản; tên quyền theo trang [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)):

| Quyền (Account) | Dùng cho | Ghi chú |
|---|---|---|
| Workers Scripts Edit | `wrangler deploy`, `wrangler rollback`, `wrangler deployments list` | Bắt buộc |
| D1 Edit | `wrangler d1 migrations apply --remote`, `wrangler d1 time-travel` | Bắt buộc |
| Workers R2 Storage Edit | `wrangler deploy` gắn binding `MEDIA` | GĐ: chưa kiểm được `wrangler deploy` có cần quyền R2 hay không; kiểm khi chạy lần đầu ở T7.1a, không cần thì bỏ. Job sao lưu dùng token riêng (mục 3.2) |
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

**Cache sau quay lui:** `wrangler rollback` bật lại một phiên bản cũ, và cache HTML công khai của phiên bản đó có thể còn từ trước khi nó bị thay (khoá cache mặc định của Workers Cache gồm phiên bản Worker, GĐ ở mục 3.5). Sau khi quay lui, xoá cache HTML như mục 3.5 (sửa rồi sửa lại một mục trên trang quản trị). Bỏ bước này chỉ khi lần kiểm sau T7.4 cho thấy xoá cache theo tag xoá cả mục của mọi phiên bản (launch-checklist.md mục 2).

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
4. **Chạy smoke test bằng tay** (mục 2.1): phải ra mã 0. Sau đó xoá cache HTML như mục 3.5, nếu không website có thể hiện bản trước khi khôi phục tới 24 giờ.
5. **Sửa trên `main`, rồi mới bật lại deploy tự động.** Bảng `d1_migrations` cũng đã quay về trước N, nên N vẫn còn trên `main` thì lần deploy sau sẽ áp lại N.
   - Lỗi ở code, còn N đúng: sửa code. Lần deploy sau áp lại N rồi deploy code đã sửa.
   - Lỗi ở chính N: sửa bằng **migration mới** (N+1); không sửa file của một migration đã áp ở production. Riêng trường hợp chạy lại N sẽ làm hỏng dữ liệu một lần nữa (N+1 không kịp cứu): lúc này N không còn áp ở production nên mới được thay nội dung N. Thay xong thì dựng lại D1 local từ migration.

   Sau đó đặt lại `DEPLOY_ENABLED` = `true` và theo dõi job `deploy` xanh.

Sửa nhầm một bản ghi thì không cần Time Travel: dựng lại từ bản trước trong `audit_log` (system-architecture.md mục 9.5; quy trình chi tiết ở mục 3.7).

## 3. Sao lưu và khôi phục

D1 có hai lớp sao lưu (system-architecture.md mục 9.5, TD-23): **Time Travel** (mọi phút trong 7 ngày gần nhất, không cần cài đặt) và **bản xuất hằng tuần** vào bucket riêng tư `tmt-backups`, giữ 26 tuần nhờ lifecycle rule đặt một lần ở T7.1a. Một bản ghi sửa nhầm thì lấy lại từ `audit_log`. Media R2 không sao lưu riêng (key không ghi đè; chỉ xoá được file không còn dùng).

**Còn mở tới sau T7.1a** (chưa có tài khoản Cloudflare, Q-M23): chưa chạy workflow trên tài khoản thật, chưa nhập một bản xuất thật vào D1 thật, chưa thử Time Travel trên D1 thật, chưa đo RTO thật (mục 3.8). Các bước đó ở mục 3.9. Phần đã kiểm tự động trên D1/R2 local: `npm run test:backup` (mục 3.3).

### 3.1. Sao lưu tự động hằng tuần

Workflow `.github/workflows/backup.yml` chạy `scripts/backup.sh --remote`:

1. `wrangler d1 export DB --remote`: xuất D1 production (chọn theo binding `DB` trong `wrangler.jsonc`, nên đổi database ở mục 3.6 thì không phải sửa script) ra `backup-YYYY-MM-DD.sql`, ngày theo UTC.
2. Kiểm file có `CREATE TABLE` (rỗng hoặc sai database thì dừng).
3. `wrangler r2 object put tmt-backups/d1/backup-YYYY-MM-DD.sql --remote`.
4. `wrangler r2 object get … --remote` đọc lại object vừa ghi, so kích thước và nội dung với file đã xuất. Khác thì đỏ.

Bước nào hỏng thì job đỏ (mã thoát 1). Log của wrangler đi qua bộ lọc ẩn mọi URL: export từ xa in một signed URL tải được toàn bộ bản xuất trong một giờ, không để lộ trong log của GitHub Actions. Workflow không đặt lifecycle rule.

- **Lịch:** `cron: '0 20 * * 6'`, tức 20:00 UTC thứ Bảy = **03:00 sáng Chủ nhật giờ Việt Nam**. Chọn giờ ít truy cập vì bản xuất chặn các truy vấn khác tới D1 trong lúc chạy (mục 3.4). GitHub có thể chạy trễ vài phút tới vài chục phút. Lịch chỉ chạy trên nhánh mặc định (`main`). Với repository công khai, GitHub tự tắt lịch khi repository không có hoạt động nào trong 60 ngày; bật lại ở tab Actions.
- **Báo lỗi:** GitHub gửi email khi lần chạy theo lịch đỏ, tới người sửa dòng `cron` gần nhất. Người đó nên là người bảo trì.
- **Đồng thời:** `concurrency` `backup-d1`, không huỷ lần đang chạy.
- **Ghi đè:** chạy lại trong cùng một ngày UTC thì ghi đè bản của ngày đó.

**Bật sao lưu (sau T7.1a):**

1. T7.1a xong: có D1 `tmt-content`, bucket `tmt-backups` và lifecycle rule; `wrangler.jsonc` có `database_id` thật, đã merge vào `main`.
2. Tạo API token sao lưu (mục 3.2), đặt secret `CLOUDFLARE_BACKUP_API_TOKEN`. `CLOUDFLARE_ACCOUNT_ID` dùng chung với deploy (mục 2.2).
3. Đặt variable `BACKUP_ENABLED` = `true`. Chưa bật thì job bị bỏ qua, không đỏ.
4. Chạy tay một lần (mục 3.3) rồi kiểm object trong bucket.

Tắt tạm: đổi `BACKUP_ENABLED` sang giá trị khác `true`.

### 3.2. API token của sao lưu

Token riêng cho job sao lưu, để token chạy theo lịch không deploy được Worker. Tạo bằng Custom token, giới hạn đúng một tài khoản (tên quyền theo trang [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)):

| Quyền (Account) | Dùng cho | Ghi chú |
|---|---|---|
| D1 Read hoặc D1 Edit | `wrangler d1 export --remote` | GĐ: tài liệu API [export](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/export/) không ghi quyền cần có. Thử D1 Read trước; wrangler báo lỗi xác thực hay thiếu quyền thì đổi sang D1 Edit |
| Workers R2 Storage Edit | `wrangler r2 object put` và `get` vào `tmt-backups` | Bắt buộc. GĐ: trang quyền chỉ có quyền mức tài khoản, không giới hạn được vào một bucket, nên token này cũng ghi được `tmt-media` |
| Account Settings Read | wrangler đọc thông tin tài khoản | GĐ: như mục 2.2, chỉ thêm nếu wrangler báo thiếu quyền |

### 3.3. Chạy tay

**Trên GitHub:** Actions → "Sao lưu D1" → Run workflow (`workflow_dispatch`). Job vẫn cần `BACKUP_ENABLED` = `true`.

**Từ máy người bảo trì** (bash, ở thư mục gốc repo, sau `npm ci`):

```bash
# Production (token sao lưu, mục 3.2): nhập bằng read -rs để token không nằm trên dòng lệnh và lịch sử shell
read -rs -p 'CLOUDFLARE_API_TOKEN: ' CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID=<account id>
scripts/backup.sh --remote
unset CLOUDFLARE_API_TOKEN

# D1 và R2 local của `npm run dev` (.wrangler/state cạnh wrangler.jsonc)
scripts/backup.sh --local
```

`--config <file>` đổi file cấu hình wrangler (mặc định `wrangler.jsonc`). Chế độ `--local` đọc và ghi `.wrangler/state` cạnh file cấu hình đó (`wrangler d1 export` không có `--persist-to`). Mã thoát 0: đã ghi và đọc lại khớp; 1: có bước hỏng; 2: sai cách dùng.

**Kiểm tự động trên local:** `npm run test:backup` (chạy trong job `check` của CI) dựng một D1 local trong thư mục tạm: áp migration, nạp `tests/e2e/fixtures/seed-e2e.sql` và vài dòng thêm, chạy `scripts/backup.sh --local`, lấy object từ R2 local, nhập vào một D1 local mới theo mục 3.6, rồi so toàn bộ dữ liệu mọi bảng, `sqlite_sequence`, khoá ngoại và lịch sử migration. Không đụng `.wrangler/state` của người phát triển, không có lệnh `--remote`.

### 3.4. Nội dung bản xuất và giới hạn

Kiểm trên bản xuất của D1 local (wrangler 4.171), bằng test ở mục 3.3:

- Bản xuất có bảng `d1_migrations` (`CREATE TABLE IF NOT EXISTS` cùng các dòng): database khôi phục biết migration nào đã áp, `wrangler d1 migrations apply` sau đó chỉ áp migration mới hơn bản xuất.
- Có `sqlite_sequence` (`DELETE FROM sqlite_sequence` rồi `INSERT`): id tự tăng không cấp lại id đã dùng (vd. blessing đã xoá).
- Không có bảng nội bộ `_cf_*`. Các câu `CREATE TABLE` của bảng ứng dụng **không** có `IF NOT EXISTS`, nên chỉ nhập được vào database **rỗng, chưa áp migration**.
- Bảng xếp theo tên, mỗi bảng `CREATE TABLE` rồi các `INSERT` của nó. Nhập thẳng vào D1 rỗng thì lỗi `no such table: main.readers`: `admin_users` (có khoá ngoại tới `readers`) được ghi trước khi `readers` được tạo, và D1 luôn kiểm khoá ngoại (không tắt được bằng `PRAGMA foreign_keys`; `PRAGMA defer_foreign_keys` chỉ hoãn kiểm dữ liệu, không cứu được bảng chưa có). Vì vậy trước khi nhập phải chạy `node scripts/prepare-restore.mjs <backup.sql> <restore.sql>`: đưa mọi `CREATE TABLE` lên đầu (sau `PRAGMA defer_foreign_keys=TRUE`), giữ nguyên thứ tự và nội dung các câu còn lại, bỏ bảng `_cf_*` nếu có.
- GĐ: bản xuất từ D1 thật (`--remote`) cùng định dạng với bản local. Kiểm ở lần khôi phục thử thật (mục 3.9).

Theo tài liệu Cloudflare ([Import and export data](https://developers.cloudflare.com/d1/best-practices/import-export-data/), [API export](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/export/)), kiểm ngày 08/12/2026:

- **Bản xuất chặn database:** "A running export will block other database requests". Trong lúc xuất, website không đọc được D1. Database dự kiến dưới 20 MB (database-design.md) nên thời gian chặn ngắn; GĐ: chưa đo trên D1 thật. Đây là lý do chạy lúc 03:00.
- **Giới hạn của bản xuất:** tài liệu không ghi giới hạn kích thước hay thời gian (GĐ). Không xuất được database có virtual table; schema của dự án không có.
- **Giới hạn khi nhập:** file tối đa 5 GiB; mỗi câu lệnh tối đa 100.000 byte (dòng `audit_log` dưới 20 KB nên không vượt). Trong lúc `wrangler d1 execute --remote --file` chạy, database đích không phục vụ truy vấn; nhập lỗi giữa chừng thì database về trạng thái cũ.
- Signed URL trong log của export từ xa có hiệu lực một giờ; script đã ẩn (mục 3.1).

### 3.5. Chọn cách khôi phục

| Tình huống | Cách | Mục |
|---|---|---|
| Một hay vài bản ghi bị sửa nhầm hoặc xoá nhầm | Lấy lại từ `audit_log`, ghi qua trang quản trị | 3.7 |
| Migration hoặc thao tác ghi làm hỏng nhiều dữ liệu, phát hiện trong 7 ngày | Time Travel | 2.5 |
| Hỏng phát hiện sau 7 ngày, hoặc mất cả database | Bản xuất hằng tuần vào database mới | 3.6 |
| Cần lại vài bản ghi đã mất quá 7 ngày | Nhập bản xuất vào database mới (mục 3.6 bước 1–4), đọc bản ghi ở đó rồi ghi lại vào production như mục 3.7 | 3.6, 3.7 |

**Time Travel:** làm đúng thứ tự ở mục 2.5 (tắt deploy tự động, quay lui code trước, rồi `wrangler d1 time-travel restore`). Thử Time Travel trên một D1 thử: bước 3 của mục 2.5 với tên database thử thay cho `tmt-content`.

**Cache sau khôi phục:** cache HTML công khai (Workers Cache, tag `site-html`, TD-15) chỉ được xoá khi một thao tác lưu trên trang quản trị thành công. Khôi phục bằng Time Travel, bằng database mới hay bằng SQL không đi qua đó, nên **nếu không làm bước dưới đây, website có thể hiện bản trước khi khôi phục tới 24 giờ** (`s-maxage=86400`).

Trang quản trị không cho Lưu khi chưa đổi gì, nên phải đổi thật rồi đổi lại:

1. Mở một mục ít người xem, tốt nhất là mục không hiện trên website (vd. một thông điệp vũ trụ đang tắt); không có thì dùng một khối nội dung chung.
2. Thêm một ký tự vào cuối một trường, bấm Lưu.
3. Xoá ký tự đó, bấm Lưu. Mỗi lần lưu xoá cache; trong vài giây giữa hai lần lưu website có thể hiện ký tự thừa nếu mục đó hiện công khai.
4. Nhật ký thay đổi có thêm hai dòng cho mục đó.

Cloudflare không có cách xoá cache này từ bên ngoài Worker: theo [Purge and invalidate](https://developers.cloudflare.com/workers/cache/purge/) (kiểm 08/12/2026), chỉ Worker tự gọi `cache.purge()` được, và "no zone-level purge (via the dashboard, API, or Terraform) affects Workers Caching content"; tài liệu không nói tới lệnh wrangler nào. GĐ: deploy một phiên bản Worker mới có xoá cache hay không. Trang [Workers Cache](https://developers.cloudflare.com/workers/cache/) (kiểm 08/12/2026) ghi khoá cache mặc định gồm phiên bản Worker và response trong cache được trả mà không chạy code của Worker; nếu đúng, sau một lần deploy bình thường HTML công khai và `GET /` của smoke test là cache miss, render bằng code mới. Chưa kiểm trên tài khoản thật (kiểm sau T7.4, launch-checklist.md mục 2), nên chưa dựa vào điều đó. Chiều ngược lại (quay lui về phiên bản cũ) xem mục 2.4.

### 3.6. Khôi phục từ bản xuất vào database mới

Không nhập đè lên `tmt-content`: bản xuất chỉ nhập được vào database rỗng (mục 3.4). Tạo database mới, nhập vào đó, kiểm, rồi trỏ binding `DB` sang database mới. Chạy ở thư mục gốc repo với `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID` trong biến môi trường (nhập token như mục 3.3): bước 2 cần quyền R2 (token sao lưu, mục 3.2), các bước sau cần D1 Edit và Workers Scripts Edit (token deploy, mục 2.2). Ghi giờ bắt đầu và giờ xong vào mục 3.8.

1. **Tắt deploy tự động:** `DEPLOY_ENABLED` khác `true` (mục 2.3). Báo người sửa nội dung ngừng sửa: mọi thay đổi sau thời điểm của bản xuất sẽ mất.
2. **Lấy bản xuất:** xem các object trong dashboard Cloudflare (R2 → `tmt-backups` → thư mục `d1/`; wrangler không có lệnh liệt kê object), chọn ngày cần, rồi:

   ```bash
   npx wrangler r2 object get tmt-backups/d1/backup-2026-12-05.sql --file backup.sql --remote
   node scripts/prepare-restore.mjs backup.sql restore.sql
   ```

3. **Tạo database mới và nhập:**

   ```bash
   npx wrangler d1 create tmt-content-20261208 --location apac
   npx wrangler d1 execute tmt-content-20261208 --remote --file restore.sql -y
   ```

   `d1 create` in ra `database_id` của database mới; ghi lại. Nếu wrangler hỏi có thêm database vào file cấu hình không, chọn **không**: bước 5 sửa mục `DB` đã có, không thêm binding mới.
4. **Kiểm số dòng:** so số câu `INSERT` mỗi bảng trong `restore.sql` với số dòng trong database mới.

   ```bash
   grep -o '^INSERT INTO "[a-z0-9_]*"' restore.sql | sort | uniq -c
   npx wrangler d1 execute tmt-content-20261208 --remote --command "
     SELECT 'readers' AS t, count(*) AS n FROM readers UNION ALL SELECT 'packages', count(*) FROM packages
     UNION ALL SELECT 'offerings', count(*) FROM offerings UNION ALL SELECT 'media', count(*) FROM media
     UNION ALL SELECT 'blessings', count(*) FROM blessings UNION ALL SELECT 'site_content', count(*) FROM site_content
     UNION ALL SELECT 'admin_users', count(*) FROM admin_users UNION ALL SELECT 'audit_log', count(*) FROM audit_log
     UNION ALL SELECT 'd1_migrations', count(*) FROM d1_migrations"
   ```

   Hai bên phải khớp từng bảng (`npm run test:backup` so đủ mọi bảng trên local). Muốn xem thêm bảng thì thêm `UNION ALL SELECT '<bảng>', count(*) FROM <bảng>`.
5. **Trỏ binding sang database mới:** trong `wrangler.jsonc`, ở `d1_databases` giữ `"binding": "DB"`, đổi `database_name` thành `tmt-content-20261208` và `database_id` thành id ở bước 3. Rồi:

   ```bash
   npx wrangler d1 migrations apply DB --remote -c wrangler.jsonc   # áp migration mới hơn bản xuất, nếu có
   npm run build
   npx wrangler deploy
   scripts/smoke.sh "$PRODUCTION_URL"                               # mục 2.1
   ```

6. **Đưa lên `main`:** commit thay đổi `wrangler.jsonc`, push vào `main`, rồi đặt lại `DEPLOY_ENABLED` = `true` (lần deploy sau dùng database mới). Xoá cache HTML như mục 3.5.
7. **Sau đó:** `scripts/backup.sh` chọn database theo binding nên tự xuất database mới. Các lệnh ở mục 2.5 (Time Travel) dùng tên database: thay `tmt-content` bằng tên mới. Các lệnh ở mục 3.7 dùng binding `DB -c wrangler.jsonc` nên tự theo database mới. `npm run admin-user -- … --remote` (mục 4) cũng truyền `-c wrangler.jsonc` nên tự theo database mới. Lịch sử Time Travel của database mới bắt đầu từ lúc tạo. Giữ database cũ ít nhất 7 ngày (còn Time Travel của nó) rồi mới `npx wrangler d1 delete tmt-content`.

Chỉ cần lại vài bản ghi (không thay cả database): làm bước 2–4, đọc bản ghi trong database mới bằng `wrangler d1 execute tmt-content-20261208 --remote --command "SELECT …"`, ghi lại vào production như mục 3.7, rồi xoá database mới.

### 3.7. Khôi phục một bản ghi từ `audit_log`

Mỗi thao tác ghi trên trang quản trị thêm một dòng `audit_log` (database-design.md mục 5.17) trong cùng batch với lệnh ghi: `occurred_at` (UTC, dạng `2026-12-08T03:00:00.000Z`), `actor_email`, `action` (`create`, `update`, `delete`), `entity_type` (`reader`, `package`, `lineage`, `tool`, `category`, `topic`, `draw_guide`, `blessing`, `site_content`, `site_settings`, `media`), `entity_id` (id hoặc slug; `method` với hướng dẫn bốc bài; `key` với nội dung chung), `before_json` (bản đầy đủ trước khi đổi, NULL khi `create`), `after_json` (bản đầy đủ sau khi đổi, NULL khi `delete`). Bản đầy đủ của Reader gồm cả `tool_ids`, `deck_photo_ids` (dòng xoá Reader có thêm `package_offerings`, các gói Reader đang nhận); của gói gồm danh sách Reader nhận gói; media ghi theo id. Ngoại lệ: dòng do sắp lại thứ tự chỉ ghi `{"sort_order": …}`, không có `updated_at`.

**Cách 1, nên dùng: qua trang quản trị.** Lưu qua trang quản trị có sẵn kiểm đụng độ `expected_updated_at`, ghi `audit_log` và xoá cache.

1. Mở `/admin/history`, lọc theo Nội dung, Người làm, Thao tác; tìm lần sửa nhầm. Với dòng sửa, bấm "Xem thay đổi (n mục)" (n là số trường đã đổi) để thấy cột Trước và Sau.
2. Mở mục đó trên trang quản trị, chép giá trị cột Trước vào các trường (nút "Chép lại nội dung cũ" chép một trường), bấm Lưu.
3. Mục đã bị xoá (`delete`): ở dòng xoá, bấm "Xem nội dung trước khi xoá", rồi tạo lại bằng nút Thêm với các giá trị đó, chọn lại Reader, công cụ, ảnh. File media đã xoá thì R2 cũng đã xoá object: upload lại từ máy người sửa (system-architecture.md mục 9.5).

**Cách 2: bằng SQL**, khi trường quá dài để chép tay hoặc trang quản trị không sửa được. Chạy `--file` để cả file là một giao dịch. Ví dụ lấy lại `full_bio` của Reader `meo` theo bản trước của dòng nhật ký `123`:

```bash
# Tìm dòng nhật ký
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "SELECT id, occurred_at, actor_email, action FROM audit_log WHERE entity_type = 'reader' AND entity_id = 'meo' ORDER BY occurred_at DESC, id DESC LIMIT 10"
# Xem bản trước và updated_at hiện tại
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "SELECT before_json FROM audit_log WHERE id = 123"
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "SELECT updated_at FROM readers WHERE id = 'meo'"
```

Tạo file `khoi-phuc.sql`, thay `123`, `meo`, `full_bio`, email và `updated_at` vừa đọc:

```sql
-- Chỉ ghi khi bản ghi chưa đổi kể từ lúc đọc updated_at (như expected_updated_at của trang quản trị).
UPDATE readers
SET full_bio = (SELECT before_json ->> '$.full_bio' FROM audit_log WHERE id = 123),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'meo' AND updated_at = '2026-12-08T03:00:00.000Z';
-- Ghi nhật ký cho lần khôi phục; không chèn nếu UPDATE trên không đổi dòng nào.
INSERT INTO audit_log (occurred_at, actor_email, action, entity_type, entity_id, before_json, after_json)
SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), '<email người bảo trì>', 'update', 'reader', 'meo',
       cur.after_json,
       json_set(cur.after_json,
                '$.full_bio', json(old.before_json -> '$.full_bio'),
                '$.updated_at', (SELECT updated_at FROM readers WHERE id = 'meo'))
FROM (SELECT after_json FROM audit_log WHERE entity_type = 'reader' AND entity_id = 'meo'
        AND json_extract(after_json, '$.updated_at') IS NOT NULL
      ORDER BY occurred_at DESC, id DESC LIMIT 1) AS cur,
     (SELECT before_json FROM audit_log WHERE id = 123) AS old
WHERE changes() > 0;
```

```bash
npx wrangler d1 execute DB -c wrangler.jsonc --remote --file khoi-phuc.sql -y
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "SELECT full_bio, updated_at FROM readers WHERE id = 'meo'"
```

`full_bio` chưa đổi, hoặc `updated_at` không phải thời điểm vừa chạy lệnh, thì có người khác vừa sửa (`updated_at` mang thời điểm lần sửa của họ) và lệnh không đổi gì: đọc lại rồi làm lại. Dòng nhật ký mới lấy bản đầy đủ sau cùng của bản ghi (`after_json` mới nhất có `updated_at`) làm bản trước; điều kiện `updated_at` bỏ qua dòng sắp lại thứ tự, vì dòng đó chỉ có `sort_order` (database-design.md mục 5.17). Nếu có lần sắp lại sau bản đầy đủ đó thì `sort_order` trong ảnh chụp của dòng mới là giá trị cũ: dữ liệu không sai, chỉ ảnh chụp lệch. Trường nằm ở bảng nối (`tool_ids`, `deck_photo_ids`, Reader nhận gói) thì dùng cách 1. Xong thì xoá cache như mục 3.5. Đã chạy thử mẫu SQL này trên D1 local (08/12/2026): ghi đúng trường, có dòng nhật ký; chạy lại với `updated_at` cũ thì không đổi gì và không thêm dòng nhật ký. Điều kiện `updated_at` của bản trước (thêm khi review toàn nhánh) đã chạy thử trên SQLite của Node với một dòng sắp lại đứng sau bản đầy đủ: dòng mới lấy đúng bản đầy đủ.

### 3.8. Mục tiêu khôi phục và nhật ký khôi phục thử

Mục tiêu RTO (system-architecture.md mục 9.5): **≤ 1 giờ** trong giờ làm việc của người bảo trì, tính từ lúc bắt đầu khôi phục tới khi smoke test xanh. RPO: 1 phút với Time Travel (trong 7 ngày), 7 ngày với bản xuất hằng tuần.

Mỗi lần khôi phục (thử hay thật) ghi một dòng:

| Ngày | Người làm | Cách (mục) | Môi trường | Bắt đầu | Xong | Thời gian | Kết quả, ghi chú |
|---|---|---|---|---|---|---|---|
| 08/12/2026 | T7.3 (tự động) | Bản xuất vào database mới (3.6), `npm run test:backup` | D1/R2 local | — | — | khoảng 30 giây cả bộ test | Khớp dữ liệu mọi bảng. Chưa phải lần thử trên tài khoản thật |
| | | Bản xuất vào database mới (3.6) | D1 thật | | | | Chờ T7.1a |
| | | Time Travel về 5 phút trước (2.5) | D1 thử | | | | Chờ T7.1a |

### 3.9. Kiểm tay sau T7.1a

Làm một lần khi đã có tài khoản Cloudflare, ghi kết quả vào mục 3.8 và sửa các mục GĐ ở trên theo kết quả:

1. Bật sao lưu (mục 3.1), chạy workflow bằng `workflow_dispatch`; job xanh. Object `d1/backup-<ngày>.sql` có trong `tmt-backups` (dashboard hoặc `wrangler r2 object get … --remote`). Log của job không có URL nào chưa ẩn.
2. Token sao lưu với D1 Read có xuất được không (mục 3.2).
3. Nhập object đó vào một database thử theo mục 3.6 bước 2–4: số dòng mọi bảng khớp. Kiểm bản xuất thật có cùng định dạng với bản local (mục 3.4). Ghi thời gian.
4. Time Travel về 5 phút trước trên database thử đó (mục 2.5 bước 3, với tên database thử): chạy được. Ghi thời gian.
5. `wrangler r2 bucket lifecycle list tmt-backups` còn rule xoá `d1/` sau 26 tuần (T7.1a).
6. Xoá database thử: `npx wrangler d1 delete <tên database thử>`.

## 4. Cấp và thu quyền quản trị

Mỗi người sửa nội dung cần **hai thứ**: email nằm trong chính sách của ứng dụng Access (lớp ngoài: Cloudflare gửi mã OTP), và một dòng `admin_users` đang bật (lớp trong: Worker kiểm ở mọi request; system-architecture.md mục 5.2). Thiếu lớp ngoài thì người đó không nhận được mã. Thiếu lớp trong thì đăng nhập được nhưng gặp trang "Tài khoản chưa được cấp quyền" (403). Không có đăng ký, mật khẩu hay tự khôi phục tài khoản (D-01): mọi việc cấp lại quyền do người bảo trì làm. Hướng dẫn cho người dùng: [admin-guide.md](admin-guide.md) mục 2, 3.

Thao tác trên `admin_users` dùng `npm run admin-user` (`seed/admin-user.mjs`). Mặc định chạy trên D1 **local**; thêm `--remote` để chạy trên D1 production (cần `CLOUDFLARE_API_TOKEN` quyền D1 Edit và `CLOUDFLARE_ACCOUNT_ID`, nhập token bằng `read -rs` như mục 3.3, hoặc đã `wrangler login`). Script kiểm email, vai trò, mã Reader rồi mới sinh SQL; sai thì in cách dùng và thoát mã 1. Script gọi `wrangler d1 execute DB -c wrangler.jsonc`, nên luôn dùng database đang khai trong `wrangler.jsonc`, kể cả sau `npm run build`. Xong thì in email của dòng đã đổi; `deactivate` hay `link` với email không có trong `admin_users` thì báo lỗi và thoát mã 1, không đổi gì. Thay đổi bằng script **không** ghi `audit_log`: nhật ký chỉ ghi thao tác trên trang quản trị.

| Lệnh | Việc làm |
|---|---|
| `npm run admin-user -- add --email <email> --name "<tên>" --role owner\|reader [--reader <id>] [--remote]` | Thêm người dùng mới, đang bật. `--reader` gắn với hồ sơ Reader để có thẻ "Hồ sơ của tôi" |
| `npm run admin-user -- deactivate --email <email> [--remote]` | Tắt người dùng (`is_active = 0`); dòng vẫn giữ |
| `npm run admin-user -- link --email <email> --reader <id> [--remote]` | Gắn người dùng với hồ sơ Reader |
| `npm run admin-user -- link --email <email> --unlink [--remote]` | Bỏ gắn |

Ràng buộc của bảng (database-design.md mục 5.16): email không trùng (không phân biệt hoa thường); mỗi hồ sơ Reader gắn với **tối đa một** người dùng; tên hiển thị 1–80 ký tự; hồ sơ `<id>` phải có sẵn. `<id>` là đường dẫn hồ sơ (vd. `meo`, `lan-uyen`), ở cuối URL `/admin/readers/<id>`.

### 4.1. Cấp quyền người mới

1. **Reader mới thì tạo hồ sơ trước:** chủ dự án vào Menu → Reader → "Thêm Reader", điền tên, chọn dòng chảy, bấm "Tạo hồ sơ". Hồ sơ mới ở trạng thái ẩn. Ghi lại đường dẫn hồ sơ (`<id>`).
2. **Thêm email vào chính sách Access:** dashboard Cloudflare → Zero Trust → Access → Applications → ứng dụng của trang quản trị → Policies → sửa policy cho phép (Include → Emails) → thêm email → Save. GĐ: tên menu theo tài liệu hiện hành, kiểm và sửa lại khi dựng ở T7.1a. Nếu T7.1a dùng một Access Group cho người sửa nội dung thì thêm email vào group đó.
3. **Thêm dòng `admin_users`:**

   ```bash
   npm run admin-user -- add --email ten@gmail.com --name "Lan Uyên" --role reader --reader lan-uyen --remote
   ```

   Chủ dự án: `--role owner`, thường không có `--reader`. Chỉ `owner` mở được Cài đặt chung (F-AD10); mọi phần khác hai vai trò sửa như nhau (Q-A21).
4. **Gửi hướng dẫn và kiểm:** Reader không có GitHub nên không mở được file `.md` trong repo. Tạo bản đọc được trên điện thoại:

   ```bash
   npm run docs:guide
   ```

   Lệnh ghi `guide-out/huong-dan-quan-tri.html` (một file, ảnh nhúng sẵn) và `guide-out/huong-dan-quan-tri.pdf` (cần `npx playwright install chromium` một lần). Thư mục `guide-out/` không commit. Gửi file PDF (hoặc HTML) qua Zalo, Messenger hay email, kèm địa chỉ trang quản trị và thời hạn phiên đăng nhập đã đặt ở T7.1a. Nhắc người nhận đánh dấu thư của `noreply@notify.cloudflare.com` là "không phải thư rác" (AR-06). Người được cấp mở `/admin`, nhận mã, vào được trang đầu, thấy đúng lời chào.

   Giao diện quản trị đổi thì chụp lại ảnh của hướng dẫn bằng `npm run docs:screenshots` (xoá D1 local, xem CLAUDE.md), rồi tạo lại bản gửi.
5. Ngoài website (khách tự làm, UF-09): thêm Reader vào lựa chọn của Google Form chung, label Gmail.

### 4.2. Người dùng báo không vào được

| Triệu chứng | Nguyên nhân thường gặp | Làm gì |
|---|---|---|
| Không nhận được mã | Thư vào thư rác; hoặc email không có trong chính sách Access (Access không gửi thư nhưng vẫn báo đã gửi) | Nhờ người dùng xem thư rác; kiểm email trong policy (mục 4.1 bước 2) |
| Báo mã đã dùng ("already been used") | Mã chỉ dùng một lần; công cụ quét thư có thể đã mở link trước | Bấm "Request new code" lấy mã mới |
| Trang "Tài khoản chưa được cấp quyền" (403), có ghi email | Không có dòng `admin_users` cho email đó, hoặc dòng đã tắt | So email trên trang với bảng (lệnh dưới); thêm (mục 4.1 bước 3) hoặc bật lại (mục 4.4) |
| Không có thẻ "Hồ sơ của tôi"; trang đầu báo tài khoản chưa gắn với hồ sơ Reader nào | `reader_id` rỗng | `npm run admin-user -- link --email … --reader <id> --remote` |

Xem người dùng hiện có:

```bash
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "SELECT email, display_name, role, reader_id, is_active FROM admin_users ORDER BY id"
```

### 4.3. Thu quyền khi Reader nghỉ

Làm đủ ba bước, thứ tự nào cũng được:

1. **Ẩn hồ sơ trên website:** chủ dự án mở hồ sơ của Reader trên trang quản trị, tắt công tắc "Hiện trên website", xác nhận "Ẩn hồ sơ", bấm "Lưu" (`readers.is_active = 0`). Thẻ biến khỏi trang Về chúng tôi và các trang gói; nội dung vẫn giữ. Chỉ xoá hẳn hồ sơ khi chắc không quay lại (hồ sơ phải đang ẩn mới xoá được).
2. **Tắt `admin_users`:**

   ```bash
   npm run admin-user -- deactivate --email ten@gmail.com --remote
   ```

   Có hiệu lực ở request kế tiếp, kể cả khi phiên Access của người đó còn hạn: Worker kiểm `is_active` ở mọi request và trả trang 403.
3. **Gỡ email khỏi chính sách Access** (mục 4.1 bước 2, xoá thay vì thêm). Muốn chấm dứt luôn phiên Access còn hạn (tới khoảng 30 ngày, GĐ): Zero Trust → Users → chọn người dùng → Revoke session. GĐ: kiểm tên menu ở T7.1a; bước 2 đã đủ chặn trang quản trị.

Ngoài website (khách tự làm, TR-02): gỡ Reader khỏi Google Form chung, label Gmail, quyền vào hộp thư chung. Người mới dùng lại hồ sơ cũ: chạy `link --email <email cũ> --unlink --remote` trước, vì mỗi hồ sơ chỉ gắn với một người dùng.

### 4.4. Bật lại quyền, đổi vai trò

`add` với email đã có sẽ lỗi (email không trùng), và script không có lệnh bật lại hay đổi vai trò. Dùng SQL (thay email):

```bash
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "UPDATE admin_users SET is_active = 1 WHERE email = 'ten@gmail.com' COLLATE NOCASE"
npx wrangler d1 execute DB -c wrangler.jsonc --remote --command "UPDATE admin_users SET role = 'owner' WHERE email = 'ten@gmail.com' COLLATE NOCASE"
```

Kèm thêm lại email vào Access nếu đã gỡ.

## 5. Đổi link Google Form (EX-20)

Mọi nút "Đặt lịch" trên thẻ Reader và trang gói dùng một link, `site_settings.booking_form_url` (Q-M22, VAL-23). Đổi link **không cần deploy** và không cần người bảo trì: chủ dự án tự sửa trên trang quản trị theo [admin-guide.md](admin-guide.md) mục 11.

1. Tài khoản vai trò `owner` mở Menu → Cài đặt chung (`/admin/settings`). Tài khoản `reader` mở trang này thì gặp trang "Chỉ chủ dự án mở được trang này" (F-AD10).
2. Dán link mới vào ô "Link Google Form đăng ký" (bắt buộc, phải bắt đầu bằng `https://`), bấm "Lưu". Như mọi lần lưu, cache HTML công khai được xoá.
3. Bấm "Mở thử link form", rồi bấm thử một nút "Đặt lịch" trên website.
4. Chỉ đóng form cũ sau khi đã đổi link: form đã đóng mà link chưa đổi thì mọi nút Đặt lịch dẫn tới form đóng (EX-20).
5. Đổi Reader, gói hay chủ đề trên website thì sửa cả lựa chọn trong Google Form (khách tự làm, TR-02).

Chủ dự án không vào được: người bảo trì sửa thay trên trang quản trị nếu tài khoản của mình có vai trò `owner` (cấp tạm theo mục 4.4 nếu cần). Không sửa link bằng SQL trừ khi trang quản trị hỏng. Khi đó:

1. Cập nhật `site_settings` bằng SQL (một dòng, `id = 1`).
2. Sửa SQL không xoá cache HTML. Cách xoá cache duy nhất là lưu một thay đổi trên trang quản trị (mục 3.5), mà trang quản trị đang hỏng. Vì vậy, cho tới khi trang quản trị chạy lại, website có thể vẫn hiện link cũ tới 24 giờ.
3. Trang quản trị chạy lại thì xoá cache ngay: sửa rồi sửa lại một mục như mục 3.5.
4. Báo chủ dự án về khoảng thời gian link cũ có thể còn hiện, và đừng đóng form cũ trong khoảng đó.

## 6. Theo dõi dashboard và hạn mức gói Free

Website và trang quản trị chạy hoàn toàn trên gói Free (CON-05). Người bảo trì xem dashboard **mỗi tuần một lần** (cùng lúc kiểm bản sao lưu tuần, mục 3.1), và sau mỗi đợt Reader nhập nhiều nội dung hay đợt quảng bá trên fanpage. GĐ: đường dẫn trong dashboard theo tài liệu hiện hành, kiểm lại ở T7.1a.

| Xem ở đâu | Chỉ số | Hạn mức gói Free (system-architecture.md mục 3, kiểm 30/11/2026) | Ghi chú |
|---|---|---|---|
| Workers & Pages → `tmt-web` → Metrics | Số request/ngày | 100.000 request/ngày, kể cả request phục vụ từ Workers Cache | Khoảng 1.000 lượt xem/ngày dùng khoảng 2.000 request (system-architecture.md mục 9.3). Static asset và media R2 không tính |
| Như trên | Lỗi (status 5xx, exception) | — | Có lỗi thì xem log ở Observability, lọc `level` = `error`; mỗi dòng có `request_id`, trùng mã người dùng thấy và gửi qua nút "Sao chép mã" trên trang lỗi 500 |
| Như trên, hoặc Observability | CPU time mỗi request (trung vị, p99) | 10 ms CPU mỗi request | Vượt thì người xem gặp lỗi 1102 (AR-02). Trang nặng nhất là Trang chủ (test-report.md mục 3.2) |
| Storage & Databases → D1 → `tmt-content` → Metrics | Dòng đọc, dòng ghi mỗi ngày; dung lượng | 5 triệu dòng đọc/ngày; 100.000 dòng ghi/ngày; 500 MB mỗi database | Sau T7.4, cache HTML giữ số dòng đọc thấp |
| R2 → Overview | Dung lượng `tmt-media` cộng `tmt-backups`; số thao tác | 10 GB; 1 triệu thao tác ghi, 10 triệu thao tác đọc mỗi tháng | Dọn file không dùng ở Thư viện ảnh và audio |
| Zero Trust → Users | Số người dùng Access | 50 người | Hiện khoảng 4–5 người |

GĐ (chưa kiểm trên tài khoản thật): vượt hạn mức ngày của gói Free thì request tới Worker hoặc truy vấn D1 lỗi cho tới khi hạn mức đặt lại (00:00 UTC, tức 07:00 giờ Việt Nam); Cloudflare có gửi email báo gần hạn mức hay không. Kiểm ở trang giới hạn của Workers và D1 khi làm T7.1a rồi sửa đoạn này.

**Khi gần hạn mức** (đề xuất: một chỉ số vượt 50% hạn mức nhiều ngày liền, hoặc chạm 80% một lần):

1. Tìm nguyên nhân trước: bot hoặc lượt truy cập bất thường (Observability, lọc theo đường dẫn), cache HTML không hoạt động (sau T7.4), truy vấn lỗi lặp lại, file media lớn.
2. **Không tự nâng gói.** Trình khách các phương án có phí kèm chi phí và lý do (CON-05), vd. Workers Paid (khoảng $5/tháng lúc viết kiến trúc; hạn mức Workers và D1 lớn hơn), trả thêm theo dung lượng R2, hoặc giảm tải (tối ưu trang, dọn media). Kiểm giá hiện hành trên trang giá của Cloudflare lúc trình.
3. Khách duyệt phương án nào thì ghi vào `docs/` (requirements-analysis.md, system-architecture.md mục 3) trước khi làm.

## 7. Chuyển tên miền (chưa làm, chờ Q-M23)

Viết ở T7.4, sau khi khách chốt tài khoản Cloudflare và tên miền đã trỏ nameserver về Cloudflare (Q-M23): gắn tên miền cho Worker và tên miền con `media.` cho bucket, đổi `MEDIA_BASE_URL` và `ACCESS_AUD`, thu hẹp Access về `/admin*` và `/api/admin/*`, tắt `workers.dev`, bật Workers Cache (system-architecture.md mục 8). Sau khi chuyển: đổi variable `PRODUCTION_URL` (mục 2.2) và báo địa chỉ trang quản trị mới cho người sửa nội dung ([admin-guide.md](admin-guide.md) mục 1).
