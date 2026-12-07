// Khung form sửa một bản ghi (CMP-56): vùng thông báo đầu form, các khối trường trong
// `fieldset#form-body`, thanh lưu dính đáy. Trạng thái do useEntityForm giữ; ở đây chỉ hiển thị.
// Không có bản nháp hay xem trước khi xuất bản (F-AD09 là ĐX): bấm Lưu là lên website.
// Lỗi và đụng độ: thông báo nhận focus (DS-83), mỗi lỗi trong tóm tắt là link tới ô; thành công
// không lấy focus và không kéo người dùng lên đầu form (DS-114).
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { ADMIN_HOME_HREF } from '../../shared/routes';
import FormNotice, { ConflictNotice } from './FormNotice';
import SaveBar from './SaveBar';
import { changedTexts, fieldId, saveBarView, type FieldMeta } from './lib/form-state';
import type { EntityFormApi } from './lib/use-entity-form';

interface EntityFormProps<T> {
  form: EntityFormApi<T>;
  /** Nhãn các trường cho tóm tắt lỗi; `copy` = trường chữ sao chép được khi 409. */
  fields: readonly FieldMeta[];
  /** Nhãn nút Lưu khi tạo mới: "Tạo hồ sơ", "Tạo gói". */
  submitLabel?: string;
  /** "Xem trên website" sau khi lưu; `null` khi bản ghi đang ẩn. */
  viewHref?: string | null;
  /** Câu thành công riêng (bản ghi đang ẩn, vừa tạo, đã lưu khi để trống). */
  savedNotice?: { title: string; body?: string };
  /** Không tìm thấy (404): link quay về; mặc định trang đầu quản trị. */
  back?: { href: string; label: string };
  children?: ComponentChildren;
}

/** Trường đã khai báo của `path`, hoặc trường cha gần nhất (vd. `specialties.vi.2` → `specialties.vi`). */
function metaFor(path: string, fields: readonly FieldMeta[]): FieldMeta | undefined {
  for (let p = path; p !== ''; p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : '') {
    const found = fields.find((f) => f.path === p);
    if (found) return found;
  }
  return undefined;
}

/** Link trong tóm tắt lỗi: mở phần mở rộng chứa ô, cuộn tới và đặt con trỏ vào ô. */
function jumpToField(path: string, e: MouseEvent) {
  let el: HTMLElement | null = null;
  for (let p = path; !el && p !== ''; p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : '') {
    el = document.getElementById(fieldId(p));
  }
  if (!el) return;
  e.preventDefault();
  const details = el.closest('details');
  if (details) details.open = true;
  el.scrollIntoView({ block: 'center' });
  const control = el.matches('input, select, textarea')
    ? el
    : (el.querySelector<HTMLElement>('input, select, textarea, button') ?? el);
  control.focus({ preventScroll: true });
}

function SaveNotice<T>({
  form,
  fields,
  viewHref,
  savedNotice,
  back,
}: Omit<EntityFormProps<T>, 'children' | 'submitLabel'>) {
  const { state } = form;

  if (state.status === 'saved') {
    return (
      <FormNotice
        tone="success"
        title={savedNotice?.title ?? ta('form.saved.title')}
        actions={
          viewHref && (
            <a class="link" href={viewHref} target="_blank" rel="noopener">
              {ta('form.viewSite')}
              <span class="sr-only"> {ta('admin.newTab')}</span>
            </a>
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
            {state.failure.requestId && (
              <>
                {' '}
                {ta('notice.load.serverId')} <strong>{state.failure.requestId}</strong>
              </>
            )}
          </p>
        </FormNotice>
      );
    case 'session':
      return (
        <FormNotice
          tone="error"
          icon="i-lock"
          title={ta('form.session.title')}
          actions={
            <a class="btn btn-outline btn-sm" href={ADMIN_HOME_HREF} target="_blank" rel="noopener">
              {ta('notice.load.session.login')} <span class="sr-only">{ta('admin.newTab')}</span>
            </a>
          }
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

  if (state.errors.length > 0) {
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
