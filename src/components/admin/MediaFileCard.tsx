// Một file của thư viện ảnh và audio (CMP-54 MediaFileCard; PG-21): xem trước ảnh hoặc nút nghe thử,
// tên, thông số, ngày và người tải lên, "Đang dùng ở n chỗ" với link tới trang sửa nơi dùng, Mở file
// (tab mới), Xoá. File đang dùng: nút Xoá `aria-disabled` (vẫn trong thứ tự Tab), chặn bấm, nối dòng
// "Gỡ file khỏi nơi đang dùng…" bằng `aria-describedby`. Thông báo của lần xoá (409 IN_USE, lỗi) do
// MediaLibrary dựng, hiện trong `.mf-msg`.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaListItem } from '../../shared/api-types';
import { vnDateDisplay } from '../../shared/dates';
import { formatInteger } from '../../shared/format';
import { mediaSpec } from '../../shared/media-formats';
import { usageLink } from './lib/media-list';

/** Id của thẻ và các nút trong thẻ (đích focus sau khi xoá, "Xem thêm"). */
export const mediaCardId = (id: string, part?: 'del' | 'open' | 'lock'): string =>
  part ? `mf-${id}-${part}` : `mf-${id}`;

/** Tên hiện của file: tên gốc lúc tải lên, không có thì id. */
export const mediaName = (media: Pick<MediaListItem, 'id' | 'original_filename'>): string =>
  media.original_filename ?? media.id;

interface MediaFileCardProps {
  media: MediaListItem;
  /** Vừa tải lên ở trang này (viền vàng). */
  isNew?: boolean;
  /** Đang xoá: Mở file và Xoá tắt. */
  deleting?: boolean;
  /** Audio này là file đang được nghe thử (mỗi lúc một file): file khác đang phát thì dừng. */
  active?: boolean;
  onPlayChange?: (playing: boolean) => void;
  onDelete: () => void;
  /** Thông báo của lần xoá gần nhất (`.mf-msg`). */
  children?: ComponentChildren;
}

export default function MediaFileCard({
  media,
  isNew = false,
  deleting = false,
  active = false,
  onPlayChange,
  onDelete,
  children,
}: MediaFileCardProps) {
  const { id } = media;
  const name = mediaName(media);
  const used = media.used_in.length > 0;
  const lockId = mediaCardId(id, 'lock');
  const blocked = used || deleting;
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);

  // Thẻ render phía server: trình duyệt có thể đã đọc xong metadata (và bắn `loadedmetadata`) trước
  // khi island hydrate, nên đọc thời lượng có sẵn một lần khi gắn.
  useEffect(() => {
    const el = audio.current;
    if (el && el.readyState >= 1 && Number.isFinite(el.duration)) setDuration(el.duration);
  }, []);

  // Mỗi lúc một file (F-G05): file khác bắt đầu phát thì file này dừng.
  useEffect(() => {
    const el = audio.current;
    if (!active && el?.paused === false) el.pause();
  }, [active]);

  const setPlay = (value: boolean) => {
    setPlaying(value);
    onPlayChange?.(value);
  };

  const togglePlay = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlay(false));
    else el.pause();
  };

  return (
    <li
      id={mediaCardId(id)}
      class={isNew ? 'mf is-new' : 'mf'}
      data-kind={media.kind}
      aria-busy={deleting ? 'true' : undefined}
      // Đích focus của "Xem thêm" (thẻ đầu tiên mới hiện); -1 không thêm thẻ vào thứ tự Tab.
      tabIndex={-1}
    >
      <div class="mf-thumb">
        <svg class="mf-kind icon" aria-hidden="true">
          <use href={media.kind === 'image' ? '#i-image' : '#i-music'} />
        </svg>
        {media.kind === 'image' ? (
          <img src={media.url} alt="" loading="lazy" decoding="async" />
        ) : (
          <>
            <button
              type="button"
              class="media-play"
              aria-pressed={playing ? 'true' : 'false'}
              aria-label={ta('library.play', { name })}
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
              src={media.url}
              preload="metadata"
              onLoadedMetadata={(e) => setDuration((e.currentTarget as HTMLAudioElement).duration)}
              onPlay={() => setPlay(true)}
              onPause={() => setPlay(false)}
              onEnded={() => setPlay(false)}
            />
          </>
        )}
      </div>
      <div class="mf-body">
        <p class="mf-name">{name}</p>
        <p class="mf-meta">{mediaSpec(media, duration)}</p>
        <p class="mf-meta">
          {ta('chooser.uploaded', {
            date: vnDateDisplay(new Date(media.created_at)),
            by: media.uploaded_by,
          })}
        </p>
        <div class="mf-use" data-used={String(used)}>
          <p class="mf-use-title">
            {used
              ? ta('chooser.used', { n: formatInteger(media.used_in.length) })
              : ta('chooser.unused')}
          </p>
          {used && (
            <ul>
              {media.used_in.map((u) => {
                const link = usageLink(u);
                return (
                  <li key={`${u.entity_type}:${u.entity_id}`}>
                    <a class="link" href={link.href}>
                      {link.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      <div class="mf-msg">{children}</div>
      {used && (
        <p class="hint mf-lock" id={lockId}>
          <svg class="icon" aria-hidden="true">
            <use href="#i-lock" />
          </svg>
          <span>{ta('library.lock')}</span>
        </p>
      )}
      <div class="mf-actions">
        <a
          class="btn btn-ghost btn-sm mf-open"
          id={mediaCardId(id, 'open')}
          href={media.url}
          target="_blank"
          rel="noopener"
          aria-label={ta('library.openLabel', { name })}
          aria-disabled={deleting ? 'true' : undefined}
          onClick={(e) => {
            if (deleting) e.preventDefault();
          }}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-external" />
          </svg>
          {ta('library.open')}
        </a>
        <button
          type="button"
          class="btn btn-danger btn-sm"
          id={mediaCardId(id, 'del')}
          aria-label={ta('library.deleteLabel', { name })}
          aria-disabled={blocked ? 'true' : undefined}
          aria-busy={deleting ? 'true' : undefined}
          aria-describedby={used ? lockId : undefined}
          onClick={(e) => {
            if (blocked) {
              e.preventDefault();
              return;
            }
            onDelete();
          }}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-trash" />
          </svg>
          {deleting ? ta('library.deleting') : ta('library.delete')}
        </button>
      </div>
    </li>
  );
}
