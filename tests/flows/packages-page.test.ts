// Danh mục gói và trang gói (PG-03, PG-04, T5.3) trên Worker đã build, đọc D1 thật: trạng thái
// lúc ra mắt (gói khởi tạo đều đang tắt), test bắt buộc 1 phần trang gói và ranh giới không xem
// tình cảm luôn hiện (F-G11). Mỗi test bắt đầu từ cùng trạng thái D1 (`snapshotDb`).
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addActivePackage,
  addActiveReader,
  setBookingFormUrl,
  setContent,
  setSettings,
  snapshotDb,
} from '../workers/fixtures';

const DEFAULT_BOUNDARY =
  'Chúng mình xem về quan hệ gia đình, bạn bè, đồng nghiệp. Không xem về người yêu và hẹn hò.';
const SEED_BOUNDARY =
  'Không xem về tình cảm. Chúng mình xem về các mối quan hệ gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò.';

async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await exports.default.fetch(`https://example.com${path}`);
  return { status: res.status, html: await res.text() };
}

/** `href` của mọi link có chữ "Đặt lịch" (BookingButton). */
function bookingHrefs(html: string): string[] {
  return [...html.matchAll(/<a\b([^>]*)>\s*Đặt lịch\b/g)].map(
    (m) => /\shref="([^"]*)"/.exec(m[1] ?? '')?.[1] ?? '',
  );
}

/** Ba Reader đang hiện và một gói đang bật mà cả ba nhận. */
async function addPackageWithReaders(): Promise<void> {
  await addActiveReader({ id: 'flow-a', sortOrder: 1, connectionAudio: 'distinct' });
  await addActiveReader({ id: 'flow-b', sortOrder: 2, connectionAudio: 'same' });
  await addActiveReader({ id: 'flow-c', sortOrder: 3 });
  await addActivePackage({ id: 'flow-goi', readerIds: ['flow-a', 'flow-b', 'flow-c'] });
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('GET /dich-vu', () => {
  it('dữ liệu khởi tạo: 200, title, chủ đề, ranh giới, khối trống, Messenger NULL → "Xem cách đăng ký"', async () => {
    const { status, html } = await get('/dich-vu');
    expect(status).toBe(200);
    expect(html).toContain('<title>Gói dịch vụ | The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(
      /<a [^>]*aria-current="page"[^>]*href="\/dich-vu"|href="\/dich-vu"[^>]*aria-current="page"/,
    );
    const topics = [...html.matchAll(/<li\b[^>]*>([^<]*)<\/li>/g)].map((m) => m[1]!.trim());
    expect(topics).toEqual(
      expect.arrayContaining([
        'Phát triển bản thân',
        'Công việc',
        'Kinh doanh',
        'Gia đình',
        'Các mối quan hệ',
        'Tài chính',
      ]),
    );
    expect(html).toContain('role="note"');
    expect(html).toContain(SEED_BOUNDARY);
    expect(html).toContain('Các gói đang được cập nhật.');
    expect(html).toContain('Trong lúc chờ, bạn có thể đọc trước các bước đăng ký.');
    expect(html).toMatch(
      /<a class="link link--standalone[^"]*" href="\/quy-trinh"[^>]*>\s*Xem cách đăng ký/,
    );
    // Khối cuối: ReaderListLink và kết quả, quy định cùng khoá với /quy-trinh.
    expect(html).toMatch(/href="\/ve-chung-toi#reader"[^>]*>\s*Chọn Reader và đặt lịch/);
    expect(html).toContain('3–5 ngày kể từ ngày bạn hoàn thành thanh toán');
    expect(html).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
    expect(bookingHrefs(html)).toEqual([]);
  });

  it('scope_disclaimer NULL: vẫn hiện câu ranh giới mặc định (F-G11)', async () => {
    await setContent('scope_disclaimer', null);
    const { html } = await get('/dich-vu');
    expect(html).toContain('Không xem về tình cảm.');
    expect(html).toContain(DEFAULT_BOUNDARY);
  });

  it('có gói đang bật: dòng gói dẫn tới trang gói, chip Reader; nhóm một gói ẩn tên nhóm', async () => {
    await setSettings({ messengerUrl: 'https://m.me/themasterstarot' });
    await addPackageWithReaders();
    const { html } = await get('/dich-vu');
    expect(html).not.toContain('Các gói đang được cập nhật.');
    expect(html).toMatch(/<a class="pkg-link"[^>]*href="\/dich-vu\/flow-goi"/);
    expect(html).toContain('href="/ve-chung-toi#reader-flow-a"');
    expect(html).toContain('Tối đa 3 câu hỏi');
    expect(html).toMatch(/class="pkg-group-title sr-only"/);
    // Danh mục không mở form (Q-M22): chỉ trang gói và thẻ Reader có nút Đặt lịch.
    expect(bookingHrefs(html)).toEqual([]);
  });
});

describe('GET /dich-vu/{id}', () => {
  it('3 Reader: mọi nút Đặt lịch mở booking_form_url; đổi giá trị thì href đổi theo', async () => {
    await addPackageWithReaders();
    await setBookingFormUrl('https://forms.gle/flow-one');

    const first = await get('/dich-vu/flow-goi');
    expect(first.status).toBe(200);
    expect(first.html).toContain('<title>Gói flow-goi | The Masters Tarot</title>');
    expect(first.html).toContain('<meta name="description" content="Tóm tắt của flow-goi"');
    expect(first.html).toMatch(
      /aria-current="true"[^>]*href="\/dich-vu"|href="\/dich-vu"[^>]*aria-current="true"/,
    );
    expect(first.html).toContain('id="goi-reader-flow-a"');
    expect(first.html).toContain('id="goi-reader-flow-c"');
    expect(bookingHrefs(first.html)).toEqual(Array(3).fill('https://forms.gle/flow-one'));

    await setBookingFormUrl('https://docs.google.com/forms/d/e/flow-two/viewform');
    const second = await get('/dich-vu/flow-goi');
    expect(bookingHrefs(second.html)).toEqual(
      Array(3).fill('https://docs.google.com/forms/d/e/flow-two/viewform'),
    );
    // Ba trường hợp audio (Q-A14): flow-a hai trình phát, flow-b nhãn gộp, flow-c một.
    expect(second.html.match(/<audio\b/g)).toHaveLength(4);
    expect(second.html).toContain('data-kind="both"');
    // PackageNext: câu kết nối năng lượng từ site_content.
    expect(second.html).toContain('Sau khi chọn được Reader, bạn hãy kết nối năng lượng');
    expect(second.html).toContain('href="/huong-dan-trai-bai"');
  });

  it('scope_disclaimer NULL: trang gói vẫn hiện câu ranh giới mặc định (F-G11)', async () => {
    await addPackageWithReaders();
    await setContent('scope_disclaimer', null);
    const { html } = await get('/dich-vu/flow-goi');
    expect(html).toContain('Không xem về tình cảm.');
    expect(html).toContain(DEFAULT_BOUNDARY);
  });

  it('gói không có Reader (EX-10), giá NULL (EX-11), Messenger NULL', async () => {
    await addActivePackage({ id: 'flow-soon', priceVnd: null });
    const { status, html } = await get('/dich-vu/flow-soon');
    expect(status).toBe(200);
    expect(html).toContain('Gói này sắp ra mắt.');
    expect(html).toContain('Sắp ra mắt');
    expect(html).toMatch(/href="\/dich-vu"[^>]*>\s*Xem các gói đang nhận/);
    expect(html).toContain('price-tag--plain');
    expect(bookingHrefs(html)).toEqual([]);
    expect(html).not.toContain('class="pkg-next');
  });

  it('gói không có hoặc đang tắt → 404', async () => {
    expect((await get('/dich-vu/khong-co')).status).toBe(404);
    // Gói khởi tạo đang tắt.
    expect((await get('/dich-vu/tarot-basic')).status).toBe(404);
  });
});
