// BlessingBlock (CMP-46, T5.5): HTML của hai biến thể và cách script đổi trạng thái lá thông điệp,
// chạy trên HTML đã parse (chỉ thao tác thuộc tính và querySelector, như nav.ts, audio.ts).
import type { HTMLElement } from 'node-html-parser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BlessingBlock from '../../src/components/public/BlessingBlock.astro';
import {
  applyBlessingState,
  fillBlessingDate,
  initBlessingBlock,
} from '../../src/scripts/blessing';
import { vnDateString } from '../../src/shared/dates';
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
  it('Trang chủ: #thong-diep hiện lá đang tải (cả khi không có JS), data-blessing="hide-empty", h2', async () => {
    const { section, card } = await render('home');
    expect(section.id).toBe('thong-diep');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(section.getAttribute('data-blessing')).toBe('hide-empty');
    expect(text(card.querySelector('.bcard-status'))).toBe('Đang mở thông điệp hôm nay');
    expect(card.querySelector('noscript')).not.toBeNull();
    expect(text(card.querySelector('button.bcard-retry'))).toBe('Thử lại');
    expect(card.getAttribute('tabindex')).toBe('-1');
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

  it('trang riêng: không ẩn, data-blessing không có "hide-empty", h1, có câu "Hôm nay chưa có thông điệp mới."', async () => {
    const { section, card } = await render('page');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(section.getAttribute('data-blessing')).toBe('');
    expect(card.getAttribute('tabindex')).toBe('-1');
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

describe('initBlessingBlock: nối script với khối (globals giả, không có DOM)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  /** Khối đã render, nút Thử lại và lá bài có addEventListener/focus giả (node-html-parser không có). */
  async function setup(variant: 'home' | 'page') {
    const { section, card } = await render(variant);
    const retry = section.querySelector('.bcard-retry')!;
    const clicks: (() => void)[] = [];
    Object.assign(retry, {
      addEventListener: (type: string, handler: () => void) => {
        if (type === 'click') clicks.push(handler);
      },
      focus: vi.fn(),
    });
    Object.assign(card, { focus: vi.fn() });
    const el = section as unknown as globalThis.HTMLElement;
    return {
      section,
      card,
      clicks,
      init: () => initBlessingBlock(el),
      retryFocus: (retry as unknown as { focus: ReturnType<typeof vi.fn> }).focus,
      cardFocus: (card as unknown as { focus: ReturnType<typeof vi.fn> }).focus,
    };
  }

  /** localStorage bị chặn: chính việc đọc `window.localStorage` ném lỗi. */
  function blockStorage() {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  }

  it('storage bị chặn → URL không có seed; 500 → lỗi; Thử lại → gọi lại → hiện thông điệp, focus lá bài', async () => {
    blockStorage();
    const fetch = vi
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(json({ error: { code: 'INTERNAL_ERROR' } }, 500))
      .mockResolvedValueOnce(json({ date: '2026-12-01', blessing: { id: 4, text: 'Bình an.' } }));
    vi.stubGlobal('fetch', fetch);
    const { section, card, clicks, init, retryFocus, cardFocus } = await setup('page');

    await init();
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/blessing/today');
    expect(card.getAttribute('data-state')).toBe('error');
    expect(cardFocus).not.toHaveBeenCalled(); // lần tải đầu không lấy focus
    expect(retryFocus).not.toHaveBeenCalled();

    expect(clicks).toHaveLength(1);
    clicks[0]!();
    await vi.waitFor(() => expect(card.getAttribute('data-state')).toBe('ready'));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1]?.[0]).toBe('/api/blessing/today');
    expect(card.querySelector('.bcard-text')!.text).toBe('Bình an.');
    // Ngày ở chân lá là ngày API trả về.
    expect(section.querySelector('.bcard-date')!.text).toBe('01/12/2026');
    expect(cardFocus).toHaveBeenCalledOnce();

    // Gọi init lần hai trên cùng khối: không làm gì.
    await init();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(clicks).toHaveLength(1);
  });

  it('lỗi: không điền ngày ở chân lá và số La Mã theo đồng hồ máy (ngày đúng chỉ có từ API)', async () => {
    blockStorage();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 500)),
    );
    const { section, card, init } = await setup('page');
    await init();
    expect(card.getAttribute('data-state')).toBe('error');
    expect(section.querySelector('.bcard-date')!.text).toBe('');
    expect(section.querySelector('.bcard-no')!.text).toBe('');
  });

  it('localStorage dùng được: lần đầu gọi API kèm seed rồi lưu; mở lại trong ngày đọc từ storage, không gọi API', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
    const today = vnDateString(new Date());
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      json({ date: today, blessing: { id: 7, text: 'Tin vào mình.' } }),
    );
    vi.stubGlobal('fetch', fetch);

    const first = await setup('page');
    await first.init();
    expect(fetch).toHaveBeenCalledOnce();
    const seed = store.get('tmt.seed');
    expect(seed).toBeTruthy();
    expect(fetch.mock.calls[0]?.[0]).toBe(`/api/blessing/today?seed=${encodeURIComponent(seed!)}`);
    expect(JSON.parse(store.get('tmt.blessing')!)).toEqual({
      date: today,
      id: 7,
      text: 'Tin vào mình.',
    });
    expect(first.card.querySelector('.bcard-text')!.text).toBe('Tin vào mình.');

    const again = await setup('page');
    await again.init();
    expect(fetch).toHaveBeenCalledOnce();
    expect(again.card.getAttribute('data-state')).toBe('ready');
    expect(again.card.querySelector('.bcard-text')!.text).toBe('Tin vào mình.');
    expect(store.get('tmt.seed')).toBe(seed);
  });

  it('Thử lại vẫn lỗi thì focus về nút Thử lại', async () => {
    blockStorage();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 500)),
    );
    const { card, clicks, init, retryFocus } = await setup('page');
    await init();
    clicks[0]!();
    await vi.waitFor(() => expect(retryFocus).toHaveBeenCalledOnce());
    expect(card.getAttribute('data-state')).toBe('error');
  });

  it('Trang chủ: lỗi hiện nút Thử lại; danh sách trống ẩn cả khối (EX-13)', async () => {
    blockStorage();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 503)),
    );
    const failed = await setup('home');
    await failed.init();
    expect(failed.section.hasAttribute('hidden')).toBe(false);
    expect(failed.card.getAttribute('data-state')).toBe('error');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ date: '2026-12-01', blessing: null })),
    );
    const empty = await setup('home');
    await empty.init();
    expect(empty.section.hasAttribute('hidden')).toBe(true);
  });
});
