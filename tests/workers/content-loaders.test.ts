// Loader Trang chủ, Quy trình, Hướng dẫn trải bài (T4.4): nội dung chung theo quy ước D-07 trên
// dữ liệu khởi tạo thật (F17), hướng dẫn chưa viết bị ẩn, một khoá cho kết quả và quy định
// (Q-M08), mỗi loader một batch.
import { env } from 'cloudflare:workers';
import { eq, notInArray } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  drawGuideInfographics,
  drawGuides,
  media,
  packages,
  readers,
  siteContent,
  toolPhotos,
} from '../../src/server/db/schema';
import type { GuideMethod } from '../../src/shared/enums';
import { loadGuidesPage } from '../../src/server/pages/guides';
import { loadBasicPage } from '../../src/server/pages/basic';
import { loadHomePage } from '../../src/server/pages/home';
import { loadPackagesIndex } from '../../src/server/pages/packages';
import { loadProcessPage } from '../../src/server/pages/process';
import {
  addActivePackage,
  addActiveReader,
  addMedia,
  countingDb,
  db,
  setContent,
  setGuide,
  setSettings,
  testCfg,
} from './fixtures';

const SEED_READERS = ['meo', 'lan-uyen', 'jane'];
const SEED_PACKAGES = [
  'tarot-basic',
  'ban-do-sao-co-ban',
  'tarot-chuyen-sau',
  'goi-ten-vong-lap-tam-thuc',
  'giai-ma-su-menh-linh-hon',
];
const STEP_1 = 'Chọn gói trải nghiệm, reader và điền form đăng ký.';

let seedContent: (typeof siteContent.$inferSelect)[] = [];
let seedGuides: (typeof drawGuides.$inferSelect)[] = [];

beforeAll(async () => {
  seedContent = await db().select().from(siteContent);
  seedGuides = await db().select().from(drawGuides);
});

beforeEach(async () => {
  // Storage D1 giữ nguyên giữa các test trong file: xoá dữ liệu test tạo, trả seed về như cũ.
  await db().delete(packages).where(notInArray(packages.id, SEED_PACKAGES));
  await db().delete(readers).where(notInArray(readers.id, SEED_READERS));
  await db().delete(toolPhotos);
  await db().delete(drawGuideInfographics);
  await db().delete(media);
  await env.DB.prepare("delete from topics where id = 'love'").run();
  for (const row of seedContent) {
    await db().update(siteContent).set({ value: row.value }).where(eq(siteContent.key, row.key));
  }
  for (const { method, ...rest } of seedGuides) {
    await db().update(drawGuides).set(rest).where(eq(drawGuides.method, method));
  }
  await setSettings({
    bookingFormUrl: 'https://forms.gle/placeholder',
    messengerUrl: null,
    contactEmail: null,
  });
});

async function addInfographic(method: GuideMethod, sortOrder: number): Promise<string> {
  const mediaId = await addMedia('image');
  await db().insert(drawGuideInfographics).values({ method, mediaId, sortOrder });
  return mediaId;
}

describe('loadHomePage', () => {
  it('tagline nguyên văn, ba dòng; nguyên tắc trải bài và sứ mệnh NULL thì null', async () => {
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.taglineLines).toEqual([
      'Bạn đang ở đúng nơi,',
      'làm đúng việc bạn cần làm,',
      'và gặp đúng người mà bạn cần gặp.',
    ]);
    expect(v.readingPrinciplesHtml).toBeNull();
    expect(v.missionHtml).toBeNull();
  });

  it('tagline là chữ thường (ô nhập không phải Markdown): bỏ dòng trống, không dựng khối', async () => {
    await setContent('tagline', '  # Một **đậm**\n\n- Hai  \n');
    expect((await loadHomePage(db(), testCfg, 'vi')).taglineLines).toEqual([
      '# Một **đậm**',
      '- Hai',
    ]);
    await setContent('tagline', ' \n ');
    expect((await loadHomePage(db(), testCfg, 'vi')).taglineLines).toBeNull();
  });

  it('có nguyên tắc trải bài và sứ mệnh thì là HTML', async () => {
    await setContent('reading_principles', 'Tôn trọng **tự do** của bạn');
    await setContent('mission', 'Sứ mệnh');
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.readingPrinciplesHtml).toBe('<p>Tôn trọng <strong>tự do</strong> của bạn</p>\n');
    expect(v.missionHtml).toBe('<p>Sứ mệnh</p>\n');
  });

  it('5 bước đăng ký tách từ dữ liệu khởi tạo, bước 1 theo câu khách sửa (BR-17)', async () => {
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.processSteps?.stepsHtml).toHaveLength(5);
    expect(v.processSteps?.stepsHtml[0]).toBe(STEP_1);
    expect(v.processSteps?.afterHtml).toContain('Bạn có thể nghe lại bất cứ lúc nào');
    expect(v.processStepsHtml).toContain(STEP_1);
  });

  it('đọc reader_choice_guidance, energy_connection, result_delivery, payment_summary', async () => {
    let v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.readerChoiceGuidanceHtml).toContain('<em>Bí quyết là');
    expect(v.energyConnectionHtml).toContain('kết nối năng lượng với Reader');
    expect(v.resultDeliveryHtml).toContain('3–5 ngày kể từ ngày bạn hoàn thành thanh toán');
    expect(v.paymentSummaryHtml).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
    expect(v.scopeDisclaimerHtml).toContain('Không xem về tình cảm.');
    for (const key of [
      'reader_choice_guidance',
      'energy_connection',
      'result_delivery',
      'payment_summary',
      'scope_disclaimer',
      'process_steps',
    ] as const) {
      await setContent(key, null);
    }
    v = await loadHomePage(db(), testCfg, 'vi');
    expect(v).toMatchObject({
      readerChoiceGuidanceHtml: null,
      energyConnectionHtml: null,
      resultDeliveryHtml: null,
      paymentSummaryHtml: null,
      scopeDisclaimerHtml: null,
      processStepsHtml: null,
      processSteps: null,
    });
  });

  it('chỉ Reader đang bật, theo sort_order; chủ đề không có tình cảm', async () => {
    await addActiveReader({ id: 'r-b', sortOrder: 2 });
    await addActiveReader({ id: 'r-a', sortOrder: 1 });
    await addActiveReader({ id: 'r-off', sortOrder: 0 });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'r-off'));
    await env.DB.prepare(
      "insert into topics (id, name, sort_order) values ('love', json_object('vi', 'Tình yêu'), 0)",
    ).run();
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.readers.map((r) => r.id)).toEqual(['r-a', 'r-b']);
    expect(v.readers[0]).toMatchObject({ lineageName: 'Trung Hoa', tools: ['Tarot Kinh Dịch'] });
    expect(v.topics).not.toContain('Tình yêu');
    expect(v.topics).toEqual([
      'Phát triển bản thân',
      'Công việc',
      'Kinh doanh',
      'Gia đình',
      'Các mối quan hệ',
      'Tài chính',
    ]);
  });

  it('nhóm và gói đang bật kèm Reader nhận gói, ảnh dựng từ MEDIA_BASE_URL', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', readerIds: ['r-a'] });
    const v = await loadHomePage(db(), { ...testCfg, mediaBaseUrl: 'https://cdn.test' }, 'vi');
    expect(v.categories.map((c) => [c.id, c.packages.map((p) => p.id)])).toEqual([
      ['cau-hoi-hien-tai-tuong-lai', ['p-a']],
    ]);
    const [chip] = v.categories[0].packages[0].readers;
    expect(chip.id).toBe('r-a');
    expect(chip.thumbnail.url).toMatch(/^https:\/\/cdn\.test\/images\/.+\.webp$/);
    expect(v.readers[0].thumbnail.url).toMatch(/^https:\/\/cdn\.test\/images\/.+\.webp$/);
  });

  it('tóm tắt hướng dẫn chỉ có Tarot vì hai hướng dẫn kia chưa viết', async () => {
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.guides.map((g) => g.method)).toEqual(['tarot']);
    expect(v.guides[0].topicCounts.map((c) => c.count)).toEqual([4, 5, 7]);
  });

  it('bản đồ sao có Cách 2 nhưng Cách 1 NULL thì vẫn bị ẩn', async () => {
    await setGuide('astrology', { optionSelfDraw: 'Gửi ngày giờ sinh', body: 'Mở đầu' });
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.guides.map((g) => g.method)).toEqual(['tarot']);
  });

  it('link lấy từ cài đặt chung', async () => {
    await setSettings({ messengerUrl: 'https://m.me/masterstarot' });
    const v = await loadHomePage(db(), testCfg, 'vi');
    expect(v.links).toEqual({
      bookingFormUrl: 'https://forms.gle/placeholder',
      fanpageUrl: null,
      messengerUrl: 'https://m.me/masterstarot',
      contactEmail: null,
    });
  });

  it('đọc bằng đúng một db.batch, không có câu lệnh nào chạy riêng', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', readerIds: ['r-a'] });
    await addInfographic('tarot', 1);
    const { db: counted, counts } = countingDb();
    const v = await loadHomePage(counted, testCfg, 'vi');
    expect(v.readers).toHaveLength(1);
    expect(v.categories[0].packages[0].readers).toHaveLength(1);
    expect(v.guides[0].infographics).toHaveLength(1);
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });
});

describe('loadProcessPage', () => {
  it('dữ liệu khởi tạo: 5 bước, bước 1 theo câu khách sửa, không bước nào còn "Bước N:"', async () => {
    const v = await loadProcessPage(db(), 'vi');
    const steps = v.processSteps?.stepsHtml ?? [];
    expect(steps).toEqual([
      STEP_1,
      'Chúng mình sẽ liên hệ với bạn qua email để trao đổi và xác nhận nội dung.',
      'Hoàn tất thanh toán theo hướng dẫn.',
      'Reader chuẩn bị nội dung và ghi âm phần luận giải riêng cho bạn.',
      'Nhận file ghi âm và tài liệu qua email.',
    ]);
    for (const step of steps) expect(step).not.toMatch(/^Bước/u);
    expect(v.processSteps?.afterHtml).toBe(
      '<p>Bạn có thể nghe lại bất cứ lúc nào và dành thời gian để thực hành những điều đã nhận ra.</p>\n',
    );
    expect(v.processStepsHtml).toContain(STEP_1);
  });

  it('đoạn chọn Reader bằng trực giác giữ in nghiêng', async () => {
    const v = await loadProcessPage(db(), 'vi');
    expect(v.readerChoiceGuidanceHtml).toContain('<em>Bí quyết là');
    expect(v.readerChoiceGuidanceHtml).toContain('Chọn Reader mà bạn được chạm');
  });

  it('process_steps là văn xuôi: processSteps null, processStepsHtml vẫn có', async () => {
    await setContent('process_steps', 'Chọn gói rồi điền form.');
    const v = await loadProcessPage(db(), 'vi');
    expect(v.processSteps).toBeNull();
    expect(v.processStepsHtml).toBe('<p>Chọn gói rồi điền form.</p>\n');
  });

  it('khoá NULL thì null', async () => {
    for (const key of [
      'process_steps',
      'reader_choice_guidance',
      'result_delivery',
      'energy_connection',
      'payment_summary',
    ] as const) {
      await setContent(key, null);
    }
    const v = await loadProcessPage(db(), 'vi');
    expect(v).toEqual({
      processStepsHtml: null,
      processSteps: null,
      readerChoiceGuidanceHtml: null,
      resultDeliveryHtml: null,
      energyConnectionHtml: null,
      paymentSummaryHtml: null,
      links: {
        bookingFormUrl: 'https://forms.gle/placeholder',
        fanpageUrl: null,
        messengerUrl: null,
        contactEmail: null,
      },
    });
  });

  it('bước chứa Markdown thành HTML nội dòng, không bọc <p>', async () => {
    await setContent('process_steps', '1. Chọn **gói**\n2. Điền <b>form</b>');
    const v = await loadProcessPage(db(), 'vi');
    expect(v.processSteps).toEqual({
      stepsHtml: ['Chọn <strong>gói</strong>', 'Điền &lt;b&gt;form&lt;/b&gt;'],
      afterHtml: null,
    });
  });

  it('đọc bằng đúng một db.batch, không có câu lệnh nào chạy riêng', async () => {
    const { db: counted, counts } = countingDb();
    await loadProcessPage(counted, 'vi');
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });
});

describe('result_delivery và payment_summary dùng một khoá (Q-M08)', () => {
  it('Trang chủ, Quy trình và /dich-vu đọc cùng nội dung', async () => {
    await setContent('result_delivery', 'Nhận kết quả sau **3–5 ngày**.');
    await setContent('payment_summary', 'Huỷ nếu sau 3 ngày chưa thanh toán.');
    const [home, process, index] = await Promise.all([
      loadHomePage(db(), testCfg, 'vi'),
      loadProcessPage(db(), 'vi'),
      loadPackagesIndex(db(), testCfg, 'vi'),
    ]);
    expect(home.resultDeliveryHtml).toBe('<p>Nhận kết quả sau <strong>3–5 ngày</strong>.</p>\n');
    expect(process.resultDeliveryHtml).toBe(home.resultDeliveryHtml);
    expect(index.resultDeliveryHtml).toBe(home.resultDeliveryHtml);
    expect(home.paymentSummaryHtml).toBe('<p>Huỷ nếu sau 3 ngày chưa thanh toán.</p>\n');
    expect(process.paymentSummaryHtml).toBe(home.paymentSummaryHtml);
    expect(index.paymentSummaryHtml).toBe(home.paymentSummaryHtml);
  });
});

describe('loadGuidesPage', () => {
  it('chỉ có Tarot vì hai hướng dẫn kia chưa viết', async () => {
    const v = await loadGuidesPage(db(), testCfg, 'vi');
    expect(v.guides.map((g) => [g.method, g.anchor])).toEqual([['tarot', 'tarot']]);
  });

  it('Tarot trên dữ liệu khởi tạo: dòng số lá tách thành topicCounts, phần còn lại là HTML', async () => {
    const [tarot] = (await loadGuidesPage(db(), testCfg, 'vi')).guides;
    expect(tarot).toMatchObject({
      title: 'Tarot',
      author: null,
      optionReaderDrawsHtml: '<p>Reader rút bài cho bạn.</p>\n',
      bodyHtml: null,
      infographics: [],
    });
    expect(tarot.topicCounts).toEqual([
      { topic: 'Công việc – tài chính', count: 4 },
      { topic: 'Mối quan hệ', count: 5 },
      { topic: 'Phát triển bản thân', count: 7 },
    ]);
    // Chữ trước danh sách số lá hiện trên TopicCountList, câu "Lưu ý" sau danh sách hiện dưới.
    expect(tarot.optionSelfDrawHtml).toContain('0–77');
    expect(tarot.optionSelfDrawHtml).not.toContain('không chọn hai con số trùng nhau');
    expect(tarot.optionSelfDrawAfterHtml).toBe(
      '<p>Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.</p>\n',
    );
    for (const html of [tarot.optionSelfDrawHtml, tarot.optionSelfDrawAfterHtml]) {
      expect(html).not.toContain('tương ứng với 4 lá');
      expect(html).not.toContain('<ol');
    }
  });

  it('có nội dung thì hiện theo thứ tự tarot, astrology, i_ching, anchor và người viết', async () => {
    await setGuide('i_ching', { optionReaderDraws: 'Mèo gieo quẻ cho bạn.' });
    await setGuide('astrology', { optionReaderDraws: 'Gửi ngày giờ sinh.', body: 'Mở **đầu**' });
    const v = await loadGuidesPage(db(), testCfg, 'vi');
    expect(v.guides.map((g) => [g.method, g.anchor, g.title, g.author])).toEqual([
      ['tarot', 'tarot', 'Tarot', null],
      ['astrology', 'ban-do-sao', 'Bản đồ sao', 'UP'],
      ['i_ching', 'kinh-dich', 'Kinh Dịch', 'Mèo'],
    ]);
    expect(v.guides[1]).toMatchObject({
      optionReaderDrawsHtml: '<p>Gửi ngày giờ sinh.</p>\n',
      optionSelfDrawHtml: null,
      bodyHtml: '<p>Mở <strong>đầu</strong></p>\n',
    });
  });

  it('chỉ Tarot tách dòng số lá; phương pháp khác giữ nguyên Cách 2', async () => {
    await setGuide('i_ching', {
      optionReaderDraws: 'Mèo gieo quẻ cho bạn.',
      optionSelfDraw: '- Quẻ chính: 6 số',
    });
    const iChing = (await loadGuidesPage(db(), testCfg, 'vi')).guides[1];
    expect(iChing.method).toBe('i_ching');
    expect(iChing.topicCounts).toEqual([]);
    expect(iChing.optionSelfDrawHtml).toContain('Quẻ chính: 6 số');
  });

  it('Tarot không có dòng số lá: topicCounts rỗng, Cách 2 giữ nguyên', async () => {
    await setGuide('tarot', { optionSelfDraw: 'Chọn số bất kỳ từ 0–77.' });
    const [tarot] = (await loadGuidesPage(db(), testCfg, 'vi')).guides;
    expect(tarot.topicCounts).toEqual([]);
    expect(tarot.optionSelfDrawHtml).toBe('<p>Chọn số bất kỳ từ 0–77.</p>\n');
    expect(tarot.optionSelfDrawAfterHtml).toBeNull();
  });

  it('Tarot chỉ có dòng số lá: Cách 2 HTML null', async () => {
    await setGuide('tarot', { optionSelfDraw: '- Công việc: 4 số' });
    const [tarot] = (await loadGuidesPage(db(), testCfg, 'vi')).guides;
    expect(tarot.topicCounts).toEqual([{ topic: 'Công việc', count: 4 }]);
    expect(tarot.optionSelfDrawHtml).toBeNull();
    expect(tarot.optionSelfDrawAfterHtml).toBeNull();
  });

  it('hướng dẫn có Cách 2 nhưng Cách 1 NULL vẫn bị ẩn', async () => {
    await setGuide('astrology', { optionSelfDraw: 'Gửi ngày giờ sinh' });
    const v = await loadGuidesPage(db(), testCfg, 'vi');
    expect(v.guides.map((g) => g.method)).toEqual(['tarot']);
  });

  it('infographic theo sort_order, đúng phương pháp, URL từ MEDIA_BASE_URL', async () => {
    await setGuide('i_ching', { optionReaderDraws: 'Mèo gieo quẻ cho bạn.' });
    const second = await addInfographic('tarot', 2);
    const first = await addInfographic('tarot', 1);
    const iChing = await addInfographic('i_ching', 1);
    await addInfographic('astrology', 1); // hướng dẫn bị ẩn: không đọc ảnh
    const v = await loadGuidesPage(db(), { ...testCfg, mediaBaseUrl: 'https://cdn.test/' }, 'vi');
    const url = (id: string) => `https://cdn.test/images/${id}.webp`;
    expect(v.guides.map((g) => [g.method, g.infographics])).toEqual([
      [
        'tarot',
        [
          { url: url(first), width: 800, height: 1200 },
          { url: url(second), width: 800, height: 1200 },
        ],
      ],
      ['i_ching', [{ url: url(iChing), width: 800, height: 1200 }]],
    ]);
  });

  it('đọc bằng đúng một db.batch, không có câu lệnh nào chạy riêng', async () => {
    await addInfographic('tarot', 1);
    const { db: counted, counts } = countingDb();
    const v = await loadGuidesPage(counted, testCfg, 'vi');
    expect(v.guides[0].infographics).toHaveLength(1);
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });
});

describe('loadBasicPage', () => {
  it('chỉ có link từ cài đặt chung', async () => {
    await setSettings({ contactEmail: 'lienhe@example.vn' });
    expect(await loadBasicPage(db())).toEqual({
      links: {
        bookingFormUrl: 'https://forms.gle/placeholder',
        fanpageUrl: null,
        messengerUrl: null,
        contactEmail: 'lienhe@example.vn',
      },
    });
  });
});
