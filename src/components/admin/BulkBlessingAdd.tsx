// Thêm nhiều thông điệp một lúc (CMP-78, PG-20): dán vào ô, mỗi thông điệp cách nhau một dòng trống;
// giao diện gọi `POST /api/admin/blessings` lần lượt (không có API riêng, api-specification mục 6.8).
// - "Sẽ thêm n thông điệp"; đoạn quá 1.000 ký tự (VAL-17) chặn gửi và nêu rõ thứ mấy. Nút Lưu
//   `aria-disabled` (vẫn trong thứ tự Tab) nêu lý do qua `aria-describedby`; ô trống thì nút tắt.
// - Đang thêm: ProgressBar và vùng status (gắn sẵn khi trống) đọc "Đang thêm x/n"; ô chỉ đọc. Thêm
//   xong, cũng vùng đó đọc "Đã lưu n thông điệp…" (thông báo xanh không lấy focus nên không tự đọc).
// - Lỗi giữa chừng: dừng ở lỗi đầu tiên, phần chưa thêm còn lại trong ô (bấm Lưu lần nữa không thêm
//   lặp), thông báo lỗi nêu đã thêm bao nhiêu. Ô còn chữ thì trình duyệt hỏi lại khi rời trang.
// Mỗi thông điệp thêm được báo ngay cho danh sách (`onAdded`) để hiện lên đầu danh sách.
import { useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { BlessingAdminItem } from '../../shared/api-types';
import { formatInteger } from '../../shared/format';
import { LIMITS } from '../../shared/limits';
import { ActionNotice } from './EntityForm';
import { describedBy, FieldErrorText, fieldIds } from './FieldParts';
import FormNotice from './FormNotice';
import ProgressBar from './ProgressBar';
import type { ApiFailure } from './lib/api';
import { BLESSINGS_API, blessingCreateBody } from './lib/blessing-form';
import { joinBlessings, runBulkAdd, splitBlessings } from './lib/bulk-blessing';
import { saveEntity } from './lib/entity-save';
import { actionErrorOf, type ActionError } from './lib/form-state';
import { useUnloadGuard } from './lib/unload-guard';

type BulkResult =
  { kind: 'saved'; n: number; seq: number } | { kind: 'failed'; error: ActionError };

const COUNT_ID = 'bulk-count';

/** "Thông điệp thứ 2 dài 1.001 ký tự, tối đa 1.000. … Hãy rút gọn hoặc tách đôi." */
function tooLongText(items: readonly string[], tooLong: readonly number[]): string {
  const parts = tooLong.map((n) =>
    ta('blessings.bulk.tooLong', {
      n,
      len: formatInteger(items[n - 1]?.length ?? 0),
      max: formatInteger(LIMITS.blessing),
    }),
  );
  return [...parts, ta('blessings.bulk.tooLongEnd')].join(' ');
}

function submitLabel(n: number): string {
  return n > 0 ? ta('blessings.bulk.submitN', { n }) : ta('blessings.bulk.submit');
}

interface BulkBlessingAddProps {
  onAdded: (item: BlessingAdminItem) => void;
  /** Danh sách đang lọc Đang tắt: thông điệp mới (đang bật) không hiện trong đó, nói rõ trong thông báo. */
  notInFilter?: boolean;
}

export default function BulkBlessingAdd({ onAdded, notInFilter = false }: BulkBlessingAddProps) {
  const ids = fieldIds('bulk');
  const [text, setText] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  // Tăng sau mỗi lần thêm: thông báo mới (kể cả cùng loại) được gắn lại và lỗi lấy lại focus.
  const seqRef = useRef(0);
  const { items, tooLong } = splitBlessings(text);
  const running = progress !== null;
  const blocked = tooLong.length > 0;
  useUnloadGuard(() => running || text.trim() !== '');

  const submit = async () => {
    if (running || blocked || items.length === 0) return;
    const total = items.length;
    const last: { failure: ApiFailure | null } = { failure: null };
    setResult(null);
    setProgress({ done: 0, total });
    const outcome = await runBulkAdd(
      items,
      async (vi) => {
        const saved = await saveEntity<BlessingAdminItem>(
          BLESSINGS_API,
          null,
          blessingCreateBody({ text: { vi, en: '' } }),
        );
        if (!saved.ok) {
          last.failure = saved;
          return false;
        }
        onAdded(saved.data);
        return true;
      },
      (done) => setProgress({ done, total }),
    );
    setProgress(null);
    setText(joinBlessings(outcome.remaining));
    const seq = ++seqRef.current;
    if (outcome.remaining.length === 0) {
      setResult({ kind: 'saved', n: outcome.added, seq });
      return;
    }
    const title = ta('blessings.bulk.failed', {
      added: outcome.added,
      total,
      left: outcome.remaining.length,
    });
    const error = last.failure
      ? actionErrorOf(title, last.failure)
      : actionErrorOf(title, { ok: false, kind: 'server', error: null, requestId: null });
    setResult({
      kind: 'failed',
      error: { ...error, message: `${error.message} ${ta('blessings.bulk.kept')}`, seq },
    });
  };

  return (
    <details class="bulk">
      <summary>
        <svg class="icon" aria-hidden="true">
          <use href="#i-plus" />
        </svg>
        {ta('blessings.bulk.summary')}
        <svg class="icon chev" aria-hidden="true">
          <use href="#i-chevron-down" />
        </svg>
      </summary>
      <form
        class="stack bulk-body"
        noValidate
        aria-busy={running ? 'true' : undefined}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div class="field">
          <label class="label" for={ids.id}>
            {ta('blessings.bulk.label')}
          </label>
          <p class="hint" id={ids.hint}>
            {ta('blessings.bulk.hint')}
          </p>
          <textarea
            class="textarea"
            id={ids.id}
            name="bulk"
            rows={7}
            value={text}
            readOnly={running}
            aria-invalid={blocked ? 'true' : undefined}
            aria-describedby={describedBy(ids.hint, COUNT_ID, blocked && ids.err)}
            onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)}
          />
          <FieldErrorText id={ids.err} error={blocked ? tooLongText(items, tooLong) : undefined} />
          <p class="bulk-count" id={COUNT_ID} aria-live="polite">
            {items.length > 0
              ? ta('blessings.bulk.count', { n: items.length })
              : ta('blessings.bulk.countNone')}
          </p>
        </div>
        <div class="bulk-progress">
          {progress && (
            <ProgressBar
              label={ta('blessings.bulk.progressLabel')}
              percent={Math.round((progress.done / progress.total) * 100)}
            />
          )}
          {/* Vùng status gắn sẵn khi trống: "Đang thêm x/n" thêm vào sau mới được đọc. */}
          <p class="meta" role="status">
            {progress
              ? ta('blessings.bulk.progress', progress)
              : result?.kind === 'saved' && (
                  <span key={result.seq}>
                    {ta('blessings.bulk.saved', { n: result.n })}
                    {notInFilter && ` ${ta('blessings.add.notInFilter')}`}
                  </span>
                )}
          </p>
        </div>
        <div class="notices">
          {result?.kind === 'saved' && (
            <FormNotice
              key={result.seq}
              tone="success"
              title={ta('blessings.bulk.saved', { n: result.n })}
            >
              <p>
                {ta('blessings.bulk.savedBody')}
                {notInFilter && ` ${ta('blessings.add.notInFilter')}`}
              </p>
            </FormNotice>
          )}
          {result?.kind === 'failed' && (
            <ActionNotice key={result.error.seq} error={result.error} />
          )}
        </div>
        <div>
          <button
            type="submit"
            class="btn btn-gold"
            disabled={items.length === 0 && !running}
            aria-disabled={running || blocked ? 'true' : undefined}
            aria-describedby={blocked ? ids.err : undefined}
            aria-busy={running ? 'true' : undefined}
          >
            {running ? ta('form.saving') : submitLabel(items.length)}
          </button>
        </div>
      </form>
    </details>
  );
}
