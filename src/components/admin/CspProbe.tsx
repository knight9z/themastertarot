// TẠM (T2.6, K1): island tối giản để kiểm CSP cho phép island hydrate. T5.7 xoá file này
// cùng src/pages/csp-probe.astro khi island quản trị thật nhận việc kiểm CSP.
import { useState } from 'preact/hooks';

export default function CspProbe() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" data-csp-probe onClick={() => setCount(count + 1)}>
      <output>{count}</output>
    </button>
  );
}
