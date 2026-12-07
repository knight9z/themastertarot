// Cài đặt chung quản trị (T5.17; PG-22, CMP-61, VAL-23, EX-20, TR-02): bookingLinkChanged (thuần,
// quyết định có nhắc sau khi lưu), giá trị form, body gửi `PUT /api/admin/site-settings` (ô trống →
// null), kiểm tra bằng schema dùng chung với server (lỗi ô link cùng câu với UrlField), form render
// phía server và lưu trên DOM giả: lời nhắc khi link form vừa đổi nằm trong vùng status luôn có sẵn.
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SettingsForm from '../../src/components/admin/SettingsForm';
import {
  bookingLinkChanged,
  settingsFormSchema,
  settingsFormState,
  settingsRequestBody,
  type SettingsFormState,
} from '../../src/components/admin/lib/settings-form';
import { ta } from '../../src/i18n/t';
import type { SiteSettingsRecord } from '../../src/shared/api-types';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';
import { FakeDocument, FakeElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const T = '2026-12-01T00:00:00.000Z';
const T2 = '2026-12-08T03:00:00.000Z';

const RECORD: SiteSettingsRecord = {
  booking_form_url: 'https://forms.gle/abc',
  fanpage_url: 'https://www.facebook.com/themasterstarot',
  messenger_url: null,
  contact_email: 'lienhe@example.vn',
  updated_at: T,
};

describe('bookingLinkChanged (EX-20, TR-02)', () => {
  it('link khác → true; giống nhau → false', () => {
    expect(bookingLinkChanged('https://a', 'https://b')).toBe(true);
    expect(bookingLinkChanged('https://a', 'https://a')).toBe(false);
  });

  it('so như server lưu: bỏ khoảng trắng đầu cuối; khác hoa thường là link khác', () => {
    expect(bookingLinkChanged('https://forms.gle/x', '  https://forms.gle/x ')).toBe(false);
    expect(bookingLinkChanged('https://forms.gle/x', 'https://forms.gle/X')).toBe(true);
  });
});

describe('settingsFormState, settingsRequestBody', () => {
  it('từ bản ghi: NULL thành chuỗi rỗng, giữ updated_at', () => {
    expect(settingsFormState(RECORD)).toEqual({
      booking_form_url: 'https://forms.gle/abc',
      fanpage_url: 'https://www.facebook.com/themasterstarot',
      messenger_url: '',
      contact_email: 'lienhe@example.vn',
      expected_updated_at: T,
    });
  });

  it('body PUT: ô không bắt buộc để trống (kể cả chỉ có khoảng trắng) → null; bỏ khoảng trắng đầu cuối', () => {
    const state: SettingsFormState = {
      booking_form_url: '  https://forms.gle/new ',
      fanpage_url: '   ',
      messenger_url: ' https://m.me/themasterstarot',
      contact_email: '',
      expected_updated_at: T,
    };
    expect(settingsRequestBody(state)).toEqual({
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: null,
      messenger_url: 'https://m.me/themasterstarot',
      contact_email: null,
      expected_updated_at: T,
    });
  });
});

describe('settingsFormSchema: cùng schema với server', () => {
  const errors = (patch: Partial<SettingsFormState>) => {
    const parsed = settingsFormSchema().safeParse(
      { ...settingsFormState(RECORD), ...patch },
      { reportInput: true },
    );
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error);
  };

  it('bản ghi hợp lệ, ô không bắt buộc để trống đều lưu được', () => {
    expect(errors({})).toEqual([]);
    expect(errors({ fanpage_url: '', messenger_url: '', contact_email: '' })).toEqual([]);
  });

  it('thiếu link form → required tại booking_form_url, câu của ô link', () => {
    expect(errors({ booking_form_url: ' ' })).toEqual([
      { path: 'booking_form_url', code: 'required', message: ta('url.error.required') },
    ]);
  });

  it('http:// có câu riêng; không bắt đầu bằng https:// và sai dạng có câu của ô link', () => {
    expect(errors({ booking_form_url: 'http://forms.gle/x' })).toEqual([
      { path: 'booking_form_url', code: 'invalid_format', message: ta('url.error.http') },
    ]);
    expect(errors({ fanpage_url: 'facebook.com/x' })).toEqual([
      { path: 'fanpage_url', code: 'invalid_format', message: ta('url.error.not_https') },
    ]);
    expect(errors({ messenger_url: 'https://m.me/a b' })).toEqual([
      { path: 'messenger_url', code: 'invalid_format', message: ta('url.error.invalid') },
    ]);
  });

  it('email sai dạng → invalid_format tại contact_email, câu riêng của ô email', () => {
    expect(errors({ contact_email: 'khong-phai-email' })).toEqual([
      {
        path: 'contact_email',
        code: 'invalid_format',
        message: ta('settings.field.email.invalid'),
      },
    ]);
    expect(ta('settings.field.email.invalid')).toBe('Email chưa đúng dạng, vd. ten@gmail.com.');
  });

  it('link quá 2048 ký tự → too_long (câu chung của server)', () => {
    const long = `https://forms.gle/${'a'.repeat(2048)}`;
    expect(errors({ booking_form_url: long }).map((e) => [e.path, e.code])).toEqual([
      ['booking_form_url', 'too_long'],
    ]);
  });
});

describe('SettingsForm (render phía server)', () => {
  it('3 khối, 4 ô với giá trị hiện tại; 3 ô link có Mở thử; link form bắt buộc, các ô khác không', async () => {
    const root = await renderComponent(SettingsForm, { initial: { record: RECORD } });
    expect(root.querySelectorAll('.panel-title').map((el) => el.text)).toEqual([
      ta('settings.booking.section'),
      ta('settings.social.section'),
      ta('settings.email.section'),
    ]);
    const input = (id: string) => root.querySelector(`input#${id}`);
    expect(input('f-booking_form_url')?.getAttribute('value')).toBe('https://forms.gle/abc');
    expect(input('f-booking_form_url')?.getAttribute('required')).toBeDefined();
    expect(input('f-fanpage_url')?.getAttribute('value')).toBe(
      'https://www.facebook.com/themasterstarot',
    );
    expect(input('f-fanpage_url')?.getAttribute('required')).toBeUndefined();
    expect(input('f-messenger_url')?.getAttribute('value')).toBe('');
    expect(input('f-contact_email')?.getAttribute('value')).toBe('lienhe@example.vn');
    expect(input('f-contact_email')?.getAttribute('type')).toBe('email');
    // Bàn phím email trên điện thoại, không phải bàn phím URL; không tự viết hoa, không soát chính tả.
    expect(input('f-contact_email')?.getAttribute('inputmode')).toBe('email');
    expect(input('f-contact_email')?.getAttribute('autocapitalize')).toBe('off');
    expect(input('f-contact_email')?.getAttribute('spellcheck')).toBe('false');
    expect(root.querySelectorAll('.url-row')).toHaveLength(3);
    // Cảnh báo đổi link là đổi mọi nút Đặt lịch, nhắc tự sửa danh sách trong Google Form (CMP-61).
    expect(root.querySelector('.notice--warn')?.text).toContain(ta('settings.booking.warnAll'));
    // Vùng nhắc sau khi lưu có sẵn, trống.
    const region = root.querySelector('.saved-reminder');
    expect(region?.getAttribute('role')).toBe('status');
    expect(region?.text.trim()).toBe('');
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

describe('SettingsForm trên DOM', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Link "Mở thử link form" trong thông báo thành công (luôn có sau khi lưu, PG-22). */
  const tryAction = (dom: Dom) =>
    dom.root
      .findAll(hasClass('notice--success'))[0]
      ?.findAll((el) => el.localName === 'a')
      .find((a) => a.textContent?.includes(ta('settings.saved.tryLink')));

  const expectTryAction = (dom: Dom, href: string) => {
    const link = tryAction(dom);
    expect(link?.getAttribute('href')).toBe(href);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
    expect(link?.textContent).toContain(ta('admin.newTab'));
  };

  async function mount(record = RECORD) {
    const dom = setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(h(SettingsForm, { initial: { record } }), dom.root as unknown as Element),
    );
    const field = (path: string) => dom.doc.getElementById(`f-${path}`) as FakeElement;
    const region = () => dom.root.findAll(hasClass('saved-reminder'))[0];
    return { dom, fetchMock, field, region };
  }

  it('đổi link form rồi lưu → PUT /api/admin/site-settings đủ 4 trường; nhắc thử lại nút Đặt lịch, sửa Google Form, Mở thử link đã lưu', async () => {
    const { dom, fetchMock, field, region } = await mount();
    await type(field('booking_form_url'), ' https://forms.gle/new ');
    await type(field('fanpage_url'), '');
    const saved: SiteSettingsRecord = {
      ...RECORD,
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: null,
      updated_at: T2,
    };
    fetchMock.mockResolvedValue(json(200, saved));
    await submit(dom);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([url, init.method]).toEqual(['/api/admin/site-settings', 'PUT']);
    expect(JSON.parse(String(init.body))).toEqual({
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: null,
      messenger_url: null,
      contact_email: 'lienhe@example.vn',
      expected_updated_at: T,
    });
    expect(dom.root.findAll(hasClass('notice--success'))[0]?.textContent).toContain(
      ta('form.saved.title'),
    );
    // Lời nhắc nằm trong vùng status có sẵn (được đọc lên), không lấy focus.
    const box = region();
    expect(box?.getAttribute('role')).toBe('status');
    expect(box?.textContent).toContain(ta('settings.saved.bookingTitle'));
    expect(box?.textContent).toContain(ta('settings.saved.bookingTry'));
    expect(box?.textContent).toContain(ta('settings.saved.bookingForm'));
    // Mở thử link đã lưu nằm trong thông báo thành công, không lặp lại trong lời nhắc.
    expectTryAction(dom, 'https://forms.gle/new');
    expect(box?.findAll((el) => el.localName === 'a')).toEqual([]);

    // Sửa tiếp: lời nhắc của lần lưu trước biến mất cùng thông báo thành công.
    await type(field('contact_email'), 'moi@example.vn');
    expect(region()?.textContent).toBe('');
  });

  it('chỉ đổi email (link form giữ nguyên) → thông báo thành công có Mở thử link form; không có lời nhắc', async () => {
    const { dom, fetchMock, field, region } = await mount();
    await type(field('contact_email'), 'moi@example.vn');
    fetchMock.mockResolvedValue(
      json(200, { ...RECORD, contact_email: 'moi@example.vn', updated_at: T2 }),
    );
    await submit(dom);
    expect(dom.root.findAll(hasClass('notice--success'))).toHaveLength(1);
    expectTryAction(dom, 'https://forms.gle/abc');
    expect(region()?.textContent).toBe('');
  });

  it('lưu đổi link form, rồi chỉ đổi email và lưu lần nữa → lời nhắc mất, vẫn có Mở thử link form', async () => {
    const { dom, fetchMock, field, region } = await mount();
    await type(field('booking_form_url'), 'https://forms.gle/new');
    const first: SiteSettingsRecord = {
      ...RECORD,
      booking_form_url: 'https://forms.gle/new',
      updated_at: T2,
    };
    fetchMock.mockResolvedValueOnce(json(200, first));
    await submit(dom);
    expect(region()?.textContent).toContain(ta('settings.saved.bookingTitle'));

    await type(field('contact_email'), 'moi@example.vn');
    const T3 = '2026-12-08T04:00:00.000Z';
    fetchMock.mockResolvedValueOnce(
      json(200, { ...first, contact_email: 'moi@example.vn', updated_at: T3 }),
    );
    await submit(dom);
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      booking_form_url: 'https://forms.gle/new',
      contact_email: 'moi@example.vn',
      expected_updated_at: T2,
    });
    expect(dom.root.findAll(hasClass('notice--success'))).toHaveLength(1);
    expectTryAction(dom, 'https://forms.gle/new');
    expect(region()?.textContent).toBe('');
  });

  it('http:// → không gửi; tóm tắt lỗi và lỗi dưới ô với câu riêng', async () => {
    const { dom, fetchMock, field } = await mount();
    await type(field('booking_form_url'), 'http://forms.gle/x');
    await submit(dom);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dom.doc.getElementById('f-booking_form_url-err')?.textContent).toContain(
      ta('url.error.http'),
    );
    expect(dom.root.findAll(hasClass('notice--error'))[0]?.textContent).toContain(
      ta('settings.field.booking'),
    );
  });

  it('403 FORBIDDEN (không phải chủ dự án) → báo lỗi, không có lời nhắc', async () => {
    const { dom, fetchMock, field, region } = await mount();
    await type(field('booking_form_url'), 'https://forms.gle/new');
    fetchMock.mockResolvedValue(
      json(403, { error: { code: 'FORBIDDEN', message: 'Không có quyền' } }),
    );
    await submit(dom);
    expect(dom.root.findAll(hasClass('notice--error'))).toHaveLength(1);
    expect(region()?.textContent).toBe('');
  });

  it('409 STALE_WRITE → ConflictNotice (Tải lại bản mới nhất), không có lời nhắc', async () => {
    const { dom, fetchMock, field, region } = await mount();
    await type(field('booking_form_url'), 'https://forms.gle/new');
    fetchMock.mockResolvedValue(
      json(409, { error: { code: 'STALE_WRITE', message: 'Có bản mới hơn' } }),
    );
    await submit(dom);
    expect(dom.root.textContent).toContain(ta('conflict.reload'));
    expect(region()?.textContent).toBe('');
  });
});
