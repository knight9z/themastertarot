// Thư viện ảnh và audio quản trị (PG-21; CMP-54 MediaLibrary, CMP-55 UploadQueue). Island của
// `/admin/media`: panel "Tải file lên" (UploadQueue, nhiều file) và danh sách "Các file".
//
// - Trang 1 do server render theo `?kind=`; đổi bộ lọc (radio tại chỗ, địa chỉ đổi theo bằng
//   `history.replaceState`) và "Xem thêm" đọc `GET /api/admin/media` (mediaListUrl; "Xem thêm" đọc
//   một hoặc vài trang tới khi đủ một đợt, fetchMoreMedia). Kết quả về muộn của lần đọc cũ bị bỏ.
//   "Xem thêm" lỗi: thông báo đỏ có Tải lại dưới danh sách, các file đã hiện giữ nguyên; Tải lại thì
//   focus nút "Xem thêm" đang tải; xong thì focus thẻ đầu tiên mới hiện.
// - File vừa tải lên khớp bộ lọc lên đầu danh sách (viền vàng); khác loại đang lọc thì về Tất cả,
//   đọc lại trang 1 (file mới vẫn có viền vàng).
// - Xoá qua ConfirmDialog. Xong (hoặc 404: file đã bị xoá ở nơi khác): bỏ khỏi danh sách, Snackbar,
//   focus sang nút Xoá của thẻ kế (Mở file
//   nếu thẻ kế đang dùng), hết thẻ thì về tiêu đề "Các file". 409 IN_USE (vừa được gắn ở nơi khác):
//   thẻ khoá Xoá theo `usages` và hiện thông báo vàng có link nơi dùng (inUseNotice). Mất mạng, lỗi
//   máy chủ, hết phiên: thông báo đỏ trong thẻ + Thử lại.
// - Vùng status ẩn (gắn sẵn, trống) đọc lúc đang tải và số file đang hiện sau khi đổi bộ lọc hay
//   "Xem thêm". Kết quả xoá đọc qua Snackbar (cũng là vùng status), không đọc hai lần.
import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { MediaListItem, MediaRecord, Paged, Usage } from '../../shared/api-types';
import { MEDIA_KINDS, type MediaKind } from '../../shared/enums';
import { formatFileSize, formatInteger } from '../../shared/format';
import { LIMITS } from '../../shared/limits';
import { adminMediaHref } from '../../shared/routes';
import AdminEmptyState from './AdminEmptyState';
import ConfirmDialog from './ConfirmDialog';
import FormNotice, {
  LoadError,
  loadErrorKindOf,
  RequestIdLine,
  SessionLoginLink,
} from './FormNotice';
import LoadMore from './LoadMore';
import MediaFileCard, { mediaCardId, mediaName } from './MediaFileCard';
import SegmentedFilter from './SegmentedFilter';
import UploadQueue from './UploadQueue';
import { adminFetch, type ApiFailure } from './lib/api';
import { deleteEntity } from './lib/entity-save';
import { actionErrorOf, type ActionError } from './lib/form-state';
import {
  initialMediaList,
  inUseNotice,
  mediaListReducer,
  fetchMoreMedia,
  mediaListUrl,
} from './lib/media-list';
import { showSnackbar } from './lib/snackbar';
import { MEDIA_API_PATH } from './lib/upload';

const LIST_TITLE_ID = 'mf-list-title';
const MORE_ID = 'mf-more';
const FILTERS = ['all', ...MEDIA_KINDS] as const;
type Filter = (typeof FILTERS)[number];

const kindOf = (filter: string): MediaKind | null =>
  (MEDIA_KINDS as readonly string[]).includes(filter) ? (filter as MediaKind) : null;

const focusById = (id: string) => {
  const el = document.getElementById(id);
  el?.scrollIntoView?.({ block: 'center' });
  el?.focus({ preventScroll: true });
};

/** Thông báo trong thẻ sau lần xoá gần nhất (mỗi lúc một thẻ). */
type CardNotice =
  | { id: string; seq: number; kind: 'inUse'; usages: Usage[] }
  | { id: string; seq: number; kind: 'error'; error: Omit<ActionError, 'seq'>; retry: boolean };

/** Lần đọc danh sách đang chạy hoặc lỗi: `replace` (đổi bộ lọc, trang 1) hoặc `more` (Xem thêm). */
type Load =
  | { status: 'idle' }
  | { status: 'loading'; mode: 'replace' | 'more' }
  | { status: 'error'; mode: 'replace' | 'more'; failure: ApiFailure };

interface MediaLibraryProps {
  /** Trang 1 của bộ lọc (loadMediaPage). */
  initial: Paged<MediaListItem>;
  /** Bộ lọc từ `?kind=`; `null`: tất cả. */
  kind: MediaKind | null;
}

export default function MediaLibrary({ initial, kind }: MediaLibraryProps) {
  const [list, dispatch] = useReducer(mediaListReducer, initialMediaList(initial, kind));
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const [newIds, setNewIds] = useState<readonly string[]>([]);
  const [deleting, setDeleting] = useState<readonly string[]>([]);
  const [notice, setNotice] = useState<CardNotice | null>(null);
  const [dialog, setDialog] = useState<{ media: MediaListItem | null; open: boolean }>({
    media: null,
    open: false,
  });
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; seq: number }>({ text: '', seq: 0 });
  const latest = useRef(list);
  latest.current = list;
  const loadSeq = useRef(0);
  // File đã xoá trên trang này: trang của một lần "Xem thêm" đọc trước lúc xoá không đưa chúng lại.
  const removedIds = useRef(new Set<string>());

  // Đích focus sau lần render tới: phần tử đầu tiên còn trên trang trong danh sách id.
  const pendingFocus = useRef<readonly string[] | null>(null);
  useEffect(() => {
    const targets = pendingFocus.current;
    pendingFocus.current = null;
    const id = targets?.find((t) => document.getElementById(t));
    if (id) focusById(id);
  });

  const announce = (text: string) => setStatus((prev) => ({ text, seq: prev.seq + 1 }));
  const countText = (shown: number, total: number) =>
    ta('chooser.count', { shown: formatInteger(shown), total: formatInteger(total) });
  const getPage = (kind: MediaKind | null, page: number) =>
    adminFetch<Paged<MediaListItem>>('GET', mediaListUrl(kind, page));

  /** Trang 1 của bộ lọc `kind` (vừa đổi bộ lọc, hoặc Tải lại sau lỗi). */
  const loadFirst = async (kind: MediaKind | null) => {
    const seq = ++loadSeq.current;
    setLoad({ status: 'loading', mode: 'replace' });
    announce(ta('chooser.loading'));
    const result = await getPage(kind, 1);
    // Đã đổi bộ lọc hoặc đọc lại trong lúc chờ: bỏ kết quả cũ.
    if (seq !== loadSeq.current) return;
    if (!result.ok) {
      setLoad({ status: 'error', mode: 'replace', failure: result });
      return;
    }
    // Danh sách đã bị xoá trắng (`setFilter`), dù lần render sau đó có thể chưa chạy.
    dispatch({ type: 'appendPage', page: result.data });
    setLoad({ status: 'idle' });
    announce(countText(result.data.items.length, result.data.total));
  };

  /** "Xem thêm": một hoặc vài trang tới khi đủ một đợt file mới (fetchMoreMedia). */
  const loadMore = async () => {
    const seq = ++loadSeq.current;
    const state = latest.current;
    setLoad({ status: 'loading', mode: 'more' });
    const { pages, failure } = await fetchMoreMedia(
      state,
      (page) => getPage(state.kind, page),
      () => seq === loadSeq.current,
    );
    if (seq !== loadSeq.current) return;
    const removed = removedIds.current;
    const seen = new Set(latest.current.items.map((m) => m.id));
    const isNew = (m: MediaListItem) => !seen.has(m.id) && !removed.has(m.id);
    const firstNew = pages.flatMap((p) => p.items).find(isNew);
    for (const page of pages) {
      dispatch({ type: 'appendPage', page, removed });
      for (const m of page.items) if (!removed.has(m.id)) seen.add(m.id);
    }
    // Lỗi giữa chừng: giữ các trang đã đọc; thông báo lỗi tự nhận focus.
    if (failure) {
      setLoad({ status: 'error', mode: 'more', failure });
      return;
    }
    setLoad({ status: 'idle' });
    if (firstNew) pendingFocus.current = [mediaCardId(firstNew.id)];
    const last = pages[pages.length - 1];
    announce(countText(seen.size, last?.total ?? state.total));
  };

  const changeFilter = (value: string) => {
    const next = kindOf(value);
    if (next === latest.current.kind) return;
    setNotice(null);
    dispatch({ type: 'setFilter', kind: next });
    if (typeof history !== 'undefined') history.replaceState(null, '', adminMediaHref(next));
    void loadFirst(next);
  };

  const onUploaded = (media: MediaRecord) => {
    setNewIds((ids) => [...ids, media.id]);
    const { kind } = latest.current;
    // File khác loại đang lọc: về Tất cả (trang 1 đọc lại có file mới ở đầu), như bản mẫu.
    if (kind !== null && media.kind !== kind) changeFilter('all');
    else dispatch({ type: 'addUploaded', media });
  };

  const askDelete = (media: MediaListItem) => {
    setNotice(null);
    setDialog({ media, open: true });
  };

  const confirmDelete = async (media: MediaListItem) => {
    if (deleting.includes(media.id)) return;
    setNotice(null);
    setDeleting((ids) => [...ids, media.id]);
    const result = await deleteEntity(MEDIA_API_PATH, media.id);
    setDeleting((ids) => ids.filter((x) => x !== media.id));
    setDialog((d) => ({ ...d, open: false }));
    const name = mediaName(media);
    // 404: file đã bị xoá ở nơi khác (tab khác, người khác): kết quả như xoá xong.
    const gone = !result.ok && result.kind === 'not_found';
    if (!result.ok && !gone) {
      const usages = result.error?.error.code === 'IN_USE' ? result.error.error.usages : undefined;
      if (usages && usages.length > 0) {
        dispatch({ type: 'markInUse', id: media.id, usages });
        setNotice((prev) => ({ id: media.id, seq: (prev?.seq ?? 0) + 1, kind: 'inUse', usages }));
        return;
      }
      setNotice((prev) => ({
        id: media.id,
        seq: (prev?.seq ?? 0) + 1,
        kind: 'error',
        error: actionErrorOf(ta('library.delete.failed', { name }), result),
        retry: result.kind === 'network' || result.kind === 'server' || result.kind === 'auth',
      }));
      return;
    }
    const before = latest.current.items;
    const index = before.findIndex((m) => m.id === media.id);
    const rest = before.filter((m) => m.id !== media.id);
    removedIds.current.add(media.id);
    dispatch({ type: 'removeItem', id: media.id });
    if (playingId === media.id) setPlayingId(null);
    showSnackbar(ta(gone ? 'library.alreadyDeleted' : 'library.deleted', { name }));
    const next = rest[Math.min(index, rest.length - 1)];
    pendingFocus.current = [
      next === undefined
        ? LIST_TITLE_ID
        : mediaCardId(next.id, next.used_in.length > 0 ? 'open' : 'del'),
    ];
  };

  const filter: Filter = list.kind ?? 'all';
  const replacing = load.status !== 'idle' && load.mode === 'replace';
  const ready = load.status === 'idle' || load.mode === 'more';
  const libraryEmpty = list.kind === null && list.total === 0 && ready;
  const deletingDialog = dialog.media ? deleting.includes(dialog.media.id) : false;

  return (
    <div class="mf-page">
      <section class="panel" aria-labelledby="up-title">
        <div class="panel-head">
          <h2 class="panel-title" id="up-title">
            {ta('library.upload.title')}
          </h2>
          <p class="panel-desc">{ta('library.upload.types')}</p>
          <p class="panel-desc" data-ph="">
            {ta('library.upload.limit', { max: formatFileSize(LIMITS.uploadBytes) })}
          </p>
        </div>
        <UploadQueue onUploaded={onUploaded} />
      </section>

      <section class="list-sec" aria-labelledby={LIST_TITLE_ID}>
        <div class="list-head">
          <h2 class="list-title" id={LIST_TITLE_ID} tabIndex={-1}>
            {ta('library.list.title')}
          </h2>
          {!libraryEmpty && (
            <SegmentedFilter
              label={ta('library.filter.label')}
              name="mf-kind"
              value={filter}
              options={FILTERS.map((f) => ({ value: f, label: ta(`library.filter.${f}`) }))}
              onChange={changeFilter}
            />
          )}
        </div>
        {!libraryEmpty && <p class="hint list-order">{ta('library.list.order')}</p>}
        <p class="sr-only mf-status" role="status">
          {status.text && <span key={status.seq}>{status.text}</span>}
        </p>

        {/* Khung xương và danh sách: `aria-busy` khi đang đọc (vùng status, "Xem thêm" ở ngoài). */}
        <div class="mf-files" aria-busy={load.status === 'loading' ? 'true' : undefined}>
          {replacing && load.status === 'loading' && (
            <ul class="mf-list mf-skel" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <li class="mf" key={i}>
                  <span class="skel mf-thumb" />
                  <div class="mf-body">
                    <span class="skel skel-line" />
                    <span class="skel skel-line skel-line--short" />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {replacing && load.status === 'error' && (
            <LoadError
              kind={loadErrorKindOf(load.failure)}
              title={ta('chooser.loadError')}
              requestId={load.failure.requestId ?? undefined}
              onRetry={() => void loadFirst(list.kind)}
            />
          )}

          {list.items.length > 0 && (
            <ul class="mf-list" aria-labelledby={LIST_TITLE_ID}>
              {list.items.map((media) => (
                <MediaFileCard
                  key={media.id}
                  media={media}
                  isNew={newIds.includes(media.id)}
                  deleting={deleting.includes(media.id)}
                  active={playingId === media.id}
                  onPlayChange={(playing) =>
                    setPlayingId((id) => (playing ? media.id : id === media.id ? null : id))
                  }
                  onDelete={() => askDelete(media)}
                >
                  {notice?.id === media.id && (
                    <CardMessage
                      key={notice.seq}
                      notice={notice}
                      media={media}
                      onRetry={() => {
                        // Thông báo (và nút Thử lại) biến mất: focus nút Xoá đang bận của thẻ.
                        pendingFocus.current = [mediaCardId(media.id, 'del')];
                        void confirmDelete(media);
                      }}
                    />
                  )}
                </MediaFileCard>
              ))}
            </ul>
          )}
        </div>

        {ready &&
          list.items.length === 0 &&
          list.total === 0 &&
          (list.kind === null ? (
            <AdminEmptyState
              variant="blank"
              icon="i-image"
              title={ta('library.empty.title')}
              text={ta('library.empty.text')}
            />
          ) : (
            <AdminEmptyState
              variant="filtered"
              title={ta(`library.empty.${list.kind}`)}
              text={ta('library.empty.filtered')}
              onShowAll={() => {
                // Nút "Xem tất cả" biến mất cùng chỗ trống: focus về tiêu đề danh sách.
                pendingFocus.current = [LIST_TITLE_ID];
                changeFilter('all');
              }}
            />
          ))}

        {load.status === 'error' && load.mode === 'more' ? (
          <LoadError
            kind={loadErrorKindOf(load.failure)}
            title={ta('library.moreError')}
            requestId={load.failure.requestId ?? undefined}
            onRetry={() => {
              // Thông báo (và nút Tải lại) biến mất: focus "Xem thêm" (đang tải), không còn thì tiêu đề.
              pendingFocus.current = [MORE_ID, LIST_TITLE_ID];
              void loadMore();
            }}
          />
        ) : (
          !replacing && (
            <LoadMore
              shown={list.items.length}
              total={list.total}
              label={ta('chooser.more')}
              countText={countText(list.items.length, list.total)}
              id={MORE_ID}
              busy={load.status === 'loading' && load.mode === 'more'}
              onMore={loadMore}
            />
          )
        )}
      </section>

      {dialog.media && (
        <ConfirmDialog
          open={dialog.open}
          title={ta('library.delete.title')}
          cancelLabel={ta('library.delete.keep')}
          confirmLabel={ta('library.delete.confirm')}
          busy={deletingDialog}
          onCancel={() => setDialog((d) => ({ ...d, open: false }))}
          onConfirm={() => dialog.media && void confirmDelete(dialog.media)}
        >
          <p class="dlg-file">{mediaName(dialog.media)}</p>
          <ul class="dlg-list">
            <li>{ta('library.delete.unused')}</li>
            <li>{ta('library.delete.undo')}</li>
            <li>{ta('library.delete.log')}</li>
          </ul>
        </ConfirmDialog>
      )}
    </div>
  );
}

/** Thông báo trong thẻ: 409 IN_USE (vàng, link nơi vừa gắn) hoặc lỗi xoá (đỏ, Thử lại). */
function CardMessage({
  notice,
  media,
  onRetry,
}: {
  notice: CardNotice;
  media: MediaListItem;
  onRetry: () => void;
}) {
  if (notice.kind === 'inUse') {
    const { message, links } = inUseNotice(notice.usages);
    return (
      <FormNotice tone="warn" title={ta('library.inUse.title')}>
        <p>{message}</p>
        <ul class="mf-inuse">
          {links.map((link) => (
            <li key={link.href + link.label}>
              <a class="link" href={link.href}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </FormNotice>
    );
  }
  const { error, retry } = notice;
  return (
    <FormNotice
      tone="error"
      icon={error.session ? 'i-lock' : undefined}
      title={error.title}
      actions={
        (error.session || retry) && (
          <>
            {error.session && <SessionLoginLink />}
            {retry && (
              <button
                type="button"
                class="btn btn-outline btn-sm"
                aria-label={ta('library.delete.retryLabel', { name: mediaName(media) })}
                onClick={onRetry}
              >
                {ta('library.delete.retry')}
              </button>
            )}
          </>
        )
      }
    >
      <p>
        {error.message}
        <RequestIdLine requestId={error.requestId} />
      </p>
    </FormNotice>
  );
}
