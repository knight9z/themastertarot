// Nội dung chung quản trị (T5.14; PG-19, CMP-71, BR-17, Q-M13, F-G11): bảng nhóm và "Hiện ở" theo
// PG-19 (đủ 10 khoá, mỗi khoá đúng một lần), giá trị form, body gửi API (thuần), kiểm tra bằng schema
// dùng chung, form render phía server (thông báo nguyên văn không khoá ô, gợi ý không ghi số tài
// khoản, trạng thái khi trống) và lưu trên DOM giả. Mục "trống" khi `value` NULL: website ẩn phần đó,
// riêng `scope_disclaimer` website dùng câu mặc định.
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContentBlockForm from '../../src/components/admin/ContentBlockForm';
import {
  contentFormSchema,
  contentFormState,
  contentRequestBody,
  contentShown,
  type ContentFormState,
} from '../../src/components/admin/lib/content-form';
import { t, ta } from '../../src/i18n/t';
import type { SiteContentRecord } from '../../src/shared/api-types';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../../src/shared/enums';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';
import {
  CONTENT_EMPTY,
  CONTENT_GROUPS,
  CONTENT_WHERE,
  contentDefaultText,
  contentPageHref,
  contentStateKey,
} from '../../src/shared/site-content-blocks';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const T = '2026-12-01T00:00:00.000Z';

const rec = (key: SiteContentKey, value: SiteContentRecord['value']): SiteContentRecord => ({
  key,
  value,
  updated_at: T,
});

// Câu mặc định của trang công khai (TopicList, HomeContent, PackageDetail đọc cùng khoá i18n này).
const DEFAULT_BOUNDARY = `${t('topics.boundaryLead')} ${t('topics.boundaryDefault')}`;
const DEFAULT_TAGLINE = t('home.taglineDefault');
const DEFAULT_ENERGY = t('package.energyConnectionFallback');
const MIXED_EMPTY =
  'Đang trống: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định';
const MIXED_NEXT =
  'Sau khi bấm Lưu: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định';

describe('CONTENT_GROUPS, CONTENT_WHERE (bảng PG-19)', () => {
  it('mỗi khoá của SITE_CONTENT_KEYS nằm trong đúng một nhóm (thiếu hay trùng đều hỏng)', () => {
    const grouped = CONTENT_GROUPS.flatMap((g) => [...g.keys]);
    for (const key of SITE_CONTENT_KEYS) {
      expect(
        grouped.filter((k) => k === key),
        key,
      ).toHaveLength(1);
    }
    expect(grouped).toHaveLength(SITE_CONTENT_KEYS.length);
  });

  it('4 nhóm theo trang hiện chính, các mục theo thứ tự PG-19', () => {
    expect(CONTENT_GROUPS.map((g) => [g.page, [...g.keys]])).toEqual([
      ['home', ['tagline', 'reading_principles']],
      ['about', ['mission', 'philosophy']],
      [
        'process',
        [
          'process_steps',
          'reader_choice_guidance',
          'result_delivery',
          'energy_connection',
          'payment_summary',
        ],
      ],
      ['services', ['scope_disclaimer']],
    ]);
  });

  it('"Hiện ở" liệt kê mọi trang dùng khoá (PG-19, database-design 5.14)', () => {
    expect(CONTENT_WHERE).toEqual({
      tagline: ['home'],
      reading_principles: ['home'],
      mission: ['about', 'home'],
      philosophy: ['about'],
      process_steps: ['process', 'home'],
      reader_choice_guidance: ['process', 'home'],
      result_delivery: ['process', 'home', 'services'],
      energy_connection: ['process', 'home', 'package'],
      payment_summary: ['process', 'home', 'services'],
      scope_disclaimer: ['services', 'home', 'package'],
    });
  });

  it('link công khai của từng trang; "trang riêng của từng gói" không có một link chung', () => {
    expect(contentPageHref('home')).toBe('/');
    expect(contentPageHref('about')).toBe('/ve-chung-toi');
    expect(contentPageHref('process')).toBe('/quy-trinh');
    expect(contentPageHref('services')).toBe('/dich-vu');
    expect(contentPageHref('package')).toBeNull();
  });

  it('mỗi khoá của SITE_CONTENT_KEYS có việc website làm khi trống, khớp trang công khai', () => {
    for (const key of SITE_CONTENT_KEYS) {
      expect(['hide', 'default', 'mixed'], key).toContain(CONTENT_EMPTY[key]);
      // Có câu mặc định khi và chỉ khi website không chỉ ẩn phần đó.
      expect(contentDefaultText(key) !== null, key).toBe(CONTENT_EMPTY[key] !== 'hide');
    }
    expect(CONTENT_EMPTY).toEqual({
      tagline: 'default',
      reading_principles: 'hide',
      mission: 'hide',
      philosophy: 'hide',
      process_steps: 'hide',
      reader_choice_guidance: 'hide',
      result_delivery: 'hide',
      energy_connection: 'mixed',
      payment_summary: 'hide',
      scope_disclaimer: 'default',
    });
    expect(contentDefaultText('tagline')).toBe(DEFAULT_TAGLINE);
    expect(contentDefaultText('scope_disclaimer')).toBe(DEFAULT_BOUNDARY);
    expect(contentDefaultText('energy_connection')).toBe(DEFAULT_ENERGY);
  });

  it('trạng thái theo việc website làm khi trống: ẩn, câu mặc định, hoặc cả hai', () => {
    const text = (key: SiteContentKey, saved: boolean, next?: boolean) =>
      ta(contentStateKey(key, saved, next));
    expect(text('scope_disclaimer', false)).toBe('Đang trống, website dùng câu mặc định');
    expect(text('tagline', false)).toBe('Đang trống, website dùng câu mặc định');
    expect(text('tagline', true, false)).toBe('Sẽ dùng câu mặc định sau khi bấm Lưu');
    expect(text('energy_connection', false)).toBe(MIXED_EMPTY);
    expect(text('energy_connection', true, false)).toBe(MIXED_NEXT);
    expect(text('mission', false)).toBe('Đang trống, website ẩn phần này');
    expect(text('mission', true)).toBe('Đang hiện');
    expect(text('scope_disclaimer', true)).toBe('Đang hiện');
    expect(text('mission', false, true)).toBe('Sẽ hiện sau khi bấm Lưu');
    expect(text('mission', true, false)).toBe('Sẽ ẩn sau khi bấm Lưu');
    expect(text('scope_disclaimer', true, false)).toBe('Sẽ dùng câu mặc định sau khi bấm Lưu');
  });
});

describe('contentFormState, contentRequestBody, contentShown', () => {
  it('từ bản ghi: giữ cả hai bản; NULL thành chuỗi rỗng', () => {
    expect(contentFormState(rec('mission', { vi: 'Sứ mệnh', en: 'Mission' }))).toEqual({
      value: { vi: 'Sứ mệnh', en: 'Mission' },
      expected_updated_at: T,
    });
    expect(contentFormState(rec('mission', null)).value).toEqual({ vi: '', en: '' });
  });

  it('body PUT: trống ở cả hai bản → value null; bỏ bản tiếng Anh trống; kèm expected_updated_at', () => {
    const state = contentFormState(rec('mission', { vi: 'Sứ mệnh' }));
    expect(contentRequestBody(state)).toEqual({
      value: { vi: 'Sứ mệnh' },
      expected_updated_at: T,
    });
    expect(contentRequestBody({ ...state, value: { vi: '  ', en: '' } })).toEqual({
      value: null,
      expected_updated_at: T,
    });
  });

  it('contentShown theo bản tiếng Việt (giống server: chỉ có bản tiếng Anh thì không lưu được)', () => {
    const state = contentFormState(rec('mission', { vi: 'Sứ mệnh' }));
    expect(contentShown(state)).toBe(true);
    expect(contentShown({ ...state, value: { vi: ' ', en: '' } })).toBe(false);
    expect(contentShown({ ...state, value: { vi: '', en: 'Mission' } })).toBe(false);
  });
});

describe('contentFormSchema: cùng schema với server', () => {
  const errors = (state: ContentFormState) => {
    const parsed = contentFormSchema().safeParse(state, { reportInput: true });
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error).map((e) => [e.path, e.code]);
  };

  it('có nội dung hoặc để trống đều lưu được', () => {
    expect(errors(contentFormState(rec('mission', { vi: 'Sứ mệnh' })))).toEqual([]);
    expect(errors(contentFormState(rec('mission', null)))).toEqual([]);
  });

  it('quá 20.000 ký tự → too_long tại value.vi; chỉ có bản tiếng Anh → required tại value.vi', () => {
    const state = contentFormState(rec('mission', null));
    expect(errors({ ...state, value: { vi: 'a'.repeat(20_001), en: '' } })).toEqual([
      ['value.vi', 'too_long'],
    ]);
    expect(errors({ ...state, value: { vi: '', en: 'Mission' } })).toEqual([
      ['value.vi', 'required'],
    ]);
  });

  it('payment_summary có chữ số vẫn lưu được (không chặn, chỉ có gợi ý Q-M13)', () => {
    expect(
      errors(contentFormState(rec('payment_summary', { vi: 'Huỷ sau 3 ngày, STK 0123456789' }))),
    ).toEqual([]);
  });
});

describe('ContentBlockForm (render phía server)', () => {
  const form = (key: SiteContentKey, value: SiteContentRecord['value']) =>
    renderComponent(ContentBlockForm, { initial: { record: rec(key, value) } });

  it.each(['process_steps', 'reader_choice_guidance'] as const)(
    '%s: thông báo "Nội dung nguyên văn đã chốt với khách", ô vẫn sửa được (BR-17)',
    async (key) => {
      const root = await form(key, { vi: '- Bước 1: Chọn gói trải nghiệm.' });
      expect(root.querySelector('.notice--info .notice-title')?.text).toBe(
        'Nội dung nguyên văn đã chốt với khách',
      );
      const area = root.querySelector('textarea#f-value-vi');
      expect(area).not.toBeNull();
      for (const attr of ['disabled', 'readonly', 'aria-readonly', 'aria-disabled']) {
        expect(area?.getAttribute(attr), attr).toBeUndefined();
      }
    },
  );

  it.each(['mission', 'payment_summary', 'scope_disclaimer', 'tagline'] as const)(
    '%s: không có thông báo nguyên văn',
    async (key) => {
      const root = await form(key, { vi: 'Có nội dung' });
      expect(root.toString()).not.toContain('Nội dung nguyên văn đã chốt với khách');
    },
  );

  it('payment_summary: gợi ý không ghi số tài khoản ngân hàng (Q-M13)', async () => {
    const root = await form('payment_summary', { vi: 'Chuyển khoản.' });
    expect(root.querySelector('#f-value-vi-hint')?.text).toContain(
      'Không ghi số tài khoản ngân hàng',
    );
    const other = await form('result_delivery', { vi: 'Qua email.' });
    expect(other.toString()).not.toContain('số tài khoản');
  });

  it('scope_disclaimer trống: "Đang trống, website dùng câu mặc định", gợi ý và thông báo chép nguyên câu mặc định', async () => {
    const root = await form('scope_disclaimer', null);
    expect(root.querySelector('.state-pill')?.text).toBe('Đang trống, website dùng câu mặc định');
    expect(root.querySelector('#f-value-vi-hint')?.text).toContain(
      'Để trống rồi bấm Lưu thì website dùng câu mặc định.',
    );
    expect(root.querySelector('.notice--warn')?.text).toContain(DEFAULT_BOUNDARY);
    expect(root.toString()).not.toContain('website ẩn phần này');
  });

  it('khoá khác trống: "Đang trống, website ẩn phần này", gợi ý để trống thì ẩn; không có câu mặc định', async () => {
    const root = await form('reading_principles', null);
    expect(root.querySelector('.state-pill')?.getAttribute('data-on')).toBe('false');
    expect(root.querySelector('.state-pill')?.text).toBe('Đang trống, website ẩn phần này');
    expect(root.querySelector('#f-value-vi-hint')?.text).toContain(
      'Để trống rồi bấm Lưu thì website ẩn phần này.',
    );
    expect(root.querySelector('.notice--warn')).toBeNull();
  });

  it('tagline trống: "Đang trống, website dùng câu mặc định", thông báo chép câu mặc định của Trang chủ', async () => {
    const root = await form('tagline', null);
    expect(root.querySelector('.state-pill')?.text).toBe('Đang trống, website dùng câu mặc định');
    expect(root.querySelector('#f-value-vi-hint')?.text).toContain(
      'Để trống rồi bấm Lưu thì website dùng câu mặc định.',
    );
    expect(root.querySelector('.default-note .notice--warn')?.text).toContain(DEFAULT_TAGLINE);
    expect(root.toString()).not.toContain('website ẩn phần này');
  });

  it('energy_connection trống: Trang chủ, Quy trình ẩn; trang gói dùng câu mặc định (chép nguyên câu)', async () => {
    const root = await form('energy_connection', null);
    expect(root.querySelector('.state-pill')?.text).toBe(MIXED_EMPTY);
    expect(root.querySelector('#f-value-vi-hint')?.text).toContain(
      'Để trống rồi bấm Lưu thì Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định.',
    );
    const note = root.querySelector('.default-note .notice--warn')?.text ?? '';
    expect(note).toContain('trang riêng của từng gói dùng câu mặc định');
    expect(note).toContain(DEFAULT_ENERGY);
  });

  it('khoá ẩn khi trống không có vùng câu mặc định', async () => {
    const root = await form('mission', null);
    expect(root.querySelector('.default-note')).toBeNull();
    expect(root.querySelector('.notice--warn')).toBeNull();
  });

  it('có nội dung: "Đang hiện"; nơi hiện là link tab mới theo PG-19, trang riêng của gói không có link', async () => {
    const root = await form('energy_connection', { vi: 'Nghe audio hướng dẫn.' });
    expect(root.querySelector('.state-pill')?.text).toBe('Đang hiện');
    const links = root.querySelectorAll('.where a');
    expect(links.map((a) => [a.getAttribute('href'), a.getAttribute('target')])).toEqual([
      ['/quy-trinh', '_blank'],
      ['/', '_blank'],
    ]);
    expect(root.querySelector('.where')?.text).toContain('trang riêng của từng gói');
  });

  it('Markdown cho khoá dài (tab Soạn/Xem trước), ô chữ thường cho Câu mở đầu; có bản tiếng Anh', async () => {
    const md = await form('mission', { vi: 'Sứ mệnh' });
    expect(md.querySelector('.md-toolbar')).not.toBeNull();
    expect(md.querySelector('#f-value-en')).not.toBeNull();
    const plain = await form('tagline', { vi: 'Bạn đang ở đúng nơi' });
    expect(plain.querySelector('.md-toolbar')).toBeNull();
    expect(plain.querySelector('textarea#f-value-vi')).not.toBeNull();
    expect(plain.querySelector('#f-value-en')).not.toBeNull();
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

describe('ContentBlockForm trên DOM', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function mount(record: SiteContentRecord) {
    const dom = setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(h(ContentBlockForm, { initial: { record } }), dom.root as unknown as Element),
    );
    const area = dom.doc.getElementById('f-value-vi') as FakeElement;
    const pill = () => dom.root.findAll(hasClass('state-pill'))[0];
    return { dom, fetchMock, area, pill };
  }

  it('xoá hết rồi lưu → PUT value null theo khoá; thông báo "Phần này đang trống nên website ẩn đi", không có link', async () => {
    const { dom, fetchMock, area, pill } = await mount(rec('mission', { vi: 'Sứ mệnh' }));
    await type(area, '');
    expect(pill()?.textContent).toBe('Sẽ ẩn sau khi bấm Lưu');
    fetchMock.mockResolvedValue(json(200, rec('mission', null)));
    await submit(dom);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/site-content/mission', 'PUT']);
    expect(JSON.parse(String(init.body))).toEqual({ value: null, expected_updated_at: T });
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain('Phần này đang trống nên website ẩn đi');
    expect(success?.findAll((el) => el.localName === 'a')).toEqual([]);
    expect(pill()?.textContent).toBe('Đang trống, website ẩn phần này');
  });

  it('scope_disclaimer: xoá hết → "Sẽ dùng câu mặc định…", hiện câu mặc định; lưu xong vẫn có link Xem trên website', async () => {
    const { dom, fetchMock, area, pill } = await mount(
      rec('scope_disclaimer', { vi: '**Không xem về tình cảm.**' }),
    );
    // Vùng status có sẵn và trống trước khi gõ (để trình đọc màn hình đọc khi có chữ).
    const region = dom.root.findAll(
      (el) => el.getAttribute('role') === 'status' && hasClass('default-note')(el),
    )[0];
    expect(region).toBeDefined();
    expect(region?.textContent).toBe('');
    expect(dom.root.findAll(hasClass('notice--warn'))).toEqual([]);
    area.focus();
    await type(area, ' ');
    expect(pill()?.textContent).toBe('Sẽ dùng câu mặc định sau khi bấm Lưu');
    // Câu mặc định hiện trong chính vùng đó; focus vẫn ở ô đang gõ.
    const warn = region?.findAll(hasClass('notice--warn'))[0];
    expect(warn?.textContent).toContain(DEFAULT_BOUNDARY);
    expect(focusedElement()).toBe(area);
    fetchMock.mockResolvedValue(json(200, rec('scope_disclaimer', null)));
    await submit(dom);
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain('website dùng câu mặc định');
    const link = success?.findAll((el) => el.localName === 'a')[0];
    expect(link?.getAttribute('href')).toBe('/dich-vu');
    expect(pill()?.textContent).toBe('Đang trống, website dùng câu mặc định');
  });

  it('viết cho mục trống → "Sẽ hiện sau khi bấm Lưu"; lưu xong "Đang hiện" và link tới trang hiện chính', async () => {
    const { dom, fetchMock, area, pill } = await mount(rec('reading_principles', null));
    await type(area, 'Nguyên tắc thứ nhất.');
    expect(pill()?.textContent).toBe('Sẽ hiện sau khi bấm Lưu');
    fetchMock.mockResolvedValue(
      json(200, { ...rec('reading_principles', { vi: 'Nguyên tắc thứ nhất.' }), updated_at: T }),
    );
    await submit(dom);
    expect(JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({
      value: { vi: 'Nguyên tắc thứ nhất.' },
      expected_updated_at: T,
    });
    expect(pill()?.textContent).toBe('Đang hiện');
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain('Đã lưu. Nội dung đã lên website.');
    expect(success?.findAll((el) => el.localName === 'a')[0]?.getAttribute('href')).toBe('/');
  });

  it('energy_connection: xoá hết rồi lưu → câu thành công nói Trang chủ, Quy trình ẩn và trang gói dùng câu mặc định; vẫn có link', async () => {
    const { dom, fetchMock, area, pill } = await mount(
      rec('energy_connection', { vi: 'Nghe audio hướng dẫn.' }),
    );
    await type(area, '');
    expect(pill()?.textContent).toBe(MIXED_NEXT);
    fetchMock.mockResolvedValue(json(200, rec('energy_connection', null)));
    await submit(dom);
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain(
      'Trang chủ và Quy trình ẩn đi, trang riêng của từng gói dùng câu mặc định',
    );
    expect(success?.findAll((el) => el.localName === 'a')[0]?.getAttribute('href')).toBe(
      '/quy-trinh',
    );
    expect(pill()?.textContent).toBe(MIXED_EMPTY);
  });

  it('tagline: xoá hết rồi lưu → "website dùng câu mặc định", link tới Trang chủ', async () => {
    const { dom, fetchMock, area } = await mount(rec('tagline', { vi: 'Bạn đang ở đúng nơi' }));
    await type(area, '');
    fetchMock.mockResolvedValue(json(200, rec('tagline', null)));
    await submit(dom);
    const success = dom.root.findAll(hasClass('notice--success'))[0];
    expect(success?.textContent).toContain('Phần này đang trống nên website dùng câu mặc định');
    expect(success?.findAll((el) => el.localName === 'a')[0]?.getAttribute('href')).toBe('/');
  });

  it('409 STALE_WRITE → ConflictNotice (Tải lại bản mới nhất)', async () => {
    const { dom, fetchMock, area } = await mount(rec('philosophy', { vi: 'Triết lý' }));
    await type(area, 'Triết lý mới');
    fetchMock.mockResolvedValue(
      json(409, { error: { code: 'STALE_WRITE', message: 'Có bản mới hơn' } }),
    );
    await submit(dom);
    expect(dom.root.textContent).toContain(ta('conflict.reload'));
  });
});
