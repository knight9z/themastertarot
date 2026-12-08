// Tải file lên thư viện media từ island (T5.9; CMP-52, CMP-55, VAL-16, TD-14): kiểm tra loại và dung
// lượng trước khi gửi, ánh xạ lỗi như adminFetch, một nguồn câu báo sai loại và quá dung lượng (K10).
import { describe, expect, it, vi } from 'vitest';
import { ta, te } from '../../src/i18n/t';
import {
  reportUpload,
  uploadFile,
  uploadNotice,
  uploadRejectMessage,
  type UploadResult,
  type UploadXhr,
} from '../../src/components/admin/lib/upload';
import { detectFileType } from '../../src/server/modules/media/file-type';
import { MEDIA_CONTENT_TYPES } from '../../src/shared/enums';
import { formatFileSize } from '../../src/shared/format';
import { LIMITS } from '../../src/shared/limits';
import {
  acceptAttr,
  guessMediaKind,
  matchMediaFormat,
  MEDIA_FORMATS,
} from '../../src/shared/media-formats';

const MB = 1024 * 1024;

/** XHR giả: ghi lại request, test tự gọi `respond`, `fail`, `progress`. */
class FakeXhr implements UploadXhr {
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: FormData | null = null;
  aborted = false;
  status = 0;
  responseText = '';
  responseHeaders: Record<string, string> = {};
  readonly upload: UploadXhr['upload'] = { onprogress: null };
  onload: UploadXhr['onload'] = null;
  onerror: UploadXhr['onerror'] = null;
  onabort: UploadXhr['onabort'] = null;

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: FormData) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.(new Event('abort') as ProgressEvent);
  }
  getResponseHeader(name: string) {
    return this.responseHeaders[name] ?? null;
  }
  progress(loaded: number, total: number) {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total } as ProgressEvent);
  }
  respond(status: number, body: unknown, requestId = 'req-1') {
    this.status = status;
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body);
    this.responseHeaders['X-Request-Id'] = requestId;
    this.onload?.(new Event('load') as ProgressEvent);
  }
  fail() {
    this.onerror?.(new Event('error') as ProgressEvent);
  }
}

function setup(
  file: File,
  kind: 'image' | 'audio' = 'image',
  sessionExpired: () => Promise<boolean> = () => Promise.resolve(false),
) {
  const xhr = new FakeXhr();
  const makeXhr = vi.fn(() => xhr);
  const onProgress = vi.fn();
  const handle = uploadFile(file, kind, {
    xhr: makeXhr,
    dimensions: () => Promise.resolve({ width: 1200, height: 1800 }),
    onProgress,
    sessionExpired,
  });
  return { xhr, makeXhr, onProgress, handle };
}

/** Đợi uploadFile đọc kích thước ảnh rồi gửi request. */
const sent = () => new Promise((resolve) => setTimeout(resolve, 0));

const file = (name: string, type: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type });

const record = {
  id: 'm1',
  kind: 'image',
  url: 'https://media.example.com/images/m1.jpg',
  content_type: 'image/jpeg',
  size_bytes: 10,
  width: 1200,
  height: 1800,
  original_filename: 'anh.jpg',
  uploaded_by: 'meo@example.com',
  created_at: '2026-12-07T01:00:00.000Z',
};

describe('uploadFile: kiểm tra phía trình duyệt (không gửi request khi sai)', () => {
  it('file .heic → rejected "Chỉ nhận JPG, PNG hoặc WebP", không gửi request', async () => {
    const { makeXhr, handle } = setup(file('IMG_2041.heic', 'image/heic'));
    const result = await handle.promise;
    expect(result).toEqual({
      ok: false,
      kind: 'rejected',
      message: uploadRejectMessage('UNSUPPORTED_FILE_TYPE', { kind: 'image', sizeBytes: 10 }),
    });
    expect(result.ok === false && 'message' in result && result.message).toContain(
      'Chỉ nhận JPG, PNG hoặc WebP',
    );
    expect(makeXhr).not.toHaveBeenCalled();
  });

  it('file 21 MB → rejected nêu dung lượng thật và giới hạn, không gửi request', async () => {
    const { makeXhr, handle } = setup(file('anh-goc.jpg', 'image/jpeg', 21 * MB));
    const result = await handle.promise;
    expect(result.ok).toBe(false);
    const message = result.ok === false && 'message' in result ? result.message : '';
    expect(message).toContain('21 MB');
    expect(message).toContain('20 MB');
    expect(message).toBe(
      uploadRejectMessage('FILE_TOO_LARGE', { kind: 'image', sizeBytes: 21 * MB }),
    );
    expect(makeXhr).not.toHaveBeenCalled();
  });

  it('đúng LIMITS.uploadBytes vẫn được gửi (giới hạn tính cả mốc)', async () => {
    const { makeXhr } = setup(file('anh.jpg', 'image/jpeg', LIMITS.uploadBytes));
    await sent();
    expect(makeXhr).toHaveBeenCalledOnce();
  });

  it('ảnh chọn ở trường audio → rejected câu của audio ("MP3 hoặc M4A")', async () => {
    const { makeXhr, handle } = setup(file('anh.jpg', 'image/jpeg'), 'audio');
    const result = await handle.promise;
    expect(result).toMatchObject({ ok: false, kind: 'rejected', message: te('upload_type_audio') });
    expect(te('upload_type_audio')).toContain('MP3 hoặc M4A');
    expect(makeXhr).not.toHaveBeenCalled();
  });

  it('file ghi âm M4A (audio/x-m4a, hoặc không có type) được gửi', async () => {
    for (const type of ['audio/x-m4a', 'audio/mp4', '']) {
      const { makeXhr } = setup(file('Ghi âm mới.m4a', type), 'audio');
      await sent();
      expect(makeXhr, type).toHaveBeenCalledOnce();
    }
  });
});

describe('uploadFile: gửi và nhận', () => {
  it('201 → ok với bản ghi media; body multipart có file, kind, width, height; báo tiến độ', async () => {
    const f = file('anh.jpg', 'image/jpeg');
    const { xhr, onProgress, handle } = setup(f);
    await sent();
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('/api/admin/media');
    expect(xhr.headers.Accept).toBe('application/json');
    expect(xhr.body?.get('file')).toBe(f);
    expect(xhr.body?.get('kind')).toBe('image');
    expect(xhr.body?.get('width')).toBe('1200');
    expect(xhr.body?.get('height')).toBe('1800');
    xhr.progress(5, 10);
    xhr.respond(201, record);
    expect(await handle.promise).toEqual({ ok: true, data: record });
    expect(onProgress.mock.calls.map(([p]) => p)).toEqual([0, 50, 100]);
  });

  it('không đọc được kích thước ảnh → vẫn gửi, không có width/height', async () => {
    const xhr = new FakeXhr();
    uploadFile(file('anh.png', 'image/png'), 'image', {
      xhr: () => xhr,
      dimensions: () => Promise.resolve(null),
      onProgress: () => {},
    });
    await sent();
    expect(xhr.body?.get('kind')).toBe('image');
    expect(xhr.body?.has('width')).toBe(false);
  });

  it('cancel() → { ok: false, kind: "cancelled" }, huỷ request, không gọi showSnackbar', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    handle.cancel();
    const result = await handle.promise;
    expect(result).toEqual({ ok: false, kind: 'cancelled' });
    expect(xhr.aborted).toBe(true);
    const snack = vi.fn();
    expect(reportUpload(result, { kind: 'image', sizeBytes: 10 }, snack)).toBeNull();
    expect(snack).not.toHaveBeenCalled();
  });

  it('cancel() trước khi gửi (đang đọc kích thước) → cancelled, không gửi request', async () => {
    const makeXhr = vi.fn(() => new FakeXhr());
    const handle = uploadFile(file('anh.jpg', 'image/jpeg'), 'image', {
      xhr: makeXhr,
      dimensions: () => Promise.resolve({ width: 1, height: 1 }),
      onProgress: () => {},
    });
    handle.cancel();
    expect(await handle.promise).toEqual({ ok: false, kind: 'cancelled' });
    await sent();
    expect(makeXhr).not.toHaveBeenCalled();
  });

  it('lỗi mạng thật → kind "network", có gọi showSnackbar', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.fail();
    const result = await handle.promise;
    expect(result).toEqual({ ok: false, kind: 'network', error: null, requestId: null });
    const snack = vi.fn();
    expect(reportUpload(result, { kind: 'image', sizeBytes: 10 }, snack)).toBeNull();
    expect(snack).toHaveBeenCalledWith(ta('form.action.network'));
  });

  // Phiên Access hết hạn: Access redirect sang origin khác, XHR chỉ thấy status 0 như mất mạng. Hỏi
  // lại GET /api/admin/me (adminFetch, redirect manual) để phân biệt.
  it('lỗi "mạng" mà phiên đã hết (probe /api/admin/me báo auth) → kind "auth", báo đăng nhập lại', async () => {
    const probe = vi.fn(() => Promise.resolve(true));
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'), 'image', probe);
    await sent();
    xhr.fail();
    const result = await handle.promise;
    expect(probe).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: false, kind: 'auth', error: null, requestId: null });
    const snack = vi.fn();
    expect(reportUpload(result, { kind: 'image', sizeBytes: 10 }, snack)).toMatchObject({
      message: ta('form.action.session'),
      session: true,
    });
  });

  it('probe /api/admin/me lỗi (ném) → vẫn là "network"', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'), 'image', () =>
      Promise.reject(new Error('offline')),
    );
    await sent();
    xhr.fail();
    expect(await handle.promise).toEqual({
      ok: false,
      kind: 'network',
      error: null,
      requestId: null,
    });
  });

  it('bấm Huỷ khi đang hỏi lại phiên → "cancelled"', async () => {
    let answer: (expired: boolean) => void = () => {};
    const { xhr, handle } = setup(
      file('anh.jpg', 'image/jpeg'),
      'image',
      () => new Promise<boolean>((r) => (answer = r)),
    );
    await sent();
    xhr.fail();
    handle.cancel();
    answer(true);
    expect(await handle.promise).toEqual({ ok: false, kind: 'cancelled' });
  });

  it('415 UNSUPPORTED_FILE_TYPE (HEIC đổi đuôi .jpg) → validation giữ error.code; câu giống ca .heic', async () => {
    const { xhr, handle } = setup(file('IMG_2041.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(415, {
      error: { code: 'UNSUPPORTED_FILE_TYPE', message: te('UNSUPPORTED_FILE_TYPE') },
    });
    const result = await handle.promise;
    expect(result).toMatchObject({ ok: false, kind: 'validation', requestId: 'req-1' });
    expect(result.ok === false && 'error' in result && result.error?.error.code).toBe(
      'UNSUPPORTED_FILE_TYPE',
    );

    const heic = await setup(file('IMG_2041.heic', 'image/heic')).handle.promise;
    const ctx = { kind: 'image', sizeBytes: 10 } as const;
    expect(uploadNotice(result, ctx)).toEqual({
      message: heic.ok === false && 'message' in heic ? heic.message : '',
      snackbar: false,
    });
    const snack = vi.fn();
    expect(reportUpload(result, ctx, snack)).toEqual(uploadNotice(result, ctx));
    expect(snack).not.toHaveBeenCalled();
  });

  it('413 FILE_TOO_LARGE → câu dung lượng giống ca 21 MB, snackbar: false', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(413, { error: { code: 'FILE_TOO_LARGE', message: te('FILE_TOO_LARGE') } });
    const result = await handle.promise;
    expect(result).toMatchObject({ ok: false, kind: 'validation' });

    const big = await setup(file('anh-goc.jpg', 'image/jpeg', 21 * MB)).handle.promise;
    expect(uploadNotice(result, { kind: 'image', sizeBytes: 21 * MB })).toEqual({
      message: big.ok === false && 'message' in big ? big.message : '',
      snackbar: false,
    });
  });

  it('413 không có body JSON (nền tảng chặn) → vẫn là câu dung lượng', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(413, '<html>Payload Too Large</html>');
    const result = await handle.promise;
    expect(uploadNotice(result, { kind: 'image', sizeBytes: 21 * MB })?.message).toBe(
      uploadRejectMessage('FILE_TOO_LARGE', { kind: 'image', sizeBytes: 21 * MB }),
    );
  });

  it('400 lỗi khác → câu của server, tại dòng (snackbar: false)', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(400, { error: { code: 'VALIDATION_FAILED', message: 'Kích thước ảnh sai.' } });
    expect(uploadNotice(await handle.promise, { kind: 'image', sizeBytes: 10 })).toEqual({
      message: 'Kích thước ảnh sai.',
      snackbar: false,
    });
  });

  it('500 → kind "server", báo bằng snackbar, câu có mã X-Request-Id để gửi người bảo trì', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(500, { error: { code: 'INTERNAL_ERROR', message: te('INTERNAL_ERROR') } });
    const result = await handle.promise;
    expect(result).toMatchObject({ ok: false, kind: 'server', requestId: 'req-1' });
    const notice = {
      message: `${ta('form.action.server')} ${ta('notice.load.serverId')} req-1`,
      snackbar: true,
      inline: true,
    };
    expect(uploadNotice(result, { kind: 'image', sizeBytes: 10 })).toEqual(notice);
    // Snackbar báo ngay, câu kèm mã vẫn giữ tại dòng của file để chép mã.
    const snack = vi.fn();
    expect(reportUpload(result, { kind: 'image', sizeBytes: 10 }, snack)).toEqual(notice);
    expect(snack).toHaveBeenCalledWith(notice.message);
  });

  it('401 hết phiên → báo tại chỗ, lâu dài (kèm link đăng nhập lại), không chỉ snackbar', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(401, { error: { code: 'UNAUTHENTICATED', message: te('UNAUTHENTICATED') } });
    const result = await handle.promise;
    expect(uploadNotice(result, { kind: 'image', sizeBytes: 10 })).toEqual({
      message: ta('form.action.session'),
      snackbar: false,
      session: true,
    });
    const snack = vi.fn();
    expect(reportUpload(result, { kind: 'image', sizeBytes: 10 }, snack)).toMatchObject({
      session: true,
    });
    expect(snack).not.toHaveBeenCalled();
  });

  it('XHR ném lỗi khi dựng request → kết quả "network", promise không treo', async () => {
    const handle = uploadFile(file('anh.jpg', 'image/jpeg'), 'image', {
      xhr: () => {
        throw new Error('blocked');
      },
      dimensions: () => Promise.resolve(null),
      onProgress: () => {},
    });
    expect(await handle.promise).toEqual({
      ok: false,
      kind: 'network',
      error: null,
      requestId: null,
    });
  });

  it('201 nhưng body không phải JSON → kind "server"', async () => {
    const { xhr, handle } = setup(file('anh.jpg', 'image/jpeg'));
    await sent();
    xhr.respond(201, 'ok');
    expect(await handle.promise).toMatchObject({ ok: false, kind: 'server' });
  });
});

describe('uploadRejectMessage, uploadNotice', () => {
  it('sai loại theo trường: ảnh, audio; không rõ loại (hàng đợi thư viện) → câu chung', () => {
    expect(uploadRejectMessage('UNSUPPORTED_FILE_TYPE', { kind: 'image', sizeBytes: 1 })).toBe(
      te('upload_type_image'),
    );
    expect(uploadRejectMessage('UNSUPPORTED_FILE_TYPE', { kind: 'audio', sizeBytes: 1 })).toBe(
      te('upload_type_audio'),
    );
    expect(uploadRejectMessage('UNSUPPORTED_FILE_TYPE', { kind: null, sizeBytes: 1 })).toBe(
      te('UNSUPPORTED_FILE_TYPE'),
    );
  });

  it('quá giới hạn một chút: không ghi "20 MB, quá giới hạn 20 MB" (làm tròn lên)', () => {
    const message = uploadRejectMessage('FILE_TOO_LARGE', {
      kind: 'image',
      sizeBytes: LIMITS.uploadBytes + 1,
    });
    expect(message).toBe(te('upload_too_large', { size: '20,1 MB', max: '20 MB' }));
  });

  it('quá dung lượng: "24,6 MB" và giới hạn "20 MB"', () => {
    const message = uploadRejectMessage('FILE_TOO_LARGE', {
      kind: 'image',
      sizeBytes: Math.round(24.6 * MB),
    });
    expect(message).toContain('24,6 MB');
    expect(message).toContain('20 MB');
  });

  it('cancelled và ok → null', () => {
    const ctx = { kind: 'image', sizeBytes: 1 } as const;
    expect(uploadNotice({ ok: false, kind: 'cancelled' }, ctx)).toBeNull();
    const ok: UploadResult = { ok: true, data: record as never };
    expect(uploadNotice(ok, ctx)).toBeNull();
  });

  it('rejected → chính câu đó, tại dòng', () => {
    expect(
      uploadNotice({ ok: false, kind: 'rejected', message: 'x' }, { kind: 'audio', sizeBytes: 1 }),
    ).toEqual({ message: 'x', snackbar: false });
  });
});

describe('media-formats: một danh sách loại nhận cho trình duyệt, khớp server (VAL-16)', () => {
  it('đúng các content type server lưu (MEDIA_CONTENT_TYPES)', () => {
    expect(MEDIA_FORMATS.map((f) => f.contentType).sort()).toEqual([...MEDIA_CONTENT_TYPES].sort());
  });

  it('mỗi loại server nhận theo magic bytes có đúng kind và đuôi trong danh sách', () => {
    const heads: Uint8Array[] = [
      Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]),
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Uint8Array.from(
        [...'RIFF']
          .map((c) => c.charCodeAt(0))
          .concat(
            [0, 0, 0, 0],
            [...'WEBP'].map((c) => c.charCodeAt(0)),
          ),
      ),
      Uint8Array.from([...'ID3'].map((c) => c.charCodeAt(0)).concat([4, 0, 0])),
      Uint8Array.from([0, 0, 0, 0x20, ...[...'ftypM4A '].map((c) => c.charCodeAt(0))]),
    ];
    for (const head of heads) {
      const detected = detectFileType(head);
      expect(detected).not.toBeNull();
      const format = MEDIA_FORMATS.find((f) => f.contentType === detected?.contentType);
      expect(format).toMatchObject({ kind: detected?.kind, ext: detected?.ext });
      expect(format?.extensions).toContain(detected?.ext);
    }
  });

  it.each([
    ['anh.JPG', 'image/jpeg', 'image'],
    ['anh.jpeg', '', 'image'],
    ['anh.webp', 'image/webp', 'image'],
    ['ghi-am.m4a', 'audio/x-m4a', 'audio'],
    ['nhac.mp3', 'audio/mpeg', 'audio'],
    ['khong-duoi', 'image/png', 'image'],
    // Điện thoại báo `type` của M4A ghi âm theo nhiều cách: chung chung, của họ khác, hay video/mp4.
    ['Ghi âm.m4a', 'audio/aac', 'audio'],
    ['Ghi âm.m4a', 'video/mp4', 'audio'],
    ['Ghi âm.m4a', 'application/octet-stream', 'audio'],
    ['nhac.mp3', 'audio/mpeg3', 'audio'],
    ['anh.jfif', 'image/jpeg', 'image'],
    ['anh.jpg', 'image/pjpeg', 'image'],
    ['anh.jpg', 'application/octet-stream', 'image'],
    ['nhac.mp3', 'binary/octet-stream', 'audio'],
    // Đuôi trùng tên thuộc tính của Object (prototype) không phải đuôi bị chặn.
    ['anh.constructor', 'image/png', 'image'],
  ])('matchMediaFormat(%s, %s) → %s', (name, type, kind) => {
    expect(matchMediaFormat(name, type)?.kind).toBe(kind);
  });

  it.each([
    ['anh.heic', 'image/heic'],
    ['anh.heic', ''],
    ['anh.jpg', 'image/heic'],
    ['ghi-am.wav', 'audio/wav'],
    ['tai-lieu.pdf', 'application/pdf'],
    ['anh.svg', 'image/svg+xml'],
    ['khong-duoi', ''],
    ['nhac.mp3', 'image/jpeg'],
    ['Ghi âm.m4a', 'image/jpeg'],
    ['anh.jpg', 'audio/mp4'],
    ['anh.jpg', 'video/quicktime'],
    ['ghi-am.m4a', 'audio/wav'],
    ['anh.heif', 'application/octet-stream'],
    // `type` rõ là loại khác (không phải media, không phải octet-stream) dù đuôi là ảnh, audio.
    ['anh.jpg', 'application/pdf'],
    ['nhac.mp3', 'text/plain'],
    ['anh.png', 'application/zip'],
  ])('matchMediaFormat(%s, %s) → null', (name, type) => {
    expect(matchMediaFormat(name, type)).toBeNull();
  });

  it('guessMediaKind: chọn câu báo theo loại người dùng định tải (HEIC là ảnh, WAV là audio)', () => {
    expect(guessMediaKind('anh.heic', 'image/heic')).toBe('image');
    expect(guessMediaKind('ghi-am.wav', 'audio/wav')).toBe('audio');
    expect(guessMediaKind('ghi-am.m4a', '')).toBe('audio');
    expect(guessMediaKind('tai-lieu.pdf', 'application/pdf')).toBeNull();
    expect(guessMediaKind('file.toString', '')).toBeNull();
    expect(guessMediaKind('file.__proto__', '')).toBeNull();
  });

  it('accept: ảnh chỉ liệt kê MIME (iPhone tự đổi HEIC sang JPEG); audio thêm đuôi cho M4A ghi âm', () => {
    expect(acceptAttr('image')).toBe('image/jpeg,image/png,image/webp');
    const audio = acceptAttr('audio').split(',');
    expect(audio).toEqual(
      expect.arrayContaining(['audio/mpeg', 'audio/mp4', 'audio/x-m4a', '.mp3', '.m4a']),
    );
    expect(audio.some((a) => a.startsWith('image/'))).toBe(false);
    expect(acceptAttr(null).split(',')).toEqual(
      expect.arrayContaining(['image/jpeg', 'image/webp', 'audio/mp4', '.m4a']),
    );
  });
});

describe('formatFileSize', () => {
  it.each([
    [512, '512 B'],
    [96 * 1024, '96 KB'],
    [Math.round(1.8 * MB), '1,8 MB'],
    [21 * MB, '21 MB'],
    [LIMITS.uploadBytes, '20 MB'],
  ])('%i byte → %s', (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text);
  });
});
