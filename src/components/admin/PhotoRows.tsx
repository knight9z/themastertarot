// Danh sách ảnh dạng hàng (CMP-53): ảnh riêng của Reader, ảnh công cụ, infographic. Lên, xuống, gỡ
// bằng nút (DS-115); Thêm ảnh (chọn được nhiều ảnh) và Chọn từ thư viện (D-10); tối đa `LIMITS.photos`.
// Ảnh tải lên hay chọn xong chỉ đổi giá trị của form; bấm Lưu mới gắn (payload gửi danh sách id).
// Ảnh đang tải là hàng tạm `.photo--uploading` có thanh tiến độ và nút Huỷ. Lỗi của từng file (sai
// loại, quá 20 MB, hết phiên kèm link đăng nhập lại) và câu "Đã đủ" hiện thành danh sách dưới ảnh,
// cùng lỗi của form, tất cả nối vào `aria-describedby`; lần chọn sau (hoặc chọn từ thư viện) xoá lỗi
// cũ; câu hết phiên chỉ một lần cho cả danh sách. Mất mạng báo bằng Snackbar; lỗi máy chủ báo bằng
// Snackbar và tại danh sách (kèm mã `X-Request-Id`). Vùng trạng thái báo khi một ảnh bắt đầu tải,
// xong hoặc lỗi; huỷ hoặc mất mạng thì xoá câu "Đang tải". Focus ở lại chỗ hợp lý sau mỗi thao tác
// như ListEditor; tải xong chỉ dời focus khi `mayRestoreFocus` (người dùng đang ở một nút của hàng
// khác hay ô khác thì để yên).
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaRef } from '../../shared/api-types';
import { LIMITS } from '../../shared/limits';
import { acceptAttr, mediaSpec } from '../../shared/media-formats';
import AdminEmptyState from './AdminEmptyState';
import { describedBy, FieldErrorText, FieldHint, fieldIds, OptionalMark } from './FieldParts';
import { SessionLoginLink } from './FormNotice';
import MediaChooserDialog from './MediaChooserDialog';
import ProgressBar from './ProgressBar';
import { mayRestoreFocus } from './lib/focus';
import { moveItem } from './lib/reorder';
import { showSnackbar } from './lib/snackbar';
import { reportUpload, toMediaRef, uploadFile, type UploadDeps } from './lib/upload';

type Upload = { key: number; name: string; percent: number; cancel: () => void };
/** Một lỗi của lần chọn file; `session`: hết phiên, hiện thêm link đăng nhập lại. */
type UploadError = { text: string; session: boolean };

interface PhotoRowsProps {
  /** Path của danh sách (vd. `deck_photo_ids`): fieldset mang id `fieldId(path)`. */
  path: string;
  legend: string;
  photos: readonly MediaRef[];
  onChange: (photos: MediaRef[]) => void;
  /** Câu khi chưa có ảnh, vd. "Chưa có ảnh riêng." */
  emptyText: string;
  hint?: string;
  /** Lỗi của cả danh sách từ form (vd. VAL-13 nêu tên Reader). */
  error?: string | undefined;
  /** Id các ảnh đã lưu; ảnh khác ghi "Ảnh mới, lên website khi bạn bấm Lưu". */
  savedIds?: readonly string[];
  max?: number;
  optional?: boolean;
  /** Chỉ để test: XHR, đọc kích thước ảnh, `fetch` của hộp thư viện. */
  deps?: Pick<UploadDeps, 'xhr' | 'dimensions'> & { fetch?: typeof fetch };
}

export default function PhotoRows({
  path,
  legend,
  photos,
  onChange,
  emptyText,
  hint,
  error,
  savedIds,
  max = LIMITS.photos,
  optional,
  deps,
}: PhotoRowsProps) {
  const ids = fieldIds(path);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [uploadErrors, setUploadErrors] = useState<UploadError[]>([]);
  const [status, setStatus] = useState('');
  const [chooser, setChooser] = useState(false);
  const root = useRef<HTMLFieldSetElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  // Nút nhận focus sau lần render tới; `settle`: vì lần tải kết thúc, chỉ dời khi `mayRestoreFocus`.
  const pending = useRef<{ key: string; settle: boolean } | null>(null);
  const nextKey = useRef(0);
  // Giá trị mới nhất: nhiều ảnh tải xong gần nhau không ghi đè nhau.
  const latest = useRef<MediaRef[]>([...photos]);
  latest.current = [...photos];
  const handles = useRef(new Map<number, () => void>());

  useEffect(() => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    if (next.settle && !mayRestoreFocus(root.current)) return;
    // Nút đích đang tắt (vd. Thêm ảnh khi vừa đủ 20 ảnh): focus cả nhóm để không rơi về trang.
    const el = nodes.current.get(next.key) as HTMLButtonElement | undefined;
    if (el && !el.disabled) el.focus({ preventScroll: true });
    else root.current?.focus({ preventScroll: true });
  });

  // Rời trang khi đang tải: huỷ mọi request.
  useEffect(() => () => handles.current.forEach((cancel) => cancel()), []);

  const register = (key: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  };

  const used = photos.length + uploads.length;
  const full = used >= max;
  const fullId = `${ids.id}-full`;
  const uploadErrorId = (i: number) => `${ids.err}-upload-${i}`;
  const errorIds = [error && ids.err, ...uploadErrors.map((_, i) => uploadErrorId(i))];
  const label = (photo: MediaRef, i: number) =>
    photo.original_filename ?? ta('photos.unnamed', { n: i + 1 });

  const commit = (next: MediaRef[]) => {
    latest.current = next;
    onChange(next);
  };

  const move = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    const last = photos.length - 1;
    const target = dir === 1 ? (to === last ? 'up' : 'down') : to === 0 ? 'down' : 'up';
    pending.current = { key: `${to}-${target}`, settle: false };
    commit(moveItem(photos, index, dir));
  };

  const remove = (index: number) => {
    const rest = photos.filter((_, i) => i !== index);
    pending.current = {
      key: rest.length ? `${Math.min(index, rest.length - 1)}-remove` : 'add',
      settle: false,
    };
    commit(rest);
  };

  const finishUpload = (key: number) => {
    handles.current.delete(key);
    setUploads((list) => list.filter((u) => u.key !== key));
  };

  const start = (file: File) => {
    const key = nextKey.current++;
    const handle = uploadFile(file, 'image', {
      ...deps,
      onProgress: (percent) =>
        setUploads((list) => list.map((u) => (u.key === key ? { ...u, percent } : u))),
    });
    handles.current.set(key, handle.cancel);
    setUploads((list) => [...list, { key, name: file.name, percent: 0, cancel: handle.cancel }]);
    announce(file, ta('upload.progress', { pct: 0 }));
    void handle.promise.then((result) => {
      finishUpload(key);
      pending.current = { key: 'add', settle: true };
      if (result.ok) {
        announce(file, ta('photos.newNote'));
        commit([...latest.current, toMediaRef(result.data)]);
        return;
      }
      const notice = reportUpload(result, { kind: 'image', sizeBytes: file.size });
      if (!notice) {
        // Huỷ, mất mạng (Snackbar đã báo): bỏ câu "Đang tải lên" của vùng trạng thái.
        setStatus('');
        return;
      }
      announce(file, notice.message);
      if (notice.session) {
        // Hết phiên không phải lỗi của từng file: một câu, một link cho cả danh sách.
        setUploadErrors((list) =>
          list.some((err) => err.session)
            ? list
            : [...list, { text: notice.message, session: true }],
        );
        return;
      }
      const text = ta('media.fileError', { name: file.name, message: notice.message });
      setUploadErrors((list) => [...list, { text, session: false }]);
    });
  };

  const announce = (file: File, text: string) =>
    setStatus(ta('upload.statusLine', { name: file.name, text }));

  const onFiles = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const files = [...(el.files ?? [])];
    el.value = '';
    // Chỉ nhận đủ số chỗ còn lại; nút Thêm ảnh tắt khi đã đủ.
    const room = Math.max(0, max - used);
    setUploadErrors(
      files.length > room ? [{ text: ta('photos.full', { max }), session: false }] : [],
    );
    files.slice(0, room).forEach(start);
  };

  return (
    <fieldset
      ref={root}
      class="field photo-block"
      id={ids.id}
      tabIndex={-1}
      aria-describedby={describedBy(...errorIds, hint && ids.hint)}
    >
      <legend class="label">
        {legend}
        {optional && <OptionalMark />}
      </legend>
      <FieldHint id={ids.hint} hint={hint} />
      <div class="photo-list">
        {photos.map((photo, i) => {
          const name = label(photo, i);
          const isNew = savedIds !== undefined && !savedIds.includes(photo.id);
          return (
            <div class="photo-row" key={photo.id}>
              <div class="photo-img">
                <img src={photo.url} alt="" loading="lazy" decoding="async" />
              </div>
              <div class="photo-row-body">
                <p class="photo-cap">
                  {name}
                  <small>{isNew ? ta('photos.newNote') : mediaSpec(photo)}</small>
                </p>
                <div class="photo-actions">
                  <button
                    type="button"
                    class="icon-btn"
                    ref={register(`${i}-up`)}
                    disabled={i === 0}
                    aria-label={ta('photos.up', { name })}
                    onClick={() => move(i, -1)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-arrow-up" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="icon-btn"
                    ref={register(`${i}-down`)}
                    disabled={i === photos.length - 1}
                    aria-label={ta('photos.down', { name })}
                    onClick={() => move(i, 1)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-arrow-down" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="icon-btn icon-btn--danger"
                    ref={register(`${i}-remove`)}
                    aria-label={ta('photos.remove', { name })}
                    onClick={() => remove(i)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-trash" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {uploads.map((u) => (
          <div class="photo-row photo--uploading" key={`up-${u.key}`}>
            <div class="photo-img">
              <svg class="icon" aria-hidden="true">
                <use href="#i-upload" />
              </svg>
            </div>
            <div class="photo-row-body">
              <p class="photo-cap">
                {u.name}
                <small>{ta('upload.progress', { pct: u.percent })}</small>
              </p>
              <ProgressBar
                label={ta('media.progressLabel', { name: u.name })}
                percent={u.percent}
              />
              <div class="photo-actions">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  aria-label={ta('media.cancelAria', { name: u.name })}
                  onClick={() => {
                    pending.current = { key: 'add', settle: false };
                    u.cancel();
                  }}
                >
                  {ta('media.cancel')}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {used === 0 && <AdminEmptyState variant="inline" text={emptyText} />}
      <FieldErrorText id={ids.err} error={error} />
      {uploadErrors.map((err, i) => (
        <FieldErrorText key={i} id={uploadErrorId(i)} error={err.text} />
      ))}
      {uploadErrors.some((err) => err.session) && (
        <p>
          <SessionLoginLink />
        </p>
      )}
      <p class="sr-only" role="status">
        {status}
      </p>
      <div class="list-foot">
        <input
          class="file-input"
          type="file"
          multiple
          ref={input}
          accept={acceptAttr('image')}
          tabIndex={-1}
          aria-hidden="true"
          onChange={onFiles}
        />
        <button
          type="button"
          class="btn btn-outline btn-sm"
          ref={register('add')}
          disabled={full}
          aria-describedby={describedBy(full && fullId, ...errorIds)}
          onClick={() => input.current?.click()}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-plus" />
          </svg>
          {ta('photos.add')}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          disabled={full}
          aria-describedby={full ? fullId : undefined}
          onClick={() => setChooser(true)}
        >
          {ta('media.library')}
        </button>
        <span class="counter list-count" aria-hidden="true">
          {ta('photos.count', { n: used, max })}
        </span>
        {full && (
          <span class="sr-only" id={fullId}>
            {ta('photos.full', { max })}
          </span>
        )}
      </div>
      <MediaChooserDialog
        kind="image"
        open={chooser}
        fetch={deps?.fetch}
        onClose={() => setChooser(false)}
        onPick={(media) => {
          setChooser(false);
          if (latest.current.some((p) => p.id === media.id)) {
            showSnackbar(ta('photos.duplicate'));
            return;
          }
          setUploadErrors([]);
          commit([...latest.current, toMediaRef(media)]);
        }}
      />
    </fieldset>
  );
}
