// Loader danh mục gói và trang gói (T4.3): gói đang bật, Reader nhận gói, chủ đề lọc tình cảm
// (test bắt buộc 4 của CLAUDE.md, phần 3), EX-10, EX-11, mỗi loader một batch.
import { env } from 'cloudflare:workers';
import { eq, notInArray } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { media, packages, readers, toolPhotos } from '../../src/server/db/schema';
import { loadPackagePage, loadPackagesIndex } from '../../src/server/pages/packages';
import {
  addActivePackage,
  addActiveReader,
  countingDb,
  db,
  setContent,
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
const SEED_TOPICS = [
  'Phát triển bản thân',
  'Công việc',
  'Kinh doanh',
  'Gia đình',
  'Các mối quan hệ',
  'Tài chính',
];
const SEED_CONTENT = {
  scope:
    'Không xem về tình cảm. Chúng mình xem về các mối quan hệ gia đình, bạn bè, đồng nghiệp; không xem về người yêu và hẹn hò.',
  energy:
    'Sau khi chọn được Reader, bạn hãy kết nối năng lượng với Reader bằng cách nghe file hướng dẫn của Reader đó, suy nghĩ về vấn đề mà bạn muốn xem, rồi bốc bài theo hướng dẫn trải bài online.',
};

beforeEach(async () => {
  // Storage D1 giữ nguyên giữa các test trong file: xoá dữ liệu test tạo, giữ seed.
  await db().delete(packages).where(notInArray(packages.id, SEED_PACKAGES));
  await db().delete(readers).where(notInArray(readers.id, SEED_READERS));
  await db().delete(toolPhotos);
  await db().delete(media);
  await env.DB.prepare("delete from topics where id in ('love', 'partner')").run();
  await setContent('scope_disclaimer', SEED_CONTENT.scope);
  await setContent('energy_connection', SEED_CONTENT.energy);
  await setSettings({ bookingFormUrl: 'https://forms.gle/placeholder', messengerUrl: null });
});

async function insertRomanceTopics(): Promise<void> {
  // Chèn thẳng, bỏ qua API quản trị (API vốn đã chặn chủ đề tình cảm).
  await env.DB.prepare(
    "insert into topics (id, name, sort_order) values ('love', json_object('vi', 'Tình yêu'), 0)",
  ).run();
  await env.DB.prepare(
    "insert into topics (id, name, sort_order) values ('partner', json_object('vi', 'Người yêu', 'en', 'Partner'), 7)",
  ).run();
}

async function thumbnailUrl(readerId: string): Promise<string> {
  const [row] = await db()
    .select({ thumbnailId: readers.thumbnailId })
    .from(readers)
    .where(eq(readers.id, readerId));
  return `${testCfg.mediaBaseUrl}/images/${row?.thumbnailId}.webp`;
}

describe('loadPackagesIndex', () => {
  it('chỉ có gói đang bật, nhóm theo category, theo sort_order; nhóm rỗng bị bỏ', async () => {
    await addActivePackage({ id: 'p-b', sortOrder: 2 });
    await addActivePackage({ id: 'p-a', sortOrder: 1 });
    await addActivePackage({ id: 'p-soul', categoryId: 'su-menh-linh-hon' });
    await addActivePackage({ id: 'p-off', sortOrder: 0 });
    await db().update(packages).set({ isActive: false }).where(eq(packages.id, 'p-off'));
    const v = await loadPackagesIndex(db(), testCfg, 'vi');
    // Gói seed đều đang tắt; nhóm `vong-lap-tam-thuc` không có gói đang bật nên bị bỏ.
    expect(v.categories.map((c) => [c.id, c.packages.map((p) => p.id)])).toEqual([
      ['cau-hoi-hien-tai-tuong-lai', ['p-a', 'p-b']],
      ['su-menh-linh-hon', ['p-soul']],
    ]);
    expect(v.categories[0].name).toBe(
      'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai',
    );
  });

  it('không có gói nào đang bật thì categories rỗng', async () => {
    expect((await loadPackagesIndex(db(), testCfg, 'vi')).categories).toEqual([]);
  });

  it('thẻ gói đủ trường; summary là chữ thường, không bọc HTML', async () => {
    await addActivePackage({
      id: 'p-a',
      maxQuestions: 5,
      deliverables: ['pdf', 'summary'],
      priceVnd: 199000,
    });
    const [card] = (await loadPackagesIndex(db(), testCfg, 'vi')).categories[0].packages;
    expect(card).toEqual({
      id: 'p-a',
      name: 'Gói p-a',
      summary: 'Tóm tắt của p-a',
      priceVnd: 199000,
      maxQuestions: 5,
      deliverables: ['pdf', 'summary'],
      readers: [],
      hasNoReaders: true,
    });
  });

  it('price_vnd và max_questions NULL giữ là null (EX-11)', async () => {
    await addActivePackage({ id: 'p-a', priceVnd: null, maxQuestions: null });
    const [card] = (await loadPackagesIndex(db(), testCfg, 'vi')).categories[0].packages;
    expect(card.priceVnd).toBeNull();
    expect(card.maxQuestions).toBeNull();
  });

  it('Reader nhận gói: chỉ offering bật của Reader đang bật, theo readers.sort_order', async () => {
    await addActiveReader({ id: 'r-b', sortOrder: 2, lineageId: 'egyptian' });
    await addActiveReader({ id: 'r-a', sortOrder: 1, lineageId: 'greek' });
    await addActiveReader({ id: 'r-off-offer', sortOrder: 3 });
    await addActiveReader({ id: 'r-hidden', sortOrder: 0 });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'r-hidden'));
    await addActivePackage({
      id: 'p-a',
      readerIds: ['r-b', 'r-a', 'r-hidden'],
      inactiveReaderIds: ['r-off-offer'],
    });
    await addActivePackage({ id: 'p-b', sortOrder: 1, readerIds: ['r-off-offer'] });
    const [a, b] = (await loadPackagesIndex(db(), testCfg, 'vi')).categories[0].packages;
    expect(a.readers).toEqual([
      {
        id: 'r-a',
        displayName: 'Reader r-a',
        lineageId: 'greek',
        thumbnail: { url: await thumbnailUrl('r-a'), width: 800, height: 1200 },
      },
      {
        id: 'r-b',
        displayName: 'Reader r-b',
        lineageId: 'egyptian',
        thumbnail: { url: await thumbnailUrl('r-b'), width: 800, height: 1200 },
      },
    ]);
    expect(a.hasNoReaders).toBe(false);
    // Offering tắt ở gói này không làm mất Reader ở gói khác.
    expect(b.readers.map((r) => r.id)).toEqual(['r-off-offer']);
  });

  it('gói chỉ còn Reader đang tắt thì hasNoReaders = true (EX-10)', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', readerIds: ['r-a'] });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'r-a'));
    const [card] = (await loadPackagesIndex(db(), testCfg, 'vi')).categories[0].packages;
    expect(card.readers).toEqual([]);
    expect(card.hasNoReaders).toBe(true);
  });

  it('gói chỉ có offering đang tắt (Reader đang bật) thì readers rỗng, hasNoReaders = true (EX-10)', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', inactiveReaderIds: ['r-a'] });
    const [card] = (await loadPackagesIndex(db(), testCfg, 'vi')).categories[0].packages;
    expect(card.id).toBe('p-a');
    expect(card.readers).toEqual([]);
    expect(card.hasNoReaders).toBe(true);
  });

  it('ảnh Reader trên thẻ gói dựng từ MEDIA_BASE_URL', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', readerIds: ['r-a'] });
    const [card] = (
      await loadPackagesIndex(db(), { ...testCfg, mediaBaseUrl: 'https://cdn.test/' }, 'vi')
    ).categories[0].packages;
    expect(card.readers[0].thumbnail.url).toMatch(/^https:\/\/cdn\.test\/images\/.+\.webp$/);
  });

  it('chủ đề tình cảm bị lọc kể cả khi đã nằm trong DB (test bắt buộc 4)', async () => {
    await insertRomanceTopics();
    const vi = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(vi.topics).toEqual(SEED_TOPICS);
    expect(vi.topics).not.toContain('Tình yêu');
    // Bản en không chứa từ khoá nhưng bản vi có: vẫn bị lọc.
    const en = await loadPackagesIndex(db(), testCfg, 'en');
    expect(en.topics).toEqual(SEED_TOPICS);
    expect(en.topics).not.toContain('Partner');
  });

  it('scope_disclaimer NULL thì scopeDisclaimerHtml null; có thì là HTML', async () => {
    let v = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(v.scopeDisclaimerHtml).toBe(`<p>${SEED_CONTENT.scope}</p>\n`);
    await setContent('scope_disclaimer', null);
    v = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(v.scopeDisclaimerHtml).toBeNull();
  });

  it('đọc result_delivery và payment_summary như trang Quy trình', async () => {
    const v = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(v.resultDeliveryHtml).toContain('3–5 ngày kể từ ngày bạn hoàn thành thanh toán');
    expect(v.paymentSummaryHtml).toContain('Không hoàn tiền khi Reader đã bắt đầu trải bài.');
  });

  it('link lấy từ cài đặt chung', async () => {
    await setSettings({ messengerUrl: 'https://m.me/masterstarot' });
    const v = await loadPackagesIndex(db(), testCfg, 'vi');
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
    const { db: counted, counts } = countingDb();
    const v = await loadPackagesIndex(counted, testCfg, 'vi');
    expect(v.categories[0].packages[0].readers).toHaveLength(1);
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });
});

describe('loadPackagePage', () => {
  it('id không tồn tại trả null', async () => {
    expect(await loadPackagePage(db(), testCfg, 'khong-co', 'vi')).toBeNull();
  });

  it('gói đang tắt trả null', async () => {
    // tarot-basic trong seed đang tắt.
    expect(await loadPackagePage(db(), testCfg, 'tarot-basic', 'vi')).toBeNull();
    await addActivePackage({ id: 'p-a' });
    await db().update(packages).set({ isActive: false }).where(eq(packages.id, 'p-a'));
    expect(await loadPackagePage(db(), testCfg, 'p-a', 'vi')).toBeNull();
  });

  it('tên gói, tên nhóm và id không đè lên nhau (cột trùng tên trong batch)', async () => {
    await addActivePackage({ id: 'p-a', categoryId: 'vong-lap-tam-thuc' });
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v).toMatchObject({
      id: 'p-a',
      name: 'Gói p-a',
      categoryName: 'Gọi tên vòng lặp tâm thức & hỗ trợ tháo gỡ bẻ khoá vòng lặp',
    });
  });

  it('chỉ Reader có offering bật và Reader đang bật, theo readers.sort_order', async () => {
    await addActiveReader({ id: 'r-c', sortOrder: 3 });
    await addActiveReader({ id: 'r-a', sortOrder: 1 });
    await addActiveReader({ id: 'r-off-offer', sortOrder: 2 });
    await addActiveReader({ id: 'r-hidden', sortOrder: 0 });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'r-hidden'));
    await addActivePackage({
      id: 'p-a',
      readerIds: ['r-c', 'r-a', 'r-hidden'],
      inactiveReaderIds: ['r-off-offer'],
    });
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.readers.map((r) => r.id)).toEqual(['r-a', 'r-c']);
    expect(v?.readers[0]).toMatchObject({ lineageName: 'Trung Hoa', tools: ['Tarot Kinh Dịch'] });
  });

  it('gói không có Reader nào vẫn trả về, readers rỗng (EX-10 do component xử lý)', async () => {
    await addActiveReader({ id: 'r-a' });
    await addActivePackage({ id: 'p-a', inactiveReaderIds: ['r-a'] });
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.readers).toEqual([]);
  });

  it('giá NULL giữ là null (EX-11)', async () => {
    await addActivePackage({ id: 'p-a', priceVnd: null });
    expect((await loadPackagePage(db(), testCfg, 'p-a', 'vi'))?.priceVnd).toBeNull();
  });

  it('deliverables, số ngày, số câu hỏi, phạm vi đồng hành đúng dữ liệu', async () => {
    await addActivePackage({ id: 'p-a', maxQuestions: 7, deliverables: ['audio', 'meditation'] });
    await db()
      .update(packages)
      .set({
        turnaroundDaysMin: 2,
        turnaroundDaysMax: 4,
        followUpScope: { vi: 'Hỏi lại một lần\ntrong 7 ngày' },
      })
      .where(eq(packages.id, 'p-a'));
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v).toMatchObject({
      priceVnd: 99000,
      maxQuestions: 7,
      deliverables: ['audio', 'meditation'],
      turnaroundMin: 2,
      turnaroundMax: 4,
      followUpScope: 'Hỏi lại một lần\ntrong 7 ngày',
      descriptionHtml: '<p>Mô tả <strong>gói</strong> p-a</p>\n',
    });
  });

  it('follow_up_scope NULL giữ là null', async () => {
    await addActivePackage({ id: 'p-a' });
    expect((await loadPackagePage(db(), testCfg, 'p-a', 'vi'))?.followUpScope).toBeNull();
  });

  it('summary trả nguyên chữ, không bọc HTML, không render Markdown', async () => {
    await addActivePackage({ id: 'p-a' });
    await db()
      .update(packages)
      .set({ summary: { vi: '1–3 câu hỏi **ngắn** <b>gọn</b>' } })
      .where(eq(packages.id, 'p-a'));
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.summary).toBe('1–3 câu hỏi **ngắn** <b>gọn</b>');
  });

  it('categoryPackageCount đếm gói đang bật cùng nhóm', async () => {
    await addActivePackage({ id: 'p-a' });
    let v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    // Ba gói seed cùng nhóm đang tắt nên không được đếm.
    expect(v?.categoryPackageCount).toBe(1);
    await addActivePackage({ id: 'p-b' });
    await addActivePackage({ id: 'p-other', categoryId: 'su-menh-linh-hon' });
    v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.categoryPackageCount).toBe(2);
  });

  it('chủ đề tình cảm bị lọc kể cả khi đã nằm trong DB (test bắt buộc 4)', async () => {
    await insertRomanceTopics();
    await addActivePackage({ id: 'p-a' });
    const vi = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(vi?.topics).toEqual(SEED_TOPICS);
    const en = await loadPackagePage(db(), testCfg, 'p-a', 'en');
    expect(en?.topics).toEqual(SEED_TOPICS);
  });

  it('scope_disclaimer và energy_connection: có thì HTML, NULL thì null', async () => {
    await addActivePackage({ id: 'p-a' });
    let v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.scopeDisclaimerHtml).toBe(`<p>${SEED_CONTENT.scope}</p>\n`);
    expect(v?.energyConnectionHtml).toBe(`<p>${SEED_CONTENT.energy}</p>\n`);
    await setContent('scope_disclaimer', null);
    await setContent('energy_connection', null);
    v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.scopeDisclaimerHtml).toBeNull();
    expect(v?.energyConnectionHtml).toBeNull();
  });

  it('link Đặt lịch lấy từ cài đặt chung', async () => {
    await addActivePackage({ id: 'p-a' });
    await setSettings({ bookingFormUrl: 'https://forms.gle/dat-lich-chung' });
    const v = await loadPackagePage(db(), testCfg, 'p-a', 'vi');
    expect(v?.links.bookingFormUrl).toBe('https://forms.gle/dat-lich-chung');
    expect(Object.keys(v?.links ?? {})).not.toContain('updatedAt');
  });

  it('đọc bằng đúng một db.batch, không có câu lệnh nào chạy riêng', async () => {
    await addActiveReader({ id: 'r-a', connectionAudio: 'distinct' });
    await addActivePackage({ id: 'p-a', readerIds: ['r-a'] });
    const { db: counted, counts } = countingDb();
    const v = await loadPackagePage(counted, testCfg, 'p-a', 'vi');
    expect(v?.readers).toHaveLength(1);
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });

  it('gói không tồn tại cũng chỉ một db.batch', async () => {
    const { db: counted, counts } = countingDb();
    expect(await loadPackagePage(counted, testCfg, 'khong-co', 'vi')).toBeNull();
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });
});
