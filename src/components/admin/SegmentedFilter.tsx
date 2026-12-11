// Chọn một trong vài danh sách hoặc bộ lọc, dạng nút liền nhau có số đếm (CMP-73). Hai dạng cùng
// một hình:
// - lọc tại chỗ (`onChange`): radio thật trong `fieldset.seg`, `legend` ẩn;
// - có địa chỉ riêng (mỗi mục có `href`): `nav.seg` với `aria-current="true"`, chạy không cần JS.
// Danh sách trống thì màn hình không render bộ lọc.

import { formatInteger } from '../../shared/format';

type Option = { value: string; label: string; count?: number };

type SegmentedFilterProps =
  | {
      /** `aria-label` của `nav`. */
      label: string;
      value: string;
      options: readonly (Option & { href: string })[];
      onChange?: never;
    }
  | {
      /** Chữ của `legend` ẩn. */
      label: string;
      /** `name` chung của các radio. */
      name: string;
      value: string;
      options: readonly Option[];
      onChange: (value: string) => void;
    };

function Count({ count }: { count: number | undefined }) {
  return count === undefined ? null : <b class="seg-n">{formatInteger(count)}</b>;
}

export default function SegmentedFilter(props: SegmentedFilterProps) {
  if (props.onChange === undefined) {
    return (
      <nav class="seg" aria-label={props.label}>
        {props.options.map((option) => (
          <a
            key={option.value}
            href={option.href}
            aria-current={option.value === props.value ? 'true' : undefined}
          >
            {option.label} <Count count={option.count} />
          </a>
        ))}
      </nav>
    );
  }

  const { name, onChange } = props;
  return (
    <fieldset class="seg">
      <legend class="sr-only">{props.label}</legend>
      {props.options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === props.value}
            onChange={() => onChange(option.value)}
          />
          <span>
            {option.label} <Count count={option.count} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}
