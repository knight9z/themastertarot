import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import AboutContent from '../../src/components/public/AboutContent.astro';
import ReaderCard from '../../src/components/public/ReaderCard.astro';
import { detailsToOpen } from '../../src/scripts/details-anchor';
import type { AboutPageView, ReaderView } from '../../src/shared/views';
import { renderComponent } from './helpers/render';

const FORM = 'https://forms.gle/abc';

const reader: ReaderView = {
  id: 'meo',
  displayName: 'Mèo',
  lineageName: 'Trung Hoa',
  lineageFigure: 'Trương Quả Lão',
  shortBio: 'Mô tả ngắn của Mèo.',
  fullBioHtml: '<p>Mô tả <strong>dài</strong> của Mèo.</p>',
  specialties: ['Công việc', 'Phát triển bản thân'],
  suitedAudience: [],
  tools: ['Tarot Kinh Dịch', 'bộ Buddha'],
  thumbnail: { url: 'https://media.example.test/images/meo.webp', width: 700, height: 1200 },
  introAudio: { url: 'https://media.example.test/audio/meo-intro.mp3' },
  connectionAudio: null,
  introIsConnection: false,
  deckPhotos: [
    { url: 'https://media.example.test/images/tool-1.webp', width: 800, height: 1000 },
    { url: 'https://media.example.test/images/own-1.webp', width: 800, height: 1000 },
  ],
};

const render = (r: Partial<ReaderView> = {}, bookingFormUrl = FORM) =>
  renderComponent(ReaderCard, { reader: { ...reader, ...r }, bookingFormUrl });
const players = (root: HTMLElement) => root.querySelectorAll('audio');
const bookingLinks = (root: HTMLElement) =>
  root.querySelectorAll('a').filter((a) => a.text.trim() === 'Đặt lịch');

describe('ReaderCard (CMP-27)', () => {
  it('nút Đặt lịch trên thẻ Reader mở link Google Form chung lấy từ cài đặt', async () => {
    const root = await render();
    const booking = bookingLinks(root);
    expect(booking).toHaveLength(1);
    expect(booking[0]!.getAttribute('href')).toBe(FORM);
    expect(booking[0]!.getAttribute('target')).toBe('_blank');
    expect(booking[0]!.getAttribute('aria-label')).toBe(
      'Đặt lịch với Mèo (mở form đăng ký ở tab mới)',
    );
    // DS-126 đã bỏ: không có dòng phụ dưới nút.
    expect(root.querySelector('.booking p')).toBeNull();
  });

  it('article#reader-<id> có aria-labelledby trỏ tới h3 tên; dòng chảy và nhân vật', async () => {
    const root = await render();
    const card = root.querySelector('article#reader-meo')!;
    expect(card).not.toBeNull();
    const h3 = root.querySelector(`#${card.getAttribute('aria-labelledby')}`)!;
    expect(h3.tagName).toBe('H3');
    expect(h3.text.trim()).toBe('Mèo');
    expect(root.querySelector('.rcard-lineage-name')!.text.trim()).toBe('Dòng chảy Trung Hoa');
    expect(root.querySelector('.rcard-figure')!.text.trim()).toBe('Trương Quả Lão');
    expect(root.querySelector('.rcard-bio')!.text.trim()).toBe('Mô tả ngắn của Mèo.');
  });

  it('ảnh đại diện có alt nêu tên, width/height; mặc định không lazy, lazy khi được yêu cầu', async () => {
    const root = await render();
    const img = root.querySelector('.rcard-art img')!;
    expect(img.getAttribute('alt')).toBe('Ảnh đại diện của Mèo');
    expect(img.getAttribute('src')).toBe(reader.thumbnail.url);
    expect(img.getAttribute('width')).toBe('700');
    expect(img.getAttribute('height')).toBe('1200');
    expect(img.getAttribute('loading')).toBeUndefined();

    const lazy = await renderComponent(ReaderCard, { reader, bookingFormUrl: FORM, lazy: true });
    expect(lazy.querySelector('.rcard-art img')!.getAttribute('loading')).toBe('lazy');
  });

  it('phần chi tiết dùng <details>, chữ "Chi tiết", mở ra là "Thu gọn" (DS-125)', async () => {
    const root = await render();
    const summary = root.querySelector('details > summary')!;
    expect(summary.querySelector('.more-closed')!.text).toContain('Chi tiết');
    expect(summary.querySelector('.more-open')!.text).toContain('Thu gọn');
    expect(root.querySelector('details')!.hasAttribute('open')).toBe(false);
  });

  it('Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ, không nằm trong <details> (DS-127)', async () => {
    const root = await render({ suitedAudience: ['Leader, dân công sở'] });
    const facts = root.querySelector('dl.facts')!;
    expect(facts.closest('details')).toBeNull();
    expect(facts.querySelectorAll('dt').map((dt) => dt.text.trim())).toEqual([
      'Công cụ',
      'Sở trường',
      'Phù hợp với',
    ]);
    const values = facts.querySelectorAll('dd').map((dd) => dd.querySelectorAll('li').length);
    expect(values).toEqual([2, 2, 1]);
  });

  it('danh sách rỗng thì không in dòng đó, không in "null"', async () => {
    const root = await render({ suitedAudience: [], specialties: [] });
    const dts = root.querySelectorAll('dl.facts dt').map((dt) => dt.text.trim());
    expect(dts).toEqual(['Công cụ']);
    expect(root.text).not.toContain('null');
    expect(root.text).not.toContain('undefined');
  });

  it('Chi tiết có mô tả dài (Markdown đã render) và ảnh bộ bài', async () => {
    const root = await render();
    const body = root.querySelector('details .more-body')!;
    expect(body.querySelector('.prose strong')!.text).toBe('dài');
    expect(body.querySelector('.sub-title')!.text.trim()).toBe('Các bộ bài');
    expect(body.querySelectorAll('.deck-photos img')).toHaveLength(2);
  });

  it('ảnh bộ bài có alt "Ảnh bộ bài của <tên>", lazy, mở ảnh gốc ở tab mới (CMP-49)', async () => {
    const root = await render();
    const links = root.querySelectorAll('details .deck-photos a.deck-photo');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(reader.deckPhotos.map((p) => p.url));
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener');
      expect(a.querySelector('.sr-only')!.text).toBe(' (mở ảnh gốc ở tab mới)');
      const img = a.querySelector('img')!;
      expect(img.getAttribute('alt')).toBe('Ảnh bộ bài của Mèo');
      expect(img.getAttribute('loading')).toBe('lazy');
      expect(img.getAttribute('width')).toBe('800');
    }
    expect(root.querySelector('details .meta')!.text.trim()).toBe('Bấm vào ảnh để xem ảnh gốc.');
  });

  it('không có audio kết nối thì chỉ một trình phát, nhãn "Nghe giới thiệu"', async () => {
    const root = await render();
    expect(players(root)).toHaveLength(1);
    const intro = root.querySelector('.rcard-voice [data-kind="intro"]')!;
    expect(intro.querySelector('.audio-label')!.text.trim()).toBe('Nghe giới thiệu');
    expect(intro.querySelector('audio')!.getAttribute('src')).toBe(reader.introAudio.url);
    expect(root.text).not.toContain('hướng dẫn kết nối');
    expect(root.querySelector('.rule-note')).toBeNull();
  });

  it('audio kết nối cùng file: một trình phát nhãn gộp, RuleNote trong Chi tiết (DS-128, F54)', async () => {
    const root = await render({ introIsConnection: true });
    expect(players(root)).toHaveLength(1);
    const both = root.querySelector('[data-kind="both"]')!;
    expect(both.closest('details')).toBeNull();
    expect(both.text).toContain('Nghe giới thiệu và hướng dẫn kết nối');
    const note = root.querySelector('details .rule-note')!;
    expect(note).not.toBeNull();
    expect(note.text.trim()).toBe(
      'Hướng dẫn kết nối của Mèo nằm chung trong file giới thiệu ở trên. Nghe file đó trước khi bốc bài.',
    );
  });

  it('có audio kết nối riêng thì hai trình phát; trình phát kết nối trong <details>, nhãn "Nghe hướng dẫn kết nối"', async () => {
    const url = 'https://media.example.test/audio/meo-connect.mp3';
    const root = await render({ connectionAudio: { url } });
    expect(players(root)).toHaveLength(2);
    const connect = root.querySelector('[data-kind="connect"]')!;
    expect(connect.closest('details')).not.toBeNull();
    expect(connect.querySelector('.audio-label')!.text.trim()).toBe('Nghe hướng dẫn kết nối');
    expect(connect.querySelector('audio')!.getAttribute('src')).toBe(url);
    const titles = root.querySelectorAll('details .sub-title').map((h) => h.text.trim());
    expect(titles).toEqual(['Các bộ bài', 'Hướng dẫn kết nối']);
    expect(connect.closest('.sub-block')!.text).toContain(
      'Nghe trước khi bốc bài, để kết nối năng lượng với Mèo.',
    );
    expect(root.querySelector('.rule-note')).toBeNull();
  });
});

const readers: ReaderView[] = [
  reader,
  { ...reader, id: 'lan-uyen', displayName: 'Lan Uyên', introIsConnection: true },
  { ...reader, id: 'jane', displayName: 'Jane', connectionAudio: { url: 'https://m/a.mp3' } },
];

const view = (patch: Partial<AboutPageView> = {}): AboutPageView => ({
  missionHtml: '<p>Sứ mệnh của nhóm.</p>',
  philosophyHtml: '<p>Triết lý của nhóm.</p>',
  readers,
  links: {
    bookingFormUrl: FORM,
    fanpageUrl: null,
    messengerUrl: 'https://m.me/themasterstarot',
    contactEmail: null,
  },
  ...patch,
});
const renderAbout = (v: AboutPageView) => renderComponent(AboutContent, { view: v });
const linksWith = (patch: Partial<AboutPageView['links']>) => ({ ...view().links, ...patch });

describe('AboutContent (PG-02)', () => {
  it('mọi nút Đặt lịch có href đúng bằng booking_form_url; đổi giá trị thì href đổi theo', async () => {
    const first = await renderAbout(view());
    const before = bookingLinks(first);
    expect(before).toHaveLength(3);
    for (const a of before) expect(a.getAttribute('href')).toBe(FORM);

    const changed = 'https://docs.google.com/forms/d/e/moi/viewform';
    const second = await renderAbout(view({ links: linksWith({ bookingFormUrl: changed }) }));
    const after = bookingLinks(second);
    expect(after).toHaveLength(3);
    for (const a of after) expect(a.getAttribute('href')).toBe(changed);
  });

  it('PageIntro h1 "Về chúng tôi", link "Xem các Reader" tới #reader', async () => {
    const root = await renderAbout(view());
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')!.text.trim()).toBe('Về chúng tôi');
    const jump = root
      .querySelectorAll('.page-intro a')
      .find((a) => a.text.trim() === 'Xem các Reader');
    expect(jump!.getAttribute('href')).toBe('#reader');
  });

  it('danh sách có id="reader", thẻ theo thứ tự, id="reader-meo"; chỉ ảnh đầu không lazy', async () => {
    const root = await renderAbout(view());
    const section = root.querySelector('#reader')!;
    expect(section.querySelector('h2')!.text.trim()).toBe('Các Reader');
    const cards = section.querySelectorAll('ul.rcard-list.gilt-list > li > article.rcard');
    expect(cards.map((c) => c.id)).toEqual(['reader-meo', 'reader-lan-uyen', 'reader-jane']);
    const loading = cards.map((c) => c.querySelector('.rcard-art img')!.getAttribute('loading'));
    expect(loading).toEqual([undefined, 'lazy', 'lazy']);
  });

  it('#reader-meo chỉ cuộn tới thẻ, không mở Chi tiết (D-18)', async () => {
    const root = await renderAbout(view());
    expect(root.querySelector('#reader-meo')).not.toBeNull();
    const ids = root.querySelectorAll('details[id]').map((d) => d.id);
    const containerOf = (id: string) => root.getElementById(id)?.closest('details[id]')?.id ?? null;
    expect(detailsToOpen('#reader-meo', ids, containerOf)).toBeNull();
    expect(detailsToOpen('#reader', ids, containerOf)).toBeNull();
  });

  it('sứ mệnh và triết lý trên dải lilac', async () => {
    const root = await renderAbout(view());
    const band = root.querySelector('section.band.about-values')!;
    expect(band.querySelectorAll('h2.value-title').map((h) => h.text.trim())).toEqual([
      'Mục đích phục vụ',
      'Triết lý trải bài',
    ]);
    expect(band.text).toContain('Sứ mệnh của nhóm.');
    expect(band.querySelector('.value--rule')!.text).toContain('Triết lý của nhóm.');
  });

  it('sứ mệnh NULL thì không có tiêu đề "Mục đích phục vụ"; cả hai NULL thì ẩn cả dải', async () => {
    const noMission = await renderAbout(view({ missionHtml: null }));
    expect(noMission.text).not.toContain('Mục đích phục vụ');
    expect(noMission.text).toContain('Triết lý trải bài');

    const none = await renderAbout(view({ missionHtml: null, philosophyHtml: null }));
    expect(none.querySelector('.about-values')).toBeNull();
    expect(none.text).not.toContain('Triết lý trải bài');
    expect(none.querySelector('#reader h2')!.text.trim()).toBe('Các Reader');
  });

  it('0 Reader, có Messenger: giữ h2 "Các Reader", EmptyState và nút Messenger, không có Đặt lịch', async () => {
    const root = await renderAbout(view({ readers: [] }));
    const section = root.querySelector('#reader')!;
    expect(section.querySelector('h2')!.text.trim()).toBe('Các Reader');
    expect(section.querySelector('.rcard-list')).toBeNull();
    const empty = section.querySelector('.empty.empty--wide')!;
    expect(empty.querySelector('strong')!.text.trim()).toBe('Các Reader đang chuẩn bị hồ sơ.');
    expect(empty.getAttribute('data-msg')).toBe('on');
    const messenger = empty.querySelector('a')!;
    expect(messenger.getAttribute('href')).toBe('https://m.me/themasterstarot');
    expect(messenger.text).toContain('Nhắn qua Messenger');
    expect(bookingLinks(root)).toHaveLength(0);
    // Không có thẻ nào thì không có câu hướng dẫn mở chi tiết.
    expect(section.text).not.toContain('Mở phần chi tiết');
  });

  it('0 Reader, Messenger NULL: câu "Trong lúc chờ…" không nhắc Messenger, link tới /dich-vu', async () => {
    const root = await renderAbout(view({ readers: [], links: linksWith({ messengerUrl: null }) }));
    const empty = root.querySelector('#reader .empty')!;
    expect(empty.getAttribute('data-msg')).toBe('off');
    expect(empty.text).toContain('Trong lúc chờ, bạn có thể xem trước các gói dịch vụ.');
    expect(empty.text).not.toContain('Messenger');
    const link = empty.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/dich-vu');
    expect(link.text.trim()).toBe('Xem các gói dịch vụ');
    expect(bookingLinks(root)).toHaveLength(0);
  });

  it('không có chuỗi "Minh Thư", "Hiền Minh"', async () => {
    const html = (await renderAbout(view())).toString();
    expect(html).not.toContain('Minh Thư');
    expect(html).not.toContain('Hiền Minh');
  });
});
