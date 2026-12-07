// Hàng đợi tải file lên thư viện (CMP-55, PG-21 phần tải lên): nút "Chọn ảnh hoặc audio" chọn được
// nhiều file; mỗi file một hàng có tiến độ, %, Huỷ. Tối đa `MAX_ACTIVE` file tải cùng lúc (mạng điện
// thoại yếu); file khác "Đang chờ tải lên", huỷ được trước khi gửi. Loại và dung lượng kiểm ở trình
// duyệt ngay khi chọn (`uploadRejectCode`): file bị chặn báo lỗi ngay, không xếp hàng; server kiểm
// lại. Lỗi của file (sai loại, quá 20 MB, server từ chối)
// hiện tại hàng, nút Bỏ; hết phiên hiện tại hàng kèm link đăng nhập lại và nút Thử lại; mất mạng,
// lỗi máy chủ (kèm mã `X-Request-Id`) báo bằng Snackbar và tại hàng, nút Thử lại. Xong: viền xanh
// "Đã tải lên", nút Ẩn; trang thư viện (T5.16) thêm file vào danh sách qua `onUploaded`.
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaRecord } from '../../shared/api-types';
import type { MediaKind } from '../../shared/enums';
import { acceptAttr, guessMediaKind } from '../../shared/media-formats';
import { SessionLoginLink } from './FormNotice';
import ProgressBar from './ProgressBar';
import { showSnackbar } from './lib/snackbar';
import {
  uploadFile,
  uploadNotice,
  uploadRejectCode,
  uploadRejectMessage,
  type UploadDeps,
} from './lib/upload';

/** Số file gửi cùng lúc. */
const MAX_ACTIVE = 2;

type Row = {
  key: number;
  file: File;
  kind: MediaKind | null;
  state: 'queued' | 'uploading' | 'done' | 'error';
  percent: number;
  text: string;
  /** Lỗi tạm thời (mạng, máy chủ) hoặc hết phiên: nút Thử lại thay cho Bỏ. */
  retry: boolean;
  /** Hết phiên: thêm link đăng nhập lại. */
  session: boolean;
};

/** File đã qua bước kiểm ở trình duyệt: chắc chắn gửi request. */
type Sendable = { key: number; file: File; kind: MediaKind };

interface UploadQueueProps {
  /** File vừa tải lên xong (trang thư viện thêm vào đầu danh sách). */
  onUploaded?: (media: MediaRecord) => void;
  /** Chỉ để test: XHR, đọc kích thước ảnh. */
  deps?: Pick<UploadDeps, 'xhr' | 'dimensions'>;
}

export default function UploadQueue({ onUploaded, deps }: UploadQueueProps) {
  const [rows, setRows] = useState<Row[]>([]);
  const [uploaded, setUploaded] = useState(false);
  // Một vùng trạng thái chung (gắn sẵn, trống): đọc khi một file bắt đầu, xong hoặc lỗi; không đọc
  // từng phần trăm (thanh tiến độ có `aria-valuenow`).
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLButtonElement>(null);
  const actions = useRef(new Map<number, HTMLButtonElement>());
  // Các file đang gửi (huỷ được) và các file chờ, theo thứ tự chọn.
  const cancels = useRef(new Map<number, () => void>());
  const waiting = useRef<Sendable[]>([]);
  const focusNext = useRef<number | 'pick' | null>(null);
  const nextKey = useRef(0);

  // Chỉ dời focus sau thao tác người dùng bấm (Huỷ, Ẩn, Bỏ, Thử lại), không sau khi tải xong.
  useEffect(() => {
    const target = focusNext.current;
    if (target === null) return;
    focusNext.current = null;
    (target === 'pick' ? pick.current : actions.current.get(target))?.focus({
      preventScroll: true,
    });
  });

  useEffect(
    () => () => {
      waiting.current = [];
      cancels.current.forEach((cancel) => cancel());
    },
    [],
  );

  const patch = (key: number, change: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const announce = (file: File, text: string) =>
    setStatus(ta('upload.statusLine', { name: file.name, text }));

  const settled = (key: number) => {
    cancels.current.delete(key);
    pump();
  };

  const start = ({ key, file, kind }: Sendable) => {
    const progress = ta('upload.progress', { pct: 0 });
    patch(key, { state: 'uploading', percent: 0, text: progress });
    announce(file, progress);
    const handle = uploadFile(file, kind, {
      ...deps,
      onProgress: (percent) =>
        patch(key, { percent, text: ta('upload.progress', { pct: percent }) }),
    });
    cancels.current.set(key, handle.cancel);
    void handle.promise.then((result) => {
      settled(key);
      if (result.ok) {
        patch(key, { state: 'done', percent: 100, text: ta('upload.done'), retry: false });
        announce(file, ta('upload.done'));
        setUploaded(true);
        onUploaded?.(result.data);
        return;
      }
      const notice = uploadNotice(result, { kind, sizeBytes: file.size });
      if (!notice) return;
      if (notice.snackbar) showSnackbar(notice.message);
      const session = notice.session === true;
      patch(key, {
        state: 'error',
        text: notice.message,
        retry: notice.snackbar || session,
        session,
      });
      announce(file, notice.message);
    });
  };

  /** Gửi file chờ tới khi đủ `MAX_ACTIVE` file đang gửi. */
  const pump = () => {
    while (cancels.current.size < MAX_ACTIVE) {
      const next = waiting.current.shift();
      if (!next) return;
      start(next);
    }
  };

  /**
   * Xếp file vào hàng chờ; file bị chặn ở trình duyệt (không đoán được loại, sai loại, quá dung
   * lượng) báo lỗi ngay tại hàng, không chờ sau các file đang gửi.
   */
  const enqueue = (key: number, file: File, kind: MediaKind | null) => {
    const code = uploadRejectCode(file, kind);
    if (kind === null || code) {
      const text = uploadRejectMessage(code ?? 'UNSUPPORTED_FILE_TYPE', {
        kind,
        sizeBytes: file.size,
      });
      patch(key, { state: 'error', text, retry: false, session: false });
      announce(file, text);
      return;
    }
    waiting.current.push({ key, file, kind });
    pump();
  };

  const queued = (): Pick<Row, 'state' | 'percent' | 'text' | 'retry' | 'session'> => ({
    state: 'queued',
    percent: 0,
    text: ta('upload.queued'),
    retry: false,
    session: false,
  });

  const add = (file: File) => {
    const key = nextKey.current++;
    const kind = guessMediaKind(file.name, file.type);
    // Mới nhất lên đầu, như danh sách thư viện.
    setRows((list) => [{ key, file, kind, ...queued() }, ...list]);
    enqueue(key, file, kind);
  };

  const onFiles = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const files = [...(el.files ?? [])];
    el.value = '';
    files.forEach(add);
  };

  const removeRow = (key: number) => {
    waiting.current = waiting.current.filter((w) => w.key !== key);
    cancels.current.get(key)?.();
    focusNext.current = 'pick';
    setRows((list) => list.filter((r) => r.key !== key));
  };

  const retry = (row: Row) => {
    focusNext.current = row.key;
    patch(row.key, queued());
    enqueue(row.key, row.file, row.kind);
  };

  const action = (row: Row) => {
    const name = row.file.name;
    if (row.state === 'uploading' || row.state === 'queued') {
      return {
        label: ta('upload.cancel'),
        aria: ta('upload.cancelAria', { name }),
        run: () => removeRow(row.key),
      };
    }
    if (row.state === 'done') {
      return {
        label: ta('upload.hide'),
        aria: ta('upload.hideAria', { name }),
        run: () => removeRow(row.key),
      };
    }
    if (row.retry) {
      return {
        label: ta('upload.retry'),
        aria: ta('upload.retryAria', { name }),
        run: () => retry(row),
      };
    }
    return {
      label: ta('upload.dismiss'),
      aria: ta('upload.dismissAria', { name }),
      run: () => removeRow(row.key),
    };
  };

  const icon = (row: Row) =>
    row.state === 'done'
      ? 'i-check'
      : row.state === 'error'
        ? 'i-alert'
        : row.kind === 'audio'
          ? 'i-music'
          : 'i-image';

  return (
    <div class="stack-sm">
      <div class="up-pick">
        <input
          class="file-input"
          type="file"
          multiple
          ref={input}
          accept={acceptAttr(null)}
          tabIndex={-1}
          aria-hidden="true"
          onChange={onFiles}
        />
        <button
          type="button"
          class="btn btn-outline"
          ref={pick}
          onClick={() => input.current?.click()}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-upload" />
          </svg>
          {ta('upload.pick')}
        </button>
      </div>
      <ul class="up-list" aria-label={ta('upload.listLabel')}>
        {rows.map((row) => {
          const act = action(row);
          return (
            <li class="up-row" data-state={row.state} key={row.key}>
              <span class="up-icon">
                <svg class="icon" aria-hidden="true">
                  <use href={`#${icon(row)}`} />
                </svg>
              </span>
              <div class="up-body">
                <p class="up-name">{row.file.name}</p>
                {row.state === 'uploading' && (
                  <ProgressBar
                    label={ta('upload.progressLabel', { name: row.file.name })}
                    percent={row.percent}
                  />
                )}
                <p class="up-text">{row.text}</p>
                {row.session && (
                  <p>
                    <SessionLoginLink />
                  </p>
                )}
              </div>
              <button
                type="button"
                class="btn btn-ghost btn-sm up-act"
                ref={(el) => {
                  if (el) actions.current.set(row.key, el);
                  else actions.current.delete(row.key);
                }}
                aria-label={act.aria}
                onClick={act.run}
              >
                {act.label}
              </button>
            </li>
          );
        })}
      </ul>
      <p class="sr-only" role="status">
        {status}
      </p>
      {uploaded && <p class="hint">{ta('upload.after')}</p>}
    </div>
  );
}
