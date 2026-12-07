// Khung form sửa một bản ghi (CMP-56): vùng thông báo đầu form, các khối trường trong
// `fieldset#form-body`, thanh lưu dính đáy. Trạng thái do useEntityForm giữ; ở đây chỉ hiển thị.
// Không có bản nháp hay xem trước khi xuất bản (F-AD09 là ĐX): bấm Lưu là lên website.
// Lỗi và đụng độ: thông báo nhận focus (DS-83), mỗi lỗi trong tóm tắt là link tới ô; thành công
// không lấy focus và không kéo người dùng lên đầu form (DS-114).
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { ADMIN_HOME_HREF } from '../../shared/routes';
import { jumpToField } from './FieldParts';
import FormNotice, { ConflictNotice, RequestIdLine, SessionLoginLink } from './FormNotice';
import SaveBar from './SaveBar';
import {
  changedTexts,
  fieldId,
  pathAncestors,
  SAVE_BUTTON_ID,
  saveBarView,
  type ActionError,
  type FieldMeta,
} from './lib/form-state';
import type { EntityFormApi } from './lib/use-entity-form';

interface EntityFormProps<T> {
  form: EntityFormApi<T>;
  /** Nhãn các trường cho tóm tắt lỗi; `copy` = trường chữ sao chép được khi 409. */
  fields: readonly FieldMeta[];
  /** Nhãn nút Lưu khi tạo mới: "Tạo hồ sơ", "Tạo gói". */
  submitLabel?: string;
  /** "Xem trên website" sau khi lưu; `null` khi bản ghi đang ẩn. */
  viewHref?: string | null;
  /**
   * Câu thành công riêng (bản ghi đang ẩn, vừa tạo, đã lưu khi để trống); `actions`: nút hay link
   * thêm cạnh "Xem trên website" (vd. "Mở thử link form" của Cài đặt chung, PG-22).
   */
  savedNotice?: { title?: string; body?: string; actions?: ComponentChildren };
  /** Không tìm thấy (404): link quay về; mặc định trang đầu quản trị. */
  back?: { href: string; label: string };
  children?: ComponentChildren;
}

/** Trường đã khai báo của `path`, hoặc trường cha gần nhất (vd. `specialties.vi.2` → `specialties.vi`). */
function metaFor(path: string, fields: readonly FieldMeta[]): FieldMeta | undefined {
  for (const p of pathAncestors(path)) {
    const found = fields.find((f) => f.path === p);
    if (found) return found;
  }
  return undefined;
}

/** Lỗi của thao tác khác (xoá): `form.fail`, khối danh sách CatalogList. Lần lưu sau xoá nó. */
export function ActionNotice({ error }: { error: ActionError }) {
  return (
    <FormNotice tone="error" title={error.title} actions={error.session && <SessionLoginLink />}>
      <p>
        {error.message}
        <RequestIdLine requestId={error.requestId} />
      </p>
    </FormNotice>
  );
}

/**
 * Thông báo của lần lưu gần nhất (thành công, đụng độ, mất mạng, lỗi máy chủ, hết phiên, không tìm
 * thấy, tóm tắt lỗi). Dùng lại ở form sửa tại chỗ (CatalogList): `summaryFrom = 2` thì một lỗi chỉ
 * hiện dưới ô, từ hai lỗi mới có tóm tắt đầu form (CMP-72).
 */
export function SaveNotice<T>({
  form,
  fields,
  viewHref,
  savedNotice,
  back,
  summaryFrom = 1,
}: Omit<EntityFormProps<T>, 'children' | 'submitLabel'> & { summaryFrom?: number }) {
  const { state } = form;

  if (state.status === 'saved') {
    return (
      <FormNotice
        tone="success"
        title={savedNotice?.title ?? ta('form.saved.title')}
        actions={
          (viewHref || savedNotice?.actions) && (
            <>
              {viewHref && (
                <a class="link" href={viewHref} target="_blank" rel="noopener">
                  {ta('form.viewSite')}
                  <span class="sr-only"> {ta('admin.newTab')}</span>
                </a>
              )}
              {savedNotice?.actions}
            </>
          )
        }
      >
        {savedNotice?.body && <p>{savedNotice.body}</p>}
      </FormNotice>
    );
  }

  if (state.status === 'stale') {
    return (
      <ConflictNotice
        items={changedTexts(state.draftSnapshot ?? state.value, state.baseline, fields)}
        onReload={form.reloadLatest}
      />
    );
  }

  const retry = (
    <button type="button" class="btn btn-outline btn-sm" onClick={() => void form.submit()}>
      {ta('form.retry')}
    </button>
  );
  switch (state.failure?.reason) {
    case 'network':
      return (
        <FormNotice tone="error" title={ta('form.network.title')} actions={retry}>
          <p>{ta('form.network.body')}</p>
        </FormNotice>
      );
    case 'server':
      return (
        <FormNotice tone="error" title={ta('form.server.title')} actions={retry}>
          <p>
            {ta('form.server.body')}
            <RequestIdLine requestId={state.failure.requestId} />
          </p>
        </FormNotice>
      );
    case 'session':
      return (
        <FormNotice
          tone="error"
          icon="i-lock"
          title={ta('form.session.title')}
          actions={<SessionLoginLink />}
        >
          <p>{ta('form.session.body')}</p>
        </FormNotice>
      );
    case 'not_found': {
      const to = back ?? { href: ADMIN_HOME_HREF, label: ta('gate.home') };
      return (
        <FormNotice
          tone="error"
          title={ta('notice.load.notFound.title')}
          actions={
            <a class="btn btn-ink btn-sm" href={to.href}>
              {to.label}
            </a>
          }
        >
          <p>{ta('form.notFound.body')}</p>
        </FormNotice>
      );
    }
  }

  if (state.errors.length >= Math.max(summaryFrom, 1)) {
    return (
      <FormNotice tone="error" title={ta('form.invalid.title', { n: state.errors.length })}>
        <ul class="errors">
          {state.errors.map((error) => {
            const label = metaFor(error.path, fields)?.label;
            return (
              <li key={error.path}>
                <a href={`#${fieldId(error.path)}`} onClick={(e) => jumpToField(error.path, e)}>
                  {label ?? error.message}
                </a>
                {label && `: ${error.message}`}
              </li>
            );
          })}
        </ul>
      </FormNotice>
    );
  }
  if (state.message) {
    return (
      <FormNotice tone="error" title={ta('form.invalid.general')}>
        <p>{state.message}</p>
      </FormNotice>
    );
  }
  return null;
}

export default function EntityForm<T>({
  form,
  fields,
  submitLabel,
  viewHref = null,
  savedNotice,
  back,
  children,
}: EntityFormProps<T>) {
  const { state } = form;
  const saving = state.status === 'saving';
  const bar = saveBarView(state);

  // Chừa chỗ cho thanh lưu dính đáy (snackbar nằm trên thanh lưu).
  useEffect(() => {
    document.body?.classList.add('has-savebar');
    return () => document.body?.classList.remove('has-savebar');
  }, []);

  return (
    <form
      class="entity-form"
      noValidate
      aria-busy={saving ? 'true' : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
    >
      <div class="notices">
        {/* Thông báo mới nhất ở trên và nhận focus; thông báo của lần lưu giữ nguyên bên dưới. */}
        {state.actionError && (
          <ActionNotice key={state.actionError.seq} error={state.actionError} />
        )}
        <SaveNotice
          key={state.seq}
          form={form}
          fields={fields}
          viewHref={viewHref}
          savedNotice={savedNotice}
          back={back}
        />
      </div>
      <fieldset id="form-body" class="stack-panels" disabled={saving}>
        {children}
      </fieldset>
      <SaveBar
        id={SAVE_BUTTON_ID}
        tone={bar.tone}
        text={bar.text}
        label={submitLabel ?? ta('form.save')}
        busy={saving}
        disabled={!state.canSave}
        viewHref={state.status === 'saved' ? viewHref : null}
      />
    </form>
  );
}
