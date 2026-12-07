// Một khối của form quản trị (CMP-56): `section.panel` có tiêu đề h2 và câu dẫn
// (`.panel-head > h2.panel-title + p.panel-desc`), nối tiêu đề bằng `aria-labelledby`.
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

interface FormPanelProps {
  title: string;
  desc?: string;
  /** Lớp của phần thân: `stack` (nhiều ô, mặc định) hoặc `stack-sm`. */
  body?: 'stack' | 'stack-sm';
  children?: ComponentChildren;
}

export default function FormPanel({ title, desc, body = 'stack', children }: FormPanelProps) {
  const id = useId();
  return (
    <section class="panel" aria-labelledby={id}>
      <div class="panel-head">
        <h2 class="panel-title" id={id}>
          {title}
        </h2>
        {desc && <p class="panel-desc">{desc}</p>}
      </div>
      <div class={body}>{children}</div>
    </section>
  );
}
