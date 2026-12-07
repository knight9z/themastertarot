// Ô Markdown (CMP-64, DS-139): thanh công cụ (In đậm, In nghiêng, Tiêu đề nhỏ, Danh sách, Chèn link)
// và hai tab "Soạn" / "Xem trước" ngay trong ô. Xem trước dùng cùng hàm render với website
// (`renderMarkdown`, HTML thô tắt, link chỉ http(s)/mailto); dòng link video chỉ hiện khung chờ. Đây
// không phải xem trước khi xuất bản (F-AD09 là ĐX): Lưu vẫn là lên web ngay; đổi tab không tính là
// thay đổi chưa lưu.
// Tab theo mẫu WAI-ARIA Tabs (tabindex lưu động, mũi tên trái/phải, Home, End); thanh công cụ là một
// điểm dừng Tab, mũi tên chuyển giữa các nút. Ô bị đánh dấu lỗi hoặc được nhảy tới (`jumpToField`)
// khi đang xem trước thì tự về tab Soạn.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { renderMarkdown } from '../../shared/markdown';
import CharCounter from './CharCounter';
import {
  describedBy,
  FieldErrorText,
  fieldIds,
  OptionalMark,
  REVEAL_FIELD_EVENT,
} from './FieldParts';
import { applyToolbar, type ToolbarCommand } from './lib/markdown-toolbar';

type View = 'write' | 'preview';

/** Chiều cao tối đa ô soạn tự giãn theo nội dung (CMP-64: khoảng 560 px). */
const MAX_HEIGHT = 560;

const TOOLS: readonly { cmd: ToolbarCommand; glyph: 'B' | 'I' | 'H' | 'list' | 'link' }[] = [
  { cmd: 'bold', glyph: 'B' },
  { cmd: 'italic', glyph: 'I' },
  { cmd: 'heading', glyph: 'H' },
  { cmd: 'list', glyph: 'list' },
  { cmd: 'link', glyph: 'link' },
];

interface MarkdownEditorProps {
  /** Path của trường (vd. `full_bio.vi`); id ô soạn là `fieldId(path)`. */
  path: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Giới hạn ký tự (`LIMITS.markdown`): bộ đếm và câu giới hạn trong gợi ý. */
  maxLength: number;
  hint?: string;
  /** Thêm câu gợi ý chèn video (F-G07, CMP-51) cho các trường Markdown chính. */
  videoHint?: boolean;
  error?: string | undefined;
  /** Lần lưu đã báo `error` (`form.state.seq`): cùng câu lỗi ở lần lưu sau cũng về tab Soạn. */
  errorSeq?: number;
  optional?: boolean;
  /** Ô tiếng Anh: `en` (vùng xem trước giữ cùng `lang`). */
  lang?: string;
  rows?: number;
}

export default function MarkdownEditor({
  path,
  label,
  value,
  onChange,
  maxLength,
  hint,
  videoHint,
  error,
  errorSeq,
  optional,
  lang,
  rows = 8,
}: MarkdownEditorProps) {
  const ids = fieldIds(path);
  const base = useId();
  const tabId = (v: View) => `${base}-tab-${v}`;
  const panelId = (v: View) => `${base}-${v}`;
  const [view, setView] = useState<View>('write');
  const [tool, setTool] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const writePanel = useRef<HTMLDivElement>(null);
  const previewPanel = useRef<HTMLDivElement>(null);
  const tabs = useRef<Record<View, HTMLButtonElement | null>>({ write: null, preview: null });
  const tools = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);

  // Lỗi mới khi đang xem trước: về tab Soạn để thấy viền đỏ và lời nhắn.
  useEffect(() => {
    if (error) setView('write');
  }, [error, errorSeq]);

  // `jumpToField` (tóm tắt lỗi, danh sách còn thiếu) focus ô soạn ngay sau sự kiện này: hiện panel
  // Soạn trực tiếp trên DOM để focus được ngay, rồi để render đồng bộ lại trạng thái.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const reveal = () => {
      if (writePanel.current) writePanel.current.hidden = false;
      if (previewPanel.current) previewPanel.current.hidden = true;
      setView('write');
    };
    el.addEventListener(REVEAL_FIELD_EVENT, reveal);
    return () => el.removeEventListener(REVEAL_FIELD_EVENT, reveal);
  }, []);

  // Sau lệnh của thanh công cụ: đặt lại vùng chọn trong ô (giá trị mới đã vào DOM).
  useLayoutEffect(() => {
    const sel = pendingSelection.current;
    const el = area.current;
    if (!sel || !el) return;
    pendingSelection.current = null;
    el.focus();
    el.setSelectionRange(sel.start, sel.end);
  }, [value]);

  // Ô tự cao theo nội dung; về tab Soạn thì đo lại.
  useLayoutEffect(() => {
    const el = area.current;
    if (view !== 'write' || !el || !el.scrollHeight) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, MAX_HEIGHT)}px`;
  }, [value, view]);

  const select = (next: View, focus: boolean) => {
    setView(next);
    if (focus) tabs.current[next]?.focus();
  };

  const onTabKey = (e: KeyboardEvent) => {
    const order: View[] = ['write', 'preview'];
    const at = order.indexOf(view);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: order.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(order[(to + order.length) % order.length] as View, true);
  };

  const run = (cmd: ToolbarCommand) => {
    const el = area.current;
    if (!el) return;
    const next = applyToolbar(value, el.selectionStart, el.selectionEnd, cmd);
    pendingSelection.current = { start: next.selStart, end: next.selEnd };
    onChange(next.text);
  };

  const onToolKey = (e: KeyboardEvent) => {
    const last = TOOLS.length - 1;
    const to = { ArrowRight: tool + 1, ArrowLeft: tool - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + TOOLS.length) % TOOLS.length;
    setTool(next);
    tools.current[next]?.focus();
  };

  const html = view === 'preview' ? renderMarkdown(value, { videoMode: 'placeholder' }) : null;
  const hintText = [hint, videoHint && ta('md.videoHint'), ta('field.maxChars', { max: maxLength })]
    .filter(Boolean)
    .join(' ');

  const tab = (v: View) => (
    <button
      type="button"
      class="md-tab"
      role="tab"
      id={tabId(v)}
      ref={(el) => {
        tabs.current[v] = el;
      }}
      data-tab={v}
      aria-controls={panelId(v)}
      aria-selected={view === v ? 'true' : 'false'}
      tabIndex={view === v ? 0 : -1}
      onClick={() => select(v, false)}
      onKeyDown={onTabKey}
    >
      {ta(v === 'write' ? 'md.write' : 'md.preview')}
    </button>
  );

  return (
    <div class="field">
      <label class="label" for={ids.id}>
        {label}
        {optional && <OptionalMark />}
      </label>
      <div class="md" data-view={view}>
        <div class="md-tabs" role="tablist" aria-label={ta('md.tablist', { label })}>
          {tab('write')}
          {tab('preview')}
        </div>
        <div
          class="md-panel md-write"
          id={panelId('write')}
          role="tabpanel"
          aria-labelledby={tabId('write')}
          hidden={view !== 'write'}
          ref={writePanel}
        >
          <div
            class="md-toolbar"
            role="toolbar"
            aria-label={ta('md.toolbar', { label })}
            aria-controls={ids.id}
          >
            {TOOLS.map(({ cmd, glyph }, i) => (
              <button
                type="button"
                class="md-btn"
                key={cmd}
                ref={(el) => {
                  tools.current[i] = el;
                }}
                data-md={cmd}
                tabIndex={i === tool ? 0 : -1}
                aria-label={ta(`md.${cmd}` as const)}
                onClick={() => {
                  setTool(i);
                  run(cmd);
                }}
                onKeyDown={onToolKey}
              >
                {glyph === 'I' ? (
                  <em>I</em>
                ) : glyph === 'list' || glyph === 'link' ? (
                  <svg class="icon" aria-hidden="true">
                    <use href={`#i-${glyph}`} />
                  </svg>
                ) : (
                  glyph
                )}
              </button>
            ))}
          </div>
          <textarea
            class="textarea"
            id={ids.id}
            name={path}
            rows={rows}
            lang={lang}
            ref={area}
            value={value}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy(error && ids.err, ids.hint)}
            onInput={(e) => onChange((e.currentTarget as HTMLTextAreaElement).value)}
          />
        </div>
        <div
          class="md-panel md-preview"
          id={panelId('preview')}
          role="tabpanel"
          aria-labelledby={tabId('preview')}
          tabIndex={0}
          lang={lang}
          hidden={view !== 'preview'}
          ref={previewPanel}
        >
          {view === 'preview' &&
            (html ? (
              <>
                <p class="md-preview-note">{ta('md.previewNote')}</p>
                <div class="md-preview-body md-prose" dangerouslySetInnerHTML={{ __html: html }} />
              </>
            ) : (
              <div class="md-preview-body md-prose" data-empty="">
                <p class="md-pv-empty">{ta('md.previewEmpty')}</p>
              </div>
            ))}
        </div>
      </div>
      <FieldErrorText id={ids.err} error={error} />
      <div class="field-foot">
        <p class="hint" id={ids.hint}>
          {hintText}
        </p>
        <CharCounter value={value} max={maxLength} />
      </div>
    </div>
  );
}
