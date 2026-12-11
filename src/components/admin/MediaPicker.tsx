// Một trường ảnh hoặc audio trong form (CMP-52): xem trước (ảnh, nút nghe thử), tên file, thông số,
// Tải lên / Tải file khác, Chọn từ thư viện (D-10), Gỡ. File tải lên xong (hoặc chọn từ thư viện)
// chỉ đổi giá trị của form; bấm Lưu mới gắn vào bản ghi (payload chỉ gửi `id`).
// Đang tải: thanh tiến độ (`progressbar` có `aria-valuenow`) và nút Huỷ thay chỗ các nút. Lỗi của
// file (sai loại, quá 20 MB, server từ chối) và hết phiên (kèm link đăng nhập lại ở tab mới) hiện
// ngay dưới khối; mất mạng báo bằng Snackbar; lỗi máy chủ báo bằng Snackbar và dưới khối (kèm mã
// `X-Request-Id`); file cũ giữ nguyên. Tải xong, focus về nút Tải lên chỉ khi `mayRestoreFocus`
// (focus đã mất, hoặc nút Huỷ vừa biến mất): người dùng đang ở chỗ khác thì để yên; vùng trạng thái
// báo kết quả. Nút Tải lên mang id `fieldId(path)` để tóm tắt lỗi
// của form nhảy tới.
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaRef } from '../../shared/api-types';
import type { MediaKind } from '../../shared/enums';
import { acceptAttr, mediaSpec } from '../../shared/media-formats';
import { describedBy, FieldErrorText, fieldIds } from './FieldParts';
import { SessionLoginLink } from './FormNotice';
import MediaChooserDialog from './MediaChooserDialog';
import ProgressBar from './ProgressBar';
import { mayRestoreFocus } from './lib/focus';
import { showSnackbar } from './lib/snackbar';
import { reportUpload, toMediaRef, uploadFile, type UploadDeps } from './lib/upload';

type Phase =
  | { name: 'idle' }
  | { name: 'uploading'; file: string; percent: number; cancel: () => void }
  | { name: 'error'; message: string; session: boolean };

interface MediaPickerProps {
  kind: MediaKind;
  value: MediaRef | null;
  onChange: (value: MediaRef | null) => void;
  /** Path của trường (vd. `thumbnail_id`): nút Tải lên mang id `fieldId(path)`. */
  path: string;
  /** Tên trường trong câu, chữ thường: "ảnh đại diện", "audio giới thiệu". */
  what: string;
  /** Lỗi của trường từ form (vd. thiếu file khi hồ sơ đang hiện). */
  error?: string | undefined;
  /** Id media đã lưu; khác `value` thì ghi "… sẽ lên website khi bạn bấm Lưu." */
  savedId?: string | null;
  /** Câu dưới "Chưa có ảnh" khi trống, vd. "Cần có ảnh để hồ sơ hiện trên website." */
  emptyNote?: string;
  /** Ảnh trong khung tỉ lệ lá bài (ảnh đại diện của Reader). */
  card?: boolean;
  /** Chỉ để test: XHR, đọc kích thước ảnh, `fetch` của hộp thư viện. */
  deps?: Pick<UploadDeps, 'xhr' | 'dimensions'> & { fetch?: typeof fetch };
}

export default function MediaPicker({
  kind,
  value,
  onChange,
  path,
  what,
  error,
  savedId,
  emptyNote,
  card,
  deps,
}: MediaPickerProps) {
  const ids = fieldIds(path);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [chooser, setChooser] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  // Câu của vùng trạng thái khi không tải: kết quả lần tải gần nhất.
  const [said, setSaid] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  // Nút nhận focus sau lần render tới: nút đang bấm biến mất (Tải lên khi bắt đầu tải, Huỷ khi xong).
  // `settle`: dời vì lần tải kết thúc (không do người dùng bấm), chỉ dời khi `mayRestoreFocus`.
  const focusNext = useRef<{ target: 'pick' | 'cancel'; settle: boolean } | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    if (next.settle && !mayRestoreFocus(root.current)) return;
    (next.target === 'pick' ? pick : cancelButton).current?.focus({ preventScroll: true });
  });

  // Đổi file: thời lượng và trạng thái phát của file cũ không còn đúng.
  useEffect(() => {
    setDuration(null);
    setPlaying(false);
  }, [value?.id]);

  // Rời trang khi đang tải: huỷ request.
  useEffect(() => () => cancelRef.current?.(), []);

  const image = kind === 'image';
  const localError = phase.name === 'error' ? phase.message : undefined;
  const shownError = localError ?? error;
  const isNew = value !== null && savedId !== undefined && value.id !== savedId;
  const name = value ? (value.original_filename ?? value.id) : null;

  const start = (file: File) => {
    const handle = uploadFile(file, kind, {
      ...deps,
      onProgress: (percent) => setPhase((p) => (p.name === 'uploading' ? { ...p, percent } : p)),
    });
    cancelRef.current = handle.cancel;
    focusNext.current = { target: 'cancel', settle: false };
    setPhase({ name: 'uploading', file: file.name, percent: 0, cancel: handle.cancel });
    void handle.promise.then((result) => {
      cancelRef.current = null;
      focusNext.current = { target: 'pick', settle: true };
      if (result.ok) {
        setPhase({ name: 'idle' });
        setSaid(ta('media.uploaded', { name: file.name }));
        onChange(toMediaRef(result.data));
        return;
      }
      const notice = reportUpload(result, { kind, sizeBytes: file.size });
      if (!notice) {
        setPhase({ name: 'idle' });
        setSaid('');
        return;
      }
      // Hết phiên không phải lỗi của file: giữ nguyên câu, kèm link đăng nhập lại.
      const message = notice.session
        ? notice.message
        : ta('media.fileError', { name: file.name, message: notice.message });
      setPhase({ name: 'error', message, session: notice.session === true });
      setSaid(message);
    });
  };

  const onFile = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const file = el.files?.[0];
    // Xoá lựa chọn để chọn lại cùng file (sau khi sửa) vẫn có sự kiện change.
    el.value = '';
    if (file) start(file);
  };

  const remove = () => {
    focusNext.current = { target: 'pick', settle: false };
    setPhase({ name: 'idle' });
    setSaid('');
    onChange(null);
    showSnackbar(ta('media.removed', { what }));
  };

  const togglePlay = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  };

  const uploading = phase.name === 'uploading' ? phase : null;
  const meta = value ? mediaSpec(value, duration) : (emptyNote ?? '');
  // Vùng trạng thái gắn sẵn (trống) để trình đọc màn hình đọc khi bắt đầu tải (theo bước 25%), khi
  // tải xong và khi lỗi.
  const status = uploading
    ? ta('media.progress', { name: uploading.file, pct: Math.floor(uploading.percent / 25) * 25 })
    : said;

  return (
    <div
      ref={root}
      class="media"
      role="group"
      aria-label={what}
      data-kind={kind}
      data-empty={value ? undefined : ''}
      data-state={uploading ? 'uploading' : shownError ? 'error' : 'idle'}
    >
      <div
        class={`media-thumb ${image ? (card ? 'media-thumb--card' : '') : 'media-thumb--audio'}`}
      >
        {value && image && <img src={value.url} alt="" decoding="async" />}
        {value && !image && (
          <>
            <button
              type="button"
              class="media-play"
              aria-pressed={playing ? 'true' : 'false'}
              aria-label={ta('media.play', { what })}
              onClick={togglePlay}
            >
              <svg class="icon i-play" aria-hidden="true">
                <use href="#i-play" />
              </svg>
              <svg class="icon i-pause" aria-hidden="true">
                <use href="#i-pause" />
              </svg>
            </button>
            <audio
              ref={audio}
              src={value.url}
              preload="metadata"
              onLoadedMetadata={(e) => setDuration((e.currentTarget as HTMLAudioElement).duration)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
            />
          </>
        )}
        {!value && (
          <svg class="icon" aria-hidden="true">
            <use href={image ? '#i-image' : '#i-music'} />
          </svg>
        )}
      </div>
      <div class="media-info">
        <p class="media-name">{name ?? ta(image ? 'media.empty.image' : 'media.empty.audio')}</p>
        {meta && <p class="media-meta">{meta}</p>}
        {isNew && (
          <p class="media-note">{ta(image ? 'media.newNote.image' : 'media.newNote.audio')}</p>
        )}
      </div>
      <p class="sr-only" role="status">
        {status}
      </p>
      {uploading && (
        <div class="media-progress">
          <div class="media-progress-row">
            <ProgressBar
              label={ta('media.progressLabel', { name: uploading.file })}
              percent={uploading.percent}
            />
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              ref={cancelButton}
              aria-label={ta('media.cancelAria', { name: uploading.file })}
              onClick={() => uploading.cancel()}
            >
              {ta('media.cancel')}
            </button>
          </div>
          <p class="media-meta" aria-hidden="true">
            {ta('media.progress', { name: uploading.file, pct: uploading.percent })}
          </p>
        </div>
      )}
      <FieldErrorText id={ids.err} error={shownError} />
      {phase.name === 'error' && phase.session && (
        <p class="media-session">
          <SessionLoginLink />
        </p>
      )}
      <div class="media-actions">
        <input
          class="file-input"
          type="file"
          ref={input}
          accept={acceptAttr(kind)}
          tabIndex={-1}
          aria-hidden="true"
          onChange={onFile}
        />
        <button
          type="button"
          class="btn btn-outline btn-sm"
          id={ids.id}
          ref={pick}
          aria-label={ta(value ? 'media.replaceAria' : 'media.uploadAria', { what })}
          aria-describedby={describedBy(shownError && ids.err)}
          onClick={() => input.current?.click()}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-upload" />
          </svg>
          {ta(
            value
              ? image
                ? 'media.replace.image'
                : 'media.replace.audio'
              : image
                ? 'media.upload.image'
                : 'media.upload.audio',
          )}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          aria-label={ta('media.libraryAria', { what })}
          onClick={() => setChooser(true)}
        >
          {ta('media.library')}
        </button>
        {value && (
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            aria-label={ta('media.removeAria', { what })}
            onClick={remove}
          >
            {ta(image ? 'media.remove.image' : 'media.remove.audio')}
          </button>
        )}
      </div>
      <MediaChooserDialog
        kind={kind}
        open={chooser}
        fetch={deps?.fetch}
        onClose={() => setChooser(false)}
        onPick={(media) => {
          setChooser(false);
          setPhase({ name: 'idle' });
          setSaid('');
          onChange(toMediaRef(media));
          showSnackbar(ta('media.picked', { name: media.original_filename ?? media.id }));
        }}
      />
    </div>
  );
}
