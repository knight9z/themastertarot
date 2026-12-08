// Trình soạn Markdown và bộ chọn media trên DOM giả (T5.9; CMP-52–CMP-55, CMP-64, DS-139, D-10):
// tab Soạn / Xem trước, thanh công cụ, tải file lên (XHR giả), hộp Chọn từ thư viện, hàng đợi.
import { h, render, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jumpToField } from '../../src/components/admin/FieldParts';
import MarkdownEditor from '../../src/components/admin/MarkdownEditor';
import MediaChooserDialog from '../../src/components/admin/MediaChooserDialog';
import MediaPicker from '../../src/components/admin/MediaPicker';
import PhotoRows from '../../src/components/admin/PhotoRows';
import UploadQueue from '../../src/components/admin/UploadQueue';
import { SNACKBAR_EVENT } from '../../src/components/admin/lib/snackbar';
import type { UploadXhr } from '../../src/components/admin/lib/upload';
import { ta, te } from '../../src/i18n/t';
import type { MediaListItem, MediaRef } from '../../src/shared/api-types';
import { FakeDocument, FakeElement, focusedElement, resetFocus } from './helpers/fake-dom';

type Dom = { doc: FakeDocument; root: FakeElement; snacks: string[] };

function setup(): Dom {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  resetFocus();
  const snacks: string[] = [];
  doc.addEventListener(SNACKBAR_EVENT, (e) => {
    snacks.push((e as CustomEvent<{ message: string }>).detail.message);
  });
  const root = doc.documentElement.appendChild(doc.createElement('div'));
  return { doc, root, snacks };
}

async function mount(dom: Dom, node: ComponentChildren) {
  await act(() => render(node, dom.root as unknown as Element));
}

const hasClass = (name: string) => (el: FakeElement) =>
  (el.getAttribute('class') ?? '').split(' ').includes(name);
const byText = (text: string) => (el: FakeElement) => el.textContent.trim() === text;
const byLabel = (label: string) => (el: FakeElement) => el.getAttribute('aria-label') === label;

function first(dom: Dom, match: (el: FakeElement) => boolean): FakeElement {
  const el = dom.root.findAll(match)[0];
  if (!el) throw new Error('không tìm thấy phần tử');
  return el;
}

async function click(el: FakeElement) {
  await act(() => {
    el.dispatchEvent(new Event('click', { cancelable: true }));
  });
}

async function key(el: FakeElement, name: string) {
  await act(() => {
    const e = new Event('keydown', { cancelable: true });
    Object.assign(e, { key: name });
    el.dispatchEvent(e);
  });
}

/** Chọn file trong ô `input[type=file]` (như người dùng chọn xong trong hộp của hệ điều hành). */
async function choose(input: FakeElement, files: File[]) {
  Object.assign(input, { files, value: 'C:\\fakepath\\x' });
  await act(async () => {
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 0));
  });
}

/** Đợi promise của upload và render xong. */
async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

class FakeXhr implements UploadXhr {
  status = 0;
  responseText = '';
  body: FormData | null = null;
  readonly upload: UploadXhr['upload'] = { onprogress: null };
  onload: UploadXhr['onload'] = null;
  onerror: UploadXhr['onerror'] = null;
  onabort: UploadXhr['onabort'] = null;
  aborted = false;
  open() {}
  setRequestHeader() {}
  send(body: FormData) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.(new Event('abort') as ProgressEvent);
  }
  getResponseHeader() {
    return 'req-9';
  }
  async progress(loaded: number, total: number) {
    await act(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded, total } as ProgressEvent);
    });
  }
  async respond(status: number, body: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    await act(async () => {
      this.onload?.(new Event('load') as ProgressEvent);
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  async fail() {
    await act(async () => {
      this.onerror?.(new Event('error') as ProgressEvent);
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

function xhrFactory() {
  const made: FakeXhr[] = [];
  const make = vi.fn(() => {
    const x = new FakeXhr();
    made.push(x);
    return x;
  });
  return { made, make };
}

const dims = () => Promise.resolve({ width: 800, height: 1200 });

const ref = (id: string, name: string, kind: 'image' | 'audio' = 'image'): MediaRef => ({
  id,
  url: `https://media.example.com/${kind === 'image' ? 'images' : 'audio'}/${id}`,
  kind,
  original_filename: name,
  content_type: kind === 'image' ? 'image/webp' : 'audio/mp4',
  size_bytes: 236 * 1024,
  width: kind === 'image' ? 1200 : null,
  height: kind === 'image' ? 1800 : null,
});

const record = (id: string, name: string, kind: 'image' | 'audio' = 'image') => ({
  ...ref(id, name, kind),
  uploaded_by: 'meo@example.com',
  created_at: '2026-12-07T01:00:00.000Z',
});

const listItem = (id: string, name: string): MediaListItem => ({
  ...record(id, name),
  used_in: [],
});

function Picker(props: {
  kind: 'image' | 'audio';
  initial: MediaRef | null;
  make: () => UploadXhr;
  onValue?: (v: MediaRef | null) => void;
}) {
  const [value, setValue] = useState(props.initial);
  return h(MediaPicker, {
    kind: props.kind,
    value,
    path: 'thumbnail_id',
    what: 'ảnh đại diện',
    savedId: props.initial?.id ?? null,
    onChange: (v: MediaRef | null) => {
      setValue(v);
      props.onValue?.(v);
    },
    deps: { xhr: props.make, dimensions: dims },
  });
}

function Rows(props: {
  initial: MediaRef[];
  make: () => UploadXhr;
  onValue?: (v: MediaRef[]) => void;
  error?: string;
  max?: number;
}) {
  const [photos, setPhotos] = useState(props.initial);
  return h(PhotoRows, {
    path: 'deck_photo_ids',
    legend: 'Ảnh bộ bài',
    photos,
    emptyText: 'Chưa có ảnh riêng.',
    savedIds: props.initial.map((p) => p.id),
    error: props.error,
    max: props.max,
    onChange: (v: MediaRef[]) => {
      setPhotos(v);
      props.onValue?.(v);
    },
    deps: { xhr: props.make, dimensions: dims },
  });
}

let dom: Dom;
beforeEach(() => {
  dom = setup();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MarkdownEditor (CMP-64, DS-139)', () => {
  function Harness(props: { initial: string; error?: string; onValue?: (v: string) => void }) {
    const [value, setValue] = useState(props.initial);
    return h(MarkdownEditor, {
      path: 'full_bio.vi',
      label: 'Giới thiệu chi tiết',
      errorSeq: 0,
      value,
      maxLength: 20000,
      error: props.error,
      onChange: (v: string) => {
        setValue(v);
        props.onValue?.(v);
      },
    });
  }

  it('tablist có nhãn; hai tab aria-selected, aria-controls, tabindex lưu động; mặc định Soạn', async () => {
    await mount(dom, h(Harness, { initial: '' }));
    const list = first(dom, (el) => el.getAttribute('role') === 'tablist');
    expect(list.getAttribute('aria-label')).toBe(
      ta('md.tablist', { label: 'Giới thiệu chi tiết' }),
    );
    const [write, preview] = dom.root.findAll((el) => el.getAttribute('role') === 'tab');
    expect(write?.getAttribute('aria-selected')).toBe('true');
    expect(write?.getAttribute('tabindex')).toBe('0');
    expect(preview?.getAttribute('aria-selected')).toBe('false');
    expect(preview?.getAttribute('tabindex')).toBe('-1');
    const panel = dom.doc.getElementById(preview?.getAttribute('aria-controls') ?? '');
    expect(panel?.getAttribute('role')).toBe('tabpanel');
    expect(panel?.getAttribute('aria-labelledby')).toBe(preview?.getAttribute('id'));
    expect(panel?.hasAttribute('hidden')).toBe(true);
    const toolbar = first(dom, (el) => el.getAttribute('role') === 'toolbar');
    expect(toolbar.getAttribute('aria-controls')).toBe(
      dom.root.find('textarea')?.getAttribute('id'),
    );
    const labels = toolbar
      .findAll((el) => el.localName === 'button')
      .map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual([
      ta('md.bold'),
      ta('md.italic'),
      ta('md.heading'),
      ta('md.list'),
      ta('md.link'),
    ]);
  });

  it('Xem trước: render như website (in đậm, HTML thô thành chữ), video chỉ hiện khung chờ', async () => {
    await mount(
      dom,
      h(Harness, {
        initial: '**Đậm** <script>x</script>\n\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ',
      }),
    );
    await click(first(dom, byText(ta('md.preview'))));
    const body = first(dom, hasClass('md-preview-body'));
    const html = (body as unknown as { innerHTML: string }).innerHTML;
    expect(html).toContain('<strong>Đậm</strong>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('md-pv-video');
    expect(html).not.toContain('iframe');
    expect(first(dom, hasClass('md-preview-note')).textContent).toBe(ta('md.previewNote'));
  });

  it('Xem trước khi ô trống: data-empty, "Chưa có nội dung để xem trước.", không có lời dẫn', async () => {
    await mount(dom, h(Harness, { initial: '  ' }));
    await click(first(dom, byText(ta('md.preview'))));
    const body = first(dom, hasClass('md-preview-body'));
    expect(body.hasAttribute('data-empty')).toBe(true);
    expect(body.textContent).toBe(ta('md.previewEmpty'));
    expect(dom.root.findAll(hasClass('md-preview-note'))).toHaveLength(0);
  });

  it('phím mũi tên phải, End chuyển tab và focus; Home về Soạn', async () => {
    await mount(dom, h(Harness, { initial: 'a' }));
    const write = first(dom, byText(ta('md.write')));
    await key(write, 'ArrowRight');
    const preview = first(dom, byText(ta('md.preview')));
    expect(preview.getAttribute('aria-selected')).toBe('true');
    expect(focusedElement()).toBe(preview);
    await key(preview, 'Home');
    expect(write.getAttribute('aria-selected')).toBe('true');
    expect(focusedElement()).toBe(write);
  });

  it('thanh công cụ: In đậm bọc vùng chọn, đặt lại vùng chọn và focus ô', async () => {
    const values: string[] = [];
    await mount(dom, h(Harness, { initial: 'abc', onValue: (v) => values.push(v) }));
    const area = dom.root.find('textarea') as FakeElement;
    area.setSelectionRange(0, 3);
    await click(first(dom, byLabel(ta('md.bold'))));
    expect(values).toEqual(['**abc**']);
    expect(focusedElement()).toBe(area);
    expect([area.selectionStart, area.selectionEnd]).toEqual([2, 5]);
  });

  it('lỗi mới khi đang xem trước → tự về tab Soạn', async () => {
    function WithError() {
      const [error, setError] = useState<string | undefined>(undefined);
      return h('div', null, [
        h('button', {
          type: 'button',
          id: 'raise',
          onClick: () => setError('Không được để trống.'),
        }),
        h(MarkdownEditor, {
          path: 'full_bio.vi',
          label: 'Giới thiệu',
          errorSeq: 0,
          value: 'x',
          maxLength: 20000,
          error,
          onChange: () => {},
        }),
      ]);
    }
    await mount(dom, h(WithError, null));
    await click(first(dom, byText(ta('md.preview'))));
    await click(dom.doc.getElementById('raise') as FakeElement);
    expect(first(dom, byText(ta('md.write'))).getAttribute('aria-selected')).toBe('true');
    expect(dom.root.find('textarea')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('jumpToField khi đang xem trước: hiện lại ô soạn ngay (đồng bộ, trước khi render) và focus ô', async () => {
    await mount(dom, h(Harness, { initial: 'x' }));
    await click(first(dom, byText(ta('md.preview'))));
    const area = dom.root.find('textarea') as FakeElement;
    const write = first(dom, hasClass('md-write'));
    expect(write.hasAttribute('hidden')).toBe(true);
    // Không bọc act(): chưa có render nào chạy; DOM giả không cho focus phần tử nằm trong [hidden].
    jumpToField('full_bio.vi', new Event('click', { cancelable: true }));
    expect(write.hasAttribute('hidden')).toBe(false);
    expect(focusedElement()).toBe(area);
    await flush();
    expect(first(dom, byText(ta('md.write'))).getAttribute('aria-selected')).toBe('true');
    expect(first(dom, hasClass('md-preview')).hasAttribute('hidden')).toBe(true);
  });

  it('gợi ý có câu chèn video (F-G07) và giới hạn ký tự', async () => {
    await mount(
      dom,
      h(MarkdownEditor, {
        path: 'description.vi',
        label: 'Mô tả',
        errorSeq: 0,
        value: '',
        maxLength: 20000,
        videoHint: true,
        onChange: () => {},
      }),
    );
    const hint = first(dom, hasClass('hint')).textContent;
    expect(hint).toContain(ta('md.videoHint'));
    expect(hint).toContain(ta('field.maxChars', { max: 20000 }));
  });
});

describe('MediaPicker (CMP-52)', () => {
  it('accept: ảnh chỉ JPG/PNG/WebP (thư viện ảnh trên điện thoại); audio nhận M4A ghi âm', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make }));
    expect(dom.root.find('input')?.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
    expect(dom.root.find('input')?.getAttribute('type')).toBe('file');
    await mount(dom, h(Picker, { kind: 'audio', initial: null, make }));
    const accept = dom.root.find('input')?.getAttribute('accept')?.split(',') ?? [];
    expect(accept).toEqual(expect.arrayContaining(['audio/mp4', 'audio/x-m4a', '.m4a', '.mp3']));
  });

  it('trống: "Chưa có ảnh", nút Tải ảnh lên mang id của trường, không có nút Gỡ', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make }));
    const box = first(dom, hasClass('media'));
    expect(box.hasAttribute('data-empty')).toBe(true);
    expect(first(dom, hasClass('media-name')).textContent).toBe(ta('media.empty.image'));
    const pick = dom.doc.getElementById('f-thumbnail_id');
    expect(pick?.textContent).toContain(ta('media.upload.image'));
    expect(dom.root.findAll(byText(ta('media.remove.image')))).toHaveLength(0);
  });

  it('tải ảnh lên: tiến độ (progressbar aria-valuenow), focus nút Huỷ; xong → onChange, ghi chú "Ảnh mới…", focus Tải ảnh khác', async () => {
    const { made, make } = xhrFactory();
    const onValue = vi.fn();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make, onValue }));
    await click(dom.doc.getElementById('f-thumbnail_id') as FakeElement);
    await choose(dom.root.find('input') as FakeElement, [
      new File([new Uint8Array(10)], 'IMG_2041.jpg', { type: 'image/jpeg' }),
    ]);
    expect(first(dom, hasClass('media')).getAttribute('data-state')).toBe('uploading');
    const cancel = first(dom, byLabel(ta('media.cancelAria', { name: 'IMG_2041.jpg' })));
    expect(focusedElement()).toBe(cancel);
    await made[0]?.progress(4, 10);
    const bar = first(dom, (el) => el.getAttribute('role') === 'progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(made[0]?.body?.get('width')).toBe('800');

    await made[0]?.respond(201, record('m9', 'IMG_2041.jpg'));
    expect(onValue).toHaveBeenCalledWith(ref('m9', 'IMG_2041.jpg'));
    expect(first(dom, hasClass('media-note')).textContent).toBe(ta('media.newNote.image'));
    const pick = dom.doc.getElementById('f-thumbnail_id');
    expect(pick?.textContent).toContain(ta('media.replace.image'));
    expect(focusedElement()).toBe(pick);
  });

  it('file .heic → lỗi tại khối ("Chỉ nhận JPG, PNG hoặc WebP"), không gửi request, focus nút Tải lên', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: ref('m1', 'cu.webp'), make }));
    await choose(dom.root.find('input') as FakeElement, [
      new File([new Uint8Array(10)], 'IMG_2041.heic', { type: 'image/heic' }),
    ]);
    expect(make).not.toHaveBeenCalled();
    const err = first(dom, hasClass('field-error'));
    expect(err.textContent).toContain(te('upload_type_image'));
    expect(err.textContent).toContain('IMG_2041.heic');
    const pick = dom.doc.getElementById('f-thumbnail_id');
    expect(pick?.getAttribute('aria-describedby')).toBe(err.getAttribute('id'));
    expect(focusedElement()).toBe(pick);
    // File cũ giữ nguyên.
    expect(first(dom, hasClass('media-name')).textContent).toBe('cu.webp');
  });

  it('Huỷ khi đang tải → không snackbar, file cũ giữ nguyên; mất mạng → snackbar, không lỗi tại khối', async () => {
    const { made, make } = xhrFactory();
    const onValue = vi.fn();
    await mount(dom, h(Picker, { kind: 'image', initial: ref('m1', 'cu.webp'), make, onValue }));
    const input = dom.root.find('input') as FakeElement;
    await choose(input, [new File([new Uint8Array(10)], 'moi.jpg', { type: 'image/jpeg' })]);
    await click(first(dom, byLabel(ta('media.cancelAria', { name: 'moi.jpg' }))));
    await flush();
    expect(made[0]?.aborted).toBe(true);
    expect(dom.snacks).toEqual([]);
    expect(first(dom, hasClass('media')).getAttribute('data-state')).toBe('idle');

    await choose(input, [new File([new Uint8Array(10)], 'moi.jpg', { type: 'image/jpeg' })]);
    await made[1]?.fail();
    expect(dom.snacks).toEqual([ta('form.action.network')]);
    expect(dom.root.findAll(hasClass('field-error'))).toHaveLength(0);
    expect(onValue).not.toHaveBeenCalled();
    expect(first(dom, hasClass('media-name')).textContent).toBe('cu.webp');
  });

  it('server trả 415 (HEIC đổi đuôi) → cùng câu sai loại tại khối, không snackbar', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make }));
    await choose(dom.root.find('input') as FakeElement, [
      new File([new Uint8Array(10)], 'IMG_2041.jpg', { type: 'image/jpeg' }),
    ]);
    await made[0]?.respond(415, {
      error: { code: 'UNSUPPORTED_FILE_TYPE', message: te('UNSUPPORTED_FILE_TYPE') },
    });
    expect(first(dom, hasClass('field-error')).textContent).toContain(te('upload_type_image'));
    expect(dom.snacks).toEqual([]);
  });

  it('audio: nút nghe thử có nhãn theo trường và aria-pressed; Gỡ → onChange(null), snackbar', async () => {
    const { make } = xhrFactory();
    const onValue = vi.fn();
    await mount(
      dom,
      h(Picker, { kind: 'audio', initial: ref('a1', 'meo.m4a', 'audio'), make, onValue }),
    );
    const play = first(dom, hasClass('media-play'));
    expect(play.getAttribute('aria-pressed')).toBe('false');
    expect(play.getAttribute('aria-label')).toBe(ta('media.play', { what: 'ảnh đại diện' }));
    await click(first(dom, byLabel(ta('media.removeAria', { what: 'ảnh đại diện' }))));
    expect(onValue).toHaveBeenCalledWith(null);
    expect(dom.snacks).toEqual([ta('media.removed', { what: 'ảnh đại diện' })]);
    expect(focusedElement()).toBe(dom.doc.getElementById('f-thumbnail_id'));
  });
});

describe('MediaChooserDialog (D-10)', () => {
  it('mở → GET ?kind=image&page=1; bấm một file → onPick; Xem thêm nối trang 2', async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn((url: string) => {
      calls.push(url);
      const page = url.endsWith('page=1') ? 1 : 2;
      const items = page === 1 ? [listItem('m1', 'a.webp')] : [listItem('m2', 'b.webp')];
      return Promise.resolve(
        new Response(JSON.stringify({ items, page, page_size: 1, total: 2 }), { status: 200 }),
      );
    });
    const onPick = vi.fn();
    await mount(
      dom,
      h(MediaChooserDialog, {
        kind: 'image',
        open: true,
        onPick,
        onClose: () => {},
        fetch: fetchImpl as unknown as typeof fetch,
      }),
    );
    await flush();
    expect(calls).toEqual(['/api/admin/media?kind=image&page=1']);
    expect(first(dom, (el) => el.localName === 'dialog').open).toBe(true);
    const pickA = first(dom, (el) => hasClass('mf-pick')(el) && el.textContent.includes('a.webp'));
    expect(pickA.textContent).toContain('WebP, 1200 × 1800, 236 KB');

    await click(first(dom, byText(ta('chooser.more'))));
    await flush();
    expect(calls[1]).toBe('/api/admin/media?kind=image&page=2');
    const picks = dom.root.findAll(hasClass('mf-pick'));
    expect(picks).toHaveLength(2);
    expect(focusedElement()).toBe(picks[1]);

    await click(picks[1] as FakeElement);
    expect(onPick).toHaveBeenCalledWith(listItem('m2', 'b.webp'));
  });

  it('lỗi tải → LoadError; thư viện trống → câu trống theo loại', async () => {
    const failing = vi.fn(() => Promise.reject(new Error('offline')));
    await mount(
      dom,
      h(MediaChooserDialog, {
        kind: 'audio',
        open: true,
        onPick: () => {},
        onClose: () => {},
        fetch: failing as unknown as typeof fetch,
      }),
    );
    await flush();
    expect(first(dom, hasClass('notice-title')).textContent).toBe(ta('chooser.loadError'));

    const empty = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ items: [], page: 1, page_size: 30, total: 0 }), {
          status: 200,
        }),
      ),
    );
    await mount(dom, null);
    await mount(
      dom,
      h(MediaChooserDialog, {
        kind: 'audio',
        open: true,
        onPick: () => {},
        onClose: () => {},
        fetch: empty as unknown as typeof fetch,
      }),
    );
    await flush();
    expect(first(dom, hasClass('list-blank-title')).textContent).toBe(ta('chooser.empty.audio'));
  });
});

describe('PhotoRows (CMP-53)', () => {
  it('đưa xuống: đổi thứ tự, focus nút còn bấm được của hàng đã dời; gỡ: focus hàng kế', async () => {
    const { make } = xhrFactory();
    const onValue = vi.fn();
    await mount(dom, h(Rows, { initial: [ref('p1', 'a.jpg'), ref('p2', 'b.jpg')], make, onValue }));
    await click(first(dom, byLabel(ta('photos.down', { name: 'a.jpg' }))));
    expect(onValue).toHaveBeenLastCalledWith([ref('p2', 'b.jpg'), ref('p1', 'a.jpg')]);
    expect(focusedElement()).toBe(first(dom, byLabel(ta('photos.up', { name: 'a.jpg' }))));
    await click(first(dom, byLabel(ta('photos.remove', { name: 'b.jpg' }))));
    expect(onValue).toHaveBeenLastCalledWith([ref('p1', 'a.jpg')]);
    expect(focusedElement()).toBe(first(dom, byLabel(ta('photos.remove', { name: 'a.jpg' }))));
  });

  it('Thêm ảnh: input multiple chỉ nhận ảnh; tải hai ảnh song song → cả hai được thêm, ghi "Ảnh mới…"', async () => {
    const { made, make } = xhrFactory();
    const onValue = vi.fn();
    await mount(dom, h(Rows, { initial: [], make, onValue }));
    const input = dom.root.find('input') as FakeElement;
    expect(input.hasAttribute('multiple')).toBe(true);
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
    await choose(input, [
      new File([new Uint8Array(10)], 'x.jpg', { type: 'image/jpeg' }),
      new File([new Uint8Array(10)], 'y.png', { type: 'image/png' }),
    ]);
    expect(dom.root.findAll(hasClass('photo--uploading'))).toHaveLength(2);
    await made[1]?.respond(201, record('n2', 'y.png'));
    await made[0]?.respond(201, record('n1', 'x.jpg'));
    expect(onValue).toHaveBeenLastCalledWith([ref('n2', 'y.png'), ref('n1', 'x.jpg')]);
    expect(dom.root.findAll(hasClass('photo--uploading'))).toHaveLength(0);
    expect(first(dom, (el) => el.localName === 'small').textContent).toBe(ta('photos.newNote'));
  });

  it('ảnh sai loại → lỗi dưới danh sách, không gửi request', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make }));
    await choose(dom.root.find('input') as FakeElement, [
      new File([new Uint8Array(10)], 'bo-bai.heic', { type: 'image/heic' }),
    ]);
    await flush();
    expect(make).not.toHaveBeenCalled();
    expect(first(dom, hasClass('field-error')).textContent).toContain(te('upload_type_image'));
  });
});

describe('UploadQueue (CMP-55)', () => {
  it('accept cả ảnh và audio; mỗi file một hàng; HEIC lỗi ngay tại hàng, file khác tải lên xong', async () => {
    const { made, make } = xhrFactory();
    const onUploaded = vi.fn();
    await mount(dom, h(UploadQueue, { onUploaded, deps: { xhr: make, dimensions: dims } }));
    const input = dom.root.find('input') as FakeElement;
    expect(input.getAttribute('accept')?.split(',')).toEqual(
      expect.arrayContaining(['image/jpeg', 'audio/x-m4a', '.m4a']),
    );
    await choose(input, [
      new File([new Uint8Array(10)], 'ghi-am.m4a', { type: 'audio/x-m4a' }),
      new File([new Uint8Array(10)], 'anh.heic', { type: 'image/heic' }),
    ]);
    expect(make).toHaveBeenCalledOnce();
    expect(made[0]?.body?.get('kind')).toBe('audio');
    const rows = dom.root.findAll(hasClass('up-row'));
    expect(rows.map((r) => r.getAttribute('data-state'))).toEqual(['error', 'uploading']);
    expect(rows[0]?.textContent).toContain(te('upload_type_image'));

    await made[0]?.respond(201, record('a9', 'ghi-am.m4a', 'audio'));
    expect(onUploaded).toHaveBeenCalledOnce();
    expect(dom.root.findAll(hasClass('up-row'))[1]?.getAttribute('data-state')).toBe('done');
    expect(dom.root.findAll(byText(ta('upload.after')))).toHaveLength(1);
  });

  it('server 413 → câu dung lượng tại hàng, nút Bỏ; mất mạng → snackbar, nút Thử lại tải lại', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(UploadQueue, { deps: { xhr: make, dimensions: dims } }));
    const input = dom.root.find('input') as FakeElement;
    await choose(input, [new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' })]);
    await made[0]?.respond(413, {
      error: { code: 'FILE_TOO_LARGE', message: te('FILE_TOO_LARGE') },
    });
    const row = first(dom, hasClass('up-row'));
    expect(row.textContent).toContain(te('upload_too_large', { size: '10 B', max: '20 MB' }));
    expect(row.textContent).toContain(ta('upload.dismiss'));
    expect(dom.snacks).toEqual([]);
    await click(first(dom, byText(ta('upload.dismiss'))));
    expect(dom.root.findAll(hasClass('up-row'))).toHaveLength(0);

    await choose(input, [new File([new Uint8Array(10)], 'b.jpg', { type: 'image/jpeg' })]);
    await made[1]?.fail();
    expect(dom.snacks).toEqual([ta('form.action.network')]);
    const retry = first(dom, byText(ta('upload.retry')));
    await click(retry);
    await flush();
    expect(made).toHaveLength(3);
    expect(first(dom, hasClass('up-row')).getAttribute('data-state')).toBe('uploading');
    expect(focusedElement()).toBe(first(dom, byLabel(ta('upload.cancelAria', { name: 'b.jpg' }))));
  });
});

describe('vòng sửa 1: focus, lỗi, trạng thái, hàng đợi', () => {
  const jpg = (name: string) => new File([new Uint8Array(10)], name, { type: 'image/jpeg' });
  const heic = (name: string) => new File([new Uint8Array(10)], name, { type: 'image/heic' });
  const outside = (d: Dom) => d.doc.getElementById('outside') as FakeElement;
  // Vùng trạng thái của chính khối; hộp Chọn từ thư viện (đang đóng) có vùng riêng.
  const status = (scope: FakeElement) =>
    scope
      .findAll((el) => el.getAttribute('role') === 'status' && !el.closest('dialog'))
      .map((el) => el.textContent);
  const fileInput = () => first(dom, (el) => el.getAttribute('type') === 'file');

  it('MarkdownEditor: cùng câu lỗi ở lần lưu sau (errorSeq mới) khi đang xem trước → về tab Soạn', async () => {
    function Seq() {
      const [seq, setSeq] = useState(1);
      return h('div', null, [
        h('button', { type: 'button', id: 'again', onClick: () => setSeq((n) => n + 1) }),
        h(MarkdownEditor, {
          path: 'full_bio.vi',
          label: 'Giới thiệu',
          value: 'x',
          maxLength: 20000,
          error: 'Không được để trống.',
          errorSeq: seq,
          onChange: () => {},
        }),
      ]);
    }
    await mount(dom, h(Seq, null));
    await click(first(dom, byText(ta('md.preview'))));
    expect(first(dom, byText(ta('md.preview'))).getAttribute('aria-selected')).toBe('true');
    await click(dom.doc.getElementById('again') as FakeElement);
    expect(first(dom, byText(ta('md.write'))).getAttribute('aria-selected')).toBe('true');
  });

  it('MediaPicker: tải xong khi người dùng đang ở ô khác → không lấy focus; vùng trạng thái báo đã tải', async () => {
    const { made, make } = xhrFactory();
    await mount(
      dom,
      h('div', null, [
        h('input', { id: 'outside' }),
        h(Picker, { kind: 'image', initial: null, make }),
      ]),
    );
    await choose(fileInput(), [jpg('moi.jpg')]);
    outside(dom).focus();
    await made[0]?.respond(201, record('m9', 'moi.jpg'));
    expect(focusedElement()).toBe(outside(dom));
    expect(status(first(dom, hasClass('media')))).toEqual([
      ta('media.uploaded', { name: 'moi.jpg' }),
    ]);
  });

  it('MediaPicker: hết phiên → lỗi tại khối kèm link đăng nhập lại ở tab mới, không chỉ snackbar', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make }));
    await choose(fileInput(), [jpg('moi.jpg')]);
    await made[0]?.respond(401, { error: { code: 'UNAUTHENTICATED', message: 'x' } });
    expect(dom.snacks).toEqual([]);
    expect(first(dom, hasClass('field-error')).textContent).toContain(ta('form.action.session'));
    const login = first(
      dom,
      (el) => el.localName === 'a' && el.textContent.includes(ta('notice.load.session.login')),
    );
    expect(login.getAttribute('target')).toBe('_blank');
  });

  it('PhotoRows: chọn hai file sai loại → hiện lỗi của cả hai; lần chọn sau xoá lỗi cũ', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make }));
    await choose(fileInput(), [heic('a.heic'), heic('b.heic')]);
    await flush();
    const errors = dom.root.findAll(hasClass('field-error')).map((el) => el.textContent);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('a.heic');
    expect(errors[1]).toContain('b.heic');
    await choose(fileInput(), [heic('c.heic')]);
    await flush();
    const after = dom.root.findAll(hasClass('field-error')).map((el) => el.textContent);
    expect(after).toHaveLength(1);
    expect(after[0]).toContain('c.heic');
  });

  it('PhotoRows: chọn quá số chỗ còn lại → câu "Đã đủ" cùng lỗi của file khác, không ghi đè nhau', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [ref('p1', 'a.jpg')], make, max: 2 }));
    await choose(fileInput(), [heic('x.heic'), jpg('y.jpg')]);
    await flush();
    const errors = dom.root.findAll(hasClass('field-error')).map((el) => el.textContent);
    expect(errors).toEqual(
      expect.arrayContaining([expect.stringContaining('x.heic'), ta('photos.full', { max: 2 })]),
    );
  });

  it('PhotoRows: lỗi của form và lỗi tải lên cùng hiện, cùng nối vào aria-describedby của nhóm và nút Thêm ảnh', async () => {
    const { make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make, error: 'Cần ít nhất 1 ảnh.' }));
    await choose(fileInput(), [heic('a.heic')]);
    await flush();
    const errs = dom.root.findAll(hasClass('field-error'));
    expect(errs.map((e) => e.textContent)).toEqual(
      expect.arrayContaining(['Cần ít nhất 1 ảnh.', expect.stringContaining('a.heic')]),
    );
    const ids = (el: FakeElement | null) => (el?.getAttribute('aria-describedby') ?? '').split(' ');
    const groupIds = ids(dom.doc.getElementById('f-deck_photo_ids'));
    const addIds = ids(first(dom, byText(ta('photos.add'))));
    for (const err of errs) {
      const id = err.getAttribute('id') ?? err.parentNode?.getAttribute('id') ?? '';
      expect(id).not.toBe('');
      expect(groupIds).toContain(id);
      expect(addIds).toContain(id);
    }
  });

  it('PhotoRows: tải xong khi người dùng đang ở ô khác → không lấy focus; vùng trạng thái báo ảnh đã thêm', async () => {
    const { made, make } = xhrFactory();
    await mount(
      dom,
      h('div', null, [h('input', { id: 'outside' }), h(Rows, { initial: [], make })]),
    );
    const block = first(dom, hasClass('photo-block'));
    expect(status(block)).toEqual(['']);
    await choose(fileInput(), [jpg('x.jpg')]);
    outside(dom).focus();
    await made[0]?.respond(201, record('n1', 'x.jpg'));
    expect(focusedElement()).toBe(outside(dom));
    expect(status(block)[0]).toBe(
      ta('upload.statusLine', { name: 'x.jpg', text: ta('photos.newNote') }),
    );
  });

  it('UploadQueue: tối đa 2 file cùng lúc; xong một file thì file kế bắt đầu; huỷ file đang chờ', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(UploadQueue, { deps: { xhr: make, dimensions: dims } }));
    await choose(fileInput(), [jpg('a.jpg'), jpg('b.jpg'), jpg('c.jpg'), jpg('d.jpg')]);
    await flush();
    expect(made).toHaveLength(2);
    expect(dom.root.findAll(byText(ta('upload.queued')))).toHaveLength(2);
    // Huỷ d.jpg đang chờ: không bao giờ gửi.
    await click(first(dom, byLabel(ta('upload.cancelAria', { name: 'd.jpg' }))));
    await made[0]?.respond(201, record('m1', 'a.jpg'));
    await flush();
    expect(made).toHaveLength(3);
    expect((made[2]?.body?.get('file') as File | undefined)?.name).toBe('c.jpg');
    await made[1]?.respond(201, record('m2', 'b.jpg'));
    await made[2]?.respond(201, record('m3', 'c.jpg'));
    await flush();
    expect(made).toHaveLength(3);
  });

  it('UploadQueue: lỗi máy chủ → hàng có mã X-Request-Id; hết phiên → link đăng nhập lại, không snackbar', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(UploadQueue, { deps: { xhr: make, dimensions: dims } }));
    await choose(fileInput(), [jpg('a.jpg')]);
    await made[0]?.respond(500, { error: { code: 'INTERNAL_ERROR', message: 'x' } });
    expect(first(dom, hasClass('up-row')).textContent).toContain('req-9');
    await click(first(dom, byText(ta('upload.retry'))));
    await made[1]?.respond(201, record('m1', 'a.jpg'));
    await click(first(dom, byText(ta('upload.hide'))));
    dom.snacks.length = 0;

    await choose(fileInput(), [jpg('b.jpg')]);
    await made[2]?.respond(401, { error: { code: 'UNAUTHENTICATED', message: 'x' } });
    const row = first(dom, hasClass('up-row'));
    expect(row.textContent).toContain(ta('form.action.session'));
    expect(row.findAll((el) => el.localName === 'a')).toHaveLength(1);
    expect(row.textContent).toContain(ta('upload.retry'));
    expect(dom.snacks).toEqual([]);
  });
});

describe('vòng sửa 2: focus sau khi tải, lỗi hết phiên, vùng trạng thái, file bị chặn', () => {
  const MB = 1024 * 1024;
  const jpg = (name: string, size = 10) =>
    new File([new Uint8Array(size)], name, { type: 'image/jpeg' });
  const heic = (name: string) => new File([new Uint8Array(10)], name, { type: 'image/heic' });
  const status = (scope: FakeElement) =>
    scope
      .findAll((el) => el.getAttribute('role') === 'status' && !el.closest('dialog'))
      .map((el) => el.textContent);
  const fileInput = () => first(dom, (el) => el.getAttribute('type') === 'file');
  const errors = () => dom.root.findAll(hasClass('field-error')).map((el) => el.textContent);
  const links = () => dom.root.findAll((el) => el.localName === 'a');

  it('PhotoRows: người dùng đang ở nút "Đưa xuống" của một hàng khi ảnh tải xong → focus ở yên', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [ref('p1', 'a.jpg'), ref('p2', 'b.jpg')], make }));
    await choose(fileInput(), [jpg('x.jpg')]);
    const down = first(dom, byLabel(ta('photos.down', { name: 'a.jpg' })));
    down.focus();
    await made[0]?.respond(201, record('n1', 'x.jpg'));
    expect(dom.root.findAll(hasClass('photo-row'))).toHaveLength(3);
    expect(focusedElement()).toBe(down);
  });

  it('PhotoRows: Huỷ hoặc tải lỗi (mạng) → vùng trạng thái không còn "Đang tải lên 0%"', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make }));
    const block = first(dom, hasClass('photo-block'));
    await choose(fileInput(), [jpg('x.jpg')]);
    expect(status(block)[0]).toBe(
      ta('upload.statusLine', { name: 'x.jpg', text: ta('upload.progress', { pct: 0 }) }),
    );
    await click(first(dom, byLabel(ta('media.cancelAria', { name: 'x.jpg' }))));
    await flush();
    expect(status(block)).toEqual(['']);

    await choose(fileInput(), [jpg('y.jpg')]);
    await made[1]?.fail();
    expect(dom.snacks).toEqual([ta('form.action.network')]);
    expect(status(block)).toEqual(['']);
  });

  it('PhotoRows: nhiều ảnh cùng hết phiên → câu hết phiên và link đăng nhập lại chỉ một lần', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make }));
    await choose(fileInput(), [jpg('x.jpg'), jpg('y.jpg')]);
    const unauth = { error: { code: 'UNAUTHENTICATED', message: 'x' } };
    await made[0]?.respond(401, unauth);
    await made[1]?.respond(401, unauth);
    expect(errors().filter((t) => t.includes(ta('form.action.session')))).toHaveLength(1);
    expect(links()).toHaveLength(1);
    expect(links()[0]?.getAttribute('target')).toBe('_blank');
    expect(dom.snacks).toEqual([]);
  });

  it('lỗi máy chủ → Snackbar và câu kèm mã X-Request-Id vẫn ở tại khối (MediaPicker, PhotoRows)', async () => {
    const fail = { error: { code: 'INTERNAL_ERROR', message: 'x' } };
    const picker = xhrFactory();
    await mount(dom, h(Picker, { kind: 'image', initial: null, make: picker.make }));
    await choose(fileInput(), [jpg('moi.jpg')]);
    await picker.made[0]?.respond(500, fail);
    expect(dom.snacks).toHaveLength(1);
    expect(dom.snacks[0]).toContain('req-9');
    expect(first(dom, hasClass('field-error')).textContent).toContain('req-9');
    expect(status(first(dom, hasClass('media')))[0]).toContain('req-9');

    await act(() => render(null, dom.root as unknown as Element));
    dom.snacks.length = 0;
    const rows = xhrFactory();
    await mount(dom, h(Rows, { initial: [], make: rows.make }));
    await choose(fileInput(), [jpg('x.jpg')]);
    await rows.made[0]?.respond(500, fail);
    expect(dom.snacks).toHaveLength(1);
    expect(errors()).toEqual([expect.stringContaining('req-9')]);
    expect(errors()[0]).toContain('x.jpg');
  });

  it('UploadQueue: file bị chặn ở trình duyệt (sai loại, quá 20 MB) báo lỗi ngay, không chờ sau 2 file đang tải', async () => {
    const { made, make } = xhrFactory();
    await mount(dom, h(UploadQueue, { deps: { xhr: make, dimensions: dims } }));
    await choose(fileInput(), [jpg('a.jpg'), jpg('b.jpg'), heic('c.heic'), jpg('d.jpg', 21 * MB)]);
    await flush();
    expect(made).toHaveLength(2);
    const state = (name: string) =>
      dom.root
        .findAll(hasClass('up-row'))
        .find((r) => r.textContent.includes(name))
        ?.getAttribute('data-state');
    expect(state('c.heic')).toBe('error');
    expect(state('d.jpg')).toBe('error');
    expect(dom.root.findAll(byText(ta('upload.queued')))).toHaveLength(0);
    expect(first(dom, (el) => el.textContent === 'd.jpg').parentNode?.textContent).toContain(
      '20 MB',
    );
  });
});
