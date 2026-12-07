// Thông báo đầu form hoặc đầu danh sách (CMP-84), biến thể LoadError (CMP-85) và ConflictNotice
// (409 STALE_WRITE, DS-137). Lỗi: `role="alert"`, `tabindex="-1"`; thành công và lời nhắc không lấy
// focus. Câu chữ của các tình huống lưu khác do EntityForm ghép (T5.8).
// Render tĩnh từ trang Astro (không hydrate) vẫn đủ nội dung và link; chỉ hai việc cần hydrate (dùng
// trong island): tự chuyển focus tới thông báo lỗi khi nó xuất hiện, và nút Tải lại gọi `onRetry`.
// Không truyền `onRetry` thì Tải lại là link tới chính trang, dùng được khi không có JS.
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { ADMIN_HOME_HREF } from '../../shared/routes';
import type { ApiFailure } from './lib/api';
import { showSnackbar } from './lib/snackbar';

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

/** " Mã lỗi: req-…" sau câu lỗi máy chủ (người dùng gửi mã này cho người bảo trì). */
export function RequestIdLine({ requestId }: { requestId: string | null | undefined }) {
  if (!requestId) return null;
  return (
    <>
      {' '}
      {ta('notice.load.serverId')} <strong>{requestId}</strong>
    </>
  );
}

/** "Đăng nhập lại" mở trang đầu quản trị ở tab mới (Access hỏi mã), giữ nội dung ở tab này. */
export function SessionLoginLink() {
  return (
    <a class="btn btn-outline btn-sm" href={ADMIN_HOME_HREF} target="_blank" rel="noopener">
      {ta('notice.load.session.login')} <span class="sr-only">{ta('admin.newTab')}</span>
    </a>
  );
}

export type LoadErrorKind = 'network' | 'server' | 'session' | 'not_found';

/** Lỗi đọc danh sách từ API (island) → dạng LoadError: mất mạng, hết phiên, còn lại là lỗi máy chủ. */
export function loadErrorKindOf(failure: Pick<ApiFailure, 'kind'>): LoadErrorKind {
  if (failure.kind === 'network') return 'network';
  if (failure.kind === 'auth') return 'session';
  return 'server';
}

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
            <SessionLoginLink />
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
          <RequestIdLine requestId={requestId} />
        </p>
      )}
    </FormNotice>
  );
}

interface ConflictNoticeProps {
  /** Trường chữ đã sửa (`changedTexts`), hiện ở ô chỉ đọc để sao chép. */
  items: readonly { label: string; text: string }[];
  /** "Tải lại bản mới nhất" (D-19: tắt chặn rời trang rồi tải lại trang). */
  onReload: () => void;
  title?: string;
  /**
   * Thao tác không có chữ để sao chép (vd. bật/tắt ngay trong danh sách): câu hướng dẫn riêng thay
   * cho "sao chép phần đã sửa…", không có ô "Phần bạn đã sửa" và nút Sao chép. `items` bị bỏ qua.
   */
  steps?: string;
}

/**
 * Đụng độ 409 STALE_WRITE (CMP-84, DS-137): báo có bản mới hơn (một người khác hoặc chính người dùng
 * ở tab khác), giữ phần đã sửa trong ô chỉ đọc để sao chép. Không ghi tên người đã lưu vì API không
 * trả thông tin đó. Chỉ trường chữ được sao chép; lựa chọn, ảnh, thứ tự phải làm lại sau khi tải lại.
 */
export function ConflictNotice({ items, onReload, title, steps }: ConflictNoticeProps) {
  const base = useId();
  const [copyFailed, setCopyFailed] = useState(false);
  const copy = async () => {
    const text = items.map((item) => `${item.label}:\n${item.text}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopyFailed(false);
      showSnackbar(ta('conflict.copied'));
    } catch {
      // Không có quyền ghi clipboard: chữ vẫn chọn được trong các ô chỉ đọc.
      setCopyFailed(true);
    }
  };

  return (
    <FormNotice
      tone="warn"
      title={title ?? ta('conflict.title')}
      actions={
        <>
          <button type="button" class="btn btn-ink btn-sm" onClick={onReload}>
            <svg class="icon" aria-hidden="true">
              <use href="#i-refresh" />
            </svg>
            {ta('conflict.reload')}
          </button>
          {steps === undefined && items.length > 0 && (
            <button type="button" class="btn btn-outline btn-sm" onClick={() => void copy()}>
              <svg class="icon" aria-hidden="true">
                <use href="#i-copy" />
              </svg>
              {ta('conflict.copy')}
            </button>
          )}
        </>
      }
    >
      <p>{ta('conflict.body')}</p>
      <p>{steps ?? ta('conflict.steps')}</p>
      {steps === undefined && (
        <>
          <details class="copy-box" open>
            <summary>{ta('conflict.draft')}</summary>
            <div class="stack-sm">
              {items.length > 0 ? (
                items.map((item, i) => (
                  <div class="copy-item" key={item.label}>
                    <label class="label" for={`${base}-${i}`}>
                      {item.label}
                    </label>
                    <textarea
                      class="textarea"
                      id={`${base}-${i}`}
                      rows={4}
                      readOnly
                      value={item.text}
                    />
                  </div>
                ))
              ) : (
                <p class="hint">{ta('conflict.noText')}</p>
              )}
            </div>
          </details>
          {/* Vùng trực tiếp gắn sẵn khi trống: chữ thêm vào sau mới được đọc. */}
          <p class={copyFailed ? 'hint' : 'sr-only'} role="status">
            {copyFailed && ta('conflict.copyFailed')}
          </p>
        </>
      )}
    </FormNotice>
  );
}
