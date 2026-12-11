// Danh sách nhiều dòng chữ (CMP-65): sở trường, đối tượng phù hợp. Thêm, xoá, đưa lên, đưa xuống
// bằng nút (không kéo thả, DS-115); tối đa LIMITS.listItems dòng × LIMITS.listItem ký tự (mục 3.8).
// Sau mỗi thao tác focus ở lại chỗ hợp lý: nút vừa bấm (hoặc nút còn lại của dòng nếu nút đó tắt),
// ô kế tiếp sau khi xoá, ô mới sau khi thêm.
import { useEffect, useRef } from 'preact/hooks';
import { ta, te } from '../../i18n/t';
import { LIMITS } from '../../shared/limits';
import AdminEmptyState from './AdminEmptyState';
import { describedBy, FieldErrorText, FieldHint, fieldIds, OptionalMark } from './FieldParts';
import { moveItem } from './lib/reorder';

type Target = 'input' | 'up' | 'down' | 'remove' | 'add';

interface ListEditorProps {
  /** Path của cả danh sách (vd. `specialties.vi`); dòng thứ i là `${path}.${i}`. */
  path: string;
  legend: string;
  items: readonly string[];
  onChange: (items: string[]) => void;
  /** Tên một dòng cho nhãn ẩn: "Sở trường" → "Sở trường 2". */
  itemLabel: string;
  addLabel: string;
  emptyText: string;
  hint?: string;
  /** Lỗi của cả danh sách (vd. cần ít nhất 1 dòng). */
  error?: string | undefined;
  /** Lỗi của dòng thứ i (từ `fieldError(`${path}.${i}`)`). */
  errorAt?: (index: number) => string | undefined;
  maxItems?: number;
  maxLength?: number;
  optional?: boolean;
}

export default function ListEditor({
  path,
  legend,
  items,
  onChange,
  itemLabel,
  addLabel,
  emptyText,
  hint,
  error,
  errorAt,
  maxItems = LIMITS.listItems,
  maxLength = LIMITS.listItem,
  optional,
}: ListEditorProps) {
  const ids = fieldIds(path);
  const nodes = useRef(new Map<string, HTMLElement>());
  const pending = useRef<{ index: number; target: Target } | null>(null);
  const full = items.length >= maxItems;
  const fullId = `${ids.id}-full`;

  useEffect(() => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    nodes.current.get(next.target === 'add' ? 'add' : `${next.index}-${next.target}`)?.focus();
  });

  const register = (key: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  };

  const move = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    const last = items.length - 1;
    // Nút vừa bấm bị tắt ở vị trí mới (dòng đầu, dòng cuối) thì focus sang nút còn lại.
    const target: Target = dir === 1 ? (to === last ? 'up' : 'down') : to === 0 ? 'down' : 'up';
    pending.current = { index: to, target };
    onChange(moveItem([...items], index, dir));
  };

  const remove = (index: number) => {
    const rest = items.filter((_, i) => i !== index);
    pending.current = rest.length
      ? { index: Math.min(index, rest.length - 1), target: 'input' }
      : { index: 0, target: 'add' };
    onChange(rest);
  };

  const add = () => {
    if (full) return;
    pending.current = { index: items.length, target: 'input' };
    onChange([...items, '']);
  };

  return (
    // Lỗi của cả danh sách đọc được khi nhóm nhận focus (link trong tóm tắt lỗi nhảy tới fieldset).
    <fieldset
      class="field"
      id={ids.id}
      tabIndex={-1}
      aria-describedby={describedBy(error && ids.err, hint && ids.hint)}
    >
      <legend class="label">
        {legend}
        {optional && <OptionalMark />}
      </legend>
      <FieldHint id={ids.hint} hint={hint} />
      <div class="list-ed">
        <div class="list-rows">
          {items.map((item, i) => {
            const rowId = `${ids.id}-${i}`;
            const rowErr = `${rowId}-err`;
            const rowError =
              item.length > maxLength ? te('too_long', { max: maxLength }) : errorAt?.(i);
            const text = item.trim() || ta('list.blankRow', { n: i + 1 });
            return (
              <div class="list-row" key={i}>
                <input
                  class="input"
                  type="text"
                  id={rowId}
                  ref={register(`${i}-input`)}
                  value={item}
                  aria-label={ta('list.itemLabel', { label: itemLabel, n: i + 1 })}
                  aria-invalid={rowError ? 'true' : undefined}
                  aria-describedby={describedBy(rowError && rowErr, hint && ids.hint)}
                  onInput={(e) => {
                    const next = [...items];
                    next[i] = (e.currentTarget as HTMLInputElement).value;
                    onChange(next);
                  }}
                />
                <div class="row-actions">
                  <button
                    type="button"
                    class="icon-btn"
                    ref={register(`${i}-up`)}
                    disabled={i === 0}
                    aria-label={ta('list.up', { text })}
                    onClick={() => move(i, -1)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-arrow-up" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="icon-btn"
                    ref={register(`${i}-down`)}
                    disabled={i === items.length - 1}
                    aria-label={ta('list.down', { text })}
                    onClick={() => move(i, 1)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-arrow-down" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="icon-btn icon-btn--danger"
                    ref={register(`${i}-remove`)}
                    aria-label={ta('list.remove', { text })}
                    onClick={() => remove(i)}
                  >
                    <svg class="icon" aria-hidden="true">
                      <use href="#i-trash" />
                    </svg>
                  </button>
                </div>
                <FieldErrorText id={rowErr} error={rowError} />
              </div>
            );
          })}
        </div>
        {items.length === 0 && <AdminEmptyState variant="inline" text={emptyText} />}
        <FieldErrorText id={ids.err} error={error} />
        <div class="list-foot">
          <button
            type="button"
            class="btn btn-outline btn-sm"
            ref={register('add')}
            disabled={full}
            aria-describedby={full ? fullId : undefined}
            onClick={add}
          >
            <svg class="icon" aria-hidden="true">
              <use href="#i-plus" />
            </svg>
            {addLabel}
          </button>
          <span class="counter list-count" aria-hidden="true">
            {ta('list.count', { n: items.length, max: maxItems })}
          </span>
          {full && (
            <span class="sr-only" id={fullId}>
              {ta('list.full', { max: maxItems })}
            </span>
          )}
        </div>
      </div>
    </fieldset>
  );
}
