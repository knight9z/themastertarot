// BlessingBlock (CMP-46, T5.5): HTML của hai biến thể và cách script đổi trạng thái lá thông điệp,
// chạy trên HTML đã parse (chỉ thao tác thuộc tính và querySelector, như nav.ts, audio.ts).
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import BlessingBlock from '../../src/components/public/BlessingBlock.astro';
import { applyBlessingState, fillBlessingDate } from '../../src/scripts/blessing';
import { renderComponent } from './helpers/render';

const EMPTY_TITLE = 'Hôm nay chưa có thông điệp mới.';
const EMPTY_NOTE = 'Các Reader đang chuẩn bị những thông điệp tiếp theo. Bạn quay lại sau nhé.';

const text = (el: HTMLElement | null) => el?.text.replace(/\s+/g, ' ').trim() ?? '';

async function render(variant: 'home' | 'page') {
  const root = await renderComponent(BlessingBlock, { variant });
  const section = root.querySelector('section[data-blessing]')!;
  return { root, section, card: section.querySelector('figure.bcard')! };
}

const asParent = (el: HTMLElement) => el as unknown as Element;

describe('BlessingBlock: HTML lúc render', () => {
  it('Trang chủ: #thong-diep ẩn sẵn, data-empty="hide", h2, lá đang tải, không có số La Mã', async () => {
    const { section, card } = await render('home');
    expect(section.id).toBe('thong-diep');
    expect(section.hasAttribute('hidden')).toBe(true);
    expect(section.getAttribute('data-empty')).toBe('hide');
    expect(text(section.querySelector('h2'))).toBe('Thông điệp vũ trụ');
    expect(section.querySelector('h1')).toBeNull();
    expect(card.getAttribute('data-state')).toBe('loading');
    expect(card.getAttribute('aria-live')).toBe('polite');
    expect(card.getAttribute('aria-busy')).toBe('true');
    expect(card.querySelector('.bcard-no')).toBeNull();
    expect(text(section)).toContain(
      'Mỗi ngày bạn nhận một thông điệp. Ngày mai quay lại để nhận thông điệp mới.',
    );
  });

  it('trang riêng: không ẩn, data-empty="show", h1, có câu "Hôm nay chưa có thông điệp mới."', async () => {
    const { section, card } = await render('page');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(section.getAttribute('data-empty')).toBe('show');
    expect(text(section.querySelector('h1'))).toBe('Thông điệp vũ trụ');
    expect(card.classList.contains('bcard--page')).toBe(true);
    expect(card.getAttribute('data-state')).toBe('loading');
    expect(text(card.querySelector('.bcard-empty-title'))).toBe(EMPTY_TITLE);
    expect(text(card.querySelector('.bcard-empty .meta'))).toBe(EMPTY_NOTE);
    expect(card.querySelector('.bcard-no')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(card.querySelector('.bcard-status'))).toBe('Đang mở thông điệp hôm nay');
    expect(card.querySelector('noscript')).not.toBeNull();
    const retry = card.querySelector('button.bcard-retry')!;
    expect(retry.getAttribute('type')).toBe('button');
    expect(text(retry)).toBe('Thử lại');
    expect(text(card.querySelector('.bcard-error p'))).toBe(
      'Chưa tải được thông điệp hôm nay. Kiểm tra kết nối mạng rồi thử lại.',
    );
    expect(text(card.querySelector('figcaption.bcard-foot'))).toBe('Thông điệp ngày');
  });

  it('câu chữ không nói thông điệp chung hay riêng từng người (Q-A22)', async () => {
    for (const variant of ['home', 'page'] as const) {
      const all = text((await render(variant)).section);
      expect(all).not.toMatch(/mọi người|của riêng bạn|dành riêng cho bạn/i);
    }
  });
});

describe('applyBlessingState', () => {
  it('ready: điền chữ, data-state, data-length, bỏ hidden và aria-busy (Trang chủ)', async () => {
    const { section, card } = await render('home');
    applyBlessingState(asParent(section), 'ready', 'Hôm nay, hãy tin <b>vào</b> mình.');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(card.getAttribute('data-state')).toBe('ready');
    expect(card.getAttribute('data-length')).toBe('short');
    expect(card.hasAttribute('aria-busy')).toBe(false);
    // Chữ thông điệp là text, không phải HTML.
    expect(card.querySelector('.bcard-text b')).toBeNull();
    expect(card.querySelector('.bcard-text')!.text).toBe('Hôm nay, hãy tin <b>vào</b> mình.');
  });

  it('ready với thông điệp dài: data-length="long"', async () => {
    const { section, card } = await render('page');
    applyBlessingState(asParent(section), 'ready', 'a'.repeat(421));
    expect(card.getAttribute('data-length')).toBe('long');
  });

  it('hidden: Trang chủ giữ ẩn cả khối (EX-13)', async () => {
    const { section } = await render('home');
    applyBlessingState(asParent(section), 'hidden');
    expect(section.hasAttribute('hidden')).toBe(true);
  });

  it('empty và error: trang riêng giữ lá bài, đổi data-state, bỏ aria-busy (DS-133)', async () => {
    for (const state of ['empty', 'error'] as const) {
      const { section, card } = await render('page');
      applyBlessingState(asParent(section), state);
      expect(section.hasAttribute('hidden')).toBe(false);
      expect(card.getAttribute('data-state')).toBe(state);
      expect(card.hasAttribute('aria-busy')).toBe(false);
    }
  });

  it('loading (bấm Thử lại): về trạng thái đang tải, aria-busy', async () => {
    const { section, card } = await render('page');
    applyBlessingState(asParent(section), 'error');
    applyBlessingState(asParent(section), 'loading');
    expect(card.getAttribute('data-state')).toBe('loading');
    expect(card.getAttribute('aria-busy')).toBe('true');
  });
});

describe('fillBlessingDate', () => {
  it('chân lá dd/mm/yyyy, số La Mã của ngày trong tháng ở đầu lá trang riêng', async () => {
    const { section, card } = await render('page');
    fillBlessingDate(asParent(section), '2026-11-29');
    expect(card.querySelector('.bcard-date')!.text).toBe('29/11/2026');
    expect(card.querySelector('.bcard-no')!.text).toBe('XXIX');
  });

  it('Trang chủ không có số La Mã, vẫn điền ngày', async () => {
    const { section, card } = await render('home');
    fillBlessingDate(asParent(section), '2026-12-04');
    expect(card.querySelector('.bcard-date')!.text).toBe('04/12/2026');
  });
});
