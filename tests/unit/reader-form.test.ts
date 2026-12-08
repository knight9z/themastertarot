// Form hồ sơ Reader (T5.10; PG-12, CMP-56, CMP-66, Q-A14, VAL-13, D-20): payload thuần, trạng thái
// ban đầu, kiểm tra phía trình duyệt bằng schema dùng chung, danh sách kiểm tra đủ nội dung, và cấu
// trúc form render phía server (mỗi path lỗi thiếu trường gắn đúng một ô).
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReaderForm from '../../src/components/admin/ReaderForm';
import { fieldId } from '../../src/components/admin/lib/form-state';
import {
  buildReaderPayload,
  readerFormSchema,
  readerFormState,
  readerReadiness,
  readerRequestBody,
  readerViewHref,
  type ReaderFormState,
} from '../../src/components/admin/lib/reader-form';
import { te } from '../../src/i18n/t';
import { fieldErrorsFromZod } from '../../src/shared/field-errors';
import type { LineageRecord, MediaRef, ReaderRecord, ToolRecord } from '../../src/shared/api-types';
import { READER_MISSING_FIELD_ERRORS, readerMissingFields } from '../../src/shared/readiness';
import { FakeDocument, FakeElement, resetFocus } from './helpers/fake-dom';
import { renderComponent } from './helpers/render';

const media = (id: string, kind: 'image' | 'audio'): MediaRef => ({
  id,
  url: `https://media.example.test/${id}`,
  kind,
  original_filename: `${id}.${kind === 'image' ? 'webp' : 'm4a'}`,
  content_type: kind === 'image' ? 'image/webp' : 'audio/mp4',
  size_bytes: 2048,
  width: kind === 'image' ? 800 : null,
  height: kind === 'image' ? 1200 : null,
});

const INTRO = media('intro', 'audio');
const OWN = media('own', 'audio');

const TOOLS: ToolRecord[] = [
  {
    id: 'tarot-kinh-dich',
    name: { vi: 'Tarot Kinh Dịch' },
    type: 'tarot_deck',
    photos: [media('kd-1', 'image'), media('kd-2', 'image')],
    sort_order: 1,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'buddha',
    name: { vi: 'Bộ Buddha' },
    type: 'tarot_deck',
    photos: [],
    sort_order: 2,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-11-30T00:00:00.000Z',
  },
];

const LINEAGES: LineageRecord[] = [
  {
    id: 'chinese',
    name: { vi: 'Trung Hoa' },
    figure: { vi: 'Trương Quả Lão' },
    sort_order: 1,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-11-30T00:00:00.000Z',
  },
];

function record(patch: Partial<ReaderRecord> = {}): ReaderRecord {
  return {
    id: 'meo',
    display_name: 'Mèo',
    lineage_id: 'chinese',
    short_bio: { vi: 'Mô tả ngắn' },
    full_bio: { vi: 'Giới thiệu **dài**', en: 'Long intro' },
    specialties: { vi: ['Công việc'] },
    suited_audience: null,
    tool_ids: ['tarot-kinh-dich'],
    thumbnail: media('thumb', 'image'),
    intro_audio: INTRO,
    connection_audio: INTRO,
    deck_photos: [media('deck-1', 'image')],
    is_active: true,
    sort_order: 1,
    created_at: '2026-11-30T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    ...patch,
  };
}

describe('readerFormState: dữ liệu ban đầu từ bản ghi (Q-A14)', () => {
  it('hai audio cùng file → "Dùng cùng file giới thiệu", không giữ file riêng', () => {
    const state = readerFormState(record());
    expect(state.connection).toBe('same');
    expect(state.connection_audio).toBeNull();
    expect(state.expected_updated_at).toBe('2026-12-01T00:00:00.000Z');
  });

  it('file kết nối khác file giới thiệu → "Dùng file riêng"; không có → "Chưa có"', () => {
    expect(readerFormState(record({ connection_audio: OWN }))).toMatchObject({
      connection: 'own',
      connection_audio: OWN,
    });
    expect(readerFormState(record({ connection_audio: null })).connection).toBe('none');
  });

  it('thêm mới: form trống, đang ẩn, chưa có audio kết nối', () => {
    const state = readerFormState(null);
    expect(state).toMatchObject({
      id: '',
      display_name: '',
      lineage_id: '',
      short_bio: { vi: '', en: '' },
      tool_ids: [],
      thumbnail: null,
      deck_photos: [],
      is_active: false,
      connection: 'none',
    });
  });
});

describe('buildReaderPayload (Q-A14)', () => {
  const own: ReaderFormState = { ...readerFormState(record()), connection_audio: OWN };

  it('connectionSameAsIntro: true → connection_audio_id === intro_audio_id', () => {
    const payload = buildReaderPayload(own, { connectionSameAsIntro: true });
    expect(payload.intro_audio_id).toBe('intro');
    expect(payload.connection_audio_id).toBe(payload.intro_audio_id);
  });

  it('connectionSameAsIntro: false → giữ file kết nối riêng', () => {
    expect(buildReaderPayload(own, { connectionSameAsIntro: false }).connection_audio_id).toBe(
      'own',
    );
  });

  it('media chỉ gửi id; chữ trống thành null; bản tiếng Anh trống bị bỏ', () => {
    const state: ReaderFormState = {
      ...readerFormState(record()),
      short_bio: { vi: '', en: '' },
      full_bio: { vi: 'Dài', en: '  ' },
      suited_audience: { vi: [] },
    };
    expect(buildReaderPayload(state, { connectionSameAsIntro: true })).toEqual({
      display_name: 'Mèo',
      lineage_id: 'chinese',
      short_bio: null,
      full_bio: { vi: 'Dài' },
      specialties: { vi: ['Công việc'] },
      suited_audience: null,
      tool_ids: ['tarot-kinh-dich'],
      thumbnail_id: 'thumb',
      intro_audio_id: 'intro',
      connection_audio_id: 'intro',
      deck_photo_ids: ['deck-1'],
      is_active: true,
    });
  });

  it('giữ bản tiếng Anh của danh sách đã lưu (chưa có ô sửa, không được làm mất)', () => {
    const state = readerFormState(record({ specialties: { vi: ['Công việc'], en: ['Career'] } }));
    expect(buildReaderPayload(state, { connectionSameAsIntro: false }).specialties).toEqual({
      vi: ['Công việc'],
      en: ['Career'],
    });
  });

  it('readerRequestBody: tạo mới gửi id; sửa gửi expected_updated_at, không gửi id', () => {
    const state = { ...readerFormState(record()), id: 'meo' };
    expect(readerRequestBody(state, 'create')).toMatchObject({ id: 'meo' });
    expect(readerRequestBody(state, 'create')).not.toHaveProperty('expected_updated_at');
    const update = readerRequestBody(state, 'edit');
    expect(update).toMatchObject({ expected_updated_at: '2026-12-01T00:00:00.000Z' });
    expect(update).not.toHaveProperty('id');
  });
});

describe('readerFormSchema: kiểm tra phía trình duyệt bằng schema dùng chung', () => {
  const errorsOf = (state: ReaderFormState, mode: 'create' | 'edit') => {
    const parsed = readerFormSchema(mode).safeParse(state);
    return parsed.success ? [] : fieldErrorsFromZod(parsed.error).map((e) => [e.path, e.code]);
  };

  it('bản ghi hợp lệ → không lỗi', () => {
    expect(errorsOf(readerFormState(record()), 'edit')).toEqual([]);
  });

  it('lỗi mang path của body (cùng path với lỗi 400 của server)', () => {
    const state: ReaderFormState = {
      ...readerFormState(record()),
      display_name: ' ',
      lineage_id: '',
      specialties: { vi: ['Công việc', ' '] },
    };
    expect(errorsOf(state, 'edit')).toEqual([
      ['display_name', 'required'],
      ['lineage_id', 'required'],
      ['specialties.vi.1', 'required'],
    ]);
  });

  it('Sở trường là chủ đề tình cảm → romance_topic tại đúng dòng, cả vi lẫn en (VAL-15)', () => {
    const state: ReaderFormState = {
      ...readerFormState(record()),
      specialties: { vi: ['Công việc', 'Tình duyên'], en: ['Career', 'Love life'] },
    };
    expect(errorsOf(state, 'edit')).toEqual([
      ['specialties.vi.1', 'romance_topic'],
      ['specialties.en.1', 'romance_topic'],
    ]);
    const parsed = readerFormSchema('edit').safeParse(state);
    expect(parsed.success ? [] : fieldErrorsFromZod(parsed.error)[0]?.message).toBe(
      te('romance_topic'),
    );
  });

  it('tạo mới: đường dẫn `new` bị giữ chỗ (D-20), sai dạng → invalid_format', () => {
    const base = { ...readerFormState(null), display_name: 'Hoa', lineage_id: 'chinese' };
    expect(errorsOf({ ...base, id: 'new' }, 'create')).toEqual([['id', 'invalid_format']]);
    expect(errorsOf({ ...base, id: 'Hoa Mai' }, 'create')).toEqual([['id', 'invalid_format']]);
    expect(errorsOf({ ...base, id: 'hoa-mai' }, 'create')).toEqual([]);
  });

  it('"Dùng cùng file" khi chưa có audio giới thiệu, "Dùng file riêng" khi chưa có file → lỗi ở nhóm lựa chọn, câu riêng', () => {
    const base = readerFormState(record({ is_active: false }));
    const messagesOf = (state: ReaderFormState) => {
      const parsed = readerFormSchema('edit').safeParse(state);
      return parsed.success ? [] : fieldErrorsFromZod(parsed.error);
    };
    expect(messagesOf({ ...base, intro_audio: null, connection: 'same' })).toEqual([
      {
        path: 'connection',
        code: 'required',
        message:
          'Chưa có audio giới thiệu để dùng chung. Tải audio giới thiệu lên, hoặc chọn Chưa có.',
      },
    ]);
    expect(messagesOf({ ...base, connection: 'own', connection_audio: null })).toEqual([
      {
        path: 'connection',
        code: 'required',
        message: 'Chưa có file riêng. Tải file lên, hoặc chọn Chưa có.',
      },
    ]);
  });
});

describe('readerViewHref: "Xem trên website" chỉ khi hồ sơ đã lưu và đang hiện', () => {
  it('đã lưu, đang hiện → link tới thẻ của Reader', () => {
    expect(readerViewHref(readerFormState(record()))).toBe('/ve-chung-toi#reader-meo');
  });

  it('đang ẩn, hoặc chưa có id đã lưu (thêm mới) → null', () => {
    expect(readerViewHref(readerFormState(record({ is_active: false })))).toBeNull();
    expect(readerViewHref({ ...readerFormState(null), is_active: true })).toBeNull();
  });
});

describe('readerReadiness (VAL-13, DS-136)', () => {
  it('đủ nội dung (tính cả ảnh công cụ) → mọi mục ok', () => {
    const state = { ...readerFormState(record()), deck_photos: [] };
    expect(readerReadiness(state, TOOLS).every((item) => item.ok)).toBe(true);
  });

  it('mục thiếu khớp readerMissingFields, path khớp lỗi 400 của server; thứ tự như PG-12', () => {
    const state: ReaderFormState = {
      ...readerFormState(record()),
      thumbnail: null,
      tool_ids: ['buddha'],
      deck_photos: [],
    };
    const items = readerReadiness(state, TOOLS);
    const missing = readerMissingFields({
      shortBio: state.short_bio,
      fullBio: state.full_bio,
      specialties: state.specialties,
      thumbnailId: null,
      introAudioId: 'intro',
      toolIds: ['buddha'],
      deckPhotoCount: 0,
    });
    expect(items.filter((i) => !i.ok).map((i) => i.path)).toEqual([
      'thumbnail_id',
      'deck_photo_ids',
    ]);
    expect(items.filter((i) => !i.ok)).toHaveLength(missing.length);
    expect(items.map((i) => i.path).sort()).toEqual(
      Object.values(READER_MISSING_FIELD_ERRORS)
        .map((e) => e.path)
        .sort(),
    );
    expect(items[0]?.label).toBe('Ảnh đại diện');
  });
});

describe('ReaderForm render phía server', () => {
  const props = (mode: 'create' | 'edit') => ({
    initial: mode === 'edit' ? record() : null,
    lineages: LINEAGES,
    tools: TOOLS,
    mode,
  });

  it.each(Object.values(READER_MISSING_FIELD_ERRORS).map((e) => e.path))(
    'path lỗi thiếu trường %s gắn đúng một ô',
    async (path) => {
      const root = await renderComponent(ReaderForm, props('edit'));
      expect(root.querySelectorAll(`[id="${fieldId(path)}"]`)).toHaveLength(1);
    },
  );

  it('thêm mới: có ô "Đường dẫn hồ sơ", nút "Tạo hồ sơ", không có khối Xoá', async () => {
    const root = await renderComponent(ReaderForm, props('create'));
    const idInput = root.querySelector(`#${fieldId('id')}`);
    expect(idInput?.tagName).toBe('INPUT');
    expect(root.querySelector(`label[for="${fieldId('id')}"]`)?.text).toContain('Đường dẫn hồ sơ');
    expect(root.querySelector('.prefix')?.text).toBe('#reader-');
    expect(root.querySelector('#form-save')?.text).toBe('Tạo hồ sơ');
    expect(root.querySelector('#delete-panel')).toBeNull();
  });

  it('sửa: không có ô đường dẫn, có khối Xoá (tắt khi hồ sơ đang hiện), form không bị khoá', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    expect(root.querySelector(`#${fieldId('id')}`)).toBeNull();
    expect(root.text).not.toContain('Đường dẫn hồ sơ');
    expect(root.querySelector('#form-save')?.text).toBe('Lưu');
    const del = root.querySelector('#delete-panel');
    expect(del?.text).toContain('Xoá hồ sơ Mèo');
    expect(del?.querySelector('button')?.hasAttribute('disabled')).toBe(true);
    expect(root.querySelector('#form-body')?.hasAttribute('disabled')).toBe(false);
  });

  it('ảnh bộ bài: ảnh của công cụ đã chọn chỉ xem, ảnh riêng sửa được', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    const grid = root.querySelectorAll('.photo-grid .photo');
    expect(grid.map((p) => p.querySelector('img')?.getAttribute('src'))).toEqual([
      'https://media.example.test/kd-1',
      'https://media.example.test/kd-2',
    ]);
    expect(root.querySelectorAll(`#${fieldId('deck_photo_ids')} .photo-row`)).toHaveLength(1);
  });

  it('gợi ý dòng chảy, công cụ, ảnh của công cụ có link sang Danh mục (PG-12)', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    const links = root
      .querySelectorAll('p.hint a.link')
      .map((a) => [a.getAttribute('href'), a.text]);
    expect(links).toEqual([
      ['/admin/catalog#dong-chay', 'Danh mục'],
      ['/admin/catalog#cong-cu', 'Danh mục'],
      ['/admin/catalog#cong-cu', 'Danh mục'],
    ]);
  });

  it('link Danh mục của dòng chảy và công cụ nằm trong gợi ý mà ô nối bằng aria-describedby', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    for (const [path, href] of [
      ['lineage_id', '/admin/catalog#dong-chay'],
      ['tool_ids', '/admin/catalog#cong-cu'],
    ] as const) {
      const hintId = `${fieldId(path)}-hint`;
      const describedBy = root.querySelector(`#${fieldId(path)}`)?.getAttribute('aria-describedby');
      expect(describedBy?.split(' ')).toContain(hintId);
      expect(root.querySelector(`#${hintId} a.link`)?.getAttribute('href')).toBe(href);
    }
  });

  it('audio kết nối: nhóm lựa chọn mang path `connection`', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    expect(root.querySelector(`fieldset#${fieldId('connection')}`)).not.toBeNull();
  });

  it('dòng chảy hiện "Website hiện: Trung Hoa, Trương Quả Lão."', async () => {
    const root = await renderComponent(ReaderForm, props('edit'));
    expect(root.querySelector(`#${fieldId('lineage_id')}-preview`)?.text).toBe(
      'Website hiện: Trung Hoa, Trương Quả Lão.',
    );
  });
});

// ---------- DOM giả: lỗi audio kết nối khi bấm Lưu ----------

describe('ReaderForm trên DOM: lỗi audio kết nối ở nhóm lựa chọn', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function mount(initial: ReaderRecord) {
    const doc = new FakeDocument();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('location', { hash: '', reload: vi.fn() });
    resetFocus();
    const root = doc.documentElement.appendChild(doc.createElement('div'));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await act(() =>
      render(
        h(ReaderForm, { initial, lineages: LINEAGES, tools: TOOLS, mode: 'edit' }),
        root as unknown as Element,
      ),
    );
    return { doc, root, fetchMock };
  }

  it.each([
    [
      'same',
      0,
      'Chưa có audio giới thiệu để dùng chung. Tải audio giới thiệu lên, hoặc chọn Chưa có.',
    ],
    ['own', 1, 'Chưa có file riêng. Tải file lên, hoặc chọn Chưa có.'],
  ] as const)(
    'chọn "%s" khi chưa có file rồi bấm Lưu → không gửi; lỗi dưới nhóm lựa chọn, nhóm aria-invalid',
    async (_, index, message) => {
      const { doc, root, fetchMock } = await mount(
        record({ intro_audio: null, connection_audio: null, is_active: false }),
      );
      const radio = doc.getElementById(`${fieldId('connection')}-${index}`) as FakeElement;
      await act(() => {
        Object.assign(radio, { checked: true });
        radio.dispatchEvent(new Event('change'));
      });
      await act(async () => {
        root.find('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(fetchMock).not.toHaveBeenCalled();
      const group = doc.getElementById(fieldId('connection'));
      expect(group?.getAttribute('aria-invalid')).toBe('true');
      const errorId = `${fieldId('connection')}-err`;
      expect(group?.getAttribute('aria-describedby')?.split(' ')).toContain(errorId);
      expect(doc.getElementById(errorId)?.textContent).toContain(message);
    },
  );
});
