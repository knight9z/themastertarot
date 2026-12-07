// Thông báo đầu form hoặc đầu danh sách (CMP-84) và biến thể LoadError (CMP-85). Lỗi:
// `role="alert"`, `tabindex="-1"`; thành công và lời nhắc không lấy focus. Câu chữ của từng tình
// huống lưu do form truyền vào (T5.8 thêm ConflictNotice); ở đây chỉ có câu của LoadError.
// Render tĩnh từ trang Astro (không hydrate) vẫn đủ nội dung và link; chỉ hai việc cần hydrate (dùng
// trong island): tự chuyển focus tới thông báo lỗi khi nó xuất hiện, và nút Tải lại gọi `onRetry`.
// Không truyền `onRetry` thì Tải lại là link tới chính trang, dùng được khi không có JS.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { ADMIN_HOME_HREF } from '../../shared/routes';

export type NoticeTone = 'success' | 'error' | 'warn' | 'info';

const ICONS: Record<NoticeTone, string> = {
  success: 'i-check',
  error: 'i-alert',
  warn: 'i-alert',
  info: 'i-info',
};

interface FormNoticeProps {
  tone: NoticeTone;
  title?: string;
  /** Id symbol trong sprite của AdminLayout; mặc định theo `tone`. */
  icon?: string;
  /** Lớp thêm, vd. `load-error`, `page-note`. */
  class?: string;
  /** Nút, link hành động (`.notice-actions`). */
  actions?: ComponentChildren;
  children?: ComponentChildren;
}

export default function FormNotice({
  tone,
  title,
  icon,
  class: extra,
  actions,
  children,
}: FormNoticeProps) {
  const box = useRef<HTMLDivElement>(null);
  // Lỗi và đụng độ cần người dùng đọc ngay: chuyển focus tới thông báo khi nó xuất hiện.
  const takesFocus = tone === 'error' || tone === 'warn';
  useEffect(() => {
    if (takesFocus) box.current?.focus();
  }, [takesFocus]);

  return (
    <div
      ref={box}
      class={['notice', `notice--${tone}`, extra].filter(Boolean).join(' ')}
      role={tone === 'error' ? 'alert' : undefined}
      tabIndex={takesFocus ? -1 : undefined}
    >
      <svg class="icon" aria-hidden="true">
        <use href={`#${icon ?? ICONS[tone]}`} />
      </svg>
      <div class="notice-body">
        {title && <p class="notice-title">{title}</p>}
        {children}
        {actions && <div class="notice-actions">{actions}</div>}
      </div>
    </div>
  );
}

export type LoadErrorKind = 'network' | 'server' | 'session' | 'not_found';

interface LoadErrorProps {
  kind: LoadErrorKind;
  /** Câu riêng của trang, vd. "Chưa tải được danh sách Reader"; mặc định theo `kind`. */
  title?: string;
  /** Mã `X-Request-Id` của lần tải lỗi (lỗi máy chủ). */
  requestId?: string;
  /** Bấm Tải lại (island); không truyền thì Tải lại là link tải lại cả trang. */
  onRetry?: () => void;
  /** Không tìm thấy: link quay về (mặc định trang đầu quản trị). */
  back?: { href: string; label: string };
}

/** Không tải được danh sách hoặc trang (CMP-85): lời thường, mã request, nút Tải lại. */
export function LoadError({ kind, title, requestId, onRetry, back }: LoadErrorProps) {
  const retryContent = (
    <>
      <svg class="icon" aria-hidden="true">
        <use href="#i-refresh" />
      </svg>
      {ta('notice.reload')}
    </>
  );
  // `href=""` mở lại chính địa chỉ hiện tại.
  const retry = onRetry ? (
    <button type="button" class="btn btn-outline btn-sm" onClick={onRetry}>
      {retryContent}
    </button>
  ) : (
    <a class="btn btn-outline btn-sm" href="">
      {retryContent}
    </a>
  );

  if (kind === 'not_found') {
    const to = back ?? { href: ADMIN_HOME_HREF, label: ta('gate.home') };
    return (
      <FormNotice
        tone="error"
        class="load-error"
        title={title ?? ta('notice.load.notFound.title')}
        actions={
          <a class="btn btn-ink btn-sm" href={to.href}>
            {to.label}
          </a>
        }
      >
        <p>{ta('notice.load.notFound.body')}</p>
      </FormNotice>
    );
  }

  if (kind === 'session') {
    return (
      <FormNotice
        tone="error"
        icon="i-lock"
        class="load-error"
        title={title ?? ta('notice.load.session.title')}
        actions={
          <>
            <a class="btn btn-outline btn-sm" href={ADMIN_HOME_HREF} target="_blank" rel="noopener">
              {ta('notice.load.session.login')} <span class="sr-only">{ta('admin.newTab')}</span>
            </a>
            {retry}
          </>
        }
      >
        <p>{ta('notice.load.session.body')}</p>
      </FormNotice>
    );
  }

  return (
    <FormNotice
      tone="error"
      class="load-error"
      title={title ?? ta('notice.load.title')}
      actions={retry}
    >
      {kind === 'network' ? (
        <p>{ta('notice.load.network')}</p>
      ) : (
        <p>
          {ta('notice.load.server')}
          {requestId && (
            <>
              {' '}
              {ta('notice.load.serverId')} <strong>{requestId}</strong>
            </>
          )}
        </p>
      )}
    </FormNotice>
  );
}
