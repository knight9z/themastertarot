// Hộp "Chọn từ thư viện" (D-10; page-specifications.md mục 5.1): danh sách file cùng loại từ
// `GET /api/admin/media?kind=` (mới nhất trước), "Xem thêm" (LoadMore chế độ fetch), bấm một file để
// chọn. Khung là ConfirmDialog chỉ có nút Đóng: focus vào hộp khi mở, Esc đóng, đóng thì focus về nút
// đã mở hộp. Thẻ file dùng lớp `.mf-*` chung với thư viện media (T5.16).
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaListItem, Paged } from '../../shared/api-types';
import { vnDateTimeDisplay } from '../../shared/dates';
import type { MediaKind } from '../../shared/enums';
import { mediaSpec } from '../../shared/media-formats';
import AdminEmptyState from './AdminEmptyState';
import ConfirmDialog from './ConfirmDialog';
import { LoadError, type LoadErrorKind } from './FormNotice';
import LoadMore from './LoadMore';
import { adminFetch, type ApiFailure } from './lib/api';
import { MEDIA_API_PATH } from './lib/upload';

interface MediaChooserDialogProps {
  kind: MediaKind;
  open: boolean;
  onPick: (media: MediaListItem) => void;
  onClose: () => void;
  /** Chỉ để test thay `fetch`. */
  fetch?: typeof fetch;
}

type ListState = {
  items: MediaListItem[];
  page: number;
  total: number;
  status: 'loading' | 'ready' | 'error';
  failure: ApiFailure | null;
};

const EMPTY: ListState = { items: [], page: 0, total: 0, status: 'loading', failure: null };

function loadErrorKind(failure: ApiFailure): LoadErrorKind {
  if (failure.kind === 'network') return 'network';
  if (failure.kind === 'auth') return 'session';
  return 'server';
}

/** Đường dẫn danh sách media một loại, trang `page`. */
export function mediaChooserUrl(kind: MediaKind, page: number): string {
  return `${MEDIA_API_PATH}?kind=${kind}&page=${page}`;
}

export default function MediaChooserDialog({
  kind,
  open,
  onPick,
  onClose,
  fetch: fetchImpl,
}: MediaChooserDialogProps) {
  const [list, setList] = useState<ListState>(EMPTY);
  const [status, setStatus] = useState('');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const focusIndex = useRef<number | null>(null);
  const loadSeq = useRef(0);

  const load = async (page: number) => {
    const seq = ++loadSeq.current;
    setList((prev) => ({ ...prev, status: 'loading', failure: null }));
    const result = await adminFetch<Paged<MediaListItem>>(
      'GET',
      mediaChooserUrl(kind, page),
      undefined,
      fetchImpl ? { fetch: fetchImpl } : undefined,
    );
    // Hộp đã đóng hoặc đã tải lại trong lúc chờ: bỏ kết quả cũ.
    if (seq !== loadSeq.current) return;
    if (!result.ok) {
      setList((prev) => ({ ...prev, status: 'error', failure: result }));
      setStatus('');
      return;
    }
    const { items, total } = result.data;
    // Trang kế có thể trùng file vừa tải lên trong lúc mở hộp: bỏ file đã có.
    const seen = new Set(list.items.map((m) => m.id));
    const merged = page === 1 ? items : [...list.items, ...items.filter((m) => !seen.has(m.id))];
    if (page > 1) focusIndex.current = list.items.length;
    setList({ items: merged, page, total, status: 'ready', failure: null });
    setStatus(ta('chooser.count', { shown: merged.length, total }));
  };

  useEffect(() => {
    if (!open) {
      loadSeq.current++;
      return;
    }
    setList(EMPTY);
    setStatus(ta('chooser.loading'));
    void load(1);
  }, [open, kind]);

  // Xem thêm xong: focus file đầu tiên vừa hiện.
  useEffect(() => {
    const index = focusIndex.current;
    if (index === null) return;
    focusIndex.current = null;
    buttons.current[index]?.focus();
  }, [list.items.length]);

  const initialLoading = list.status === 'loading' && list.items.length === 0;

  return (
    <ConfirmDialog
      open={open}
      title={ta(kind === 'image' ? 'chooser.title.image' : 'chooser.title.audio')}
      cancelLabel={ta('chooser.close')}
      onCancel={onClose}
    >
      <p class="hint">{ta('chooser.desc')}</p>
      <p class="sr-only" role="status">
        {status}
      </p>
      {initialLoading && (
        <ul class="mf-list mf-skel" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li class="mf" key={i}>
              <span class="skel mf-thumb" />
              <span class="mf-body">
                <span class="skel skel-line" />
                <span class="skel skel-line skel-line--short" />
              </span>
            </li>
          ))}
        </ul>
      )}
      {list.status === 'error' && list.failure && (
        <LoadError
          kind={loadErrorKind(list.failure)}
          title={ta('chooser.loadError')}
          requestId={list.failure.requestId ?? undefined}
          onRetry={() => void load(list.page + 1)}
        />
      )}
      {list.status === 'ready' && list.items.length === 0 && (
        <AdminEmptyState
          variant="blank"
          icon={kind === 'image' ? 'i-image' : 'i-music'}
          title={ta(kind === 'image' ? 'chooser.empty.image' : 'chooser.empty.audio')}
          text={ta('chooser.empty.text')}
        />
      )}
      {list.items.length > 0 && (
        <ul class="mf-list mf-list--pick">
          {list.items.map((media, i) => {
            const name = media.original_filename ?? media.id;
            return (
              <li class="mf" data-kind={media.kind} key={media.id}>
                <button
                  type="button"
                  class="mf-pick"
                  ref={(el) => {
                    buttons.current[i] = el;
                  }}
                  onClick={() => onPick(media)}
                >
                  <span class="mf-thumb">
                    {media.kind === 'image' ? (
                      <img src={media.url} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <svg class="icon" aria-hidden="true">
                        <use href="#i-music" />
                      </svg>
                    )}
                  </span>
                  <span class="mf-body">
                    <span class="mf-name">{name}</span>
                    <span class="mf-meta">{mediaSpec(media)}</span>
                    <span class="mf-meta">
                      {ta('chooser.uploaded', {
                        date: vnDateTimeDisplay(new Date(media.created_at)).slice(0, 10),
                        by: media.uploaded_by,
                      })}
                    </span>
                    <span class="mf-meta">
                      {media.used_in.length > 0
                        ? ta('chooser.used', { n: media.used_in.length })
                        : ta('chooser.unused')}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {list.items.length > 0 && (
        <LoadMore
          shown={list.items.length}
          total={list.total}
          label={ta('chooser.more')}
          countText={ta('chooser.count', { shown: list.items.length, total: list.total })}
          onMore={() => load(list.page + 1)}
        />
      )}
    </ConfirmDialog>
  );
}
