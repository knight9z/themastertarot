// Mảnh dùng chung của các trường form quản trị (CMP-57–CMP-62): id theo path, dấu "không bắt buộc",
// dòng lỗi dưới ô. Id: ô `fieldId(path)`, lỗi `…-err`, gợi ý `…-hint`, xem trước `…-preview`; tóm
// tắt lỗi đầu form (EntityForm) link tới `#fieldId(path)`.
import { ta } from '../../i18n/t';
import { fieldId } from './lib/form-state';

export type FieldIds = { id: string; err: string; hint: string; preview: string };

export function fieldIds(path: string): FieldIds {
  const id = fieldId(path);
  return { id, err: `${id}-err`, hint: `${id}-hint`, preview: `${id}-preview` };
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
