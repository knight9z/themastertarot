// Lời nhắc bình tĩnh ngay dưới ô tên chủ đề khi tên là chủ đề tình cảm (CMP-74; VAL-15, BR-01,
// F-G11): nền vàng nhạt, không đỏ; gợi ý dùng "Gia đình" hoặc "Các mối quan hệ". Ô gắn
// `aria-describedby` tới hộp này (TextField prop `rule`). Không nói gì về quan hệ vợ chồng (Q-A01).
import { ta } from '../../i18n/t';

export default function RuleMessage({ id }: { id: string }) {
  return (
    <div class="rule-msg" id={id}>
      <svg class="icon" aria-hidden="true">
        <use href="#i-boundary" />
      </svg>
      <div>
        <p class="rule-title">{ta('rule.title')}</p>
        <p>{ta('rule.body')}</p>
      </div>
    </div>
  );
}
