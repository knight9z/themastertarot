// Hướng dẫn trải bài quản trị (T5.13; PG-17, PG-18, CMP-71, DS-134, Q-M05, Q-C02, Q-C04): giá trị
// form, body gửi API (thuần), kiểm tra bằng schema dùng chung, form render phía server (hộp mẹo
// Tarot, gợi ý người viết, thông báo khi hướng dẫn đang trống), lưu khi trống trên DOM giả, và
// BlockList. Hướng dẫn "đang trống" khi `option_reader_draws` NULL: website ẩn mục, không ghi
// "đang cập nhật" ở đâu cả.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BlockList from '../../src/components/admin/BlockList.astro';
import GuideForm from '../../src/components/admin/GuideForm';
import {
  guideFormSchema,
  guideFormState,
  guideRequestBody,
  guideShown,
  type GuideFormState,
} from '../../src/components/admin/lib/guide-form';
import { ta } from '../../src/i18n/t';
import type { BlockListItemView } from '../../src/shared/admin-views';
import type { DrawGuideRecord, MediaRef } from '../../src/shared/api-types';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';
import { parseTopicCounts } from '../../src/shared/guide-parse';
import { FakeDocument, FakeElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const T = '2026-12-01T00:00:00.000Z';

const PHOTO: MediaRef = {
  id: 'm1',
  url: 'https://media.example.test/m1.webp',
  kind: 'image',
  original_filename: 'huong-dan-boc-bai.png',
  content_type: 'image/png',
  size_bytes: 640_000,
  width: 1080,
  height: 1440,
};

function record(patch: Partial<DrawGuideRecord> = {}): DrawGuideRecord {
  return {
    method: 'tarot',
    title: { vi: 'Tarot' },
    author: null,
    body: null,
    option_reader_draws: { vi: 'Reader rút bài cho bạn.' },
    option_self_draw: { vi: '- Công việc – tài chính: 4 số', en: '- Work – finance: 4 numbers' },
    infographic_ids: ['m1'],
    updated_at: T,
    ...patch,
  };
}

const EMPTY_ASTROLOGY = record({
  method: 'astrology',
  title: { vi: 'Bản đồ sao' },
  author: 'UP',
  option_reader_draws: null,
  option_self_draw: null,
  infographic_ids: [],
});

const lower = (html: string) => html.toLowerCase();

describe('guideFormState, guideRequestBody', () => {
  it('từ bản ghi: chữ giữ cả hai bản, infographic giữ MediaRef theo thứ tự', () => {
    const state = guideFormState(record(), [PHOTO]);
    expect(state).toEqual({
      title: { vi: 'Tarot', en: '' },
      author: '',
      body: { vi: '', en: '' },
      option_reader_draws: { vi: 'Reader rút bài cho bạn.', en: '' },
      option_self_draw: { vi: '- Công việc – tài chính: 4 số', en: '- Work – finance: 4 numbers' },
      infographics: [PHOTO],
      expected_updated_at: T,
    });
  });

  it('body PUT: phần trống thành null, người viết trống thành null, ảnh gửi id, kèm expected_updated_at', () => {
    const state: GuideFormState = {
      ...guideFormState(record(), [PHOTO]),
      option_reader_draws: { vi: '  ', en: '' },
      author: 'Mèo',
    };
    expect(guideRequestBody(state)).toEqual({
      title: { vi: 'Tarot' },
      author: 'Mèo',
      body: null,
      option_reader_draws: null,
      option_self_draw: { vi: '- Công việc – tài chính: 4 số', en: '- Work – finance: 4 numbers' },
      infographic_ids: ['m1'],
      expected_updated_at: T,
    });
    expect(guideRequestBody({ ...state, author: '' }).author).toBeNull();
  });

  it('guideShown: website hiện mục khi và chỉ khi Cách 1 có nội dung (database-design 5.11)', () => {
    const state = guideFormState(record(), [PHOTO]);
    expect(guideShown(state)).toBe(true);
    expect(guideShown({ ...state, option_reader_draws: { vi: ' ', en: '' } })).toBe(false);
    // Chỉ có bản tiếng Anh: server không lưu được (bản tiếng Việt bắt buộc), website không hiện.
    expect(guideShown({ ...state, option_reader_draws: { vi: '', en: 'x' } })).toBe(false);
    // Có phần mở đầu, Cách 2, ảnh mà Cách 1 trống: website vẫn ẩn mục.
    expect(guideShown(guideFormState(EMPTY_ASTROLOGY, []))).toBe(false);
  });
});

describe('guideFormSchema: cùng schema với server', () => {
  const errors = (state: GuideFormState) => {
    const parsed = guideFormSchema().safeParse(state, { reportInput: true });
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error).map((e) => [e.path, e.code]);
  };

  it('bản ghi hợp lệ → không lỗi; hướng dẫn trống vẫn lưu được', () => {
    expect(errors(guideFormState(record(), [PHOTO]))).toEqual([]);
    expect(errors(guideFormState(EMPTY_ASTROLOGY, []))).toEqual([]);
  });

  it('tiêu đề trống → required tại title.vi; người viết quá 120 ký tự → too_long tại author', () => {
    const state = guideFormState(record(), [PHOTO]);
    expect(errors({ ...state, title: { vi: ' ', en: '' } })).toEqual([['title.vi', 'required']]);
    expect(errors({ ...state, author: 'a'.repeat(121) })).toEqual([['author', 'too_long']]);
  });

  it('Markdown quá 20.000 ký tự → too_long tại đúng ô', () => {
    const state = guideFormState(record(), [PHOTO]);
    expect(errors({ ...state, option_self_draw: { vi: 'a'.repeat(20_001), en: '' } })).toEqual([
      ['option_self_draw.vi', 'too_long'],
    ]);
  });
});

describe('GuideForm (render phía server)', () => {
  const props = (rec: DrawGuideRecord, infographics: MediaRef[] = []) => ({
    initial: { record: rec, infographics },
  });

  it('Tarot: hộp mẹo định dạng dòng "- {chủ đề}: N số", ví dụ đúng mẫu, nhắc Kinh doanh và Gia đình chưa có số lá (Q-C04)', async () => {
    const root = await renderComponent(GuideForm, props(record(), [PHOTO]));
    const tip = root.querySelector('.format-tip');
    expect(tip).not.toBeNull();
    const codes = tip?.querySelectorAll('code').map((c) => c.text) ?? [];
    expect(codes).toContain('- {chủ đề}: N số');
    const example = codes.find((c) => c !== '- {chủ đề}: N số') ?? '';
    // Ví dụ lấy số từ brief và đúng mẫu mà website tách thành lá bài nhỏ.
    expect(parseTopicCounts(example).counts).toEqual([
      { topic: 'Công việc – tài chính', count: 4 },
    ]);
    expect(tip?.text).toContain('Kinh doanh và Gia đình chưa có số lá');
  });

  it.each([EMPTY_ASTROLOGY, record({ method: 'i_ching', title: { vi: 'Kinh Dịch' } })])(
    'hướng dẫn $method: không có hộp mẹo số lá',
    async (rec) => {
      const root = await renderComponent(GuideForm, props(rec));
      expect(root.querySelector('.format-tip')).toBeNull();
    },
  );

  it('Kinh Dịch: gợi ý người viết là Mèo (Q-M05, Q-C02); không có chữ "Hiền Minh"', async () => {
    const root = await renderComponent(
      GuideForm,
      props(record({ method: 'i_ching', title: { vi: 'Kinh Dịch' }, author: null })),
    );
    expect(root.querySelector('#f-author-hint')?.text).toContain('Mèo');
    expect(root.toString()).not.toContain('Hiền Minh');
  });

  it('Bản đồ sao: gợi ý người viết theo phân công là UP', async () => {
    const root = await renderComponent(GuideForm, props(EMPTY_ASTROLOGY));
    expect(root.querySelector('#f-author-hint')?.text).toContain('UP');
  });

  it('đang trống: thông báo nói website đang ẩn mục này; nhãn "Đang trống, website ẩn mục này"; không có "đang cập nhật" (DS-134)', async () => {
    const root = await renderComponent(GuideForm, props(EMPTY_ASTROLOGY));
    const note = root.querySelector('.notice--info');
    expect(note?.text).toContain('Hướng dẫn này đang trống');
    expect(note?.text).toContain('Website đang ẩn mục này');
    expect(root.querySelector('.state-pill')?.getAttribute('data-on')).toBe('false');
    expect(root.querySelector('.state-pill')?.text).toBe('Đang trống, website ẩn mục này');
    expect(lower(root.toString())).not.toContain('đang cập nhật');
    expect(lower(root.toString())).not.toContain('đang được viết');
  });

  it('có nội dung: không có thông báo trống, nhãn "Đang hiện", nơi hiện dẫn tới anchor công khai', async () => {
    const root = await renderComponent(GuideForm, props(record(), [PHOTO]));
    expect(root.querySelector('.notice--info')).toBeNull();
    expect(root.querySelector('.state-pill')?.text).toBe('Đang hiện');
    expect(root.querySelector('.where a')?.getAttribute('href')).toBe('/huong-dan-trai-bai#tarot');
    // Các khối theo thứ tự PG-18.
    expect(root.querySelectorAll('.panel-title').map((t) => t.text)).toEqual([
      'Thông tin chung',
      'Phần mở đầu',
      'Cách 1: Reader rút bài cho bạn',
      'Cách 2: Bạn tự bốc bài',
      'Ảnh infographic',
    ]);
    expect(root.querySelector('#f-infographic_ids')).not.toBeNull();
    expect(root.toString()).toContain('huong-dan-boc-bai.png');
  });
});

// ---------- DOM giả ----------

type Dom = { doc: FakeDocument; root: FakeElement };

function setup(): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('location', { hash: '', reload: vi.fn() });
  resetFocus();
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function type(el: FakeElement, value: string) {
  await act(() => {
    Object.assign(el, { value });
    el.dispatchEvent(new Event('input'));
  });
}

async function submit(dom: Dom) {
  await act(async () => {
    dom.root.find('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);

describe('GuideForm trên DOM', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function mount(rec: DrawGuideRecord, infographics: MediaRef[] = []) {
    const dom = setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(
        h(GuideForm, { initial: { record: rec, infographics } }),
        dom.root as unknown as Element,
      ),
    );
    return { dom, fetchMock };
  }

  it('lưu khi trống → PUT theo method của API, thông báo nói website ẩn mục này, không có link Xem trên website', async () => {
    const { dom, fetchMock } = await mount(EMPTY_ASTROLOGY);
    await type(dom.doc.getElementById('f-title-vi') as FakeElement, 'Bản đồ sao cá nhân');
    fetchMock.mockResolvedValue(
      json(200, { ...EMPTY_ASTROLOGY, title: { vi: 'Bản đồ sao cá nhân' }, updated_at: T }),
    );
    await submit(dom);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/draw-guides/astrology', 'PUT']);
    expect(JSON.parse(String(init.body))).toMatchObject({
      title: { vi: 'Bản đồ sao cá nhân' },
      author: 'UP',
      option_reader_draws: null,
      infographic_ids: [],
      expected_updated_at: T,
    });
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain(ta('guide.savedEmpty.title'));
    expect(success?.textContent).toContain('website ẩn mục này');
    expect(success?.findAll((el) => el.localName === 'a')).toEqual([]);
    expect(lower(dom.root.textContent)).not.toContain('đang cập nhật');
  });

  it('viết Cách 1 cho hướng dẫn trống: nhãn đổi "Sẽ hiện sau khi bấm Lưu"; lưu xong → "Đang hiện", hết thông báo trống, có link Xem trên website', async () => {
    const { dom, fetchMock } = await mount(EMPTY_ASTROLOGY);
    const pill = () => dom.root.findAll(hasClass('state-pill'))[0];
    await type(
      dom.doc.getElementById('f-option_reader_draws-vi') as FakeElement,
      'Reader đọc bản đồ sao.',
    );
    expect(pill()?.textContent).toBe('Sẽ hiện sau khi bấm Lưu');
    fetchMock.mockResolvedValue(
      json(200, {
        ...EMPTY_ASTROLOGY,
        option_reader_draws: { vi: 'Reader đọc bản đồ sao.' },
        updated_at: '2026-12-02T00:00:00.000Z',
      }),
    );
    await submit(dom);
    expect(pill()?.textContent).toBe('Đang hiện');
    expect(dom.root.findAll(hasClass('notice--info'))).toEqual([]);
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain('Đã lưu. Nội dung đã lên website.');
    const link = success?.findAll((el) => el.localName === 'a')[0];
    expect(link?.getAttribute('href')).toBe('/huong-dan-trai-bai#ban-do-sao');
  });

  it('409 STALE_WRITE → ConflictNotice (Tải lại bản mới nhất)', async () => {
    const { dom, fetchMock } = await mount(record(), [PHOTO]);
    await type(dom.doc.getElementById('f-title-vi') as FakeElement, 'Tarot 78 lá');
    fetchMock.mockResolvedValue(
      json(409, { error: { code: 'STALE_WRITE', message: 'Có bản mới hơn' } }),
    );
    await submit(dom);
    expect(dom.root.textContent).toContain(ta('conflict.reload'));
  });
});

describe('BlockList (CMP-71, render phía server)', () => {
  const ITEMS: BlockListItemView[] = [
    {
      href: '/admin/guides/tarot',
      title: 'Hướng dẫn Tarot',
      where: 'Hai cách bốc bài',
      state: { on: true, text: 'Đang hiện' },
    },
    {
      href: '/admin/guides/ban-do-sao',
      title: 'Hướng dẫn Bản đồ sao',
      where: 'Người viết theo phân công: UP.',
      state: { on: false, text: 'Đang trống, website ẩn mục này' },
    },
  ];

  it('ul.sec-list có nhãn; mỗi mục một link a.blk-link: tiêu đề, dòng mô tả, state-pill', async () => {
    const root = await renderComponent(BlockList, { items: ITEMS, label: 'Các hướng dẫn' });
    expect(root.querySelector('ul.sec-list')?.getAttribute('aria-label')).toBe('Các hướng dẫn');
    const links = root.querySelectorAll('a.blk-link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/admin/guides/tarot',
      '/admin/guides/ban-do-sao',
    ]);
    expect(links.map((a) => a.querySelector('.blk-title')?.text.trim())).toEqual([
      'Hướng dẫn Tarot',
      'Hướng dẫn Bản đồ sao',
    ]);
    expect(links[1]?.querySelector('.blk-where')?.text.trim()).toBe(
      'Người viết theo phân công: UP.',
    );
    expect(
      links.map((a) => [
        a.querySelector('.state-pill')?.getAttribute('data-on'),
        a.querySelector('.state-pill')?.text.trim(),
      ]),
    ).toEqual([
      ['true', 'Đang hiện'],
      ['false', 'Đang trống, website ẩn mục này'],
    ]);
  });

  it('có tiêu đề nhóm: section.blk-group với h2, ul nối nhãn bằng aria-labelledby; thẻ "Nguyên văn"', async () => {
    const root = await renderComponent(BlockList, {
      title: 'Quy trình',
      items: [{ ...ITEMS[0], tag: 'Nguyên văn' }],
    });
    const h2 = root.querySelector('section.blk-group > h2.sec-group-title');
    expect(h2?.text.trim()).toBe('Quy trình');
    expect(root.querySelector('ul.sec-list')?.getAttribute('aria-labelledby')).toBe(
      h2?.getAttribute('id'),
    );
    expect(root.querySelector('.blk-title .tag')?.text.trim()).toBe('Nguyên văn');
  });
});

describe('Q-C02: tên "Hiền Minh" không có trong mã nguồn', () => {
  const SRC = join(import.meta.dirname, '../../src');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? files(path) : [path];
    });

  it('không file nào trong src/ chứa "Hiền Minh"', () => {
    const offenders = files(SRC).filter((f) =>
      readFileSync(f, 'utf8').normalize('NFC').includes('Hiền Minh'),
    );
    expect(offenders.map((f) => relative(SRC, f))).toEqual([]);
  });
});
