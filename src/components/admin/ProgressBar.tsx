// Thanh tiến độ tải lên (CMP-52, CMP-53, CMP-55): `progressbar` có `aria-valuenow` 0–100, nhãn nêu
// tên file. Chữ phần trăm hiển thị do nơi dùng đặt cạnh thanh.
interface ProgressBarProps {
  label: string;
  percent: number;
}

export default function ProgressBar({ label, percent }: ProgressBarProps) {
  return (
    <div
      class="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div class="progress-fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
