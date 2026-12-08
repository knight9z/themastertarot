// Trang chủ, Quy trình, Hướng dẫn trải bài (PG-01, PG-05, PG-06, T5.4) trên Worker đã build, đọc
// D1 thật. Test bắt buộc 2: nút ở Trang chủ và `/quy-trinh` dẫn tới danh sách Reader, HTML không
// chứa link Google Form. Mỗi test bắt đầu từ cùng trạng thái D1 (`snapshotDb`).
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { SiteContentKey } from '../../src/shared/enums';
import {
  addActivePackage,
  addActiveReader,
  setBookingFormUrl,
  setContent,
  setGuide,
  setSettings,
  snapshotDb,
} from '../workers/fixtures';

const FORM = 'https://forms.gle/t54-khong-duoc-hien';
const CTA = 'Chọn Reader và đặt lịch';
const STEP_1 = 'Chọn gói trải nghiệm, reader và điền form đăng ký.';
const PROCESS_KEYS: SiteContentKey[] = [
  'process_steps',
  'reader_choice_guidance',
  'result_delivery',
  'energy_connection',
  'payment_summary',
];

async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await exports.default.fetch(`https://example.com${path}`);
  return { status: res.status, html: await res.text() };
}

/** Thẻ mở `<a ...>` của mọi link có chữ `label` (chữ đứng đầu nội dung link). */
function linksLabelled(html: string, label: string): string[] {
  return [...html.matchAll(new RegExp(`<a\\b([^>]*)>\\s*${label}`, 'g'))].map((m) => m[1] ?? '');
}

/** Test bắt buộc 2 trên HTML thật của Worker. */
function expectReaderListOnly(html: string): void {
  const ctas = linksLabelled(html, CTA);
  expect(ctas.length).toBeGreaterThanOrEqual(2);
  for (const attrs of ctas) {
    expect(attrs).toContain('href="/ve-chung-toi#reader"');
    expect(attrs).not.toContain('target=');
  }
  expect(linksLabelled(html, 'Đặt lịch')).toEqual([]);
  expect(html).not.toContain(FORM);
  expect(html).not.toContain('forms.gle');
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await setBookingFormUrl(FORM);
});

describe('GET /', () => {
  it('dữ liệu khởi tạo: 200, title, tagline ba dòng, nút tới danh sách Reader, không có link form', async () => {
    const { status, html } = await get('/');
    expect(status).toBe(200);
    expect(html).toContain('<title>The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(
      /<h1[^>]*class="tagline[^"]*"[^>]*>\s*<span[^>]*>Bạn đang ở đúng nơi,<\/span>/,
    );
    expect(html).not.toMatch(/<h1[^>]*>\s*<p>/);
    expectReaderListOnly(html);
    expect(html).toContain('data-blessing');
    // Khởi tạo: chưa Reader, chưa gói nào bật → hai khối trống; hướng dẫn chỉ có Tarot.
    expect(html).toContain('Các Reader đang chuẩn bị hồ sơ.');
    expect(html).toContain('Các gói đang được cập nhật.');
    expect(html).not.toContain('Nguyên tắc trải bài');
    expect(html).toContain('Không xem về tình cảm.');
    expect(html).toContain(STEP_1);
    expect(html).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
    expect(html).not.toContain('Bản đồ sao</span>');
    expect(html).not.toContain('Đang cập nhật');
  });

  it('có Reader và gói: tóm tắt Reader dẫn tới hồ sơ, dòng gói dẫn tới trang gói, vẫn không có link form', async () => {
    await setSettings({ messengerUrl: 'https://m.me/themasterstarot' });
    await addActiveReader({ id: 'flow-a', sortOrder: 1 });
    await addActiveReader({ id: 'flow-b', sortOrder: 2 });
    await addActivePackage({ id: 'flow-goi', readerIds: ['flow-a', 'flow-b'] });
    const { html } = await get('/');
    expect(html).toMatch(/class="spread" data-count="2"/);
    expect(
      linksLabelled(html, 'Xem hồ sơ và đặt lịch').map((a) => /href="([^"]*)"/.exec(a)?.[1]),
    ).toEqual(['/ve-chung-toi#reader-flow-a', '/ve-chung-toi#reader-flow-b']);
    expect(html).toMatch(/<a class="pkg-link"[^>]*href="\/dich-vu\/flow-goi"/);
    expectReaderListOnly(html);
  });
});

describe('GET /quy-trinh', () => {
  it('dữ liệu khởi tạo: bước 1 đúng câu BR-17 một lần, quy định huỷ và hoàn tiền, thứ tự khối', async () => {
    const { status, html } = await get('/quy-trinh');
    expect(status).toBe(200);
    expect(html).toContain('<title>Cách đăng ký | The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html.split(STEP_1)).toHaveLength(2);
    expect(html.split('Bước 1:')).toHaveLength(2);
    expect(html).toContain('Đăng ký sẽ bị huỷ nếu sau 3 ngày chưa thanh toán.');
    expect(html).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
    const at = (id: string) => html.indexOf(`id="${id}"`);
    const order = ['cac-buoc', 'ket-noi', 'thanh-toan', 'nhan-ket-qua', 'bat-dau'].map(at);
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expectReaderListOnly(html);
    // Messenger NULL trong dữ liệu khởi tạo: không có AskMessenger.
    expect(html).not.toContain('class="ask');
  });

  it('mọi khoá nội dung NULL → chỉ còn PageIntro và StartBlock, nút vẫn dẫn tới danh sách Reader', async () => {
    for (const key of PROCESS_KEYS) await setContent(key, null);
    const { status, html } = await get('/quy-trinh');
    expect(status).toBe(200);
    for (const id of ['cac-buoc', 'ket-noi', 'thanh-toan', 'nhan-ket-qua']) {
      expect(html).not.toContain(`id="${id}"`);
    }
    expect(html).toContain('id="bat-dau"');
    expect(linksLabelled(html, CTA)).toHaveLength(1);
    expect(linksLabelled(html, CTA)[0]).toContain('href="/ve-chung-toi#reader"');
    expect(html).not.toContain(FORM);
  });

  it('có Messenger: nút hỏi qua Messenger ở mục thanh toán', async () => {
    await setSettings({ messengerUrl: 'https://m.me/themasterstarot' });
    const { html } = await get('/quy-trinh');
    expect(html).toMatch(/class="ask[^"]*"[\s\S]*?href="https:\/\/m\.me\/themasterstarot"/);
  });
});

describe('GET /huong-dan-trai-bai', () => {
  it('dữ liệu khởi tạo: chỉ mục Tarot, số lá 4/5/7, 0–77, quy tắc không trùng số một lần', async () => {
    const { status, html } = await get('/huong-dan-trai-bai');
    expect(status).toBe(200);
    expect(html).toContain('<title>Hướng dẫn trải bài | The Masters Tarot</title>');
    expect(html).toMatch(/<details[^>]*id="tarot"/);
    expect(html).not.toContain('id="ban-do-sao"');
    expect(html).not.toContain('id="kinh-dich"');
    expect(html).not.toContain('class="page-intro-links');
    expect([...html.matchAll(/class="count-n"[^>]*>\s*(\d+) số/g)].map((m) => m[1])).toEqual([
      '4',
      '5',
      '7',
    ]);
    expect(html).toContain('0–77');
    // Chữ của admin giữ nguyên (D-07); RuleNote của TopicCountList không lặp lại quy tắc.
    expect(html).toContain('Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.');
    expect(html).not.toContain('Không chọn trùng số trong cùng một chủ đề.');
    expect(html.match(/trùng/g)).toHaveLength(1);
    expect(html).not.toContain('Đang cập nhật');
  });

  it('ba hướng dẫn có nội dung: ba <details> tarot, ban-do-sao, kinh-dich và link nhảy', async () => {
    await setGuide('astrology', { optionReaderDraws: 'Gửi ngày giờ sinh cho Reader.' });
    await setGuide('i_ching', { optionReaderDraws: 'Mèo gieo quẻ cho bạn.' });
    const { html } = await get('/huong-dan-trai-bai');
    const ids = [...html.matchAll(/<details[^>]*id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(['tarot', 'ban-do-sao', 'kinh-dich']);
    expect(html).toContain('href="#ban-do-sao"');
    expect(html).toContain('Hướng dẫn do Mèo viết.');
  });
});
