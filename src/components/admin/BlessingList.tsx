// Thông điệp vũ trụ quản trị (PG-20; CMP-77 BlessingList, CMP-78 BulkBlessingAdd, CMP-80, CMP-81).
// Island của `/admin/blessings`: số đếm đầu trang, lời nhắc Q-A21, ô Thêm thông điệp, Thêm nhiều
// thông điệp, danh sách (bộ lọc và "Xem thêm" là link `?filter=…&page=N` do trang đọc phía server).
//
// - Số đếm đầu trang và trên bộ lọc lấy từ `all_count`, `active_count` (như nhau ở mọi bộ lọc), cập
//   nhật tại chỗ sau mỗi lần thêm, bật/tắt, xoá.
// - Công tắc lưu ngay (`PUT` kèm `expected_updated_at`), pill "Đang lưu…", nút trong hàng
//   `aria-disabled`. Thông điệp đang bật duy nhất (VAL-17): công tắc và nút Xoá `aria-disabled` (vẫn
//   trong thứ tự Tab), chặn bấm, nối dòng giải thích có icon khoá bằng `aria-describedby`. API vẫn
//   chặn (409 LAST_ACTIVE_BLESSING, hai người thao tác cùng lúc): thông báo vàng trong hàng + Tải lại
//   danh sách, công tắc trả về.
// - Sửa ngay trong hàng (mỗi lúc một hàng, Esc để huỷ), 409 STALE_WRITE hiện ConflictNotice; xoá qua
//   ConfirmDialog. Lỗi khác báo trong hàng bằng ActionNotice; thành công: Snackbar hoặc thông báo xanh.
// Focus: sau thao tác người dùng bấm thì dời thẳng (Huỷ về nút Sửa, sang hàng kế sau khi xoá); lưu xong
// (request trả về) chỉ dời về nút Sửa khi `mayRestoreFocus`.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { BlessingAdminItem, BlessingAdminPage } from '../../shared/api-types';
import { vnDateDisplay } from '../../shared/dates';
import { formatInteger } from '../../shared/format';
import { BLESSING_FILTERS, type BlessingFilter } from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import { adminBlessingsHref, BLESSING_PUBLIC_HREF, blessingAnchor } from '../../shared/routes';
import AdminEmptyState from './AdminEmptyState';
import BulkBlessingAdd from './BulkBlessingAdd';
import ConfirmDialog from './ConfirmDialog';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import { ActionNotice, SaveNotice } from './EntityForm';
import { fieldIds, jumpToField } from './FieldParts';
import FormNotice, { ConflictNotice } from './FormNotice';
import LoadMore from './LoadMore';
import SegmentedFilter from './SegmentedFilter';
import TextField from './TextField';
import type { ApiFailure } from './lib/api';
import {
  BLESSINGS_API,
  blessingCreateBody,
  blessingFieldMeta,
  blessingFormSchema,
  blessingFormState,
  blessingToggleBody,
  blessingUpdateBody,
  filterTotal,
  inFilter,
  type BlessingFormState,
} from './lib/blessing-form';
import { deleteEntity, saveEntity } from './lib/entity-save';
import { mayRestoreFocus } from './lib/focus';
import { actionErrorOf, blocksUnload, saveBarView, type ActionError } from './lib/form-state';
import { showSnackbar } from './lib/snackbar';
import { useEntityForm } from './lib/use-entity-form';

const LIST_TITLE_ID = 'bl-list-title';
/** Path của ô sửa trong hàng: id `f-edit-text-vi` khác ô Thêm thông điệp (`f-text-vi`). */
const EDIT_PREFIX = 'edit';
const rowId = (id: number, part: 'switch' | 'edit' | 'del' | 'lock') => `bl-${id}-${part}`;

const focusById = (id: string) => () => {
  const el = document.getElementById(id);
  el?.scrollIntoView?.({ block: 'center' });
  el?.focus({ preventScroll: true });
};

/** Thông báo trong hàng (mỗi lúc một hàng có thông báo). */
type RowNotice =
  | { kind: 'saved' }
  | { kind: 'last'; action: 'off' | 'delete' }
  | { kind: 'stale' }
  | { kind: 'error'; error: Omit<ActionError, 'seq'> };

type RowNoticeState = RowNotice & { id: number; seq: number };

/** Việc đang chạy của một hàng: bật/tắt (giá trị muốn đổi sang) hoặc xoá. */
type Pending = { kind: 'toggle'; want: boolean } | { kind: 'delete' };

/** Lỗi của bật/tắt hoặc xoá → thông báo trong hàng. */
function rowFailure(result: ApiFailure, action: 'on' | 'off' | 'delete', id: number): RowNotice {
  if (result.error?.error.code === 'LAST_ACTIVE_BLESSING') {
    return { kind: 'last', action: action === 'delete' ? 'delete' : 'off' };
  }
  if (result.kind === 'stale') return { kind: 'stale' };
  const title =
    action === 'delete'
      ? ta('blessings.delete.failed', { id })
      : ta(action === 'on' ? 'blessings.toggleFailed.on' : 'blessings.toggleFailed.off', { id });
  return { kind: 'error', error: actionErrorOf(title, result) };
}

function without<T>(record: Record<number, T>, id: number): Record<number, T> {
  const next = { ...record };
  delete next[id];
  return next;
}

const reloadPage = () => location.reload();

/** Trạng thái đang hiện của công tắc: giá trị muốn đổi sang khi đang lưu, không thì bản đã lưu. */
const isOn = (item: BlessingAdminItem, pending: Pending | null | undefined): boolean =>
  pending?.kind === 'toggle' ? pending.want : item.is_active;

interface BlessingListProps {
  /** Trang cộng dồn `page_size = N × 30` (loadBlessingsPage). */
  initial: BlessingAdminPage;
  filter: BlessingFilter;
  /** Mục đầu tiên của lần "Xem thêm" kế tiếp; `null`: không có "Xem thêm". */
  nextId: number | null;
  /** Tài khoản Reader: lời nhắc Q-A21 (chỉ nhắc, không chặn). */
  agreementNote?: boolean;
}

export default function BlessingList({
  initial,
  filter,
  nextId,
  agreementNote = false,
}: BlessingListProps) {
  const listRoot = useRef<HTMLElement>(null);
  const [items, setItems] = useState(initial.items);
  const [counts, setCounts] = useState({ all: initial.all_count, active: initial.active_count });
  const [newIds, setNewIds] = useState<readonly number[]>([]);
  const [pending, setPending] = useState<Record<number, Pending>>({});
  const [notice, setNotice] = useState<RowNoticeState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editDirty = useRef(false);
  const [dialog, setDialog] = useState<{ item: BlessingAdminItem | null; open: boolean }>({
    item: null,
    open: false,
  });
  // Câu "Đã lưu…" của vùng status cố định (luôn gắn trong danh sách): hàng vừa lưu đóng ô sửa (gỡ cả
  // vùng status của ô), thông báo xanh trong hàng không được đọc. `seq` để cùng câu vẫn được đọc lại.
  const [status, setStatus] = useState<{ text: string; seq: number }>({ text: '', seq: 0 });
  const latest = useRef(items);
  latest.current = items;

  const pages = Math.max(1, Math.round(initial.page_size / LIMITS.blessingPage));
  const atCap = pages >= LIMITS.blessingMaxPages;

  const pendingFocus = useRef<(() => void) | null>(null);
  useEffect(() => {
    const run = pendingFocus.current;
    pendingFocus.current = null;
    run?.();
  });

  const showRowNotice = (id: number, next: RowNotice) =>
    setNotice((prev) => ({ ...next, id, seq: (prev?.seq ?? 0) + 1 }));
  const replaceItem = (next: BlessingAdminItem) =>
    setItems((list) => list.map((x) => (x.id === next.id ? next : x)));

  const onAdded = (item: BlessingAdminItem) => {
    setCounts((c) => ({ all: c.all + 1, active: c.active + (item.is_active ? 1 : 0) }));
    if (inFilter(item, filter)) setItems((list) => [item, ...list]);
    setNewIds((list) => [...list, item.id]);
  };

  const toggle = async (item: BlessingAdminItem, want: boolean) => {
    if (pending[item.id]) return;
    setNotice(null);
    setPending((p) => ({ ...p, [item.id]: { kind: 'toggle', want } }));
    const result = await saveEntity<BlessingAdminItem>(
      BLESSINGS_API,
      String(item.id),
      blessingToggleBody(item, want),
    );
    setPending((p) => without(p, item.id));
    if (result.ok) {
      replaceItem(result.data);
      const delta = Number(result.data.is_active) - Number(item.is_active);
      setCounts((c) => ({ ...c, active: c.active + delta }));
      showSnackbar(ta(want ? 'blessings.turnedOn' : 'blessings.turnedOff', { id: item.id }));
      return;
    }
    showRowNotice(item.id, rowFailure(result, want ? 'on' : 'off', item.id));
  };

  const openEdit = (item: BlessingAdminItem) => {
    if (editingId !== null && editingId !== item.id && editDirty.current) {
      showSnackbar(ta('blessings.finishFirst', { id: editingId }));
      focusById(fieldIds(`${EDIT_PREFIX}.text.vi`).id)();
      return;
    }
    editDirty.current = false;
    setNotice(null);
    setEditingId(item.id);
    pendingFocus.current = focusById(fieldIds(`${EDIT_PREFIX}.text.vi`).id);
  };

  const onSaved = (saved: BlessingAdminItem) => {
    replaceItem(saved);
    editDirty.current = false;
    setEditingId(null);
    showRowNotice(saved.id, { kind: 'saved' });
    setStatus((prev) => ({
      text: ta('blessings.savedStatus', { id: saved.id }),
      seq: prev.seq + 1,
    }));
    // Request vừa trả về: người dùng đã sang chỗ khác trên trang thì để yên focus.
    const toEdit = focusById(rowId(saved.id, 'edit'));
    pendingFocus.current = () => {
      if (mayRestoreFocus(listRoot.current)) toEdit();
    };
  };

  const onCancel = (item: BlessingAdminItem, wasDirty: boolean) => {
    editDirty.current = false;
    setEditingId(null);
    if (wasDirty) showSnackbar(ta('blessings.cancelled'));
    pendingFocus.current = focusById(rowId(item.id, 'edit'));
  };

  const askDelete = (item: BlessingAdminItem) => {
    setNotice(null);
    setDialog({ item, open: true });
  };

  const confirmDelete = async (item: BlessingAdminItem) => {
    if (pending[item.id]) return;
    setPending((p) => ({ ...p, [item.id]: { kind: 'delete' } }));
    const result = await deleteEntity(BLESSINGS_API, String(item.id));
    setPending((p) => without(p, item.id));
    setDialog({ item, open: false });
    if (!result.ok) {
      showRowNotice(item.id, rowFailure(result, 'delete', item.id));
      return;
    }
    const before = latest.current;
    const index = before.findIndex((x) => x.id === item.id);
    const rest = before.filter((x) => x.id !== item.id);
    setItems(rest);
    setCounts((c) => ({ all: c.all - 1, active: c.active - (item.is_active ? 1 : 0) }));
    showSnackbar(ta('blessings.deleted', { id: item.id }));
    const next = rest[Math.min(index, rest.length - 1)];
    // Hàng kế đang mở ô sửa (không có nút Sửa): về ô chữ của nó.
    const target =
      next === undefined
        ? LIST_TITLE_ID
        : next.id === editingId
          ? fieldIds(`${EDIT_PREFIX}.text.vi`).id
          : rowId(next.id, 'edit');
    pendingFocus.current = focusById(target);
  };

  const total = filterTotal(filter, counts.all, counts.active);
  const shown = items.filter((item) => inFilter(item, filter)).length;
  const moreCount = ta('blessings.moreCount', {
    shown: formatInteger(shown),
    total: formatInteger(total),
  });
  // Khoá VAL-17 theo số đang bật sau khi các việc đang chạy xong: hai lần gạt nhanh liên tiếp không
  // được tắt cả hai thông điệp cuối (rồi gặp 409 với câu "vừa bị tắt ở nơi khác"). Việc có thể lỗi thì
  // tính theo hướng an toàn: tắt, xoá đang chờ trừ ngay; bật đang chờ chưa cộng tới khi máy chủ xác nhận.
  const projectedActive = items.reduce((n, item) => {
    const p = pending[item.id];
    if (p?.kind === 'toggle') return n - Number(item.is_active && !p.want);
    if (p?.kind === 'delete') return n - Number(item.is_active);
    return n;
  }, counts.active);
  const deleting = dialog.item ? pending[dialog.item.id]?.kind === 'delete' : false;

  return (
    <div class="bl-page">
      <p class="meta bl-summary">
        {counts.all > 0
          ? ta('blessings.summary', {
              all: formatInteger(counts.all),
              active: formatInteger(counts.active),
            })
          : ta('blessings.summaryEmpty')}
      </p>
      {agreementNote && (
        <FormNotice tone="info" class="page-note">
          <p>{ta('blessings.agreementNote')}</p>
        </FormNotice>
      )}
      <section class="panel" aria-labelledby="bl-add-title">
        <div class="panel-head">
          <h2 class="panel-title" id="bl-add-title">
            {ta('blessings.add.title')}
          </h2>
          <p class="panel-desc">{ta('blessings.add.desc')}</p>
        </div>
        <AddForm filter={filter} onAdded={onAdded} />
        <BulkBlessingAdd onAdded={onAdded} notInFilter={filter === 'inactive'} />
      </section>
      <section class="list-sec" ref={listRoot} aria-labelledby={LIST_TITLE_ID}>
        <div class="list-head">
          <h2 class="list-title" id={LIST_TITLE_ID} tabIndex={-1}>
            {ta('blessings.list.title')}
          </h2>
          {counts.all > 0 && (
            <SegmentedFilter
              label={ta('blessings.filter.label')}
              value={filter}
              options={BLESSING_FILTERS.map((f) => ({
                value: f,
                label: ta(`blessings.filter.${f}`),
                count: filterTotal(f, counts.all, counts.active),
                href: adminBlessingsHref(f),
              }))}
            />
          )}
        </div>
        {counts.all > 0 && <p class="hint list-order">{ta('blessings.list.order')}</p>}
        <p class="sr-only bl-status" role="status">
          {status.text && <span key={status.seq}>{status.text}</span>}
        </p>
        {items.length > 0 ? (
          <ul class="bl-list" aria-labelledby={LIST_TITLE_ID}>
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                locked={
                  pending[item.id]?.kind !== 'delete' &&
                  isOn(item, pending[item.id]) &&
                  projectedActive <= 1
                }
                pending={pending[item.id] ?? null}
                notice={notice?.id === item.id ? notice : null}
                isNew={newIds.includes(item.id)}
                editing={editingId === item.id}
                onToggle={(want) => void toggle(item, want)}
                onEdit={() => openEdit(item)}
                onDelete={() => askDelete(item)}
              >
                {editingId === item.id && (
                  <RowEdit
                    item={item}
                    dirty={editDirty}
                    onSaved={onSaved}
                    onCancel={(wasDirty) => onCancel(item, wasDirty)}
                  />
                )}
              </Row>
            ))}
          </ul>
        ) : total > 0 ? null : filter === 'all' || counts.all === 0 ? (
          <AdminEmptyState
            variant="blank"
            icon="i-quote"
            title={ta('blessings.empty.title')}
            text={ta('blessings.empty.text')}
          />
        ) : (
          <AdminEmptyState
            variant="filtered"
            title={ta(`blessings.empty.${filter}.title`)}
            text={ta(`blessings.empty.${filter}.text`)}
            showAllHref={adminBlessingsHref('all')}
          />
        )}
        {nextId !== null ? (
          <LoadMore
            shown={shown}
            total={total}
            href={adminBlessingsHref(filter, pages + 1, nextId)}
            label={ta('blessings.more')}
            countText={moreCount}
          />
        ) : (
          // Không còn link (tới trần số trang, hoặc các dòng đã tải vừa bị xoá hết): vẫn nói đang hiện
          // bao nhiêu; ở trần thì nói vì sao không xem thêm được.
          shown < total && (
            <div class="more-row">
              <p class="meta">{moreCount}</p>
              {atCap && (
                <p class="hint bl-cap">
                  {/* Đang ở bộ lọc Đang bật/Đang tắt thì không bảo dùng chính bộ lọc đó. */}
                  {ta(filter === 'all' ? 'blessings.capHint' : 'blessings.capHintFiltered', {
                    max: formatInteger(LIMITS.blessingMaxPages * LIMITS.blessingPage),
                  })}
                </p>
              )}
            </div>
          )
        )}
      </section>
      {dialog.item && (
        <ConfirmDialog
          open={dialog.open}
          title={ta('blessings.delete.title', { id: dialog.item.id })}
          cancelLabel={ta('blessings.delete.keep')}
          confirmLabel={ta('blessings.delete.confirm')}
          busy={deleting}
          onCancel={() => setDialog((d) => ({ ...d, open: false }))}
          onConfirm={() => dialog.item && void confirmDelete(dialog.item)}
        >
          {/* Khung cuộn khi thông điệp dài: nhận focus để cuộn được bằng bàn phím. */}
          <blockquote
            class="dlg-quote"
            tabIndex={0}
            role="region"
            aria-label={ta('blessings.delete.quoteLabel')}
          >
            {dialog.item.text.vi}
          </blockquote>
          <ul class="dlg-list">
            <li>{ta('blessings.delete.what')}</li>
            <li>{ta('blessings.delete.undo')}</li>
          </ul>
          <p class="hint">{ta('blessings.delete.hint')}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

// ---------- Ô Thêm thông điệp ----------

function AddForm({
  filter,
  onAdded,
}: {
  filter: BlessingFilter;
  onAdded: (item: BlessingAdminItem) => void;
}) {
  const form = useEntityForm<BlessingFormState>({
    initial: blessingFormState(null),
    schema: blessingFormSchema,
    save: async (value) => {
      const result = await saveEntity<BlessingAdminItem>(
        BLESSINGS_API,
        null,
        blessingCreateBody(value),
      );
      if (!result.ok) return result;
      onAdded(result.data);
      return { ok: true, data: blessingFormState(null) };
    },
  });
  const { state } = form;
  const { value, errors, seq } = state;
  const saving = state.status === 'saving';
  const bar = saveBarView(state);

  // Một lỗi (trống, quá dài): không có tóm tắt, đưa con trỏ tới ô đó. Hai lỗi (cả bản tiếng Anh):
  // tóm tắt đầu form nhận focus, mỗi lỗi là link tới ô.
  useEffect(() => {
    const [only] = errors;
    if (state.status === 'invalid' && errors.length === 1 && only) {
      jumpToField(only.path, new Event('focus'));
    }
  }, [seq]);

  // Thông điệp mới luôn bật: đang xem bộ lọc Đang tắt thì nói vì sao không thấy nó trong danh sách.
  const savedBody =
    filter === 'inactive'
      ? `${ta('blessings.add.savedBody')} ${ta('blessings.add.notInFilter')}`
      : ta('blessings.add.savedBody');

  return (
    <form
      class="stack"
      noValidate
      aria-busy={saving ? 'true' : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
    >
      <div class="notices">
        <SaveNotice
          key={seq}
          form={form}
          fields={blessingFieldMeta()}
          viewHref={BLESSING_PUBLIC_HREF}
          savedNotice={{ title: ta('form.saved.title'), body: savedBody }}
          summaryFrom={2}
        />
      </div>
      <fieldset class="stack-sm" disabled={saving}>
        <legend class="sr-only">{ta('blessings.add.title')}</legend>
        <TextField
          path="text.vi"
          label={ta('blessings.field.text')}
          value={value.text.vi}
          rows={3}
          maxLength={LIMITS.blessing}
          hint={ta('blessings.field.textHint')}
          error={form.fieldError('text.vi')}
          onInput={(text) => form.set('text.vi', text)}
        />
        <EnglishFieldDisclosure error={form.fieldError('text.en')} errorSeq={seq}>
          <TextField
            path="text.en"
            label={ta('blessings.field.textEn')}
            value={value.text.en}
            lang="en"
            rows={3}
            maxLength={LIMITS.blessing}
            hint={ta('blessings.field.enHint')}
            error={form.fieldError('text.en')}
            onInput={(text) => form.set('text.en', text)}
          />
        </EnglishFieldDisclosure>
      </fieldset>
      <div class="add-actions">
        <button
          type="submit"
          class="btn btn-gold"
          disabled={!state.canSave && !saving}
          aria-disabled={saving ? 'true' : undefined}
          aria-busy={saving ? 'true' : undefined}
        >
          {saving ? ta('form.saving') : ta('blessings.add.submit')}
        </button>
        {/* Vùng status gắn sẵn khi trống; chưa sửa gì thì không ghi "Chưa có thay đổi". */}
        <p class="save-status" data-tone={bar.tone} role="status">
          {state.status === 'idle' ? '' : bar.text}
        </p>
      </div>
    </form>
  );
}

// ---------- Một hàng ----------

interface RowProps {
  item: BlessingAdminItem;
  /** Thông điệp đang bật duy nhất (VAL-17): công tắc và nút Xoá khoá. */
  locked: boolean;
  pending: Pending | null;
  notice: RowNoticeState | null;
  isNew: boolean;
  editing: boolean;
  onToggle: (want: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Ô sửa (khi `editing`). */
  children?: ComponentChildren;
}

function pillText(pending: Pending | null, on: boolean): string {
  if (pending?.kind === 'toggle') return ta('blessings.saving');
  if (pending?.kind === 'delete') return ta('blessings.deleting');
  return ta(on ? 'blessings.on' : 'blessings.off');
}

function Row({
  item,
  locked,
  pending,
  notice,
  isNew,
  editing,
  onToggle,
  onEdit,
  onDelete,
  children,
}: RowProps) {
  const { id } = item;
  const busy = pending !== null;
  const on = isOn(item, pending);
  const lockId = rowId(id, 'lock');
  const blocked = locked || busy;
  const guard = (run: () => void) => (e: Event) => {
    if (busy) {
      e.preventDefault();
      return;
    }
    run();
  };
  const cls = ['bl-item', isNew && 'is-new', editing && 'is-editing', busy && 'is-busy']
    .filter(Boolean)
    .join(' ');

  return (
    <li
      id={blessingAnchor(id)}
      class={cls}
      data-active={String(on)}
      aria-busy={busy ? 'true' : undefined}
      // Đích của link "Xem thêm" (`#b-<id>`) nhận focus; -1 không thêm hàng vào thứ tự Tab.
      tabIndex={-1}
    >
      <div class="bl-head">
        <p class="bl-no">{ta('blessings.no', { id })}</p>
        <label class="bl-switch">
          <span class="state-pill" data-on={String(on)} aria-hidden="true">
            {pillText(pending, on)}
          </span>
          <input
            class="switch"
            type="checkbox"
            role="switch"
            id={rowId(id, 'switch')}
            checked={on}
            aria-label={ta('blessings.switchLabel', { id })}
            aria-disabled={blocked ? 'true' : undefined}
            aria-describedby={locked ? lockId : undefined}
            onClick={(e) => {
              // Khoá hoặc đang lưu: không đổi ô (preventDefault trên click hoàn lại trạng thái).
              if (blocked) e.preventDefault();
            }}
            onChange={(e) => {
              const input = e.currentTarget as HTMLInputElement;
              const want = input.checked;
              // Trạng thái hiện do danh sách giữ (pill "Đang lưu…", trả về khi lỗi).
              input.checked = on;
              if (!blocked) onToggle(want);
            }}
          />
        </label>
      </div>
      {editing ? (
        children
      ) : (
        <>
          <p class="bl-text">{item.text.vi}</p>
          {item.text.en && (
            <div class="bl-tags">
              <span class="tag">{ta('blessings.hasEn')}</span>
            </div>
          )}
        </>
      )}
      {locked && (
        <p class="hint bl-lock" id={lockId}>
          <svg class="icon" aria-hidden="true">
            <use href="#i-lock" />
          </svg>
          <span>{ta('blessings.lock')}</span>
        </p>
      )}
      <div class="bl-msg">{notice && <RowMessage key={notice.seq} notice={notice} />}</div>
      {!editing && (
        <div class="bl-foot">
          <p class="meta bl-date">
            {ta('blessings.updated', { date: vnDateDisplay(new Date(item.updated_at)) })}
          </p>
          <div class="bl-actions">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              id={rowId(id, 'edit')}
              aria-label={ta('blessings.editLabel', { id })}
              aria-disabled={busy ? 'true' : undefined}
              onClick={guard(onEdit)}
            >
              <svg class="icon" aria-hidden="true">
                <use href="#i-pencil" />
              </svg>
              {ta('blessings.edit')}
            </button>
            <button
              type="button"
              class="icon-btn icon-btn--danger"
              id={rowId(id, 'del')}
              aria-label={ta('blessings.deleteLabel', { id })}
              aria-disabled={blocked ? 'true' : undefined}
              aria-describedby={locked ? lockId : undefined}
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
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function RowMessage({ notice }: { notice: RowNoticeState }) {
  switch (notice.kind) {
    case 'saved':
      return (
        <FormNotice
          tone="success"
          title={ta('form.saved.title')}
          actions={
            <a class="link" href={BLESSING_PUBLIC_HREF} target="_blank" rel="noopener">
              {ta('form.viewSite')}
              <span class="sr-only"> {ta('admin.newTab')}</span>
            </a>
          }
        />
      );
    case 'last':
      return (
        <FormNotice
          tone="warn"
          title={ta(`blessings.last.title.${notice.action}`)}
          actions={
            <button type="button" class="btn btn-ink btn-sm" onClick={reloadPage}>
              <svg class="icon" aria-hidden="true">
                <use href="#i-refresh" />
              </svg>
              {ta('reorder.reloadList')}
            </button>
          }
        >
          <p>{ta('blessings.last.body')}</p>
          <p>{ta(`blessings.last.steps.${notice.action}`)}</p>
        </FormNotice>
      );
    case 'stale':
      // Công tắc không có chữ để sao chép: tải lại để thấy trạng thái mới nhất rồi bật/tắt lại.
      return (
        <ConflictNotice items={[]} steps={ta('blessings.toggleStale')} onReload={reloadPage} />
      );
    case 'error':
      return <ActionNotice error={{ ...notice.error, seq: notice.seq }} />;
  }
}

// ---------- Sửa ngay trong hàng ----------

interface RowEditProps {
  item: BlessingAdminItem;
  dirty: { current: boolean };
  onSaved: (item: BlessingAdminItem) => void;
  onCancel: (wasDirty: boolean) => void;
}

function RowEdit({ item, dirty, onSaved, onCancel }: RowEditProps) {
  // Bản mới nhất trong danh sách (vd. vừa bật/tắt trong lúc sửa): `PUT` gửi `updated_at` của bản đó.
  const latest = useRef(item);
  latest.current = item;
  const form = useEntityForm<BlessingFormState>({
    initial: blessingFormState(item),
    schema: blessingFormSchema,
    save: async (value) => {
      const result = await saveEntity<BlessingAdminItem>(
        BLESSINGS_API,
        String(item.id),
        blessingUpdateBody(value, latest.current),
      );
      if (!result.ok) return result;
      onSaved(result.data);
      return { ok: true, data: blessingFormState(result.data) };
    },
  });
  const { state } = form;
  const { value, baseline, errors, seq } = state;
  const saving = state.status === 'saving';
  const bar = saveBarView(state);
  dirty.current = blocksUnload(state);
  useEffect(
    () => () => {
      dirty.current = false;
    },
    [dirty],
  );

  useEffect(() => {
    const [firstError] = errors;
    if (state.status === 'invalid' && firstError) {
      jumpToField(`${EDIT_PREFIX}.${firstError.path}`, new Event('focus'));
    }
  }, [seq]);

  const cancel = () => {
    if (!saving) onCancel(blocksUnload(state));
  };

  return (
    <form
      class="bl-edit"
      noValidate
      aria-busy={saving ? 'true' : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cancel();
        }
      }}
    >
      <div class="notices">
        {/* Lỗi hiện ngay dưới ô (tối đa hai ô), không có tóm tắt đầu form. */}
        <SaveNotice key={seq} form={form} fields={blessingFieldMeta()} summaryFrom={3} />
      </div>
      <fieldset class="stack-sm" disabled={saving}>
        <legend class="sr-only">{ta('blessings.editTitle', { id: item.id })}</legend>
        <TextField
          path={`${EDIT_PREFIX}.text.vi`}
          label={ta('blessings.field.textOf', { id: item.id })}
          value={value.text.vi}
          rows={4}
          maxLength={LIMITS.blessing}
          hint={ta('blessings.field.editHint')}
          error={form.fieldError('text.vi')}
          onInput={(text) => form.set('text.vi', text)}
        />
        <EnglishFieldDisclosure
          open={baseline.text.en !== ''}
          error={form.fieldError('text.en')}
          errorSeq={seq}
        >
          <TextField
            path={`${EDIT_PREFIX}.text.en`}
            label={ta('blessings.field.textEnOf', { id: item.id })}
            value={value.text.en}
            lang="en"
            rows={3}
            maxLength={LIMITS.blessing}
            hint={ta('blessings.field.enHint')}
            error={form.fieldError('text.en')}
            onInput={(text) => form.set('text.en', text)}
          />
        </EnglishFieldDisclosure>
      </fieldset>
      <div class="bl-edit-actions">
        <button
          type="submit"
          class="btn btn-gold btn-sm"
          disabled={!state.canSave && !saving}
          aria-disabled={saving ? 'true' : undefined}
          aria-busy={saving ? 'true' : undefined}
        >
          {saving ? ta('form.saving') : ta('form.save')}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          aria-disabled={saving ? 'true' : undefined}
          onClick={cancel}
        >
          {ta('blessings.cancel')}
        </button>
        <p class="save-status" data-tone={bar.tone} role="status">
          {bar.text}
        </p>
      </div>
    </form>
  );
}
