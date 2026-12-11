// Form sửa một hướng dẫn trải bài (PG-18): EntityForm với các khối theo thứ tự của đặc tả (thông tin
// chung, phần mở đầu, Cách 1, Cách 2, ảnh infographic). Dữ liệu ban đầu render phía server (không gọi
// API khi mở form); lưu qua `PUT /api/admin/draw-guides/{method}` theo `method` của API (đường dẫn
// quản trị dùng slug khác, D-04). Đúng ba hướng dẫn tạo sẵn: không có thêm hay xoá.
// Website hiện mục khi và chỉ khi Cách 1 có nội dung; trống thì ẩn cả mục (DS-134: không ghi "đang
// cập nhật"). Hướng dẫn đang trống có thông báo ở đầu form; lưu khi trống thì câu thành công nói
// website ẩn mục này. Tarot có hộp mẹo định dạng dòng số lá (D-07, Q-C04).
import type { ComponentChildren } from 'preact';
import { ta } from '../../i18n/t';
import type { DrawGuideRecord, GuideEditView } from '../../shared/api-types';
import type { GuideMethod } from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import { ADMIN_GUIDES_HREF, guidePublicHref } from '../../shared/routes';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import EntityForm from './EntityForm';
import FormNotice from './FormNotice';
import FormPanel from './FormPanel';
import MarkdownEditor from './MarkdownEditor';
import PhotoRows from './PhotoRows';
import TextField from './TextField';
import { saveEntity } from './lib/entity-save';
import type { FieldMeta } from './lib/form-state';
import {
  guideFormSchema,
  guideFormState,
  guideRequestBody,
  guideShown,
  type GuideFormState,
} from './lib/guide-form';
import { useEntityForm, type EntityFormApi } from './lib/use-entity-form';

const GUIDES_API = '/api/admin/draw-guides';

interface GuideFormProps {
  /**
   * Dữ liệu ban đầu (`getGuideForEdit`) bỏ `last_saved`: email người lưu không gửi xuống trình
   * duyệt, dòng "Lưu lần cuối" render ở server.
   */
  initial: Pick<GuideEditView, 'record' | 'infographics'>;
}

/** Nhãn các trường cho tóm tắt lỗi (theo path lỗi của API); `copy`: chữ sao chép được khi 409. */
function fieldMeta(): FieldMeta[] {
  return [
    { path: 'title.vi', label: ta('guide.field.title'), copy: true },
    { path: 'title.en', label: ta('guide.field.titleEn'), copy: true },
    { path: 'author', label: ta('guide.field.author'), copy: true },
    { path: 'body.vi', label: ta('guide.field.body'), copy: true },
    { path: 'body.en', label: ta('guide.field.bodyEn'), copy: true },
    { path: 'option_reader_draws.vi', label: ta('guide.section.readerDraws'), copy: true },
    { path: 'option_reader_draws.en', label: ta('guide.field.readerDrawsEn'), copy: true },
    { path: 'option_self_draw.vi', label: ta('guide.section.selfDraw'), copy: true },
    { path: 'option_self_draw.en', label: ta('guide.field.selfDrawEn'), copy: true },
    { path: 'infographic_ids', label: ta('guide.section.infographics') },
  ];
}

/** Hộp mẹo dưới Cách 2 của Tarot: mẫu dòng số lá mà website vẽ thành lá bài nhỏ (CMP-44). */
function TarotCountTip() {
  return (
    <div class="format-tip">
      <p>
        <strong>{ta('guide.tip.title')}</strong> {ta('guide.tip.body')}
      </p>
      <ul>
        <li>
          <code>{ta('guide.tip.format')}</code>
        </li>
        <li>
          <code>{ta('guide.tip.example')}</code>
        </li>
      </ul>
      <p>{ta('guide.tip.pending')}</p>
    </div>
  );
}

/** Ô Markdown kèm bản tiếng Anh trong phần mở rộng. */
function MarkdownPair({
  form,
  path,
  label,
  labelEn,
  hint,
  videoHint,
  extra,
}: {
  form: EntityFormApi<GuideFormState>;
  path: 'body' | 'option_reader_draws' | 'option_self_draw';
  label: string;
  labelEn: string;
  hint: string;
  videoHint?: boolean;
  extra?: ComponentChildren;
}) {
  const { value, baseline, seq } = form.state;
  const err = form.fieldError;
  return (
    <div class="stack-sm">
      <MarkdownEditor
        path={`${path}.vi`}
        label={label}
        optional
        value={value[path].vi}
        rows={8}
        maxLength={LIMITS.markdown}
        hint={hint}
        videoHint={videoHint}
        error={err(`${path}.vi`)}
        errorSeq={seq}
        onChange={(text) => form.set(`${path}.vi`, text)}
      />
      {extra}
      <EnglishFieldDisclosure
        open={baseline[path].en !== ''}
        error={err(`${path}.en`)}
        errorSeq={seq}
      >
        <MarkdownEditor
          path={`${path}.en`}
          label={labelEn}
          value={value[path].en}
          rows={5}
          lang="en"
          maxLength={LIMITS.markdown}
          hint={ta('guide.field.enHint')}
          error={err(`${path}.en`)}
          errorSeq={seq}
          onChange={(text) => form.set(`${path}.en`, text)}
        />
      </EnglishFieldDisclosure>
    </div>
  );
}

export default function GuideForm({ initial }: GuideFormProps) {
  const method: GuideMethod = initial.record.method;
  const form = useEntityForm<GuideFormState>({
    initial: guideFormState(initial.record, initial.infographics),
    schema: guideFormSchema(),
    save: async (value) => {
      const result = await saveEntity<DrawGuideRecord>(GUIDES_API, method, guideRequestBody(value));
      if (!result.ok) return result;
      // API trả id ảnh; ảnh để xem trước lấy từ chính danh sách vừa gửi.
      return { ok: true, data: guideFormState(result.data, value.infographics) };
    },
  });

  const { value, baseline } = form.state;
  const err = form.fieldError;
  const seq = form.state.seq;
  const methodName = ta(`guide.method.${method}`);
  const publicHref = guidePublicHref(method);
  const savedShown = guideShown(baseline);
  const willShow = guideShown(value);
  const stateText =
    willShow === savedShown
      ? ta(savedShown ? 'guides.state.shown' : 'guides.state.empty')
      : ta(willShow ? 'guide.state.willShow' : 'guide.state.willHide');

  return (
    <>
      {!savedShown && (
        <FormNotice tone="info" class="page-note" title={ta('guide.empty.title')}>
          <p>{ta('guide.empty.body')}</p>
        </FormNotice>
      )}
      <EntityForm
        form={form}
        fields={fieldMeta()}
        viewHref={savedShown ? publicHref : null}
        savedNotice={
          savedShown
            ? undefined
            : { title: ta('guide.savedEmpty.title'), body: ta('guide.savedEmpty.body') }
        }
        back={{ href: ADMIN_GUIDES_HREF, label: ta('guide.back') }}
      >
        <FormPanel title={ta('guide.section.info')}>
          <dl class="where">
            <div class="where-row">
              <dt>{ta('guide.where')}</dt>
              <dd>
                <a class="link" href={publicHref} target="_blank" rel="noopener">
                  {ta('guide.where.link', { method: methodName })}
                  <span class="sr-only"> {ta('admin.newTab')}</span>
                </a>
              </dd>
            </div>
            <div class="where-row">
              <dt>{ta('guide.state')}</dt>
              <dd>
                <span class="state-pill" data-on={String(willShow)}>
                  {stateText}
                </span>
              </dd>
            </div>
          </dl>
          <div class="stack-sm">
            <TextField
              path="title.vi"
              label={ta('guide.field.title')}
              value={value.title.vi}
              maxLength={LIMITS.name}
              hint={ta('guide.field.title.hint')}
              error={err('title.vi')}
              onInput={(text) => form.set('title.vi', text)}
            />
            <EnglishFieldDisclosure
              open={baseline.title.en !== ''}
              error={err('title.en')}
              errorSeq={seq}
            >
              <TextField
                path="title.en"
                label={ta('guide.field.titleEn')}
                value={value.title.en}
                lang="en"
                maxLength={LIMITS.name}
                hint={ta('guide.field.enHint')}
                error={err('title.en')}
                onInput={(text) => form.set('title.en', text)}
              />
            </EnglishFieldDisclosure>
          </div>
          <TextField
            path="author"
            label={ta('guide.field.author')}
            optional
            value={value.author}
            maxLength={LIMITS.name}
            hint={ta(`guide.field.author.hint.${method}`)}
            error={err('author')}
            onInput={(text) => form.set('author', text)}
          />
        </FormPanel>

        <FormPanel title={ta('guide.section.body')} desc={ta('guide.section.body.desc')}>
          <MarkdownPair
            form={form}
            path="body"
            label={ta('guide.field.body')}
            labelEn={ta('guide.field.bodyEn')}
            hint={ta('guide.field.body.hint')}
            videoHint
          />
        </FormPanel>

        <FormPanel title={ta('guide.section.readerDraws')} desc={ta('guide.section.option.desc')}>
          <MarkdownPair
            form={form}
            path="option_reader_draws"
            label={ta('guide.field.readerDraws')}
            labelEn={ta('guide.field.readerDrawsEn')}
            hint={ta('guide.field.readerDraws.hint')}
          />
        </FormPanel>

        <FormPanel title={ta('guide.section.selfDraw')} desc={ta('guide.section.option.desc')}>
          <MarkdownPair
            form={form}
            path="option_self_draw"
            label={ta('guide.field.selfDraw')}
            labelEn={ta('guide.field.selfDrawEn')}
            hint={ta('guide.field.selfDraw.hint')}
            extra={method === 'tarot' && <TarotCountTip />}
          />
        </FormPanel>

        <FormPanel
          title={ta('guide.section.infographics')}
          desc={ta('guide.section.infographics.desc')}
        >
          <PhotoRows
            path="infographic_ids"
            legend={ta('guide.section.infographics')}
            optional
            photos={value.infographics}
            savedIds={baseline.infographics.map((photo) => photo.id)}
            emptyText={ta('guide.infographics.empty')}
            hint={ta('guide.infographics.hint')}
            error={err('infographic_ids')}
            onChange={(photos) => form.set('infographics', photos)}
          />
        </FormPanel>
      </EntityForm>
    </>
  );
}
