// Khung xương giữ chỗ khi island tải lại dữ liệu (CMP-86): FormSkeleton cho form, ListSkeleton cho
// danh sách. Lần tải đầu render phía server nên không dùng. Khung `aria-hidden`, kèm một dòng chữ ẩn
// `role="status"` cho trình đọc màn hình; nhấp nháy chỉ khi không bật giảm chuyển động (admin.css).
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';

/** Vùng trực tiếp gắn sẵn khi trống, chữ điền sau khi gắn: trình đọc màn hình mới đọc thay đổi. */
function Status({ label }: { label: string | undefined }) {
  const [text, setText] = useState('');
  const next = label ?? ta('skeleton.loading');
  useEffect(() => setText(next), [next]);
  return (
    <p class="sr-only" role="status">
      {text}
    </p>
  );
}

/** Form: vài panel, mỗi panel tiêu đề, nhãn và ô nhập. */
export function FormSkeleton({ label, panels = 3 }: { label?: string; panels?: number }) {
  return (
    <div>
      <Status label={label} />
      <div class="skel-page" aria-hidden="true">
        {Array.from({ length: panels }, (_, i) => (
          <div class="skel-panel" key={i}>
            <span class="skel skel-title" />
            <span class="skel skel-label" />
            <span class="skel skel-input" />
            {i === 1 && <span class="skel skel-area" />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Danh sách: hàng có ảnh (Reader) hoặc hàng gói (cột giá bên phải). */
export function ListSkeleton({
  label,
  rows = 3,
  variant = 'entity',
}: {
  label?: string;
  rows?: number;
  variant?: 'entity' | 'package';
}) {
  return (
    <div>
      <Status label={label} />
      <div class="skel-list" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div class={variant === 'package' ? 'skel-ent skel-ent--pkg' : 'skel-ent'} key={i}>
            {variant === 'entity' && <span class="skel skel-thumb-sm" />}
            <span class="skel-lines">
              <span class="skel skel-line" />
              <span class="skel skel-line skel-line--short" />
            </span>
            {variant === 'package' && <span class="skel skel-price" />}
          </div>
        ))}
      </div>
    </div>
  );
}
