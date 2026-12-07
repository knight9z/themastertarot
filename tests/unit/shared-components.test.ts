import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../../src/shared/markdown';
import Breadcrumb from '../../src/components/public/Breadcrumb.astro';
import CardBack from '../../src/components/public/CardBack.astro';
import ComingSoon from '../../src/components/public/ComingSoon.astro';
import EmptyState from '../../src/components/public/EmptyState.astro';
import FactList from '../../src/components/public/FactList.astro';
import Icon from '../../src/components/public/Icon.astro';
import InlineList from '../../src/components/public/InlineList.astro';
import MiniCard from '../../src/components/public/MiniCard.astro';
import MoreDetails from '../../src/components/public/MoreDetails.astro';
import NextLinks from '../../src/components/public/NextLinks.astro';
import PageIntro from '../../src/components/public/PageIntro.astro';
import Prose from '../../src/components/public/Prose.astro';
import RuleNote from '../../src/components/public/RuleNote.astro';
import TarotFrame from '../../src/components/public/TarotFrame.astro';
import { renderComponent } from './helpers/render';

describe('Breadcrumb', () => {
  it('nav "Vị trí trang", mục cuối aria-current=page không có link', async () => {
    const root = await renderComponent(Breadcrumb, {
      items: [{ label: 'Gói dịch vụ', href: '/dich-vu' }, { label: 'Tarot basic' }],
    });
    expect(root.querySelector('nav')!.getAttribute('aria-label')).toBe('Vị trí trang');
    const items = root.querySelectorAll('ol > li');
    expect(items).toHaveLength(2);
    expect(items[0]!.querySelector('a')!.getAttribute('href')).toBe('/dich-vu');
    const last = items[1]!;
    expect(last.querySelector('a')).toBeNull();
    expect(last.querySelector('[aria-current="page"]')!.text.trim()).toBe('Tarot basic');
  });
});

describe('ComingSoon', () => {
  it('hiện đúng câu "Sắp ra mắt"', async () => {
    const root = await renderComponent(ComingSoon, {});
    expect(root.querySelector('.soon')!.text.trim()).toBe('Sắp ra mắt');
  });
});

describe('EmptyState', () => {
  const base = {
    title: 'Các Reader đang chuẩn bị hồ sơ.',
    messageWithMessenger: 'Trong lúc chờ, bạn có thể nhắn cho chúng mình để được tư vấn.',
    messageWithoutMessenger: 'Trong lúc chờ, bạn có thể xem trước các gói dịch vụ.',
    fallbackLink: { label: 'Xem các gói dịch vụ', href: '/dich-vu' },
  };

  it('có messengerUrl → câu nhắc Messenger và nút Messenger mở tab mới', async () => {
    const root = await renderComponent(EmptyState, {
      ...base,
      messengerUrl: 'https://m.me/themasterstarot',
    });
    const empty = root.querySelector('.empty')!;
    expect(empty.getAttribute('data-msg')).toBe('on');
    expect(empty.text).toContain(base.title);
    expect(empty.text).toContain(base.messageWithMessenger);
    expect(empty.text).not.toContain(base.messageWithoutMessenger);
    const a = empty.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('https://m.me/themasterstarot');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.text).toContain('Nhắn qua Messenger');
  });

  it('messengerUrl null → không nhắc Messenger, dùng link nội bộ', async () => {
    const root = await renderComponent(EmptyState, { ...base, messengerUrl: null });
    const empty = root.querySelector('.empty')!;
    expect(empty.getAttribute('data-msg')).toBe('off');
    expect(empty.text).toContain(base.messageWithoutMessenger);
    expect(empty.text).not.toContain('Messenger');
    const anchors = empty.querySelectorAll('a');
    expect(anchors.map((a) => a.getAttribute('href'))).toEqual(['/dich-vu']);
  });

  it('wide → lớp .empty--wide', async () => {
    const root = await renderComponent(EmptyState, { ...base, messengerUrl: null, wide: true });
    expect(root.querySelector('.empty')!.classList.contains('empty--wide')).toBe(true);
  });
});

describe('Prose', () => {
  it('html = null → không render gì', async () => {
    const root = await renderComponent(Prose, { html: null });
    expect(root.querySelector('.prose')).toBeNull();
    expect(root.text.trim()).toBe('');
  });

  it('render HTML đã qua Markdown, biến thể policy', async () => {
    const root = await renderComponent(Prose, {
      html: '<p>Xin <strong>chào</strong></p>',
      variant: 'policy',
    });
    const prose = root.querySelector('.prose')!;
    expect(prose.classList.contains('policy')).toBe(true);
    expect(prose.querySelector('strong')!.text).toBe('chào');
  });

  it('URL trần dài (linkify) không tràn cột 360 px: body trang công khai có overflow-wrap: anywhere', async () => {
    const url = `https://example.com/${'a'.repeat(100)}`;
    expect(url.length).toBeGreaterThanOrEqual(120);
    const root = await renderComponent(Prose, { html: renderMarkdown(`Xem thêm: ${url}`) });
    // Cả URL là chữ của link, một chuỗi không có chỗ ngắt tự nhiên.
    expect(root.querySelector('.prose a')!.text).toBe(url);
    // Quy tắc đặt một lần ở body (public.css), mọi khối kế thừa: Prose, thẻ Reader, dòng gói.
    const source = readFileSync('src/styles/public.css', 'utf8');
    const bodyRule = /(?:^|\n)body\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';
    expect(bodyRule).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('biến thể lead → .prose--lead', async () => {
    const root = await renderComponent(Prose, { html: '<p>a</p>', variant: 'lead' });
    expect(root.querySelector('.prose')!.classList.contains('prose--lead')).toBe(true);
  });
});

describe('MoreDetails', () => {
  it('nhãn "Chi tiết"/"Thu gọn" kèm chữ ẩn nêu tên (DS-125)', async () => {
    const root = await renderComponent(MoreDetails, { subject: 'Mèo' });
    const details = root.querySelector('details.more')!;
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('.more-closed')!.text).toBe('Chi tiết về Mèo');
    expect(details.querySelector('.more-closed .sr-only')!.text).toBe(' về Mèo');
    expect(details.querySelector('.more-open')!.text).toBe('Thu gọn phần chi tiết về Mèo');
    expect(details.querySelector('.more-body')).not.toBeNull();
  });

  it('open và id truyền vào', async () => {
    const root = await renderComponent(MoreDetails, {
      subject: 'Jane',
      open: true,
      id: 'chi-tiet-jane',
    });
    const details = root.querySelector('details')!;
    expect(details.hasAttribute('open')).toBe(true);
    expect(details.id).toBe('chi-tiet-jane');
  });
});

describe('Icon', () => {
  it('trang trí: aria-hidden, dùng symbol trong sprite', async () => {
    const root = await renderComponent(Icon, { name: 'i-chat' });
    const svg = root.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.classList.contains('icon')).toBe(true);
    expect(svg.querySelector('use')!.getAttribute('href')).toBe('#i-chat');
  });

  it('có label → role=img và aria-label', async () => {
    const root = await renderComponent(Icon, { name: 'i-info', label: 'Lưu ý', size: 20 });
    const svg = root.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Lưu ý');
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
    expect(svg.classList.contains('icon--20')).toBe(true);
  });
});

describe('TarotFrame', () => {
  it('ảnh có width/height, alt; ảnh đầu trang không lazy', async () => {
    const root = await renderComponent(TarotFrame, {
      image: { url: 'https://media.example/meo.jpg', width: 700, height: 1200 },
      alt: 'Ảnh đại diện của Mèo',
      lineageId: 'chinese',
      caption: { name: 'Mèo', lineage: 'Trung Hoa' },
    });
    const img = root.querySelector('.tcard .tcard-art img')!;
    expect(img.getAttribute('alt')).toBe('Ảnh đại diện của Mèo');
    expect(img.getAttribute('width')).toBe('700');
    expect(img.getAttribute('height')).toBe('1200');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(root.querySelector('.tcard-name')!.text.trim()).toBe('Mèo');
    expect(root.querySelector('.tcard-lineage')!.text.trim()).toBe('Trung Hoa');
  });

  it('không ảnh → hình tượng dòng chảy; lazy; href thành link', async () => {
    const root = await renderComponent(TarotFrame, {
      image: null,
      alt: 'Ảnh đại diện của Jane',
      lineageId: 'egyptian',
      href: '/ve-chung-toi#reader-jane',
      lazy: true,
    });
    const card = root.querySelector('a.tcard')!;
    expect(card.getAttribute('href')).toBe('/ve-chung-toi#reader-jane');
    expect(card.classList.contains('tcard--art-only')).toBe(true);
    expect(root.querySelector('use')!.getAttribute('href')).toBe('#art-egyptian');
  });

  it('ảnh lazy khi được yêu cầu', async () => {
    const root = await renderComponent(TarotFrame, {
      image: { url: 'https://media.example/x.jpg', width: null, height: null },
      alt: 'x',
      lineageId: 'greek',
      lazy: true,
    });
    expect(root.querySelector('img')!.getAttribute('loading')).toBe('lazy');
  });
});

describe('CardBack, MiniCard', () => {
  it('CardBack là lá úp trang trí, aria-hidden', async () => {
    const root = await renderComponent(CardBack, {});
    const card = root.querySelector('.tcard')!;
    expect(card.getAttribute('aria-hidden')).toBe('true');
    expect(card.querySelector('.cback-face')).not.toBeNull();
  });

  it('MiniCard mang con số, aria-hidden', async () => {
    const root = await renderComponent(MiniCard, { value: 77 });
    const card = root.querySelector('.mini-card')!;
    expect(card.text.trim()).toBe('77');
    expect(card.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('PageIntro', () => {
  it('một h1 có id, section aria-labelledby trỏ tới h1, câu dẫn và link nhảy', async () => {
    const root = await renderComponent(PageIntro, {
      title: 'Về chúng tôi',
      lead: 'Câu dẫn',
      links: [{ label: 'Các Reader', href: '#reader' }],
    });
    const section = root.querySelector('section.page-intro')!;
    const h1 = root.querySelector('h1.page-title')!;
    expect(section.getAttribute('aria-labelledby')).toBe(h1.id);
    expect(h1.text.trim()).toBe('Về chúng tôi');
    expect(root.querySelector('.page-lead')!.text.trim()).toBe('Câu dẫn');
    expect(root.querySelector('.page-intro-links a.link')!.getAttribute('href')).toBe('#reader');
  });

  it('không có lead, không có link → bỏ cả hai dòng', async () => {
    const root = await renderComponent(PageIntro, { title: 'Gói dịch vụ', links: [] });
    expect(root.querySelector('.page-lead')).toBeNull();
    expect(root.querySelector('.page-intro-links')).toBeNull();
  });
});

describe('InlineList, FactList', () => {
  it('InlineList: <ul class="inline-list">; rỗng → không render', async () => {
    const root = await renderComponent(InlineList, { items: ['Tarot Kinh Dịch', 'bộ Buddha'] });
    expect(root.querySelectorAll('ul.inline-list li').map((li) => li.text)).toEqual([
      'Tarot Kinh Dịch',
      'bộ Buddha',
    ]);
    const empty = await renderComponent(InlineList, { items: [] });
    expect(empty.querySelector('ul')).toBeNull();
  });

  it('FactList: bỏ hàng rỗng; giá trị mảng thành InlineList', async () => {
    const root = await renderComponent(FactList, {
      rows: [
        { label: 'Công cụ', value: ['Tarot Rider', 'Isis Oracle'] },
        { label: 'Sở trường', value: '' },
        { label: 'Phù hợp với', value: [] },
        { label: 'Dòng chảy', value: 'Ai Cập' },
      ],
    });
    const rows = root.querySelectorAll('dl.facts > div');
    expect(rows.map((r) => r.querySelector('dt')!.text)).toEqual(['Công cụ', 'Dòng chảy']);
    expect(rows[0]!.querySelectorAll('ul.inline-list li')).toHaveLength(2);
  });

  it('FactList toàn hàng rỗng → không render; biến thể kv', async () => {
    const empty = await renderComponent(FactList, { rows: [{ label: 'a', value: [] }] });
    expect(empty.querySelector('dl')).toBeNull();
    const kv = await renderComponent(FactList, {
      rows: [{ label: 'a', value: 'b' }],
      variant: 'kv',
    });
    expect(kv.querySelector('dl')!.classList.contains('kv')).toBe(true);
  });
});

describe('NextLinks', () => {
  it('hàng link; href null bị bỏ; link ngoài mở tab mới; label → nav', async () => {
    const root = await renderComponent(NextLinks, {
      label: 'Đi tiếp',
      items: [
        { title: 'Các gói trải bài', desc: 'Xem giá', href: '/dich-vu' },
        { title: 'Nhắn Messenger', href: null, external: true },
        { title: 'Fanpage', href: 'https://www.facebook.com/x', external: true },
      ],
    });
    expect(root.querySelector('nav')!.getAttribute('aria-label')).toBe('Đi tiếp');
    const rows = root.querySelectorAll('a.next-row');
    expect(rows.map((a) => a.getAttribute('href'))).toEqual([
      '/dich-vu',
      'https://www.facebook.com/x',
    ]);
    expect(rows[0]!.getAttribute('target')).toBeUndefined();
    expect(rows[1]!.getAttribute('target')).toBe('_blank');
    expect(rows[1]!.getAttribute('rel')).toContain('noopener');
    expect(rows[1]!.text).toContain('(mở ở tab mới)');
  });

  it('không còn hàng nào → không render', async () => {
    const root = await renderComponent(NextLinks, { items: [{ title: 'x', href: null }] });
    expect(root.querySelector('ul')).toBeNull();
  });
});

describe('RuleNote', () => {
  it('icon i-info và nội dung slot', async () => {
    const root = await renderComponent(RuleNote, { text: 'Không chọn trùng số.' });
    const note = root.querySelector('.rule-note')!;
    expect(note.querySelector('use')!.getAttribute('href')).toBe('#i-info');
    expect(note.text).toContain('Không chọn trùng số.');
  });
});
