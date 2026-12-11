// Trang chủ, Quy trình, Hướng dẫn trải bài (T5.4; PG-01, PG-05, PG-06; CMP-25, CMP-26,
// CMP-38 đến CMP-44), render bằng Container trong Node. Test bắt buộc 2: nút ở Trang chủ và trang
// Quy trình dẫn tới danh sách Reader, không mở Google Form.
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import GuideSection from '../../src/components/public/GuideSection.astro';
import GuidesContent from '../../src/components/public/GuidesContent.astro';
import HomeContent from '../../src/components/public/HomeContent.astro';
import ProcessContent from '../../src/components/public/ProcessContent.astro';
import ReaderSummary from '../../src/components/public/ReaderSummary.astro';
import TopicCountList from '../../src/components/public/TopicCountList.astro';
import type {
  CategoryView,
  GuideView,
  GuidesPageView,
  HomePageView,
  ProcessContentView,
  ProcessPageView,
  ReaderView,
  SiteLinks,
} from '../../src/shared/views';
import { renderComponent } from './helpers/render';

const FORM = 'https://forms.gle/abc';
const MESSENGER = 'https://m.me/themasterstarot';
const READER_LIST = '/ve-chung-toi#reader';
const CTA = 'Chọn Reader và đặt lịch';
const STEP_1 = 'Chọn gói trải nghiệm, reader và điền form đăng ký.';
const REPEAT_RULE = 'Không chọn trùng số trong cùng một chủ đề.';

const links = (patch: Partial<SiteLinks> = {}): SiteLinks => ({
  bookingFormUrl: FORM,
  fanpageUrl: null,
  messengerUrl: MESSENGER,
  contactEmail: null,
  ...patch,
});

const reader = (id: string, name: string, patch: Partial<ReaderView> = {}): ReaderView => ({
  id,
  displayName: name,
  lineageName: 'Trung Hoa',
  lineageFigure: 'Đạo Trương Quả Lão',
  shortBio: `Mô tả ngắn của ${name}.`,
  fullBioHtml: `<p>Mô tả dài của ${name}.</p>`,
  specialties: ['Công việc'],
  suitedAudience: ['Dân công sở'],
  tools: ['Tarot Kinh Dịch', 'bộ Buddha'],
  thumbnail: { url: `https://media.example.test/images/${id}.webp`, width: 700, height: 1200 },
  introAudio: { url: `https://media.example.test/audio/${id}-intro.mp3` },
  connectionAudio: null,
  introIsConnection: false,
  deckPhotos: [],
  ...patch,
});

const READERS = [
  reader('meo', 'Mèo'),
  reader('lan-uyen', 'Lan Uyên'),
  reader('jane', 'Jane'),
  reader('minh', 'Minh'),
];

const CATEGORIES: CategoryView[] = [
  {
    id: 'nhom-1',
    name: 'Nhóm một',
    packages: [
      {
        id: 'tarot-basic',
        name: 'Tarot basic',
        summary: '1–3 câu hỏi đơn giản và ngắn',
        priceVnd: 99000,
        maxQuestions: 3,
        deliverables: ['audio'],
        readers: [],
        hasNoReaders: true,
      },
    ],
  },
];

const tarot = (patch: Partial<GuideView> = {}): GuideView => ({
  method: 'tarot',
  anchor: 'tarot',
  title: 'Tarot',
  author: null,
  optionReaderDrawsHtml: '<p>Reader rút bài cho bạn.</p>\n',
  optionSelfDrawHtml: '<p>Bộ bài có 78 lá tương ứng với các con số từ 0–77.</p>\n',
  optionSelfDrawAfterHtml: null,
  topicCounts: [
    { topic: 'Công việc – tài chính', count: 4 },
    { topic: 'Mối quan hệ', count: 5 },
    { topic: 'Phát triển bản thân', count: 7 },
  ],
  bodyHtml: null,
  infographics: [],
  ...patch,
});

const astrology = (patch: Partial<GuideView> = {}): GuideView => ({
  method: 'astrology',
  anchor: 'ban-do-sao',
  title: 'Bản đồ sao',
  author: 'UP',
  optionReaderDrawsHtml: '<p>Gửi ngày giờ sinh.</p>\n',
  optionSelfDrawHtml: null,
  optionSelfDrawAfterHtml: null,
  topicCounts: [],
  bodyHtml: '<p>Phần mở đầu.</p>\n',
  infographics: [],
  ...patch,
});

const iChing = (patch: Partial<GuideView> = {}): GuideView => ({
  method: 'i_ching',
  anchor: 'kinh-dich',
  title: 'Kinh Dịch',
  author: 'Mèo',
  optionReaderDrawsHtml: '<p>Mèo gieo quẻ cho bạn.</p>\n',
  optionSelfDrawHtml: '<p>Tự gieo quẻ.</p>\n',
  optionSelfDrawAfterHtml: null,
  topicCounts: [],
  bodyHtml: null,
  infographics: [{ url: 'https://media.example.test/images/kd-1.webp', width: 800, height: 1000 }],
  ...patch,
});

const processContent = (patch: Partial<ProcessContentView> = {}): ProcessContentView => ({
  processStepsHtml: `<ul>\n<li>Bước 1: ${STEP_1}</li>\n<li>Bước 2: B</li>\n</ul>\n<p>Sau đó.</p>\n`,
  processSteps: {
    stepsHtml: [STEP_1, 'Hoàn tất <strong>thanh toán</strong>.'],
    afterHtml: '<p>Nghe lại bất cứ lúc nào.</p>\n',
  },
  readerChoiceGuidanceHtml:
    '<p>Chọn Reader mà bạn được chạm vì bất cứ điều gì:</p>\n<p><em>Bí quyết là chú ý vào trực giác.</em></p>\n',
  resultDeliveryHtml: '<p>Thời gian gửi trả kết quả là 3–5 ngày.</p>\n',
  energyConnectionHtml: '<p>Kết nối năng lượng với Reader.</p>\n',
  paymentSummaryHtml:
    '<p>Đăng ký sẽ bị huỷ nếu sau 3 ngày chưa thanh toán. Không hoàn tiền khi Reader đã bắt đầu trải bài.</p>\n',
  ...patch,
});

const homeView = (patch: Partial<HomePageView> = {}): HomePageView => ({
  ...processContent(),
  taglineLines: ['Bạn đang ở đúng nơi,', 'làm đúng việc bạn cần làm,', 'và gặp đúng người.'],
  missionHtml: '<p>Sứ mệnh của nhóm.</p>\n',
  readingPrinciplesHtml: null,
  scopeDisclaimerHtml: null,
  readers: READERS,
  categories: CATEGORIES,
  topics: ['Phát triển bản thân', 'Công việc'],
  guides: [tarot()],
  links: links(),
  ...patch,
});

const processView = (
  patch: Partial<ProcessContentView> = {},
  linkPatch: Partial<SiteLinks> = {},
): ProcessPageView => ({ ...processContent(patch), links: links(linkPatch) });

const ALL_NULL: Partial<ProcessContentView> = {
  processStepsHtml: null,
  processSteps: null,
  readerChoiceGuidanceHtml: null,
  resultDeliveryHtml: null,
  energyConnectionHtml: null,
  paymentSummaryHtml: null,
};

const renderHome = (patch: Partial<HomePageView> = {}) =>
  renderComponent(HomeContent, { view: homeView(patch) });
const renderProcess = (patch: Partial<ProcessContentView> = {}, l: Partial<SiteLinks> = {}) =>
  renderComponent(ProcessContent, { view: processView(patch, l) });
const renderGuides = (guides: GuideView[]) =>
  renderComponent(GuidesContent, { view: { guides, links: links() } satisfies GuidesPageView });
const text = (el: HTMLElement | null) => el?.text.replace(/\s+/g, ' ').trim() ?? '';

/** Test bắt buộc 2: mọi nút đặt lịch dẫn tới danh sách Reader; không có link form, không có "Đặt lịch". */
function expectReaderListOnly(root: HTMLElement): void {
  const anchors = root.querySelectorAll('a');
  const ctas = anchors.filter((a) => text(a) === CTA);
  expect(ctas.length).toBeGreaterThan(0);
  for (const a of ctas) {
    expect(a.getAttribute('href')).toBe(READER_LIST);
    expect(a.getAttribute('target')).toBeUndefined();
  }
  expect(anchors.filter((a) => text(a) === 'Đặt lịch')).toHaveLength(0);
  expect(root.toString()).not.toContain(FORM);
  expect(root.toString()).not.toContain('forms.gle');
}

describe('Trang chủ (HomeContent, PG-01)', () => {
  it('nút "Chọn Reader và đặt lịch" ở Trang chủ dẫn tới danh sách Reader, không dùng link form', async () => {
    const root = await renderHome();
    expectReaderListOnly(root);
    // Khối mở đầu và khối Cách đăng ký (F-H04).
    expect(root.querySelector('.hero-actions a.btn-gold')?.getAttribute('href')).toBe(READER_LIST);
    expect(root.querySelector('#quy-trinh a.btn-gold')?.getAttribute('href')).toBe(READER_LIST);
  });

  it('tagline trong h1.tagline, mỗi dòng một span (thụt treo như bản mẫu), không có khối', async () => {
    const root = await renderHome();
    const h1 = root.querySelectorAll('h1');
    expect(h1).toHaveLength(1);
    expect(h1[0]!.classList.contains('tagline')).toBe(true);
    expect(h1[0]!.querySelector('p')).toBeNull();
    expect(h1[0]!.querySelectorAll('span').map((s) => s.text)).toEqual([
      'Bạn đang ở đúng nơi,',
      'làm đúng việc bạn cần làm,',
      'và gặp đúng người.',
    ]);
  });

  it('tagline là chữ thường: ký tự Markdown, HTML hiện nguyên văn, không thành thẻ', async () => {
    const root = await renderHome({ taglineLines: ['# Một <b>đậm</b>'] });
    const h1 = root.querySelector('h1.tagline')!;
    expect(h1.querySelector('b, h3')).toBeNull();
    expect(text(h1)).toBe('# Một <b>đậm</b>');
  });

  it('tagline NULL: h1 dùng câu mặc định trong i18n', async () => {
    const root = await renderHome({ taglineLines: null });
    expect(text(root.querySelector('h1.tagline'))).toBe(
      'Bạn đang ở đúng nơi, làm đúng việc bạn cần làm, và gặp đúng người mà bạn cần gặp.',
    );
  });

  it('bộ bài khối mở đầu: tối đa 3 Reader đầu theo sort_order, mỗi lá dẫn tới hồ sơ', async () => {
    const root = await renderHome();
    const spread = root.querySelector('.spread')!;
    expect(spread.getAttribute('data-count')).toBe('3');
    const cards = spread.querySelectorAll('a.tcard');
    expect(cards.map((a) => a.getAttribute('href'))).toEqual([
      '/ve-chung-toi#reader-meo',
      '/ve-chung-toi#reader-lan-uyen',
      '/ve-chung-toi#reader-jane',
    ]);
    expect(text(cards[0]!)).toBe('Mèo Trung Hoa , xem hồ sơ');
  });

  it('không có Reader: bỏ bộ bài, khối Về chúng tôi là EmptyState, nút vẫn còn', async () => {
    const root = await renderHome({ readers: [] });
    expect(root.querySelector('.spread')).toBeNull();
    expect(root.querySelector('.hero-grid')?.getAttribute('data-readers')).toBe('0');
    expect(root.querySelector('.reader-list')).toBeNull();
    const empty = root.querySelector('#ve-chung-toi .empty')!;
    expect(text(empty)).toContain('Các Reader đang chuẩn bị hồ sơ.');
    expect(empty.querySelector(`a[href="${MESSENGER}"]`)).not.toBeNull();
    expectReaderListOnly(root);
  });

  it('Trang chủ: Reader rút gọn có link "Xem hồ sơ và đặt lịch" tới /ve-chung-toi#reader-<id>', async () => {
    const root = await renderHome();
    const more = root.querySelectorAll('a.reader-more');
    expect(more.map((a) => a.getAttribute('href'))).toEqual(
      READERS.map((r) => `/ve-chung-toi#reader-${r.id}`),
    );
    expect(more.every((a) => text(a) === 'Xem hồ sơ và đặt lịch')).toBe(true);
    expect(more[0]!.getAttribute('aria-label')).toBe('Xem hồ sơ và đặt lịch với Mèo');
  });

  it('sứ mệnh NULL: bỏ câu dẫn, giữ h2, danh sách Reader và link sang Về chúng tôi', async () => {
    const withMission = await renderHome();
    expect(text(withMission.querySelector('#ve-chung-toi'))).toContain('Sứ mệnh của nhóm.');
    const root = await renderHome({ missionHtml: null });
    const about = root.querySelector('#ve-chung-toi')!;
    expect(text(about.querySelector('h2'))).toBe('Về chúng tôi');
    expect(about.querySelector('.prose')).toBeNull();
    expect(about.querySelectorAll('.reader')).toHaveLength(4);
    expect(about.querySelector('a[href="/ve-chung-toi"]')).not.toBeNull();
  });

  it('Trang chủ: nguyên tắc trải bài NULL thì không có tiêu đề mục đó', async () => {
    const hidden = await renderHome();
    expect(hidden.toString()).not.toContain('Nguyên tắc trải bài');
    expect(hidden.querySelector('#nguyen-tac')).toBeNull();
    const shown = await renderHome({ readingPrinciplesHtml: '<p>Nguyên tắc một.</p>\n' });
    const section = shown.querySelector('#nguyen-tac')!;
    expect(text(section.querySelector('h2'))).toBe('Nguyên tắc trải bài');
    expect(text(section)).toContain('Nguyên tắc một.');
  });

  it('Trang chủ có thẻ gói dẫn tới trang gói và khối thông điệp vũ trụ', async () => {
    const root = await renderHome();
    expect(root.querySelector('#goi a.pkg-link')?.getAttribute('href')).toBe(
      '/dich-vu/tarot-basic',
    );
    expect(root.querySelector('[data-blessing]')).not.toBeNull();
    // Thứ tự khối DS-120: mở đầu → thông điệp → Về chúng tôi → gói → Cách đăng ký.
    const ids = root.querySelectorAll('main > section, section').map((s) => s.id || s.classNames);
    const order = ['hero', 'thong-diep', 've-chung-toi', 'goi', 'quy-trinh'].map((id) =>
      ids.findIndex((x) => x.includes(id)),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('không có gói đang bật: khối gói hiện EmptyState, chủ đề và ranh giới vẫn hiện', async () => {
    const root = await renderHome({ categories: [] });
    const goi = root.querySelector('#goi')!;
    expect(goi.querySelector('.pkg')).toBeNull();
    expect(text(goi)).toContain('Các gói đang được cập nhật.');
    expect(goi.querySelector('[role="note"]')).not.toBeNull();
  });

  it('Trang chủ: scope_disclaimer NULL vẫn hiện câu "Không xem về tình cảm."', async () => {
    const root = await renderHome({ scopeDisclaimerHtml: null });
    expect(text(root.querySelector('#goi [role="note"]'))).toContain('Không xem về tình cảm.');
  });

  it('Trang chủ hiện result_delivery và payment_summary cùng nội dung với trang Quy trình', async () => {
    const home = await renderHome();
    const process = await renderProcess();
    for (const fragment of ['3–5 ngày', 'Không hoàn tiền khi Reader đã bắt đầu trải bài.']) {
      expect(text(home.querySelector('#quy-trinh .terms'))).toContain(fragment);
      expect(text(process)).toContain(fragment);
    }
  });

  it('Cách đăng ký ở Trang chủ: các bước tách theo D-07, câu chọn Reader trong figure.intuition', async () => {
    const root = await renderHome();
    const steps = root.querySelectorAll('#quy-trinh ol.steps > li');
    expect(steps).toHaveLength(2);
    expect(text(steps[0]!.querySelector('.step-text'))).toBe(`Bước 1: ${STEP_1}`);
    expect(steps[1]!.querySelector('.step-text strong')).not.toBeNull();
    expect(text(root.querySelector('#quy-trinh figure.intuition'))).toContain(
      'Chọn Reader mà bạn được chạm',
    );
  });

  it('Trang chủ: tóm tắt hướng dẫn chỉ có các mục trong view.guides', async () => {
    const root = await renderHome();
    const guides = root.querySelector('#quy-trinh .guides')!;
    expect(guides.querySelectorAll('details')).toHaveLength(1);
    expect(text(guides)).toContain('Tarot');
    expect(text(guides)).not.toContain('Bản đồ sao');
    expect(text(guides)).not.toContain('Kinh Dịch');
    expect(root.querySelector('#ban-do-sao')).toBeNull();
    expect(root.querySelector('#kinh-dich')).toBeNull();
    expect(root.toString()).not.toContain('Đang cập nhật');
    expect(guides.querySelector('a[href="/huong-dan-trai-bai"]')).not.toBeNull();
    // Bản gọn vẫn có số lá theo chủ đề và quy tắc không trùng số, một lần.
    expect(guides.querySelectorAll('.count-list > li')).toHaveLength(3);
    expect(text(guides).split(REPEAT_RULE)).toHaveLength(2);
  });
});

describe('ReaderSummary (CMP-26)', () => {
  it('lá bài, tên, dòng chảy, công cụ, audio giới thiệu; không có nút Đặt lịch (DS-121)', async () => {
    const root = await renderComponent(ReaderSummary, { reader: READERS[0] });
    expect(text(root.querySelector('.reader-name'))).toBe('Mèo');
    const kv = root.querySelectorAll('.kv > div');
    expect(kv.map((row) => text(row.querySelector('dt')))).toEqual(['Dòng chảy', 'Công cụ']);
    expect(text(kv[0]!.querySelector('dd'))).toBe('Trung Hoa, Đạo Trương Quả Lão');
    expect(kv[1]!.querySelectorAll('dd li').map(text)).toEqual(['Tarot Kinh Dịch', 'bộ Buddha']);
    expect(root.querySelector('audio')?.getAttribute('src')).toBe(
      'https://media.example.test/audio/meo-intro.mp3',
    );
    const card = root.querySelector('a.tcard')!;
    expect(card.getAttribute('aria-hidden')).toBe('true');
    expect(card.getAttribute('tabindex')).toBe('-1');
    expect(root.querySelectorAll('a').filter((a) => text(a) === 'Đặt lịch')).toHaveLength(0);
  });

  it('audio giới thiệu cùng file hướng dẫn kết nối: nhãn gộp (DS-128)', async () => {
    const root = await renderComponent(ReaderSummary, {
      reader: reader('meo', 'Mèo', { introIsConnection: true }),
    });
    expect(text(root.querySelector('.audio-label'))).toBe('Nghe giới thiệu và hướng dẫn kết nối');
  });
});

describe('Quy trình (ProcessContent, PG-05)', () => {
  it('nút "Chọn Reader và đặt lịch" ở trang Quy trình dẫn tới danh sách Reader', async () => {
    const root = await renderProcess();
    expectReaderListOnly(root);
    expect(root.querySelector('#cac-buoc a.btn-gold')?.getAttribute('href')).toBe(READER_LIST);
    expect(root.querySelector('#bat-dau a.btn-gold')?.getAttribute('href')).toBe(READER_LIST);
  });

  it('bước 1 đúng câu khách sửa (BR-17), không lặp chữ "Bước 1:"', async () => {
    const root = await renderProcess();
    const first = root.querySelector('ol.steps > li')!;
    expect(text(first.querySelector('.step-text'))).toBe(`Bước 1: ${STEP_1}`);
    expect(text(first.querySelector('.sr-only'))).toBe('Bước 1:');
    expect(first.querySelector('.step-no')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.toString().split('Bước 1:')).toHaveLength(2);
    expect(text(root.querySelector('.steps-after'))).toBe('Nghe lại bất cứ lúc nào.');
  });

  it('thứ tự khối PG-05: các bước → kết nối → thanh toán → nhận kết quả → bắt đầu; nền xen kẽ', async () => {
    const root = await renderProcess();
    const sections = root.querySelectorAll('section.section');
    expect(sections.map((s) => s.id)).toEqual([
      'cac-buoc',
      'ket-noi',
      'thanh-toan',
      'nhan-ket-qua',
      'bat-dau',
    ]);
    expect(sections.map((s) => s.classList.contains('band'))).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
    expect(text(root.querySelector('#thanh-toan'))).toContain(
      'Đăng ký sẽ bị huỷ nếu sau 3 ngày chưa thanh toán. Không hoàn tiền khi Reader đã bắt đầu trải bài.',
    );
    expect(text(root.querySelector('#ket-noi .chapter-step'))).toBe(
      'Thuộc bước 1, trước khi điền form',
    );
    expect(root.querySelector('#thanh-toan .chapter-mark')?.text.trim()).toBe('3');
    expect(root.querySelector('#nhan-ket-qua .chapter-mark')?.text.trim()).toBe('5');
    expect(root.querySelector('#ket-noi a[href="/huong-dan-trai-bai"]')).not.toBeNull();
    // Link nhảy trong PageIntro tới hai mục đang hiện.
    const jumps = root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'));
    expect(jumps).toEqual(['#thanh-toan', '#nhan-ket-qua', '/huong-dan-trai-bai']);
  });

  it('khi mọi khoá nội dung NULL → chỉ còn PageIntro và StartBlock', async () => {
    const root = await renderProcess(ALL_NULL);
    expect(root.querySelectorAll('section').map((s) => s.id || 'page-intro')).toEqual([
      'page-intro',
      'bat-dau',
    ]);
    expect(root.querySelector('#bat-dau a.btn-gold')?.getAttribute('href')).toBe(READER_LIST);
    expect(text(root.querySelector('#bat-dau h2'))).toBe('Sẵn sàng chọn Reader?');
    expect(root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'))).toEqual(
      ['/huong-dan-trai-bai'],
    );
    expectReaderListOnly(root);
  });

  it('processSteps = null → không có thẻ bước, không có thẻ số ở các chapter', async () => {
    const root = await renderProcess({ processSteps: null, processStepsHtml: null });
    expect(root.querySelector('.steps')).toBeNull();
    expect(root.querySelector('.chapter-mark')).toBeNull();
    expect(root.querySelector('.chapter-step')).toBeNull();
    // Đoạn chọn Reader vẫn còn nên khối các bước vẫn hiện với nút.
    expect(root.querySelector('#cac-buoc figure.intuition')).not.toBeNull();
  });

  it('process_steps không mở đầu bằng danh sách → hiện văn xuôi, không có thẻ bước', async () => {
    const root = await renderProcess({
      processSteps: null,
      processStepsHtml: '<p>Điền form rồi chờ email.</p>\n',
    });
    expect(root.querySelector('.steps')).toBeNull();
    expect(text(root.querySelector('#cac-buoc'))).toContain('Điền form rồi chờ email.');
  });

  it('messengerUrl = null → không có AskMessenger; có thì nút mở Messenger ở tab mới', async () => {
    const withMsg = await renderProcess();
    const ask = withMsg.querySelector('#thanh-toan .ask a')!;
    expect(ask.getAttribute('href')).toBe(MESSENGER);
    expect(ask.getAttribute('target')).toBe('_blank');
    const root = await renderProcess({}, { messengerUrl: null });
    expect(root.querySelector('.ask')).toBeNull();
    expect(root.toString()).not.toContain('m.me');
  });

  it('payment_summary NULL → bỏ mục thanh toán và link nhảy; nền xen kẽ tính lại', async () => {
    const root = await renderProcess({ paymentSummaryHtml: null });
    const sections = root.querySelectorAll('section.section');
    expect(sections.map((s) => s.id)).toEqual(['cac-buoc', 'ket-noi', 'nhan-ket-qua', 'bat-dau']);
    expect(sections.map((s) => s.classList.contains('band'))).toEqual([false, true, false, true]);
    expect(root.querySelector('a[href="#thanh-toan"]')).toBeNull();
  });
});

describe('GuideSection (CMP-43) và TopicCountList (CMP-44)', () => {
  it('GuideSection là <details> với id theo anchor', async () => {
    const root = await renderComponent(GuideSection, { guide: iChing() });
    const details = root.querySelector('details')!;
    expect(details.id).toBe('kinh-dich');
    expect(details.getAttribute('open')).toBeUndefined();
    expect(text(details.querySelector('summary'))).toBe('Kinh Dịch');
    expect(text(details.querySelector('.guide-author'))).toBe('Hướng dẫn do Mèo viết.');
    const titles = details.querySelectorAll('h3.opt-title').map(text);
    expect(titles).toEqual(['Cách 1: Reader rút bài cho bạn', 'Cách 2: Bạn tự bốc bài']);
    const img = details.querySelector('.ginfo img')!;
    expect(img.getAttribute('alt')).toBe('Ảnh hướng dẫn bốc bài Kinh Dịch, ảnh 1');
    expect(details.querySelector('a.ginfo')?.getAttribute('target')).toBe('_blank');
  });

  it('không có Cách 2 thì không có chữ "hoặc"; không có người viết thì không có dòng đó', async () => {
    const root = await renderComponent(GuideSection, { guide: astrology({ author: null }) });
    expect(root.querySelector('.opt-or')).toBeNull();
    expect(root.querySelectorAll('.opt')).toHaveLength(1);
    expect(root.querySelector('.guide-author')).toBeNull();
    expect(root.querySelector('.ginfo-block')).toBeNull();
    expect(text(root)).toContain('Phần mở đầu.');
  });

  it('Tarot có TopicCountList 4/5/7, câu "0–77" và quy tắc không chọn trùng số (một lần)', async () => {
    const root = await renderComponent(GuideSection, { guide: tarot() });
    const rows = root.querySelectorAll('.count-list > li');
    expect(rows.map((li) => text(li.querySelector('.count-topic')))).toEqual([
      'Công việc – tài chính',
      'Mối quan hệ',
      'Phát triển bản thân',
    ]);
    expect(rows.map((li) => text(li.querySelector('.count-n')))).toEqual(['4 số', '5 số', '7 số']);
    expect(rows.map((li) => li.querySelectorAll('.count-cards i').length)).toEqual([4, 5, 7]);
    expect(rows[0]!.querySelector('.count-cards')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(root)).toContain('0–77');
    expect(root.querySelector('.deck-range')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(root).toLowerCase()).toContain('không chọn trùng số');
    expect(text(root).split(REPEAT_RULE)).toHaveLength(2);
  });

  it('Cách 2 đã viết quy tắc không trùng số (sau danh sách): giữ chữ của admin ở dưới danh sách, không thêm RuleNote', async () => {
    const seedRule = 'Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.';
    const guide = tarot({ optionSelfDrawAfterHtml: `<p>${seedRule}</p>\n` });
    for (const root of [
      await renderComponent(GuideSection, { guide }),
      await renderComponent(GuideSection, { guide, compact: true }),
    ]) {
      expect(text(root)).toContain(seedRule);
      expect(text(root)).not.toContain(REPEAT_RULE);
      expect(root.querySelector('.rule-note')).toBeNull();
      expect(root.querySelectorAll('.count-list > li')).toHaveLength(3);
      expect(text(root).match(/trùng/g)).toHaveLength(1);
      // Thứ tự như admin viết: câu mở đầu, danh sách số lá, rồi câu lưu ý.
      const html = root.toString();
      expect(html.indexOf('0–77')).toBeLessThan(html.indexOf('count-list'));
      expect(html.indexOf('count-list')).toBeLessThan(html.indexOf(seedRule));
    }
  });

  it('TopicCountList rỗng thì không render', async () => {
    const root = await renderComponent(TopicCountList, { counts: [] });
    expect(root.toString().trim()).toBe('');
  });
});

describe('Hướng dẫn trải bài (GuidesContent, PG-06)', () => {
  it('ba hướng dẫn có nội dung: ba <details> id tarot, ban-do-sao, kinh-dich và hàng link nhảy', async () => {
    const root = await renderGuides([tarot(), astrology(), iChing()]);
    expect(root.querySelectorAll('details').map((d) => d.id)).toEqual([
      'tarot',
      'ban-do-sao',
      'kinh-dich',
    ]);
    expect(root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'))).toEqual(
      ['#tarot', '#ban-do-sao', '#kinh-dich'],
    );
    expect(text(root.querySelector('h1'))).toBe('Hướng dẫn trải bài');
    expect(text(root.querySelector('h2.sr-only'))).toBe('Hướng dẫn theo từng phương pháp');
  });

  it('hướng dẫn chưa có nội dung thì không có <details> đó; còn dưới 2 mục thì không có hàng link nhảy', async () => {
    const root = await renderGuides([tarot()]);
    expect(root.querySelectorAll('details').map((d) => d.id)).toEqual(['tarot']);
    expect(root.querySelector('#ban-do-sao')).toBeNull();
    expect(root.querySelector('#kinh-dich')).toBeNull();
    expect(root.querySelector('.page-intro-links')).toBeNull();
    expect(root.toString()).not.toContain('Đang cập nhật');
    // Không có khối ĐX "Trước và sau khi bốc bài" (CMP-45, F56).
    expect(root.querySelector('.guide-aside')).toBeNull();
  });

  it('hai mục có nội dung: link nhảy chỉ tới hai mục đó', async () => {
    const root = await renderGuides([tarot(), iChing()]);
    expect(root.querySelectorAll('.page-intro-links a').map((a) => a.getAttribute('href'))).toEqual(
      ['#tarot', '#kinh-dich'],
    );
  });

  it('không có hướng dẫn nào: khối trống, không có <details>', async () => {
    const root = await renderGuides([]);
    expect(root.querySelector('details')).toBeNull();
    expect(root.querySelector('.empty')).not.toBeNull();
  });
});
