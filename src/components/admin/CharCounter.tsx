// Bộ đếm ký tự dưới ô (CMP-57): "120/600", quá giới hạn thì đỏ đậm. `aria-hidden` vì giới hạn đã nằm
// trong gợi ý; đếm theo `length` như zod ở server (LIMITS, api-specification.md mục 3.8).
import { ta } from '../../i18n/t';

export default function CharCounter({ value, max }: { value: string; max: number }) {
  const n = value.length;
  return (
    <span class={n > max ? 'counter is-over' : 'counter'} aria-hidden="true">
      {ta('field.counter', { n, max })}
    </span>
  );
}
