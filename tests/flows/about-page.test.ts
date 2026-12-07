// Trang Về chúng tôi (PG-02, T5.2) trên Worker đã build, đọc D1 thật: trạng thái lúc ra mắt
// (dữ liệu khởi tạo chưa có Reader đang hiện) và test bắt buộc 1 phần thẻ Reader (CLAUDE.md).
// Mỗi test bắt đầu từ cùng trạng thái D1 (`snapshotDb`), không phụ thuộc thứ tự chạy.
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addActiveReader, setBookingFormUrl, setSettings, snapshotDb } from '../workers/fixtures';

async function getAbout(): Promise<{ status: number; html: string }> {
  const res = await exports.default.fetch('https://example.com/ve-chung-toi');
  return { status: res.status, html: await res.text() };
}

/** `href` của mọi link có chữ "Đặt lịch" (BookingButton). */
function bookingHrefs(html: string): string[] {
  return [...html.matchAll(/<a\b([^>]*)>\s*Đặt lịch\b/g)].map(
    (m) => /\shref="([^"]*)"/.exec(m[1] ?? '')?.[1] ?? '',
  );
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

describe('GET /ve-chung-toi', () => {
  it('dữ liệu khởi tạo: 200, title, danh sách #reader trống, Messenger NULL → link /dich-vu', async () => {
    const { status, html } = await getAbout();
    expect(status).toBe(200);
    expect(html).toContain('<title>Về chúng tôi | The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toContain('id="reader"');
    expect(html).toContain('Các Reader đang chuẩn bị hồ sơ.');
    expect(html).toContain('Trong lúc chờ, bạn có thể xem trước các gói dịch vụ.');
    expect(html).toMatch(/<a class="link link--standalone[^"]*" href="\/dich-vu"/);
    expect(bookingHrefs(html)).toEqual([]);
    // Sứ mệnh, triết lý khởi tạo là NULL: không có dải lilac.
    expect(html).not.toContain('Mục đích phục vụ');
  });

  it('0 Reader, có Messenger → khối trống có nút Messenger', async () => {
    await setSettings({ messengerUrl: 'https://m.me/themasterstarot' });
    const { html } = await getAbout();
    expect(html).toContain('data-msg="on"');
    expect(html).toContain('Trong lúc chờ, bạn có thể nhắn cho chúng mình để được tư vấn.');
    expect(bookingHrefs(html)).toEqual([]);
  });

  it('3 Reader: mọi nút Đặt lịch mở booking_form_url; đổi giá trị thì href đổi theo', async () => {
    await addActiveReader({ id: 'flow-a', sortOrder: 1, connectionAudio: 'distinct' });
    await addActiveReader({ id: 'flow-b', sortOrder: 2, connectionAudio: 'same' });
    await addActiveReader({ id: 'flow-c', sortOrder: 3 });
    await setBookingFormUrl('https://forms.gle/flow-one');

    const first = await getAbout();
    expect(first.html).toContain('id="reader-flow-a"');
    expect(first.html).toContain('id="reader-flow-b"');
    expect(first.html).toContain('id="reader-flow-c"');
    expect(first.html).not.toContain('Các Reader đang chuẩn bị hồ sơ.');
    expect(bookingHrefs(first.html)).toEqual(Array(3).fill('https://forms.gle/flow-one'));

    await setBookingFormUrl('https://docs.google.com/forms/d/e/flow-two/viewform');
    const second = await getAbout();
    expect(bookingHrefs(second.html)).toEqual(
      Array(3).fill('https://docs.google.com/forms/d/e/flow-two/viewform'),
    );
    // Ba trường hợp audio kết nối (Q-A14): flow-a hai trình phát, flow-b nhãn gộp, flow-c một.
    // Reader khởi tạo (meo, lan-uyen, jane) đang tắt nên không hiện.
    expect(second.html.match(/<audio\b/g)).toHaveLength(4);
    expect(second.html).toContain('data-kind="both"');
    expect(second.html).toContain('class="rule-note"');
  });

  it('không có chuỗi "Minh Thư", "Hiền Minh"', async () => {
    const { html } = await getAbout();
    expect(html).not.toContain('Minh Thư');
    expect(html).not.toContain('Hiền Minh');
  });
});
