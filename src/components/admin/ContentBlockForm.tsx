// Form sửa một khoá Nội dung chung (PG-19): EntityForm với một khối "Nội dung": mô tả mục, nơi hiện
// (link tab mới), trạng thái trên website, thông báo nguyên văn (BR-17, chỉ nhắc, không khoá ô), ô
// soạn (Markdown; Câu mở đầu dùng ô chữ thường, GĐ) và bản tiếng Anh. Dữ liệu ban đầu render phía
// server (không gọi API khi mở form); lưu qua `PUT /api/admin/site-content/{key}`.
// Trống (bản tiếng Việt rỗng) thì gửi `value: null`: website ẩn phần đó; riêng `scope_disclaimer`
// website dùng câu ranh giới mặc định, form chép nguyên câu đó (F-G11). Thanh toán có gợi ý không ghi
// số tài khoản (Q-M13), không chặn chữ số.
import { Fragment } from 'preact';
import { t, ta } from '../../i18n/t';
import type { SiteContentEditView, SiteContentRecord } from '../../shared/api-types';
import { LIMITS } from '../../shared/limits';
import { ADMIN_CONTENT_HREF } from '../../shared/routes';
import {
  CONTENT_WHERE,
  contentPageHref,
  type ContentPage,
  contentStateKey,
  hasDefaultContent,
  isPlainTextContent,
  isVerbatimContent,
} from '../../shared/site-content-blocks';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import EntityForm from './EntityForm';
import FormNotice from './FormNotice';
import FormPanel from './FormPanel';
import MarkdownEditor from './MarkdownEditor';
import TextField from './TextField';
import {
  contentFormSchema,
  contentFormState,
  contentRequestBody,
  contentShown,
} from './lib/content-form';
import type { ContentFormState } from './lib/content-form';
import { saveEntity } from './lib/entity-save';
import type { FieldMeta } from './lib/form-state';
import { useEntityForm } from './lib/use-entity-form';

const CONTENT_API = '/api/admin/site-content';

interface ContentBlockFormProps {
  /**
   * Dữ liệu ban đầu (`getSiteContentForEdit`) bỏ `last_saved`: email người lưu không gửi xuống
   * trình duyệt, dòng "Lưu lần cuối" render ở server.
   */
  initial: Pick<SiteContentEditView, 'record'>;
}

function fieldMeta(): FieldMeta[] {
  return [
    { path: 'value.vi', label: ta('content.field.value'), copy: true },
    { path: 'value.en', label: ta('content.field.valueEn'), copy: true },
  ];
}

/** "Hiện ở": mỗi trang một link tab mới; trang riêng của từng gói không có một link chung. */
function WherePages({ pages }: { pages: readonly ContentPage[] }) {
  return (
    <>
      {pages.map((page, i) => {
        const href = contentPageHref(page);
        const label = ta(`content.page.${page}`);
        return (
          <Fragment key={page}>
            {i > 0 && ', '}
            {href === null ? (
              label
            ) : (
              <a class="link" href={href} target="_blank" rel="noopener">
                {label}
                <span class="sr-only"> {ta('admin.newTab')}</span>
              </a>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

export default function ContentBlockForm({ initial }: ContentBlockFormProps) {
  const key = initial.record.key;
  const form = useEntityForm<ContentFormState>({
    initial: contentFormState(initial.record),
    schema: contentFormSchema(),
    save: async (value) => {
      const result = await saveEntity<SiteContentRecord>(
        CONTENT_API,
        key,
        contentRequestBody(value),
      );
      return result.ok ? { ok: true, data: contentFormState(result.data) } : result;
    },
  });

  const { value, baseline, seq } = form.state;
  const err = form.fieldError;
  const plain = isPlainTextContent(key);
  const fallback = hasDefaultContent(key);
  const pages = CONTENT_WHERE[key];
  const savedShown = contentShown(baseline);
  const willShow = contentShown(value);
  const hint = [
    ta(fallback ? 'content.field.hint.default' : 'content.field.hint.hide'),
    key === 'payment_summary' && ta('content.field.hint.payment'),
  ]
    .filter(Boolean)
    .join(' ');

  const editor = (lang: 'vi' | 'en') => {
    const path = `value.${lang}` as const;
    const common = {
      path,
      label: ta(lang === 'vi' ? 'content.field.value' : 'content.field.valueEn'),
      value: value.value[lang],
      maxLength: LIMITS.markdown,
      hint: lang === 'vi' ? hint : ta('content.field.enHint'),
      error: err(path),
      optional: lang === 'vi',
      lang: lang === 'en' ? 'en' : undefined,
    };
    const set = (text: string) => form.set(path, text);
    return plain ? (
      <TextField {...common} rows={3} onInput={set} />
    ) : (
      <MarkdownEditor {...common} rows={lang === 'vi' ? 10 : 6} errorSeq={seq} onChange={set} />
    );
  };

  return (
    <EntityForm
      form={form}
      fields={fieldMeta()}
      viewHref={savedShown || fallback ? contentPageHref(pages[0]) : null}
      savedNotice={
        savedShown
          ? undefined
          : {
              title: ta(fallback ? 'content.savedDefault.title' : 'content.savedEmpty.title'),
            }
      }
      back={{ href: ADMIN_CONTENT_HREF, label: ta('content.back') }}
    >
      <FormPanel title={ta('content.section')} desc={ta(`content.desc.${key}`)}>
        <dl class="where">
          <div class="where-row">
            <dt>{ta('content.whereLabel')}</dt>
            <dd>
              <WherePages pages={pages} />
            </dd>
          </div>
          <div class="where-row">
            <dt>{ta('content.stateLabel')}</dt>
            <dd>
              <span class="state-pill" data-on={String(willShow)}>
                {ta(contentStateKey(key, savedShown, willShow))}
              </span>
            </dd>
          </div>
        </dl>
        {isVerbatimContent(key) && (
          <FormNotice tone="info" title={ta('content.verbatim.title')}>
            <p>
              {ta(
                key === 'process_steps'
                  ? 'content.verbatim.process_steps'
                  : 'content.verbatim.reader_choice_guidance',
              )}
            </p>
          </FormNotice>
        )}
        <div class="stack-sm">
          {editor('vi')}
          {fallback && (
            // Vùng status luôn có trong trang: xoá hết chữ thì câu mặc định được đọc lên. Không dùng
            // FormNotice tone warn vì nó lấy focus khỏi ô đang gõ.
            <div role="status">
              {!willShow && (
                <div class="notice notice--warn">
                  <svg class="icon" aria-hidden="true">
                    <use href="#i-alert" />
                  </svg>
                  <div class="notice-body">
                    <p>
                      {ta('content.default.notice', {
                        text: `${t('topics.boundaryLead')} ${t('topics.boundaryDefault')}`,
                      })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
          <EnglishFieldDisclosure
            open={baseline.value.en !== ''}
            error={err('value.en')}
            errorSeq={seq}
          >
            {editor('en')}
          </EnglishFieldDisclosure>
        </div>
      </FormPanel>
    </EntityForm>
  );
}
