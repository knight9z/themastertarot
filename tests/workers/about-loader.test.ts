// Loader trang Về chúng tôi (T4.2): Reader đang hiện, ảnh bộ bài, audio, link Đặt lịch, một batch.
import { eq, notInArray } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  media,
  offerings,
  readerDeckPhotos,
  readers,
  toolPhotos,
} from '../../src/server/db/schema';
import { getSiteSettings } from '../../src/server/modules/settings/repository';
import { loadAboutPage, readerViewsQueries, toReaderViews } from '../../src/server/pages/about';
import {
  addActiveReader,
  addMedia,
  addToolPhoto,
  countingDb,
  db,
  setContent,
  setSettings,
  testCfg,
} from './fixtures';

const SEED_READERS = ['meo', 'lan-uyen', 'jane'];
const imageUrl = (id: string) => `${testCfg.mediaBaseUrl}/images/${id}.webp`;

beforeEach(async () => {
  // Storage D1 giữ nguyên giữa các test trong file: xoá dữ liệu test tạo, giữ seed.
  await db().delete(readers).where(notInArray(readers.id, SEED_READERS));
  await db().delete(toolPhotos);
  await db().delete(media);
  await setContent('mission', null);
  await setContent('philosophy', null);
  await setSettings({ bookingFormUrl: 'https://forms.gle/placeholder' });
});

describe('loadAboutPage', () => {
  it('chỉ lấy Reader đang bật, theo sort_order', async () => {
    await addActiveReader({ id: 'r-b', sortOrder: 2 });
    await addActiveReader({ id: 'r-a', sortOrder: 1 });
    await addActiveReader({ id: 'r-off', sortOrder: 0 });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'r-off'));
    const v = await loadAboutPage(db(), testCfg, 'vi');
    // meo, lan-uyen, jane trong seed đang tắt nên không xuất hiện.
    expect(v.readers.map((r) => r.id)).toEqual(['r-a', 'r-b']);
  });

  it('không có Reader nào đang hiện thì danh sách rỗng', async () => {
    expect((await loadAboutPage(db(), testCfg, 'vi')).readers).toEqual([]);
  });

  it('thêm Reader thứ 4 thì có 4 thẻ, không sửa code (CON-14)', async () => {
    await addActiveReader({ id: 'r-1', sortOrder: 1 });
    await addActiveReader({ id: 'r-2', sortOrder: 2 });
    await addActiveReader({ id: 'r-3', sortOrder: 3 });
    expect((await loadAboutPage(db(), testCfg, 'vi')).readers).toHaveLength(3);
    await addActiveReader({ id: 'r-4', sortOrder: 4 });
    const v = await loadAboutPage(db(), testCfg, 'vi');
    expect(v.readers.map((r) => r.id)).toEqual(['r-1', 'r-2', 'r-3', 'r-4']);
  });

  it('ảnh bộ bài gồm ảnh công cụ trước (theo thứ tự công cụ của Reader), ảnh riêng sau', async () => {
    const isis = await addToolPhoto('isis-oracle');
    const riderPhotos = [await addToolPhoto('tarot-rider'), await addToolPhoto('tarot-rider')];
    await addToolPhoto('buddha'); // công cụ Reader không dùng
    // Thứ tự công cụ của Reader (reader_tools) ngược với tools.sort_order (Rider 5, Isis 6).
    await addActiveReader({
      id: 'r-a',
      toolIds: ['isis-oracle', 'tarot-rider'],
      deckPhotoCount: 2,
    });
    // sort_order ngược thứ tự id media, để test phân biệt được xếp theo sort_order hay theo id.
    const [riderLow, riderHigh] = [...riderPhotos].sort();
    await db().update(toolPhotos).set({ sortOrder: 1 }).where(eq(toolPhotos.mediaId, riderHigh!));
    await db().update(toolPhotos).set({ sortOrder: 2 }).where(eq(toolPhotos.mediaId, riderLow!));
    const own = (
      await db().select().from(readerDeckPhotos).where(eq(readerDeckPhotos.readerId, 'r-a'))
    )
      .map((row) => row.mediaId)
      .sort();
    const [ownLow, ownHigh] = own;
    await db()
      .update(readerDeckPhotos)
      .set({ sortOrder: 1 })
      .where(eq(readerDeckPhotos.mediaId, ownHigh!));
    await db()
      .update(readerDeckPhotos)
      .set({ sortOrder: 2 })
      .where(eq(readerDeckPhotos.mediaId, ownLow!));

    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.deckPhotos.map((p) => p.url)).toEqual(
      [isis, riderHigh, riderLow, ownHigh, ownLow].map((id) => imageUrl(id!)),
    );
    expect(r.deckPhotos[3]).toEqual({ url: imageUrl(ownHigh!), width: 800, height: 1200 });
  });

  it('một ảnh vừa là ảnh công cụ vừa là ảnh riêng, hoặc thuộc hai công cụ, chỉ hiện một lần', async () => {
    const shared = await addToolPhoto('tarot-rider');
    await db().insert(toolPhotos).values({ toolId: 'isis-oracle', mediaId: shared, sortOrder: 1 });
    await addActiveReader({
      id: 'r-a',
      toolIds: ['tarot-rider', 'isis-oracle'],
      deckPhotoCount: 0,
    });
    await db().insert(readerDeckPhotos).values({ readerId: 'r-a', mediaId: shared, sortOrder: 1 });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.deckPhotos.map((p) => p.url)).toEqual([imageUrl(shared)]);
  });

  it('Sở trường là chủ đề tình cảm (dữ liệu cũ hoặc ghi ngoài API) không hiện (VAL-15)', async () => {
    await addActiveReader({ id: 'r-a' });
    await db()
      .update(readers)
      .set({ specialties: { vi: ['Công việc', 'Tình duyên', 'Tài chính'] } })
      .where(eq(readers.id, 'r-a'));
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.specialties).toEqual(['Công việc', 'Tài chính']);
  });

  it('Reader không có ảnh nào thì deckPhotos rỗng, không lấy ảnh của Reader khác', async () => {
    await addActiveReader({ id: 'r-a', sortOrder: 1, deckPhotoCount: 2 });
    await addActiveReader({ id: 'r-b', sortOrder: 2, toolIds: ['buddha'], deckPhotoCount: 0 });
    const [a, b] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(a.deckPhotos).toHaveLength(2);
    expect(b.deckPhotos).toEqual([]);
  });

  it('audio kết nối trùng file với audio giới thiệu thì không lặp và bật cờ gộp', async () => {
    await addActiveReader({ id: 'r-a', connectionAudio: 'same' });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.introAudio.url).toMatch(/^https:\/\/media\.example\.test\/audio\/.+\.mp3$/);
    expect(r.connectionAudio).toBeNull();
    expect(r.introIsConnection).toBe(true);
  });

  it('audio kết nối khác file thì có, cờ gộp tắt', async () => {
    await addActiveReader({ id: 'r-a', connectionAudio: 'distinct' });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.connectionAudio?.url).toMatch(/^https:\/\/media\.example\.test\/audio\//);
    expect(r.connectionAudio?.url).not.toBe(r.introAudio.url);
    expect(r.introIsConnection).toBe(false);
  });

  it('chưa có audio kết nối thì null, cờ gộp tắt', async () => {
    await addActiveReader({ id: 'r-a', connectionAudio: 'none' });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.connectionAudio).toBeNull();
    expect(r.introIsConnection).toBe(false);
  });

  it('URL media ghép từ MEDIA_BASE_URL, ảnh có kích thước', async () => {
    await addActiveReader({ id: 'r-a' });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.thumbnail.url).toMatch(/^https:\/\/media\.example\.test\/images\/.+\.webp$/);
    expect(r.thumbnail).toMatchObject({ width: 800, height: 1200 });
    const other = await loadAboutPage(
      db(),
      { ...testCfg, mediaBaseUrl: 'https://cdn.test/' },
      'vi',
    );
    expect(other.readers[0].thumbnail.url).toMatch(/^https:\/\/cdn\.test\/images\//);
  });

  it('link Đặt lịch lấy từ cài đặt chung', async () => {
    await addActiveReader({ id: 'r-a' });
    await setSettings({
      bookingFormUrl: 'https://forms.gle/dat-lich-chung',
      messengerUrl: 'https://m.me/masterstarot',
    });
    const v = await loadAboutPage(db(), testCfg, 'vi');
    expect(v.links).toEqual({
      bookingFormUrl: 'https://forms.gle/dat-lich-chung',
      fanpageUrl: null,
      messengerUrl: 'https://m.me/masterstarot',
      contactEmail: null,
    });
    // ReaderView không mang link riêng: thẻ Reader dùng link chung (Q-M22, VAL-23).
    expect(Object.keys(v.readers[0])).not.toContain('bookingFormUrl');
  });

  it('sứ mệnh NULL thì missionHtml null; có nội dung thì là HTML', async () => {
    let v = await loadAboutPage(db(), testCfg, 'vi');
    expect(v.missionHtml).toBeNull();
    expect(v.philosophyHtml).toBeNull();
    await setContent('mission', 'Đồng hành **tử tế**');
    await setContent('philosophy', 'Trực giác dẫn đường');
    v = await loadAboutPage(db(), testCfg, 'vi');
    expect(v.missionHtml).toBe('<p>Đồng hành <strong>tử tế</strong></p>\n');
    expect(v.philosophyHtml).toBe('<p>Trực giác dẫn đường</p>\n');
  });

  it('tên công cụ và dòng chảy đã bản địa hoá, các trường hồ sơ đầy đủ', async () => {
    await addActiveReader({
      id: 'r-a',
      lineageId: 'chinese',
      toolIds: ['tarot-kinh-dich', 'buddha'],
    });
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r).toMatchObject({
      id: 'r-a',
      displayName: 'Reader r-a',
      lineageName: 'Trung Hoa',
      lineageFigure: 'Trương Quả Lão',
      shortBio: 'Mô tả ngắn của r-a',
      fullBioHtml: '<p>Mô tả <strong>dài</strong> của r-a</p>\n',
      specialties: ['Công việc', 'Phát triển bản thân'],
      suitedAudience: ['Dân công sở'],
      tools: ['Tarot Kinh Dịch', 'Bộ bài Buddha'],
    });
  });

  it('tiêu đề Markdown trong mô tả dài thấp hơn tên Reader (h3): ## thành h4, ### thành h5', async () => {
    await addActiveReader({ id: 'r-a' });
    await db()
      .update(readers)
      .set({ fullBio: { vi: '## Hành trình\n\n### Bộ bài\n\nMô tả' } })
      .where(eq(readers.id, 'r-a'));
    const [r] = (await loadAboutPage(db(), testCfg, 'vi')).readers;
    expect(r.fullBioHtml).toContain('<h4>Hành trình</h4>');
    expect(r.fullBioHtml).toContain('<h5>Bộ bài</h5>');
    expect(r.fullBioHtml).not.toContain('<h3');
  });

  it('locale en: trường thiếu bản en dùng bản vi', async () => {
    await addActiveReader({ id: 'r-a' });
    const [r] = (await loadAboutPage(db(), testCfg, 'en')).readers;
    expect(r.lineageName).toBe('Trung Hoa');
    expect(r.shortBio).toBe('Mô tả ngắn của r-a');
  });

  it('đọc bằng đúng một db.batch, không có câu lệnh nào chạy riêng', async () => {
    await addActiveReader({ id: 'r-a', sortOrder: 1, connectionAudio: 'distinct' });
    await addActiveReader({ id: 'r-b', sortOrder: 2, toolIds: ['tarot-rider', 'buddha'] });
    await addToolPhoto('tarot-rider');
    const { db: counted, counts } = countingDb();
    const v = await loadAboutPage(counted, testCfg, 'vi');
    expect(v.readers).toHaveLength(2);
    expect(counts).toEqual({ batch: 1, direct: 0 });
  });

  it('bộ đếm của test trên bắt được câu lệnh chạy riêng', async () => {
    const { db: counted, counts } = countingDb();
    await getSiteSettings(counted);
    expect(counts).toEqual({ batch: 0, direct: 1 });
  });
});

describe('readerViewsQueries', () => {
  it('có packageId thì chỉ lấy Reader có offering đang bật của gói', async () => {
    await addActiveReader({ id: 'r-a', sortOrder: 1 });
    await addActiveReader({ id: 'r-b', sortOrder: 2 });
    await addActiveReader({ id: 'r-c', sortOrder: 3 });
    await db()
      .insert(offerings)
      .values([
        { readerId: 'r-a', packageId: 'tarot-basic', isActive: true },
        { readerId: 'r-b', packageId: 'tarot-basic', isActive: false },
        { readerId: 'r-c', packageId: 'ban-do-sao-co-ban', isActive: true },
      ]);
    const d = db();
    const results = await d.batch(readerViewsQueries(d, { packageId: 'tarot-basic' }));
    const views = toReaderViews(results, testCfg, 'vi');
    expect(views.map((r) => r.id)).toEqual(['r-a']);
    expect(views[0].tools).toEqual(['Tarot Kinh Dịch']);
    expect(views[0].deckPhotos).toHaveLength(1);
  });

  it('ảnh, công cụ của Reader đang tắt không lọt vào kết quả', async () => {
    const photo = await addMedia('image');
    await db().insert(toolPhotos).values({ toolId: 'tarot', mediaId: photo, sortOrder: 1 });
    const d = db();
    // Reader seed lan-uyen dùng công cụ `tarot` nhưng đang tắt.
    const results = await d.batch(readerViewsQueries(d, {}));
    expect(results.every((rows) => rows.length === 0)).toBe(true);
  });
});
