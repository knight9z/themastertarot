import { existsSync } from 'node:fs';
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import PublicLayout from '../../src/layouts/PublicLayout.astro';
import AudioPlayer from '../../src/components/public/AudioPlayer.astro';
import BookingButton from '../../src/components/public/BookingButton.astro';
import PriceTag from '../../src/components/public/PriceTag.astro';
import ReaderListLink from '../../src/components/public/ReaderListLink.astro';
import SiteFooter from '../../src/components/public/SiteFooter.astro';
import SiteHeader from '../../src/components/public/SiteHeader.astro';
import type { SiteLinks } from '../../src/shared/views';
import { renderComponent } from './helpers/render';

const links: SiteLinks = {
  bookingFormUrl: 'https://forms.gle/abc',
  fanpageUrl: 'https://www.facebook.com/themasterstarot',
  messengerUrl: 'https://m.me/themasterstarot',
  contactEmail: 'lienhe@example.com',
};

const NAV_HREFS = [
  '/ve-chung-toi',
  '/dich-vu',
  '/quy-trinh',
  '/huong-dan-trai-bai',
  '/thong-diep-vu-tru',
];

const navLinks = (root: HTMLElement, selector: string) =>
  root.querySelectorAll(`${selector} a`).filter((a) => NAV_HREFS.includes(a.getAttribute('href')!));

describe('BookingButton', () => {
  it('mở đúng link được truyền vào, tab mới, rel noopener, không có dòng phụ', async () => {
    const root = await renderComponent(BookingButton, {
      href: 'https://forms.gle/abc',
      readerName: 'Mèo',
    });
    const a = root.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('https://forms.gle/abc');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.text.trim()).toBe('Đặt lịch');
    expect(a.getAttribute('aria-label')).toMatch(/^Đặt lịch với Mèo/);
    expect(a.getAttribute('aria-label')).toContain('(mở form đăng ký ở tab mới)');
    expect(root.querySelectorAll('p')).toHaveLength(0);
  });

  it('trang gói: aria-label nêu thêm tên gói', async () => {
    const root = await renderComponent(BookingButton, {
      href: 'https://forms.gle/abc',
      readerName: 'Mèo',
      packageName: 'Tarot basic',
    });
    expect(root.querySelector('a')!.getAttribute('aria-label')).toBe(
      'Đặt lịch với Mèo, gói Tarot basic (mở form đăng ký ở tab mới)',
    );
  });
});

describe('ReaderListLink', () => {
  it('dẫn tới danh sách Reader, không dẫn tới form (test bắt buộc 2)', async () => {
    const a = (await renderComponent(ReaderListLink, {})).querySelector('a')!;
    expect(a.getAttribute('href')).toBe('/ve-chung-toi#reader');
    expect(a.text.trim()).toBe('Chọn Reader và đặt lịch');
    expect(a.classList.contains('btn-gold')).toBe(true);
    expect(a.getAttribute('target')).toBeUndefined();
  });

  it('variant="link" là link chữ .link', async () => {
    const a = (await renderComponent(ReaderListLink, { variant: 'link' })).querySelector('a')!;
    expect(a.classList.contains('link')).toBe(true);
    expect(a.classList.contains('btn')).toBe(false);
    expect(a.getAttribute('href')).toBe('/ve-chung-toi#reader');
  });
});

describe('PriceTag', () => {
  it('có giá: định dạng 99.000đ', async () => {
    const root = await renderComponent(PriceTag, { priceVnd: 99000, messengerUrl: null });
    expect(root.text).toContain('99.000đ');
    expect(root.querySelector('a')).toBeNull();
  });

  it('không giá, có Messenger: "Liên hệ" là link Messenger mở tab mới', async () => {
    const root = await renderComponent(PriceTag, {
      priceVnd: null,
      messengerUrl: 'https://m.me/themasterstarot',
    });
    const a = root.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('https://m.me/themasterstarot');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.text).toContain('Liên hệ');
    expect(a.text).toContain('(mở ở tab mới)');
  });

  it('dòng gói có packageName: aria-label nêu gói và Messenger, không còn chữ ẩn trùng', async () => {
    const root = await renderComponent(PriceTag, {
      priceVnd: null,
      messengerUrl: 'https://m.me/themasterstarot',
      packageName: 'Tarot chuyên sâu',
    });
    const a = root.querySelector('a.pkg-contact')!;
    expect(a.getAttribute('aria-label')).toBe(
      'Liên hệ qua Messenger để hỏi giá gói Tarot chuyên sâu (mở ở tab mới)',
    );
    expect(a.querySelector('.sr-only')).toBeNull();
  });

  it('không giá, không Messenger: "Liên hệ" là chữ, không có <a> (Review Focus 1)', async () => {
    const root = await renderComponent(PriceTag, { priceVnd: null, messengerUrl: null });
    expect(root.text).toContain('Liên hệ');
    expect(root.querySelector('a')).toBeNull();
    expect(root.toString()).not.toContain('href="null"');
  });

  it('maxQuestions = 3 → "Tối đa 3 câu hỏi"; null hoặc không truyền → không có dòng này', async () => {
    const three = await renderComponent(PriceTag, {
      priceVnd: 99000,
      messengerUrl: null,
      maxQuestions: 3,
    });
    expect(three.querySelector('.pkg-unit')!.text.trim()).toBe('Tối đa 3 câu hỏi');

    for (const maxQuestions of [null, undefined]) {
      const root = await renderComponent(PriceTag, {
        priceVnd: 99000,
        messengerUrl: null,
        maxQuestions,
      });
      expect(root.querySelector('.pkg-unit')).toBeNull();
      expect(root.text).not.toContain('câu hỏi');
    }
  });

  it('priceVnd = null vẫn hiện dòng số câu hỏi dưới "Liên hệ" (VAL-22)', async () => {
    for (const messengerUrl of ['https://m.me/themasterstarot', null]) {
      const root = await renderComponent(PriceTag, {
        priceVnd: null,
        messengerUrl,
        maxQuestions: 2,
      });
      const slot = root.querySelector('.price-slot')!;
      expect(slot.text).toContain('Liên hệ');
      expect(slot.lastElementChild!.classList.contains('pkg-unit')).toBe(true);
      expect(slot.lastElementChild!.text.trim()).toBe('Tối đa 2 câu hỏi');
    }
  });

  it('mặc định size = "row": .price-slot, không có .price-tag', async () => {
    const root = await renderComponent(PriceTag, { priceVnd: 99000, messengerUrl: null });
    expect(root.querySelector('.price-slot')).not.toBeNull();
    expect(root.querySelector('.price-tag')).toBeNull();
  });

  it('size = "page" có giá: .price-tag "99.000đ"', async () => {
    const root = await renderComponent(PriceTag, {
      priceVnd: 99000,
      messengerUrl: 'https://m.me/themasterstarot',
      size: 'page',
    });
    expect(root.querySelector('.price-tag')!.text.trim()).toBe('99.000đ');
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('.price-slot')).toBeNull();
  });

  it('size = "page", giá null, có Messenger: a.price-contact "Liên hệ" + "Hỏi giá qua Messenger"', async () => {
    const root = await renderComponent(PriceTag, {
      priceVnd: null,
      messengerUrl: 'https://m.me/themasterstarot',
      size: 'page',
    });
    const a = root.querySelector('a.price-contact')!;
    expect(a.getAttribute('href')).toBe('https://m.me/themasterstarot');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.querySelector('.price-tag.price-tag--contact')!.text.trim()).toBe('Liên hệ');
    expect(a.querySelector('.price-contact-hint')!.text.trim()).toBe('Hỏi giá qua Messenger');
    expect(a.text).toContain('(mở ở tab mới)');
  });

  it('size = "page", giá null, không Messenger: "Liên hệ" chữ thường, không có <a>', async () => {
    const root = await renderComponent(PriceTag, {
      priceVnd: null,
      messengerUrl: null,
      size: 'page',
    });
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('.price-tag--plain')!.text.trim()).toBe('Liên hệ');
  });
});

describe('AudioPlayer (D-06: nâng cấp dần)', () => {
  it('không JS: <audio controls preload="none" src>, nhãn nguyên văn, data-kind theo prop', async () => {
    const root = await renderComponent(AudioPlayer, {
      src: 'https://media.example/audio/meo.mp3',
      label: 'Nhãn bất kỳ truyền vào',
      kind: 'connect',
      readerName: 'Mèo',
    });
    const audio = root.querySelector('audio')!;
    expect(audio.hasAttribute('controls')).toBe(true);
    expect(audio.getAttribute('preload')).toBe('none');
    expect(audio.getAttribute('src')).toBe('https://media.example/audio/meo.mp3');
    expect(root.querySelector('.audio-label')!.text.trim()).toBe('Nhãn bất kỳ truyền vào');
    const player = root.querySelector('.audio')!;
    expect(player.getAttribute('data-kind')).toBe('connect');
    expect(player.classList.contains('audio--connect')).toBe(true);
    // Nút tự dựng có sẵn trong HTML nhưng ẩn tới khi script nâng cấp.
    expect(root.querySelector('.audio-btn')!.hasAttribute('hidden')).toBe(true);
    // Trình phát gốc có tên truy cập nêu tên Reader (NFR-04).
    expect(audio.getAttribute('aria-label')).toBe('Nghe hướng dẫn kết nối của Mèo');
  });

  it.each(['intro', 'both'] as const)('kind=%s render đúng data-kind', async (kind) => {
    const root = await renderComponent(AudioPlayer, {
      src: 'https://media.example/a.mp3',
      label: 'x',
      kind,
      readerName: 'Jane',
    });
    expect(root.querySelector('.audio')!.getAttribute('data-kind')).toBe(kind);
    expect(root.querySelector('.audio')!.classList.contains('audio--connect')).toBe(false);
    expect(root.querySelector('audio')!.getAttribute('aria-label')).toMatch(
      /^Nghe phần giới thiệu.* của Jane$/,
    );
  });
});

describe('SiteHeader', () => {
  it('đúng 5 mục, wordmark về /, mục quy trình "Cách đăng ký"', async () => {
    const root = await renderComponent(SiteHeader, { messengerUrl: links.messengerUrl });
    for (const selector of ['.nav-desktop', '#nav-sheet']) {
      const items = root.querySelectorAll(`${selector} ul a`);
      expect(items.map((a) => a.getAttribute('href'))).toEqual(NAV_HREFS);
      const process = items.find((a) => a.getAttribute('href') === '/quy-trinh')!;
      expect(process.text.trim()).toBe('Cách đăng ký');
    }
    expect(root.querySelector('.wordmark')!.getAttribute('href')).toBe('/');
    const button = root.querySelector('.menu-btn')!;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('nav-sheet');
    expect(root.querySelector('#nav-sheet')!.hasAttribute('hidden')).toBe(true);
  });

  it("current='/dich-vu' → Gói dịch vụ aria-current=page ở menu ngang và menu điện thoại", async () => {
    const root = await renderComponent(SiteHeader, {
      current: '/dich-vu',
      messengerUrl: null,
    });
    for (const selector of ['.nav-desktop', '#nav-sheet']) {
      const marked = navLinks(root, selector).filter((a) => a.hasAttribute('aria-current'));
      expect(marked.map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([
        ['/dich-vu', 'page'],
      ]);
    }
  });

  it("current='/dich-vu/x' (trang con) → aria-current=true", async () => {
    const root = await renderComponent(SiteHeader, {
      current: '/dich-vu/tarot-basic',
      messengerUrl: null,
    });
    for (const selector of ['.nav-desktop', '#nav-sheet']) {
      const a = navLinks(root, selector).find((x) => x.getAttribute('href') === '/dich-vu')!;
      expect(a.getAttribute('aria-current')).toBe('true');
    }
  });

  it('không có current → không mục nào được đánh dấu', async () => {
    const root = await renderComponent(SiteHeader, { messengerUrl: null });
    expect(root.querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('messengerUrl có → chân menu điện thoại có nút Messenger; null → không có chân menu', async () => {
    const withMessenger = await renderComponent(SiteHeader, { messengerUrl: links.messengerUrl });
    const foot = withMessenger.querySelector('.nav-sheet-foot')!;
    const a = foot.querySelector('a')!;
    expect(a.getAttribute('href')).toBe(links.messengerUrl);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');

    const without = await renderComponent(SiteHeader, { messengerUrl: null });
    expect(without.querySelector('.nav-sheet-foot')).toBeNull();
  });
});

describe('SiteFooter', () => {
  it('fanpage NULL → không có link fanpage; Messenger có → nút Messenger tới link đó', async () => {
    const root = await renderComponent(SiteFooter, { links: { ...links, fanpageUrl: null } });
    const hrefs = root.querySelectorAll('a').map((a) => a.getAttribute('href'));
    expect(hrefs).not.toContain(links.fanpageUrl);
    const messenger = root.querySelector('.footer-ask a')!;
    expect(messenger.getAttribute('href')).toBe(links.messengerUrl);
    expect(messenger.getAttribute('target')).toBe('_blank');
    expect(messenger.getAttribute('rel')).toContain('noopener');
    expect(root.querySelector(`a[href="mailto:${links.contactEmail}"]`)).not.toBeNull();
  });

  it('chỉ có Messenger: không có khối liên hệ, link NULL không thành href', async () => {
    const root = await renderComponent(SiteFooter, {
      links: { ...links, fanpageUrl: null, contactEmail: null },
    });
    expect(root.querySelector('.footer-contact')).toBeNull();
    expect(root.toString()).not.toContain('href="null"');
    expect(root.querySelectorAll('.footer-ask a')).toHaveLength(1);
  });

  it('Messenger NULL → ẩn khối hỏi Messenger', async () => {
    const root = await renderComponent(SiteFooter, { links: { ...links, messengerUrl: null } });
    expect(root.querySelector('.footer-ask')).toBeNull();
  });

  it('links = null (trang 500) → không có link liên hệ nào, vẫn có điều hướng', async () => {
    const root = await renderComponent(SiteFooter, { links: null });
    expect(root.querySelector('.footer-ask')).toBeNull();
    expect(root.querySelector('.footer-contact')).toBeNull();
    expect(navLinks(root, '.footer-nav')).toHaveLength(5);
  });

  it('điều hướng chân trang 5 mục, đánh dấu mục hiện tại', async () => {
    const root = await renderComponent(SiteFooter, { links, current: '/dich-vu/tarot-basic' });
    const items = navLinks(root, '.footer-nav');
    expect(items.map((a) => a.getAttribute('href'))).toEqual(NAV_HREFS);
    expect(
      items.find((a) => a.getAttribute('href') === '/dich-vu')!.getAttribute('aria-current'),
    ).toBe('true');
    expect(root.querySelector('.footer-nav')!.getAttribute('aria-label')).toBe('Chân trang');
  });
});

describe('PublicLayout', () => {
  const props = { title: 'Gói dịch vụ', description: 'Mô tả trang', links };

  it('khung trang: lang vi, title, description, skip link, main, header, footer', async () => {
    const root = await renderComponent(PublicLayout, props);
    expect(root.querySelector('html')!.getAttribute('lang')).toBe('vi');
    expect(root.querySelector('title')!.text).toBe('Gói dịch vụ | The Masters Tarot');
    expect(root.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(
      'Mô tả trang',
    );
    expect(root.querySelector('meta[name="robots"]')).toBeNull();
    const skip = root.querySelector('a.skip-link')!;
    expect(skip.getAttribute('href')).toBe('#main');
    expect(root.querySelector('main#main')).not.toBeNull();
    expect(root.querySelector('.site-header')).not.toBeNull();
    expect(root.querySelector('.site-footer')).not.toBeNull();
  });

  it('favicon SVG tĩnh trong public/ (trình duyệt không tự gọi /favicon.ico qua Worker và D1)', async () => {
    const root = await renderComponent(PublicLayout, props);
    const icon = root.querySelector('link[rel="icon"]')!;
    expect(icon.getAttribute('href')).toBe('/favicon.svg');
    expect(icon.getAttribute('type')).toBe('image/svg+xml');
    expect(existsSync(new URL('../../public/favicon.svg', import.meta.url))).toBe(true);
  });

  it('noindex → <meta name="robots" content="noindex">', async () => {
    const root = await renderComponent(PublicLayout, { ...props, noindex: true });
    expect(root.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
  });

  it('current truyền xuống đầu trang, menu điện thoại và chân trang', async () => {
    const root = await renderComponent(PublicLayout, { ...props, current: '/dich-vu/x' });
    const marked = root.querySelectorAll('a[aria-current="true"]');
    expect(marked).toHaveLength(3);
    expect(marked.every((a) => a.getAttribute('href') === '/dich-vu')).toBe(true);
  });

  it('preload font nội dung Be Vietnam Pro 400, không preload Fraunces nghiêng', async () => {
    const root = await renderComponent(PublicLayout, props);
    const preloads = root.querySelectorAll('link[rel="preload"][as="font"]');
    expect(preloads.length).toBeGreaterThan(0);
    for (const link of preloads) {
      expect(link.getAttribute('href')).toMatch(/be-vietnam-pro-normal-400/);
      expect(link.getAttribute('type')).toBe('font/woff2');
      expect(link.hasAttribute('crossorigin')).toBe(true);
    }
  });

  it('sprite có đủ icon công khai; symbol art-* không còn mã hex thô (DS-16)', async () => {
    const root = await renderComponent(PublicLayout, props);
    const ids = root.querySelectorAll('svg symbol').map((s) => s.id);
    for (const id of [
      'i-menu',
      'i-close',
      'i-play',
      'i-pause',
      'i-chevron-right',
      'i-chevron-down',
      'i-chat',
      'i-page',
      'i-mail',
      'i-external',
      'i-boundary',
      'i-info',
      'i-wave',
      'i-spread',
      'art-greek',
      'art-egyptian',
      'art-chinese',
      'art-tarot',
      'ph-deck',
    ]) {
      expect(ids).toContain(id);
    }
    const art = root.querySelectorAll('svg symbol').filter((s) => s.id.startsWith('art-'));
    expect(art).toHaveLength(4);
    for (const symbol of art) {
      expect(symbol.toString()).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
    // Hoa văn dùng trong art-greek cũng không mã hex.
    expect(root.querySelector('pattern#meander')!.toString()).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
