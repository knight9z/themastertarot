import { useState } from 'preact/hooks';

interface Props {
  start: number;
}

export default function Counter({ start }: Props) {
  const [count, setCount] = useState(start);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      <output>{count}</output>
    </button>
  );
}
