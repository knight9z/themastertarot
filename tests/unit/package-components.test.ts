// Component của danh mục gói và trang gói (T5.3; PG-03, PG-04; CMP-29 đến CMP-37), render bằng
// Container trong Node. Test bắt buộc 1 (phần trang gói) và ranh giới không xem tình cảm (F-G11).
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import PackageCard from '../../src/components/public/PackageCard.astro';
import PackageDetail from '../../src/components/public/PackageDetail.astro';
import PackageReaderBlock from '../../src/components/public/PackageReaderBlock.astro';
import PackagesIndexContent from '../../src/components/public/PackagesIndexContent.astro';
import TermsBlock from '../../src/components/public/TermsBlock.astro';
import TopicList from '../../src/components/public/TopicList.astro';
import type {
  CategoryView,
  PackageCardView,
  PackagePageView,
  PackagesIndexView,
  ReaderView,
  SiteLinks,
} from '../../src/shared/views';
import { renderComponent } from './helpers/render';

const FORM = 'https://forms.gle/abc';
const MESSENGER = 'https://m.me/themasterstarot';
const TOPICS = ['Phát triển bản thân', 'Công việc', 'Kinh doanh', 'Gia đình'];
const DEFAULT_LEAD = 'Không xem về tình cảm.';
const DEFAULT_BOUNDARY =
  'Chúng mình xem về quan hệ gia đình, bạn bè, đồng nghiệp. Không xem về người yêu và hẹn hò.';

const links: SiteLinks = {
  bookingFormUrl: FORM,
  fanpageUrl: null,
  messengerUrl: MESSENGER,
  contactEmail: null,
};

const reader = (id: string, name: string, patch: Partial<ReaderView> = {}): ReaderView => ({
  id,
  displayName: name,
  lineageName: 'Trung Hoa',
  lineageFigure: 'Trương Quả Lão',
  shortBio: `Mô tả ngắn của ${name}.`,
  fullBioHtml: `<p>Mô tả dài của ${name}.</p>`,
  specialties: ['Công việc', 'Phát triển bản thân'],
  suitedAudience: ['Dân công sở'],
  tools: ['Tarot Kinh Dịch', 'bộ Buddha'],
  thumbnail: { url: `https://media.example.test/images/${id}.webp`, width: 700, height: 1200 },
  introAudio: { url: `https://media.example.test/audio/${id}-intro.mp3` },
  connectionAudio: null,
  introIsConnection: false,
  deckPhotos: [{ url: `https://media.example.test/images/${id}-deck.webp`, width: 8, height: 10 }],
  ...patch,
});

const READERS = [reader('meo', 'Mèo'), reader('lan-uyen', 'Lan Uyên'), reader('jane', 'Jane')];

const pageView = (patch: Partial<PackagePageView> = {}): PackagePageView => ({
  id: 'tarot-basic',
  name: 'Tarot basic',
  categoryName: 'Câu hỏi cho các vấn đề hiện tại',
  categoryPackageCount: 3,
  summary: '1–3 câu hỏi đơn giản và ngắn',
  descriptionHtml: '<p>Mô tả <strong>gói</strong>.</p>',
  priceVnd: 99000,
  maxQuestions: 3,
  deliverables: ['audio', 'spread_photo'],
  turnaroundMin: 3,
  turnaroundMax: 5,
  followUpScope: null,
  readers: READERS,
  topics: TOPICS,
  scopeDisclaimerHtml: '<p>Ranh giới do admin viết.</p>',
  energyConnectionHtml: '<p>Kết nối năng lượng với Reader.</p>',
  links,
  ...patch,
});

const card = (patch: Partial<PackageCardView> = {}): PackageCardView => ({
  id: 'tarot-basic',
  name: 'Tarot basic',
  summary: '1–3 câu hỏi đơn giản và ngắn',
  priceVnd: 99000,
  maxQuestions: 3,
  deliverables: ['audio', 'spread_photo'],
  readers: [
    {
      id: 'meo',
      displayName: 'Mèo',
      lineageId: 'chinese',
      thumbnail: { url: 'https://media.example.test/images/meo.webp', width: 7, height: 12 },
    },
    {
      id: 'jane',
      displayName: 'Jane',
      lineageId: 'egyptian',
      thumbnail: { url: 'https://media.example.test/images/jane.webp', width: 7, height: 12 },
    },
  ],
  hasNoReaders: false,
  ...patch,
});

const category = (id: string, packages: PackageCardView[]): CategoryView => ({
  id,
  name: `Nhóm ${id}`,
  packages,
});

const indexView = (patch: Partial<PackagesIndexView> = {}): PackagesIndexView => ({
  categories: [
    category('nhom-1', [card(), card({ id: 'tarot-chuyen-sau', name: 'Tarot chuyên sâu' })]),
    category('nhom-2', [card({ id: 'vong-lap', name: 'Gọi tên vòng lặp tâm thức' })]),
  ],
  topics: TOPICS,
  scopeDisclaimerHtml: null,
  resultDeliveryHtml: '<p>Nhận kết quả qua email sau 3–5 ngày.</p>',
  paymentSummaryHtml: '<p>Thanh toán bằng chuyển khoản.</p>',
  links,
  ...patch,
});

const bookingLinks = (root: HTMLElement) =>
  root.querySelectorAll('a').filter((a) => a.text.trim() === 'Đặt lịch');
const renderDetail = (patch: Partial<PackagePageView> = {}) =>
  renderComponent(PackageDetail, { view: pageView(patch) });
const renderIndex = (patch: Partial<PackagesIndexView> = {}) =>
  renderComponent(PackagesIndexContent, { view: indexView(patch) });
const text = (el: HTMLElement | null) => el?.text.replace(/\s+/g, ' ').trim() ?? '';

describe('PackageDetail (CMP-33, PG-04)', () => {
  it('nút Đặt lịch trên trang gói mở link Google Form chung lấy từ cài đặt (3 Reader, 3 nút)', async () => {
    const root = await renderDetail();
    const booking = bookingLinks(root);
    expect(booking).toHaveLength(3);
    for (const a of booking) {
      expect(a.getAttribute('href')).toBe(FORM);
      expect(a.getAttribute('target')).toBe('_blank');
    }
    expect(booking.map((a) => a.getAttribute('aria-label'))).toEqual([
      'Đặt lịch với Mèo, gói Tarot basic (mở form đăng ký ở tab mới)',
      'Đặt lịch với Lan Uyên, gói Tarot basic (mở form đăng ký ở tab mới)',
      'Đặt lịch với Jane, gói Tarot basic (mở form đăng ký ở tab mới)',
    ]);
    // Đổi link trong cài đặt thì mọi nút đổi theo.
    const changed = 'https://docs.google.com/forms/d/e/moi/viewform';
    const other = await renderDetail({ links: { ...links, bookingFormUrl: changed } });
    expect(bookingLinks(other).map((a) => a.getAttribute('href'))).toEqual(Array(3).fill(changed));
  });

  it('phần mở đầu: breadcrumb, h1, nhóm khi nhóm có hơn một gói, tóm tắt, link #reader-goi', async () => {
    const root = await renderDetail();
    const crumbs = root.querySelectorAll('nav.crumbs li');
    expect(crumbs.map((li) => text(li))).toEqual(['Gói dịch vụ', 'Tarot basic']);
    expect(root.querySelector('nav.crumbs a')!.getAttribute('href')).toBe('/dich-vu');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(text(root.querySelector('h1'))).toBe('Tarot basic');
    expect(text(root.querySelector('.pkg-group-line'))).toBe(
      'Thuộc nhóm: Câu hỏi cho các vấn đề hiện tại',
    );
    expect(text(root.querySelector('.page-lead'))).toBe('1–3 câu hỏi đơn giản và ngắn');
    const jump = root.querySelector('.page-intro-links a')!;
    expect(jump.getAttribute('href')).toBe('#reader-goi');
    expect(text(jump)).toBe('Xem 3 Reader nhận gói này');
    expect(root.querySelector('.soon')).toBeNull();
  });

  it('nhóm chỉ có một gói: không có dòng "Thuộc nhóm"', async () => {
    const root = await renderDetail({ categoryPackageCount: 1 });
    expect(root.querySelector('.pkg-group-line')).toBeNull();
  });

  it('thông tin chính: giá, số câu hỏi, "3–5 ngày kể từ ngày hoàn thành thanh toán"', async () => {
    const root = await renderDetail();
    const key = root.querySelector('dl.pkg-key')!;
    expect(key.getAttribute('aria-label')).toBe('Thông tin chính của gói');
    const rows = key
      .querySelectorAll(':scope > div')
      .map((div) => [text(div.querySelector('dt')), text(div.querySelector('dd'))]);
    expect(rows).toEqual([
      ['Giá', '99.000đ'],
      ['Số câu hỏi', 'Tối đa 3 câu hỏi'],
      ['Nhận kết quả', '3–5 ngày kể từ ngày hoàn thành thanh toán'],
    ]);
    expect(key.querySelector('.price-tag')).not.toBeNull();
  });

  it('max_questions NULL: bỏ dòng Số câu hỏi', async () => {
    const root = await renderDetail({ maxQuestions: null });
    expect(text(root.querySelector('dl.pkg-key'))).not.toContain('Số câu hỏi');
  });

  it('giá NULL (EX-11): "Liên hệ" dẫn tới messenger_url, tab mới', async () => {
    const root = await renderDetail({ priceVnd: null });
    const a = root.querySelector('dl.pkg-key a.price-contact')!;
    expect(a.getAttribute('href')).toBe(MESSENGER);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(text(a.querySelector('.price-tag'))).toBe('Liên hệ');

    const noMessenger = await renderDetail({
      priceVnd: null,
      links: { ...links, messengerUrl: null },
    });
    expect(noMessenger.querySelector('dl.pkg-key a')).toBeNull();
    expect(text(noMessenger.querySelector('dl.pkg-key .price-tag--plain'))).toBe('Liên hệ');
  });

  it('mục "Bạn nhận được gì" liệt kê đúng nhãn; follow_up_scope NULL thì không có dòng đồng hành', async () => {
    const root = await renderDetail();
    const items = root.querySelectorAll('.pkg-receive .deliver-list li').map((li) => text(li));
    expect(items).toEqual(['File ghi âm MP3', 'Ảnh trải bài']);
    expect(root.querySelector('.pkg-followup')).toBeNull();

    const withFollowUp = await renderDetail({ followUpScope: 'Hỏi thêm qua email\ntrong 7 ngày.' });
    const followUp = withFollowUp.querySelector('.pkg-followup')!;
    expect(text(followUp.querySelector('.pkg-followup-title'))).toBe('Đồng hành sau trải nghiệm');
    expect(followUp.querySelector('p')!.text).toBe('Hỏi thêm qua email\ntrong 7 ngày.');
  });

  it('"Về gói này" hiện mô tả Markdown đã render', async () => {
    const root = await renderDetail();
    expect(root.querySelector('.pkg-about .prose strong')!.text).toBe('gói');
  });

  it('chủ đề và ranh giới: có scope_disclaimer thì dùng nội dung đó', async () => {
    const root = await renderDetail();
    const topics = root.querySelectorAll('.topics .topic-list li').map((li) => text(li));
    expect(topics).toEqual(TOPICS);
    expect(text(root.querySelector('.topics [role="note"]'))).toBe('Ranh giới do admin viết.');
  });

  it('scope_disclaimer NULL: vẫn hiện câu ranh giới mặc định (F-G11)', async () => {
    const root = await renderDetail({ scopeDisclaimerHtml: null });
    const note = text(root.querySelector('.topics [role="note"]'));
    expect(note).toContain(DEFAULT_LEAD);
    expect(note).toContain(DEFAULT_BOUNDARY);
  });

  it('khối Reader: câu dẫn theo số Reader; một Reader thì "Hiện chỉ ... nhận gói này."', async () => {
    const root = await renderDetail();
    const list = root.querySelector('#reader-goi ul.preader-list')!;
    expect(list.getAttribute('data-count')).toBe('3');
    expect(list.querySelectorAll('article.preader')).toHaveLength(3);
    expect(text(root.querySelector('#reader-goi .section-head p'))).toContain(
      'Có 3 Reader nhận gói này.',
    );

    const one = await renderDetail({ readers: [READERS[1]!] });
    expect(text(one.querySelector('#reader-goi .section-head p'))).toBe(
      'Hiện chỉ Lan Uyên nhận gói này.',
    );
    expect(text(one.querySelector('.page-intro-links a'))).toBe('Xem Reader nhận gói này');
  });

  it('PackageNext: câu kết nối năng lượng và hai link; NULL thì câu dự phòng i18n', async () => {
    const root = await renderDetail();
    const next = root.querySelector('.pkg-next')!;
    expect(text(next)).toContain('Kết nối năng lượng với Reader.');
    expect(next.querySelectorAll('a').map((a) => a.getAttribute('href'))).toEqual([
      '/huong-dan-trai-bai',
      '/quy-trinh',
    ]);

    const fallback = await renderDetail({ energyConnectionHtml: null });
    expect(text(fallback.querySelector('.pkg-next'))).toContain(
      'Sau khi chọn được Reader, bạn hãy kết nối năng lượng với Reader',
    );
  });

  it('gói không có Reader (EX-10), có Messenger: "Gói này sắp ra mắt." + nút Messenger', async () => {
    const root = await renderDetail({ readers: [] });
    expect(text(root.querySelector('.soon'))).toBe('Sắp ra mắt');
    const empty = root.querySelector('#reader-goi .empty')!;
    expect(text(empty)).toContain('Gói này sắp ra mắt.');
    const messenger = empty.querySelector('a')!;
    expect(messenger.getAttribute('href')).toBe(MESSENGER);
    expect(text(messenger)).toContain('Nhắn qua Messenger');
    expect(bookingLinks(root)).toHaveLength(0);
    expect(root.querySelector('.preader-list')).toBeNull();
    expect(root.querySelector('.page-intro-links')).toBeNull();
    expect(root.querySelector('.pkg-next')).toBeNull();
  });

  it('gói không có Reader, không có Messenger: link "Xem các gói đang nhận" về /dich-vu', async () => {
    const root = await renderDetail({ readers: [], links: { ...links, messengerUrl: null } });
    const empty = root.querySelector('#reader-goi .empty')!;
    expect(text(empty)).toContain('Gói này sắp ra mắt.');
    expect(text(empty)).not.toContain('Messenger');
    const a = empty.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('/dich-vu');
    expect(text(a)).toBe('Xem các gói đang nhận');
    expect(bookingLinks(root)).toHaveLength(0);
    expect(root.querySelector('.pkg-next')).toBeNull();
  });
});

describe('PackageReaderBlock (CMP-36)', () => {
  const renderBlock = (r: ReaderView) =>
    renderComponent(PackageReaderBlock, {
      reader: r,
      bookingFormUrl: FORM,
      packageName: 'Tarot basic',
    });

  it('có ảnh có alt, tên, dòng chảy, link hồ sơ, thông tin nhanh theo thứ tự DS-127, audio', async () => {
    const root = await renderBlock(READERS[0]!);
    const article = root.querySelector('article.preader#goi-reader-meo')!;
    const h3 = root.querySelector(`#${article.getAttribute('aria-labelledby')}`)!;
    expect(h3.tagName).toBe('H3');
    expect(text(h3)).toBe('Mèo');
    const img = root.querySelector('.preader-art img')!;
    expect(img.getAttribute('alt')).toBe('Ảnh đại diện của Mèo');
    expect(img.getAttribute('src')).toBe(READERS[0]!.thumbnail.url);
    expect(text(root.querySelector('.rcard-lineage-name'))).toBe('Dòng chảy Trung Hoa');
    expect(text(root.querySelector('.rcard-figure'))).toBe('Trương Quả Lão');
    const profile = root.querySelector('.preader-profile a')!;
    expect(profile.getAttribute('href')).toBe('/ve-chung-toi#reader-meo');
    expect(text(profile)).toBe('Xem hồ sơ đầy đủ của Mèo');
    expect(root.querySelectorAll('dl.facts dt').map((dt) => text(dt))).toEqual([
      'Công cụ',
      'Sở trường',
      'Phù hợp với',
    ]);
    expect(root.querySelectorAll('dl.facts dd')[0]!.querySelectorAll('li').map(text)).toEqual([
      'Tarot Kinh Dịch',
      'bộ Buddha',
    ]);
    const audio = root.querySelectorAll('audio');
    expect(audio).toHaveLength(1);
    expect(root.querySelector('.audio')!.getAttribute('data-kind')).toBe('intro');
    // Không có mô tả dài, ảnh bộ bài hay Chi tiết trong khối (CMP-36).
    expect(root.querySelector('details')).toBeNull();
    expect(root.text).not.toContain('Mô tả dài của Mèo.');
  });

  it('có file kết nối riêng: thêm trình phát kind="connect"', async () => {
    const root = await renderBlock(
      reader('meo', 'Mèo', { connectionAudio: { url: 'https://media.example.test/audio/c.mp3' } }),
    );
    expect(root.querySelectorAll('.audio').map((el) => el.getAttribute('data-kind'))).toEqual([
      'intro',
      'connect',
    ]);
  });

  it('audio cùng file: một trình phát nhãn "Nghe giới thiệu và hướng dẫn kết nối"', async () => {
    const root = await renderBlock(reader('lan-uyen', 'Lan Uyên', { introIsConnection: true }));
    expect(root.querySelectorAll('audio')).toHaveLength(1);
    const player = root.querySelector('[data-kind="both"]')!;
    expect(text(player.querySelector('.audio-label'))).toBe('Nghe giới thiệu và hướng dẫn kết nối');
  });

  it('không có dòng phụ dưới nút Đặt lịch (DS-126 đã bỏ)', async () => {
    const root = await renderBlock(READERS[0]!);
    expect(root.querySelector('.booking-note')).toBeNull();
    expect(root.querySelector('.booking p')).toBeNull();
    expect(root.text).not.toContain('Form đăng ký dùng chung');
    expect(bookingLinks(root)).toHaveLength(1);
  });

  it('Sở trường trống thì bỏ dòng', async () => {
    const root = await renderBlock(reader('jane', 'Jane', { specialties: [] }));
    expect(root.querySelectorAll('dl.facts dt').map((dt) => text(dt))).toEqual([
      'Công cụ',
      'Phù hợp với',
    ]);
  });
});

describe('PackageCard (CMP-29)', () => {
  it('bản đầy đủ: tên dẫn tới /dich-vu/<id>, giá, số câu hỏi, tóm tắt, nhận được, chip Reader', async () => {
    const root = await renderComponent(PackageCard, {
      pkg: card(),
      messengerUrl: MESSENGER,
      variant: 'entry',
    });
    const article = root.querySelector('article.pkg.pkg--entry')!;
    const h3 = root.querySelector(`#${article.getAttribute('aria-labelledby')}`)!;
    expect(h3.tagName).toBe('H3');
    const link = h3.querySelector('a.pkg-link')!;
    expect(link.getAttribute('href')).toBe('/dich-vu/tarot-basic');
    expect(text(link)).toBe('Tarot basic');
    expect(text(root.querySelector('.pkg-price'))).toBe('99.000đ');
    expect(text(root.querySelector('.pkg-unit'))).toBe('Tối đa 3 câu hỏi');
    expect(text(root.querySelector('.pkg-desc'))).toBe('1–3 câu hỏi đơn giản và ngắn');
    const facts = root.querySelectorAll('dl.pkg-facts > div');
    expect(text(facts[0]!.querySelector('dt'))).toBe('Bạn nhận được');
    expect(facts[0]!.querySelectorAll('li').map((li) => text(li))).toEqual([
      'File ghi âm MP3',
      'Ảnh trải bài',
    ]);
    const chips = root.querySelectorAll('.facts-readers a.rchip');
    expect(chips.map((a) => a.getAttribute('href'))).toEqual([
      '/ve-chung-toi#reader-meo',
      '/ve-chung-toi#reader-jane',
    ]);
    expect(chips.map((a) => text(a.querySelector('.rchip-name')))).toEqual(['Mèo', 'Jane']);
    expect(chips[0]!.querySelector('.rchip-card')!.getAttribute('aria-hidden')).toBe('true');
    // Link Reader và "Liên hệ" không lồng trong link tên gói.
    expect(root.querySelectorAll('a a')).toHaveLength(0);
  });

  it('giá NULL (EX-11): "Liên hệ" là link Messenger, vẫn có "Tối đa N câu hỏi"', async () => {
    const root = await renderComponent(PackageCard, {
      pkg: card({ priceVnd: null }),
      messengerUrl: MESSENGER,
      variant: 'entry',
    });
    const contact = root.querySelector('a.pkg-contact')!;
    expect(contact.getAttribute('href')).toBe(MESSENGER);
    // Tên truy cập nêu gói và Messenger, mở đầu bằng chữ hiển thị (CMP-29, WCAG 2.5.3).
    expect(contact.getAttribute('aria-label')).toBe(
      'Liên hệ qua Messenger để hỏi giá gói Tarot basic (mở ở tab mới)',
    );
    expect(contact.querySelector('.sr-only')).toBeNull();
    expect(text(root.querySelector('.pkg-unit'))).toBe('Tối đa 3 câu hỏi');
  });

  it('không có Reader (EX-10): "Sắp ra mắt" thay giá, câu "Chưa có Reader nhận gói này.", vẫn dẫn tới trang gói', async () => {
    const root = await renderComponent(PackageCard, {
      pkg: card({ readers: [], hasNoReaders: true }),
      messengerUrl: MESSENGER,
      variant: 'entry',
    });
    expect(text(root.querySelector('.price-slot .soon'))).toBe('Sắp ra mắt');
    expect(root.querySelector('.pkg-price')).toBeNull();
    expect(root.querySelector('.pkg-contact')).toBeNull();
    expect(text(root.querySelector('.pkg-unit'))).toBe('Tối đa 3 câu hỏi');
    expect(text(root.querySelector('.pkg-noreader'))).toBe('Chưa có Reader nhận gói này.');
    expect(root.querySelector('.rchips')).toBeNull();
    expect(root.querySelector('a.pkg-link')!.getAttribute('href')).toBe('/dich-vu/tarot-basic');
  });

  it('bản gọn: dòng "Reader: ..." và không có dl, không có đơn vị câu hỏi', async () => {
    const root = await renderComponent(PackageCard, {
      pkg: card(),
      messengerUrl: MESSENGER,
      variant: 'compact',
    });
    expect(root.querySelector('article.pkg')!.classList.contains('pkg--entry')).toBe(false);
    expect(root.querySelector('a.pkg-link')!.getAttribute('href')).toBe('/dich-vu/tarot-basic');
    expect(text(root.querySelector('.pkg-readers'))).toBe('Reader: Mèo, Jane');
    expect(root.querySelector('dl')).toBeNull();
    expect(root.querySelector('.pkg-unit')).toBeNull();

    const soon = await renderComponent(PackageCard, {
      pkg: card({ readers: [], hasNoReaders: true }),
      messengerUrl: MESSENGER,
      variant: 'compact',
    });
    expect(text(soon.querySelector('.soon'))).toBe('Sắp ra mắt');
    expect(text(soon.querySelector('.pkg-readers'))).toBe('Chưa có Reader nhận gói này.');
  });
});

describe('TopicList (CMP-37)', () => {
  it('scope_disclaimer NULL thì vẫn hiện câu ranh giới mặc định', async () => {
    const root = await renderComponent(TopicList, {
      topics: ['Công việc'],
      scopeDisclaimerHtml: null,
    });
    const note = text(root.querySelector('[role="note"]'));
    expect(note).toContain(DEFAULT_LEAD);
    expect(note).toContain(DEFAULT_BOUNDARY);
    expect(root.toString()).not.toContain('null');
  });

  it('có scope_disclaimer thì dùng nội dung đó thay câu mặc định', async () => {
    const root = await renderComponent(TopicList, {
      topics: ['Công việc'],
      scopeDisclaimerHtml: '<p>Không nhận câu hỏi về <strong>người yêu</strong>.</p>',
    });
    const note = root.querySelector('[role="note"]')!;
    expect(note.querySelector('strong')!.text).toBe('người yêu');
    expect(text(note)).not.toContain(DEFAULT_BOUNDARY);
  });

  it('tiêu đề, danh sách chủ đề theo thứ tự; không có chủ đề thì bỏ danh sách, vẫn có ranh giới', async () => {
    const root = await renderComponent(TopicList, { topics: TOPICS, scopeDisclaimerHtml: null });
    expect(text(root.querySelector('h2'))).toBe('Chủ đề bạn có thể hỏi');
    expect(root.querySelectorAll('.topic-list li').map((li) => text(li))).toEqual(TOPICS);

    const empty = await renderComponent(TopicList, { topics: [], scopeDisclaimerHtml: null });
    expect(empty.querySelector('.topic-list')).toBeNull();
    expect(empty.querySelector('[role="note"]')).not.toBeNull();
  });
});

describe('TermsBlock', () => {
  it('render hai khoá; khoá NULL thì bỏ phần đó; cả hai NULL thì không render gì', async () => {
    const both = await renderComponent(TermsBlock, {
      resultDeliveryHtml: '<p>Nhận kết quả.</p>',
      paymentSummaryHtml: '<p>Thanh toán.</p>',
    });
    expect(both.querySelectorAll('.terms .prose')).toHaveLength(2);
    expect(both.querySelector('.terms .prose.policy')!.text).toContain('Thanh toán.');

    const one = await renderComponent(TermsBlock, {
      resultDeliveryHtml: null,
      paymentSummaryHtml: '<p>Thanh toán.</p>',
    });
    expect(one.querySelectorAll('.terms .prose')).toHaveLength(1);

    const none = await renderComponent(TermsBlock, {
      resultDeliveryHtml: null,
      paymentSummaryHtml: null,
    });
    expect(none.querySelector('.terms')).toBeNull();
  });
});

describe('PackagesIndexContent (PG-03)', () => {
  it('thứ tự khối: PageIntro, chủ đề trước danh sách gói, rồi #nhan-ket-qua', async () => {
    const root = await renderIndex();
    expect(text(root.querySelector('h1'))).toBe('Gói dịch vụ');
    expect(root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'))).toEqual(
      ['#chu-de', '#nhan-ket-qua'],
    );
    const html = root.toString();
    const topicsAt = html.indexOf('id="chu-de"');
    const packagesAt = html.indexOf('class="pkg-groups"');
    const termsAt = html.indexOf('id="nhan-ket-qua"');
    expect(topicsAt).toBeGreaterThan(0);
    expect(packagesAt).toBeGreaterThan(topicsAt);
    expect(termsAt).toBeGreaterThan(packagesAt);
  });

  it('liệt kê chủ đề và câu không xem tình cảm (mặc định khi scope_disclaimer NULL)', async () => {
    const root = await renderIndex();
    expect(root.querySelectorAll('#chu-de .topic-list li').map((li) => text(li))).toEqual(TOPICS);
    expect(text(root.querySelector('#chu-de'))).toContain('Áp dụng cho mọi gói.');
    const note = text(root.querySelector('#chu-de [role="note"]'));
    expect(note).toContain(DEFAULT_LEAD);
    expect(note).toContain(DEFAULT_BOUNDARY);
  });

  it('nhóm theo thứ tự, gói là bản đầy đủ; nhóm một gói ẩn tên bằng .sr-only, vẫn là nhãn của ul (DS-124)', async () => {
    const root = await renderIndex();
    const groups = root.querySelectorAll('.pkg-group');
    expect(groups).toHaveLength(2);
    const [first, second] = groups;
    const title1 = first!.querySelector('.pkg-group-title')!;
    expect(title1.classList.contains('sr-only')).toBe(false);
    expect(first!.querySelector('ul')!.getAttribute('aria-labelledby')).toBe(title1.id);
    const title2 = second!.querySelector('.pkg-group-title')!;
    expect(title2.classList.contains('sr-only')).toBe(true);
    expect(text(title2)).toBe('Nhóm nhom-2');
    expect(second!.querySelector('ul')!.getAttribute('aria-labelledby')).toBe(title2.id);
    expect(root.querySelectorAll('article.pkg.pkg--entry')).toHaveLength(3);
    // Không có nút Đặt lịch mở form trên danh mục (Q-M22).
    expect(bookingLinks(root)).toHaveLength(0);
  });

  it('khối #nhan-ket-qua: ReaderListLink, result_delivery và payment_summary, link Xem các bước đăng ký', async () => {
    const root = await renderIndex();
    const section = root.querySelector('#nhan-ket-qua')!;
    const readerList = section
      .querySelectorAll('a')
      .find((a) => text(a) === 'Chọn Reader và đặt lịch');
    expect(readerList!.getAttribute('href')).toBe('/ve-chung-toi#reader');
    expect(text(section)).toContain('Cùng một gói, mỗi Reader một cách đọc');
    expect(text(section.querySelector('.terms'))).toContain('Nhận kết quả qua email sau 3–5 ngày.');
    expect(text(section.querySelector('.terms .policy'))).toContain(
      'Thanh toán bằng chuyển khoản.',
    );
    const steps = section.querySelectorAll('a').find((a) => text(a) === 'Xem các bước đăng ký');
    expect(steps!.getAttribute('href')).toBe('/quy-trinh');
  });

  it('result_delivery và payment_summary cùng NULL: bỏ cột Nhận kết quả, vẫn giữ ReaderListLink', async () => {
    const root = await renderIndex({ resultDeliveryHtml: null, paymentSummaryHtml: null });
    const section = root.querySelector('#nhan-ket-qua')!;
    expect(section.querySelector('.terms')).toBeNull();
    expect(text(section)).not.toContain('Nhận kết quả và thanh toán');
    expect(text(section)).toContain('Chọn Reader và đặt lịch');
    // Link nhảy "Cách nhận kết quả" cũng bỏ theo cột.
    expect(root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'))).toEqual(
      ['#chu-de'],
    );
  });

  it('không có gói, có Messenger: "Các gói đang được cập nhật." + nút Messenger; chủ đề và kết quả vẫn hiện', async () => {
    const root = await renderIndex({ categories: [] });
    const empty = root.querySelector('#goi .empty')!;
    expect(text(empty)).toContain('Các gói đang được cập nhật.');
    expect(empty.querySelector('a')!.getAttribute('href')).toBe(MESSENGER);
    expect(root.querySelector('.pkg-groups')).toBeNull();
    expect(root.querySelector('#chu-de [role="note"]')).not.toBeNull();
    expect(root.querySelector('#nhan-ket-qua .terms')).not.toBeNull();
  });

  it('không có gói, không có Messenger: câu không nhắc Messenger + link "Xem cách đăng ký"', async () => {
    const root = await renderIndex({ categories: [], links: { ...links, messengerUrl: null } });
    const empty = root.querySelector('#goi .empty')!;
    expect(text(empty)).toContain('Các gói đang được cập nhật.');
    expect(text(empty)).not.toContain('Messenger');
    const a = empty.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('/quy-trinh');
    expect(text(a)).toBe('Xem cách đăng ký');
  });
});
