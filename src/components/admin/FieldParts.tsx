// Mảnh dùng chung của các trường form quản trị (CMP-57–CMP-62): id theo path, dấu "không bắt buộc",
// dòng lỗi dưới ô. Id: ô `fieldId(path)`, lỗi `…-err`, gợi ý `…-hint`, xem trước `…-preview`, lời
// nhắc quy tắc `…-rule` (RuleMessage, CMP-74); tóm tắt lỗi đầu form (EntityForm) link tới
// `#fieldId(path)`.
//
// Đích của `jumpToField`: phần tử có id `fieldId(path)` (hoặc của path cha gần nhất). Ô nhập nhận focus
// chính nó. Nhóm `fieldset` chỉ nhận focus chính nó khi có `tabindex` (ListEditor, ChoiceList đặt
// `tabIndex={-1}` và nối lỗi của nhóm bằng `aria-describedby` trên fieldset); không có `tabindex` thì
// focus ô đầu tiên trong nhóm. Phần tử khác: ô hoặc nút đầu tiên bên trong.
import type { ComponentChildren } from 'preact';
import { ta } from '../../i18n/t';
import { fieldId, pathAncestors } from './lib/form-state';

export type FieldIds = { id: string; err: string; hint: string; preview: string; rule: string };

export function fieldIds(path: string): FieldIds {
  const id = fieldId(path);
  return {
    id,
    err: `${id}-err`,
    hint: `${id}-hint`,
    preview: `${id}-preview`,
    rule: `${id}-rule`,
  };
}

/** Giá trị `aria-describedby` từ các id có mặt; không có id nào thì bỏ thuộc tính. */
export function describedBy(...ids: (string | false | null | undefined)[]): string | undefined {
  const list = ids.filter((id): id is string => typeof id === 'string' && id !== '');
  return list.length ? list.join(' ') : undefined;
}

export function OptionalMark() {
  return (
    <>
      {' '}
      <span class="opt">{ta('field.optional')}</span>
    </>
  );
}

/** Lỗi ngay dưới ô (viền đỏ do `aria-invalid` trên ô). */
export function FieldErrorText({ id, error }: { id: string; error?: string | undefined }) {
  if (!error) return null;
  return (
    <p class="field-error" id={id}>
      <svg class="icon" aria-hidden="true">
        <use href="#i-alert" />
      </svg>
      <span>{error}</span>
    </p>
  );
}

/** Nội dung có hiện ra không (chuỗi rỗng, `null`, `false` thì không). */
export function hasContent(content: ComponentChildren): boolean {
  return content !== undefined && content !== null && content !== false && content !== '';
}

/**
 * Gợi ý dưới ô; ô nối tới nó bằng `aria-describedby`. Nhận cả chữ có link (vd. CatalogLink "… sửa ở
 * Danh mục.") để link nằm trong mô tả của ô.
 */
export function FieldHint({ id, hint }: { id: string; hint?: ComponentChildren }) {
  if (!hasContent(hint)) return null;
  return (
    <p class="hint" id={id}>
      {hint}
    </p>
  );
}

/**
 * Sự kiện `jumpToField` gửi tới phần tử của trường ngay trước khi focus: trường đang ẩn ô nhập (ô
 * Markdown ở tab Xem trước, CMP-64) nghe sự kiện này và hiện ô lại ngay (đồng bộ) để focus được.
 */
export const REVEAL_FIELD_EVENT = 'admin:reveal-field';

/**
 * Link tới một trường (tóm tắt lỗi đầu form, mục thiếu của ReadinessChecklist): mở phần mở rộng chứa
 * trường, cuộn tới và đặt focus. Không có phần tử của `path` thì thử trường cha gần nhất. Nhóm
 * có `tabindex` (ListEditor, ChoiceList) nhận focus chính nó để trình đọc màn hình đọc lỗi của nhóm.
 */
export function jumpToField(path: string, e: Event) {
  let el: HTMLElement | null = null;
  for (const p of pathAncestors(path)) {
    el = document.getElementById(fieldId(p));
    if (el) break;
  }
  if (!el) return;
  e.preventDefault();
  const details = el.closest('details');
  if (details) details.open = true;
  el.dispatchEvent(new Event(REVEAL_FIELD_EVENT));
  el.scrollIntoView({ block: 'center' });
  const focusable =
    el.matches('input, select, textarea') ||
    (el.matches('fieldset') && el.hasAttribute('tabindex'));
  const control = focusable
    ? el
    : (el.querySelector<HTMLElement>('input, select, textarea, button') ?? el);
  control.focus({ preventScroll: true });
}
