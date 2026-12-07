// Danh sách quản trị có chế độ đổi thứ tự (CMP-70, PG-11): island của trang danh sách, ghép
// ListToolbar, EntityList, vùng thông báo, khung hướng dẫn và SaveBar "Lưu thứ tự". Đổi thứ tự là
// một chế độ riêng, lưu một lần (`PUT /api/admin/sort-order/{collection}` gửi đủ mọi id, mục 6.7):
// không lưu sau từng lần bấm lên/xuống. Lỗi khi lưu giữ nguyên thứ tự đang xếp (thông báo đỏ + Lưu
// lại); 400 (danh sách đổi ở nơi khác) thì Lưu tắt, chỉ còn "Tải lại danh sách". Huỷ trả thứ tự cũ.
// Focus: thao tác người dùng (Đổi thứ tự, lên/xuống, Huỷ) dời thẳng; lưu xong (tự xảy ra) chỉ dời
// khi `mayRestoreFocus`.
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { EntityListItemView } from '../../shared/admin-views';
import EntityList, { ListToolbar, type MoveDir } from './EntityList';
import FormNotice, { RequestIdLine, SessionLoginLink } from './FormNotice';
import SaveBar from './SaveBar';
import { adminFetch, type ApiFailure } from './lib/api';
import { mayRestoreFocus } from './lib/focus';
import { reloadLatest, type SaveTone } from './lib/form-state';
import { moveItem } from './lib/reorder';
import { showSnackbar } from './lib/snackbar';

/** Danh sách có màn hình này; chuỗi riêng theo collection nằm ở `reorder.{collection}.*`. */
export type ReorderCollection = 'readers';

type Failure = 'changed' | 'network' | 'server' | 'session';
type Notice = { kind: 'saved' } | { kind: Failure; requestId: string | null };

function failureOf(result: ApiFailure): Failure {
  switch (result.kind) {
    case 'validation':
      return 'changed';
    case 'network':
      return 'network';
    case 'auth':
      return 'session';
    default:
      return 'server';
  }
}

const FAILED_STATUS = {
  changed: 'reorder.status.changed',
  network: 'form.status.network',
  server: 'form.status.server',
  session: 'form.status.session',
} as const;

/** "4 hồ sơ: 3 đang hiện, 1 đang ẩn." (PG-11 khối 3). */
function summaryText(collection: ReorderCollection, items: readonly EntityListItemView[]): string {
  const on = items.filter((item) => item.isActive).length;
  if (items.length === 1) return ta(`${collection}.summary.${on ? 'oneOn' : 'oneOff'}`);
  if (on === items.length) return ta(`${collection}.summary.allOn`, { n: items.length });
  return ta(`${collection}.summary.mixed`, { n: items.length, on, off: items.length - on });
}

const sameOrder = (a: readonly EntityListItemView[], b: readonly EntityListItemView[]) =>
  a.length === b.length && a.every((item, i) => item.id === b[i]?.id);

interface ReorderModeProps {
  collection: ReorderCollection;
  /** Theo thứ tự hiển thị hiện tại (render phía server). */
  items: EntityListItemView[];
  addHref: string;
  /** "Xem trên website" sau khi lưu thứ tự. */
  viewHref: string;
  /** Chỉ để test. */
  fetch?: typeof fetch;
}

export default function ReorderMode({
  collection,
  items,
  addHref,
  viewHref,
  fetch: fetchImpl,
}: ReorderModeProps) {
  const summaryId = useId();
  const [saved, setSaved] = useState<EntityListItemView[]>(items);
  const [order, setOrder] = useState<EntityListItemView[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [noticeSeq, setNoticeSeq] = useState(0);
  const [movedId, setMovedId] = useState<string | null>(null);
  const [live, setLive] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const moveButtons = useRef(new Map<string, HTMLButtonElement>());
  // Nút nhận focus sau lần render tới; `settle`: vì request trả về, chỉ dời khi `mayRestoreFocus`.
  const focusNext = useRef<{ key: string; settle: boolean } | null>(null);
  const unloadGuardOff = useRef(false);

  const reordering = order !== null;
  const changed = reordering && !sameOrder(order, saved);
  const locked = notice?.kind === 'changed';
  const latest = useRef({ changed });
  latest.current = { changed };

  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    if (next.settle && !mayRestoreFocus(root.current)) return;
    const target = next.key === 'start' ? startButton.current : moveButtons.current.get(next.key);
    target?.focus({ preventScroll: true });
  });

  // Chừa chỗ cho thanh lưu dính đáy khi đang đổi thứ tự.
  useEffect(() => {
    if (!reordering) return;
    document.body?.classList.add('has-savebar');
    return () => document.body?.classList.remove('has-savebar');
  }, [reordering]);

  // Rời trang khi thứ tự mới chưa lưu: trình duyệt hỏi lại.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (unloadGuardOff.current || !latest.current.changed) return;
      e.preventDefault();
      (e as unknown as { returnValue: string }).returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const show = (next: Notice | null) => {
    setNotice(next);
    setNoticeSeq((s) => s + 1);
  };

  const start = () => {
    show(null);
    setOrder(saved);
    setMovedId(null);
    setLive('');
    const first = saved[0];
    if (first) focusNext.current = { key: `${first.id}:1`, settle: false };
  };

  const cancel = () => {
    if (saving) return;
    if (changed) showSnackbar(ta('reorder.cancelled'));
    setOrder(null);
    setMovedId(null);
    show(null);
    focusNext.current = { key: 'start', settle: false };
  };

  const move = (index: number, dir: MoveDir) => {
    if (!order || saving) return;
    const item = order[index];
    if (!item) return;
    const next = moveItem(order, index, dir);
    const to = index + dir;
    // Nút vừa bấm bị tắt ở vị trí mới (hàng đầu, hàng cuối) thì focus sang nút còn lại của hàng.
    const atEdge = dir === -1 ? to === 0 : to === next.length - 1;
    focusNext.current = { key: `${item.id}:${atEdge ? -dir : dir}`, settle: false };
    setOrder(next);
    setMovedId(item.id);
    setLive(ta('reorder.moved', { name: item.name, pos: to + 1, n: next.length }));
    if (notice && notice.kind !== 'changed') show(null);
  };

  const save = async () => {
    if (!order || !changed || saving || locked) return;
    setSaving(true);
    show(null);
    const result = await adminFetch<{ ids: string[] }>(
      'PUT',
      `/api/admin/sort-order/${collection}`,
      { ids: order.map((item) => item.id) },
      fetchImpl && { fetch: fetchImpl },
    );
    setSaving(false);
    if (result.ok) {
      setSaved(order);
      setOrder(null);
      setMovedId(null);
      show({ kind: 'saved' });
      focusNext.current = { key: 'start', settle: true };
      return;
    }
    show({ kind: failureOf(result), requestId: result.requestId });
  };

  const reloadList = () =>
    reloadLatest({
      disableUnloadGuard: () => {
        unloadGuardOff.current = true;
      },
      reload: () => location.reload(),
    });

  const bar = ((): { tone: SaveTone; text: string } => {
    if (saving) return { tone: '', text: ta('reorder.status.saving') };
    if (notice && notice.kind !== 'saved') {
      return { tone: 'error', text: ta(FAILED_STATUS[notice.kind]) };
    }
    return changed
      ? { tone: 'dirty', text: ta('reorder.status.dirty') }
      : { tone: '', text: ta('reorder.status.idle') };
  })();

  const retry = (
    <button type="button" class="btn btn-outline btn-sm" onClick={() => void save()}>
      {ta('form.retry')}
    </button>
  );

  return (
    <div ref={root}>
      <p class="sr-only" role="status" aria-live="polite">
        {live}
      </p>
      <div class="notices" key={noticeSeq}>
        {notice?.kind === 'saved' && (
          <FormNotice
            tone="success"
            title={ta(`reorder.${collection}.saved`)}
            actions={
              <a class="link" href={viewHref} target="_blank" rel="noopener">
                {ta('form.viewSite')}
                <span class="sr-only"> {ta('admin.newTab')}</span>
              </a>
            }
          />
        )}
        {notice?.kind === 'changed' && (
          <FormNotice
            tone="warn"
            title={ta(`reorder.${collection}.changed.title`)}
            actions={
              <button type="button" class="btn btn-ink btn-sm" onClick={reloadList}>
                <svg class="icon" aria-hidden="true">
                  <use href="#i-refresh" />
                </svg>
                {ta('reorder.reloadList')}
              </button>
            }
          >
            <p>{ta(`reorder.${collection}.changed.body`)}</p>
          </FormNotice>
        )}
        {notice?.kind === 'network' && (
          <FormNotice tone="error" title={ta('reorder.network.title')} actions={retry}>
            <p>{ta('reorder.network.body')}</p>
          </FormNotice>
        )}
        {notice?.kind === 'server' && (
          <FormNotice tone="error" title={ta('reorder.server.title')} actions={retry}>
            <p>
              {ta('reorder.server.body')}
              <RequestIdLine requestId={notice.requestId} />
            </p>
          </FormNotice>
        )}
        {notice?.kind === 'session' && (
          <FormNotice
            tone="error"
            icon="i-lock"
            title={ta('form.session.title')}
            actions={<SessionLoginLink />}
          >
            <p>{ta('reorder.session.body')}</p>
          </FormNotice>
        )}
      </div>

      {!reordering && (
        <ListToolbar
          addHref={addHref}
          addLabel={ta(`${collection}.add`)}
          summary={summaryText(collection, saved)}
          summaryId={summaryId}
          canReorder={saved.length >= 2}
          onReorder={start}
          reorderRef={startButton}
        />
      )}

      {reordering && !locked && (
        <FormNotice
          tone="info"
          class="page-note"
          title={ta(`reorder.${collection}.guideTitle`)}
          actions={
            <button
              type="button"
              class="btn btn-outline btn-sm"
              aria-disabled={saving ? 'true' : undefined}
              onClick={cancel}
            >
              {ta('reorder.cancel')}
            </button>
          }
        >
          <p>{ta(`reorder.${collection}.guideBody`)}</p>
        </FormNotice>
      )}

      <EntityList
        label={ta(`${collection}.listLabel`)}
        items={order ?? saved}
        reorder={
          order
            ? {
                movedId,
                busy: saving,
                onMove: move,
                buttonRef: (id, dir) => (el) => {
                  if (el) moveButtons.current.set(`${id}:${dir}`, el);
                  else moveButtons.current.delete(`${id}:${dir}`);
                },
              }
            : undefined
        }
      />

      {reordering && (
        <SaveBar
          tone={bar.tone}
          text={bar.text}
          label={ta('reorder.save')}
          busy={saving}
          disabled={!changed || locked}
          onSave={() => void save()}
        />
      )}
    </div>
  );
}
