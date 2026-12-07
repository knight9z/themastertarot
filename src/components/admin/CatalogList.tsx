// Danh sách ngắn sửa tại chỗ (CMP-72; PG-15, PG-16). Island của trang Danh mục (default export: ba
// tab dòng chảy, công cụ, nhóm dịch vụ; SegmentedFilter dạng link `#dong-chay`, `#cong-cu`,
// `#nhom-dich-vu`) và phần dùng chung `CatalogPanel` (trang Chủ đề dùng qua TopicList).
//
// - Mỗi dòng có Sửa (form ngay trong dòng, lưu riêng từng dòng bằng POST/PUT, không có thanh lưu
//   dính đáy), lên/xuống (lưu ngay bằng `PUT sort-order`, lỗi thì trả thứ tự cũ và báo đầu danh
//   sách), xoá. Mỗi lúc chỉ một dòng mở trên cả trang; mở dòng khác khi đang có thay đổi thì không
//   đóng, đưa con trỏ về dòng đang sửa và báo Snackbar.
// - Xoá mục đang dùng (`usages` từ listCatalogForAdmin) mở ngay hộp "Chưa xoá được", không gọi
//   DELETE; DELETE vẫn gặp 409 IN_USE (vừa được dùng ở nơi khác) thì mở hộp với câu "vừa được dùng"
//   và danh sách `usages` của lỗi (D-17).
// - Chủ đề: tên tình cảm (vi hoặc en) hiện RuleMessage khi gõ (trễ 250 ms) hoặc khi API báo
//   `romance_topic`, chặn Lưu (VAL-15, BR-01).
// Focus: sau thao tác người dùng bấm thì dời thẳng (về nút Sửa sau khi lưu hoặc huỷ, giữ trên nút
// lên/xuống vừa bấm, sang dòng kế sau khi xoá).
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { ta, te } from '../../i18n/t';
import type { CatalogAdminView, FieldError, TopicRecord } from '../../shared/api-types';
import { vnTimeDisplay } from '../../shared/dates';
import { TOOL_TYPES } from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import { adminGuideHref } from '../../shared/routes';
import AdminEmptyState from './AdminEmptyState';
import ConfirmDialog from './ConfirmDialog';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import { SaveNotice } from './EntityForm';
import { fieldIds, jumpToField } from './FieldParts';
import FormNotice, { RequestIdLine, SessionLoginLink } from './FormNotice';
import InUseDialog from './InUseDialog';
import PhotoRows from './PhotoRows';
import RuleMessage from './RuleMessage';
import SegmentedFilter from './SegmentedFilter';
import SelectField from './SelectField';
import TextField from './TextField';
import { adminFetch, type ApiFailure } from './lib/api';
import {
  catalogApi,
  catalogFieldMeta,
  catalogFormSchema,
  catalogFormState,
  catalogItem,
  catalogRequestBody,
  catalogSlug,
  catalogViewHref,
  subLine,
  toolPhotosHint,
  usageLine,
  withNameForId,
  type CatalogFormState,
  type CatalogItem,
  type CatalogKind,
  type CatalogRecord,
} from './lib/catalog-form';
import { CATALOG_TABS, catalogTabHref, tabFromHash, type CatalogTab } from './lib/catalog-tabs';
import { deleteEntity, saveEntity } from './lib/entity-save';
import { blocksUnload, fieldId, saveBarView } from './lib/form-state';
import { moveItem } from './lib/reorder';
import { showSnackbar } from './lib/snackbar';
import { createRuleCheck, isRuleError, NO_RULE, ruleShown, type RuleFlags } from './lib/topic-rule';
import { useEntityForm } from './lib/use-entity-form';

// ---------- Mỗi lúc một dòng mở trên cả trang ----------

/** Dòng đang mở: `id = null` là mục mới (dòng thêm ở cuối danh sách). */
type Editing = { kind: CatalogKind; id: string | null };
type Saved = { kind: CatalogKind; id: string; at: number; isNew: boolean };

export type CatalogEditing = {
  editing: Editing | null;
  saved: Saved | null;
  /** Dòng đang mở có thay đổi chưa lưu (form của dòng ghi vào đây). */
  dirty: { current: boolean };
  /** Mở một dòng; dòng đang mở có thay đổi thì giữ nguyên, đưa con trỏ về đó và báo Snackbar. */
  open: (next: Editing, name: string) => void;
  close: () => void;
  markSaved: (saved: Saved) => void;
  clearSaved: () => void;
  /** Dời focus sau lần render tới (đích có thể chưa hiện, vd. tab khác). */
  focusLater: (run: () => void) => void;
  /** Chạy việc dời focus đang chờ; gọi trong useEffect của mỗi khối. */
  flushFocus: () => void;
};

const focusById = (id: string) => () => {
  const el = document.getElementById(id);
  el?.scrollIntoView?.({ block: 'center' });
  el?.focus({ preventScroll: true });
};

/** `reveal`: hiện khối chứa dòng đang sửa (đổi tab) trước khi đưa con trỏ về đó. */
function useCatalogEditing(reveal?: (kind: CatalogKind) => void): CatalogEditing {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const dirty = useRef(false);
  const editingName = useRef('');
  const pendingFocus = useRef<(() => void) | null>(null);
  const current = useRef(editing);
  current.current = editing;

  const flushFocus = () => {
    const run = pendingFocus.current;
    pendingFocus.current = null;
    run?.();
  };
  useEffect(flushFocus);

  return {
    editing,
    saved,
    dirty,
    open: (next, name) => {
      const now = current.current;
      if (now && dirty.current) {
        reveal?.(now.kind);
        pendingFocus.current = focusById(fieldId('name.vi'));
        showSnackbar(ta('catalog.finishFirst', { name: editingName.current }));
        // Khối của dòng đang sửa có thể không render lại (cùng tab): vẫn dời focus ngay.
        setEditing({ ...now });
        return;
      }
      editingName.current = name;
      dirty.current = false;
      setSaved(null);
      setEditing(next);
      pendingFocus.current = focusById(fieldId('name.vi'));
    },
    close: () => {
      dirty.current = false;
      setEditing(null);
    },
    markSaved: setSaved,
    clearSaved: () => setSaved(null),
    focusLater: (run) => {
      pendingFocus.current = run;
    },
    flushFocus,
  };
}

// ---------- Một khối danh sách ----------

const rowButtonId = (kind: CatalogKind, id: string, act: 'edit' | 'up' | 'down' | 'del') =>
  `cl-${kind}-${id}-${act}`;
const addButtonId = (kind: CatalogKind) => `cl-${kind}-add`;

type ListNotice = {
  title: string;
  text: string;
  requestId: string | null;
  session: boolean;
  reload: boolean;
};

/** Câu lỗi của lên/xuống hoặc xoá (mất mạng, máy chủ, hết phiên có câu riêng). */
function failureText(
  result: ApiFailure,
  texts: { network: string; server: string; session: string },
) {
  switch (result.kind) {
    case 'network':
      return texts.network;
    case 'auth':
      return texts.session;
    case 'server':
      return texts.server;
    default:
      return result.error ? te(result.error.error.code) : texts.server;
  }
}

/**
 * Hộp xoá của khối: `mode = null` là đóng. `item` giữ lại sau khi đóng để hộp đóng đúng cách (focus về
 * nút đã mở hộp) và để chuyển thẳng từ hộp xác nhận sang hộp "Chưa xoá được" (409 IN_USE).
 */
type DeleteDialog = {
  mode: 'confirm' | 'inuse' | null;
  item: CatalogItem | null;
  race: boolean;
  busy: boolean;
};

const NO_DIALOG: DeleteDialog = { mode: null, item: null, race: false, busy: false };

interface CatalogPanelProps {
  kind: CatalogKind;
  initial: CatalogItem[];
  edit: CatalogEditing;
  /** Id của `section` (tab `s-dong-chay`…, chủ đề `topics`). */
  sectionId: string;
  hidden?: boolean;
  /** Lời nhắc Q-A21 trong khối (nhóm dịch vụ, tài khoản Reader). */
  agreementNote?: boolean;
}

export function CatalogPanel({
  kind,
  initial,
  edit,
  sectionId,
  hidden = false,
  agreementNote = false,
}: CatalogPanelProps) {
  const headingId = useId();
  const [items, setItems] = useState<CatalogItem[]>(initial);
  const [notice, setNotice] = useState<(ListNotice & { seq: number }) | null>(null);
  const [moving, setMoving] = useState(false);
  const [dialog, setDialog] = useState<DeleteDialog>(NO_DIALOG);
  const closeDialog = () => setDialog((d) => ({ ...d, mode: null, busy: false }));
  const what = ta(`catalog.${kind}.what`);
  const editingHere = edit.editing?.kind === kind ? edit.editing : null;
  const adding = editingHere !== null && editingHere.id === null;

  useEffect(() => edit.flushFocus());

  const showNotice = (next: ListNotice | null) =>
    setNotice(next && { ...next, seq: (notice?.seq ?? 0) + 1 });

  const openEdit = (item: CatalogItem | null) => {
    showNotice(null);
    edit.open({ kind, id: item?.id ?? null }, item?.name.vi ?? ta('catalog.newItem'));
  };

  const onSaved = (item: CatalogItem, isNew: boolean) => {
    setItems((list) => (isNew ? [...list, item] : list.map((x) => (x.id === item.id ? item : x))));
    edit.close();
    edit.markSaved({ kind, id: item.id, at: Date.now(), isNew });
    edit.focusLater(focusById(rowButtonId(kind, item.id, 'edit')));
  };

  const onCancel = (item: CatalogItem | null, wasDirty: boolean) => {
    edit.close();
    if (wasDirty) showSnackbar(ta('catalog.cancelled'));
    edit.focusLater(focusById(item ? rowButtonId(kind, item.id, 'edit') : addButtonId(kind)));
  };

  const move = async (index: number, dir: -1 | 1) => {
    const item = items[index];
    if (moving || !item) return;
    const before = items;
    const next = moveItem(items, index, dir);
    const to = index + dir;
    // Nút vừa bấm bị tắt ở vị trí mới (đầu, cuối) thì focus sang nút còn lại của dòng.
    const atEdge = dir === -1 ? to === 0 : to === next.length - 1;
    const act = (dir === -1) !== atEdge ? 'up' : 'down';
    edit.clearSaved();
    showNotice(null);
    setItems(next);
    setMoving(true);
    edit.focusLater(focusById(rowButtonId(kind, item.id, act)));
    const result = await adminFetch<{ ids: string[] }>('PUT', `/api/admin/sort-order/${kind}`, {
      ids: next.map((x) => x.id),
    });
    setMoving(false);
    if (result.ok) {
      showSnackbar(ta('catalog.moved'));
      return;
    }
    setItems(before);
    // 400: danh sách đã đổi ở nơi khác (thiếu hoặc thừa id), chỉ tải lại mới xếp được.
    const changed = result.kind === 'validation';
    showNotice({
      title: ta('catalog.reorder.failed'),
      text: changed
        ? ta('catalog.reorder.changed')
        : failureText(result, {
            network: ta('catalog.reorder.network'),
            server: ta('catalog.reorder.server'),
            session: ta('catalog.reorder.session'),
          }),
      requestId: result.kind === 'server' ? result.requestId : null,
      session: result.kind === 'auth',
      reload: changed,
    });
  };

  const askDelete = (item: CatalogItem) => {
    edit.clearSaved();
    showNotice(null);
    // Đang dùng: mở ngay "Chưa xoá được", không gọi DELETE (D-17).
    setDialog({
      mode: item.usages.length > 0 ? 'inuse' : 'confirm',
      item,
      race: false,
      busy: false,
    });
  };

  const confirmDelete = async (item: CatalogItem) => {
    setDialog({ mode: 'confirm', item, race: false, busy: true });
    const result = await deleteEntity(catalogApi(kind), item.id);
    if (result.ok) {
      const index = items.findIndex((x) => x.id === item.id);
      const rest = items.filter((x) => x.id !== item.id);
      setItems(rest);
      closeDialog();
      showSnackbar(ta('catalog.deleted', { what, name: item.name.vi }));
      const next = rest[Math.min(index, rest.length - 1)];
      edit.focusLater(focusById(next ? rowButtonId(kind, next.id, 'edit') : addButtonId(kind)));
      return;
    }
    const body = result.error?.error;
    if (result.kind === 'conflict' && body?.code === 'IN_USE') {
      // Vừa được gắn ở nơi khác giữa lúc mở hộp và lúc xác nhận (D-17).
      const used = { ...item, usages: body.usages ?? [] };
      setItems((list) => list.map((x) => (x.id === item.id ? used : x)));
      setDialog({ mode: 'inuse', item: used, race: true, busy: false });
      return;
    }
    closeDialog();
    showNotice({
      title: ta('catalog.delete.failed', { name: item.name.vi }),
      text: failureText(result, {
        network: ta('form.action.network'),
        server: ta('form.action.server'),
        session: ta('form.action.session'),
      }),
      requestId: result.kind === 'server' ? result.requestId : null,
      session: result.kind === 'auth',
      reload: false,
    });
  };

  const takenIds = items.map((x) => x.id);

  return (
    <section class="panel cat-sec" id={sectionId} aria-labelledby={headingId} hidden={hidden}>
      <div class="panel-head">
        <h2 class="panel-title" id={headingId}>
          {ta(`catalog.${kind}.title`)}
        </h2>
        <p class="panel-desc">{ta(`catalog.${kind}.desc`)}</p>
      </div>
      {agreementNote && (
        <FormNotice tone="info">
          <p>{ta('catalog.categories.agreementNote')}</p>
        </FormNotice>
      )}
      <div class="notices cl-notices">
        {notice && (
          <FormNotice
            key={notice.seq}
            tone="error"
            title={notice.title}
            actions={
              notice.session ? (
                <SessionLoginLink />
              ) : (
                notice.reload && (
                  <button
                    type="button"
                    class="btn btn-ink btn-sm"
                    onClick={() => location.reload()}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-refresh" />
                    </svg>
                    {ta('reorder.reloadList')}
                  </button>
                )
              )
            }
          >
            <p>
              {notice.text}
              <RequestIdLine requestId={notice.requestId} />
            </p>
          </FormNotice>
        )}
      </div>
      {items.length > 0 || adding ? (
        <ul class="cl-rows" aria-labelledby={headingId}>
          {items.map((item, i) =>
            editingHere?.id === item.id ? (
              <RowForm
                key={item.id}
                kind={kind}
                item={item}
                takenIds={takenIds}
                dirty={edit.dirty}
                onSaved={(saved) => onSaved(saved, false)}
                onCancel={(wasDirty) => onCancel(item, wasDirty)}
              />
            ) : (
              <Row
                key={item.id}
                kind={kind}
                item={item}
                index={i}
                count={items.length}
                moving={moving}
                saved={edit.saved?.kind === kind && edit.saved.id === item.id ? edit.saved : null}
                onEdit={() => openEdit(item)}
                onMove={(dir) => void move(i, dir)}
                onDelete={() => askDelete(item)}
              />
            ),
          )}
          {adding && (
            <RowForm
              key="new"
              kind={kind}
              item={null}
              takenIds={takenIds}
              dirty={edit.dirty}
              onSaved={(saved) => onSaved(saved, true)}
              onCancel={(wasDirty) => onCancel(null, wasDirty)}
            />
          )}
        </ul>
      ) : (
        <AdminEmptyState variant="inline" text={ta(`catalog.${kind}.empty`)} />
      )}
      <div class="cl-foot">
        {!adding && (
          <button
            type="button"
            class="btn btn-outline btn-sm"
            id={addButtonId(kind)}
            onClick={() => openEdit(null)}
          >
            <svg class="icon" aria-hidden="true">
              <use href="#i-plus" />
            </svg>
            {ta(`catalog.${kind}.add`)}
          </button>
        )}
        <span class="counter cl-count">{ta('catalog.count', { n: items.length })}</span>
      </div>
      {dialog.item && (
        <ConfirmDialog
          open={dialog.mode === 'confirm'}
          title={ta('catalog.delete.title', { what, name: dialog.item.name.vi })}
          cancelLabel={ta('catalog.delete.keep')}
          confirmLabel={ta('catalog.delete.confirm')}
          busy={dialog.busy}
          onCancel={closeDialog}
          onConfirm={() => dialog.item && void confirmDelete(dialog.item)}
        >
          <DeleteConsequences kind={kind} item={dialog.item} />
          <p>{ta('catalog.delete.undo')}</p>
        </ConfirmDialog>
      )}
      {dialog.item && kind !== 'topics' && (
        <InUseDialog
          open={dialog.mode === 'inuse'}
          name={dialog.item.name.vi}
          usages={dialog.item.usages}
          race={dialog.race}
          lead={ta(`catalog.${kind}.inUse.lead`, { n: dialog.item.usages.length })}
          how={ta(`catalog.${kind}.inUse.how`)}
          onClose={closeDialog}
        />
      )}
    </section>
  );
}

function DeleteConsequences({ kind, item }: { kind: CatalogKind; item: CatalogItem }) {
  return (
    <ul class="dlg-list">
      <li>{ta(`catalog.${kind}.delete.what`, { name: item.name.vi })}</li>
      {kind === 'tools' && <li>{ta('catalog.tools.delete.photos')}</li>}
      {kind === 'topics' && (
        <li>
          {ta('catalog.topics.delete.guide')}{' '}
          <a class="link" href={adminGuideHref('tarot')}>
            {ta('catalog.topics.delete.guideLink')}
          </a>
          .
        </li>
      )}
    </ul>
  );
}

// ---------- Một dòng (đang xem) ----------

interface RowProps {
  kind: CatalogKind;
  item: CatalogItem;
  index: number;
  count: number;
  moving: boolean;
  saved: Saved | null;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}

function Row({ kind, item, index, count, moving, saved, onEdit, onMove, onDelete }: RowProps) {
  const what = ta(`catalog.${kind}.what`);
  const name = item.name.vi;
  const sub = subLine(kind, item);
  const use = usageLine(kind, item);
  const photo = item.photos[0];
  const guard = (run: () => void) => (e: Event) => {
    if (moving) {
      e.preventDefault();
      return;
    }
    run();
  };
  return (
    <li class={kind === 'tools' ? 'cl-row cl-row--thumb' : 'cl-row'}>
      {kind === 'tools' &&
        (photo ? (
          <div class="cl-thumb">
            <img src={photo.url} alt="" width={56} height={56} loading="lazy" />
          </div>
        ) : (
          <div class="cl-thumb cl-thumb--empty">
            <svg class="icon" aria-hidden="true">
              <use href="#i-image" />
            </svg>
          </div>
        ))}
      <div class="cl-main">
        <p class="cl-name">{name}</p>
        {sub && <p class="cl-sub">{sub}</p>}
        {use && <p class="cl-use">{use}</p>}
      </div>
      <div class="cl-actions">
        <button
          type="button"
          class="btn btn-outline btn-sm cl-edit-btn"
          id={rowButtonId(kind, item.id, 'edit')}
          aria-label={ta('catalog.editLabel', { what, name })}
          onClick={onEdit}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-pencil" />
          </svg>
          {ta('catalog.edit')}
        </button>
        <button
          type="button"
          class="icon-btn"
          id={rowButtonId(kind, item.id, 'up')}
          aria-label={ta('catalog.upLabel', { name })}
          disabled={index === 0}
          aria-disabled={moving ? 'true' : undefined}
          onClick={guard(() => onMove(-1))}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-arrow-up" />
          </svg>
        </button>
        <button
          type="button"
          class="icon-btn"
          id={rowButtonId(kind, item.id, 'down')}
          aria-label={ta('catalog.downLabel', { name })}
          disabled={index === count - 1}
          aria-disabled={moving ? 'true' : undefined}
          onClick={guard(() => onMove(1))}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-arrow-down" />
          </svg>
        </button>
        <button
          type="button"
          class="icon-btn icon-btn--danger"
          id={rowButtonId(kind, item.id, 'del')}
          aria-label={ta('catalog.deleteLabel', { what, name })}
          aria-disabled={moving ? 'true' : undefined}
          onClick={guard(onDelete)}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-trash" />
          </svg>
        </button>
      </div>
      {saved && (
        <p class="cl-saved" role="status">
          <span>
            <svg class="icon" aria-hidden="true">
              <use href="#i-check" />
            </svg>
            {ta(saved.isNew ? 'catalog.added' : 'catalog.saved', {
              time: vnTimeDisplay(new Date(saved.at)),
            })}
          </span>
          <a class="link" href={catalogViewHref(kind, item)} target="_blank" rel="noopener">
            {ta('form.viewSite')}
            <span class="sr-only"> {ta('admin.newTab')}</span>
          </a>
        </p>
      )}
    </li>
  );
}

// ---------- Một dòng (đang sửa) ----------

interface RowFormProps {
  kind: CatalogKind;
  /** `null`: thêm mới. */
  item: CatalogItem | null;
  /** Mã các mục đã có: tên mới trùng thì báo ngay ở ô tên. */
  takenIds: readonly string[];
  dirty: { current: boolean };
  onSaved: (item: CatalogItem) => void;
  onCancel: (wasDirty: boolean) => void;
}

/** Lỗi đỏ dưới ô: lỗi `romance_topic` hiện bằng RuleMessage thay cho dòng lỗi đỏ. */
function plainError(errors: readonly FieldError[], path: string): string | undefined {
  return errors.find((e) => !isRuleError(e) && (e.path === path || e.path.startsWith(`${path}.`)))
    ?.message;
}

function RowForm({ kind, item, takenIds, dirty, onSaved, onCancel }: RowFormProps) {
  const titleId = useId();
  const mode = item ? 'edit' : 'create';
  const form = useEntityForm<CatalogFormState>({
    initial: catalogFormState(kind, item),
    schema: catalogFormSchema(kind, mode, takenIds),
    save: async (value) => {
      const result = await saveEntity<CatalogRecord>(
        catalogApi(kind),
        item?.id ?? null,
        catalogRequestBody(kind, mode, value),
      );
      if (!result.ok) return withNameForId(kind, result, value.name.vi);
      const saved = catalogItem(result.data, item?.usages ?? []);
      onSaved(saved);
      return { ok: true, data: catalogFormState(kind, saved) };
    },
  });
  const { state } = form;
  const { value, baseline, errors, seq } = state;
  const saving = state.status === 'saving';
  dirty.current = blocksUnload(state);
  useEffect(
    () => () => {
      dirty.current = false;
    },
    [dirty],
  );

  // Chủ đề tình cảm: kiểm khi gõ (trễ 250 ms) bằng isRomanceTopic dùng chung.
  const [checked, setChecked] = useState<RuleFlags>(NO_RULE);
  const ruleCheck = useRef(createRuleCheck(setChecked));
  useEffect(() => () => ruleCheck.current.cancel(), []);
  const rule = kind === 'topics' ? ruleShown(checked, value.name, errors) : NO_RULE;
  const ruleBlocks = rule.vi || rule.en;
  const setName = (lang: 'vi' | 'en', text: string) => {
    form.set(`name.${lang}`, text);
    if (kind === 'topics') ruleCheck.current.run({ ...value.name, [lang]: text });
  };

  // Một lỗi: không có tóm tắt (CMP-72), đưa con trỏ tới ô đó.
  useEffect(() => {
    const [only] = errors;
    if (state.status === 'invalid' && errors.length === 1 && only) {
      jumpToField(only.path, new Event('focus'));
    }
  }, [seq]);

  const err = (path: string) => plainError(errors, path);
  const nameLabel = ta(`catalog.${kind}.nameLabel`);
  const what = ta(`catalog.${kind}.what`);
  const title = item
    ? ta('catalog.editTitle', { what, name: item.name.vi })
    : ta('catalog.addTitle', { what });
  const bar = saveBarView(state);
  const slug = catalogSlug(value.name.vi);
  const enHint = ta('catalog.field.enHint');

  return (
    <li class="cl-row is-editing">
      <form
        class="cl-edit"
        noValidate
        aria-labelledby={titleId}
        aria-busy={saving ? 'true' : undefined}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ruleBlocks) void form.submit();
        }}
      >
        <h3 class="cl-edit-title" id={titleId}>
          {title}
        </h3>
        <div class="notices">
          <SaveNotice key={seq} form={form} fields={catalogFieldMeta(kind)} summaryFrom={2} />
        </div>
        <fieldset disabled={saving}>
          <legend class="sr-only">{title}</legend>
          <div class="stack-sm">
            <TextField
              path="name.vi"
              label={nameLabel}
              value={value.name.vi}
              onInput={(text) => setName('vi', text)}
              hint={ta(`catalog.${kind}.nameHint`)}
              maxLength={LIMITS.name}
              error={err('name.vi')}
              rule={rule.vi && <RuleMessage id={fieldIds('name.vi').rule} />}
            />
            <EnglishFieldDisclosure
              open={baseline.name.en !== ''}
              error={err('name.en') ?? (rule.en ? ta('rule.title') : undefined)}
              errorSeq={seq}
            >
              <TextField
                path="name.en"
                label={ta('catalog.field.en', { label: nameLabel })}
                value={value.name.en}
                lang="en"
                onInput={(text) => setName('en', text)}
                hint={enHint}
                maxLength={LIMITS.name}
                error={err('name.en')}
                rule={rule.en && <RuleMessage id={fieldIds('name.en').rule} />}
              />
            </EnglishFieldDisclosure>
          </div>
          {kind === 'lineages' && (
            <div class="stack-sm">
              <TextField
                path="figure.vi"
                label={ta('catalog.lineages.figureLabel')}
                value={value.figure.vi}
                onInput={(text) => form.set('figure.vi', text)}
                hint={ta('catalog.lineages.figureHint')}
                maxLength={LIMITS.name}
                error={err('figure.vi')}
              />
              <EnglishFieldDisclosure
                open={baseline.figure.en !== ''}
                error={err('figure.en')}
                errorSeq={seq}
              >
                <TextField
                  path="figure.en"
                  label={ta('catalog.field.en', { label: ta('catalog.lineages.figureLabel') })}
                  value={value.figure.en}
                  lang="en"
                  onInput={(text) => form.set('figure.en', text)}
                  hint={enHint}
                  maxLength={LIMITS.name}
                  error={err('figure.en')}
                />
              </EnglishFieldDisclosure>
            </div>
          )}
          {kind === 'tools' && (
            <>
              <SelectField
                path="type"
                label={ta('catalog.tools.typeLabel')}
                value={value.type}
                onChange={(type) =>
                  form.set('type', TOOL_TYPES.find((t) => t === type) ?? value.type)
                }
                options={TOOL_TYPES.map((t) => ({ value: t, label: ta(`toolType.${t}`) }))}
                hint={ta('catalog.tools.typeHint')}
                error={err('type')}
              />
              <PhotoRows
                path="photo_ids"
                legend={ta('catalog.tools.photos')}
                photos={value.photos}
                onChange={(photos) => form.set('photos', photos)}
                emptyText={ta('catalog.tools.photosEmpty')}
                hint={toolPhotosHint(item)}
                error={err('photo_ids')}
                savedIds={baseline.photos.map((p) => p.id)}
                optional
              />
            </>
          )}
          {!item && (
            <p class="hint">
              {ta('catalog.slug')}{' '}
              <strong class="cl-slug">{slug || ta('catalog.slugEmpty')}</strong>.{' '}
              {ta('catalog.slugHint')}
            </p>
          )}
        </fieldset>
        <div class="cl-edit-actions">
          <button
            type="submit"
            class="btn btn-gold btn-sm"
            disabled={(!state.canSave || ruleBlocks) && !saving}
            aria-disabled={saving ? 'true' : undefined}
            aria-busy={saving ? 'true' : undefined}
          >
            {saving ? ta('form.saving') : item ? ta('form.save') : ta('catalog.create')}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            aria-disabled={saving ? 'true' : undefined}
            onClick={() => {
              if (!saving) onCancel(blocksUnload(state));
            }}
          >
            {ta('catalog.cancel')}
          </button>
          <p class="save-status" data-tone={bar.tone} role="status">
            {bar.text}
          </p>
        </div>
      </form>
    </li>
  );
}

// ---------- Trang Danh mục (PG-15) ----------

const TAB_KIND: Record<CatalogTab, Exclude<CatalogKind, 'topics'>> = {
  'dong-chay': 'lineages',
  'cong-cu': 'tools',
  'nhom-dich-vu': 'categories',
};

interface CatalogListProps {
  catalog: CatalogAdminView;
  /** Tài khoản Reader: lời nhắc Q-A21 ở khối Nhóm dịch vụ. */
  agreementNote?: boolean;
}

export default function CatalogList({ catalog, agreementNote = false }: CatalogListProps) {
  // Render phía server không biết hash: tab đầu; sau khi chạy, mở tab theo `location.hash`.
  const [tab, setTab] = useState<CatalogTab>(CATALOG_TABS[0]);
  useEffect(() => {
    const sync = () => setTab(tabFromHash(location.hash));
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const edit = useCatalogEditing((kind) => {
    const next = CATALOG_TABS.find((t) => TAB_KIND[t] === kind) ?? CATALOG_TABS[0];
    setTab(next);
    history.replaceState(null, '', `#${next}`);
  });
  const records = {
    lineages: catalog.lineages,
    tools: catalog.tools,
    categories: catalog.categories,
  };

  return (
    <div class="catalog">
      <SegmentedFilter
        label={ta('catalog.tabs')}
        value={tab}
        options={CATALOG_TABS.map((t) => ({
          value: t,
          label: ta(`catalog.tab.${t}`),
          href: catalogTabHref(t),
        }))}
      />
      {CATALOG_TABS.map((t) => {
        const kind = TAB_KIND[t];
        return (
          <CatalogPanel
            key={t}
            kind={kind}
            sectionId={`s-${t}`}
            hidden={tab !== t}
            initial={records[kind].map((r) => catalogItem(r, r.usages))}
            edit={edit}
            agreementNote={kind === 'categories' && agreementNote}
          />
        );
      })}
    </div>
  );
}

// ---------- Trang Chủ đề (PG-16) ----------

export function TopicList({ topics }: { topics: TopicRecord[] }) {
  const edit = useCatalogEditing();
  return (
    <CatalogPanel
      kind="topics"
      sectionId="topics"
      initial={topics.map((t) => catalogItem(t))}
      edit={edit}
    />
  );
}
