// Form sửa và thêm hồ sơ Reader (PG-12): EntityForm với các khối theo thứ tự của đặc tả. Dữ liệu ban
// đầu render phía server (không gọi API khi mở form); lưu qua `POST` / `PUT /api/admin/readers`.
// Thêm mới: có ô "Đường dẫn hồ sơ" (gợi ý từ tên tới khi người dùng tự sửa), tạo xong chuyển sang
// trang sửa của hồ sơ mới (`?created=1` để báo "Đã tạo hồ sơ"); không có khối Xoá.
// Không chặn quyền theo Reader (Q-A21): lời nhắc thoả thuận do trang hiện, form luôn sửa được.
import { useRef } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { LineageRecord, ReaderRecord, ToolRecord } from '../../shared/api-types';
import { LIMITS } from '../../shared/limits';
import { localize } from '../../shared/localized';
import {
  ADMIN_CATALOG_LINEAGES_HREF,
  ADMIN_CATALOG_TOOLS_HREF,
  ADMIN_READERS_HREF,
  adminReaderHref,
  readerAnchor,
} from '../../shared/routes';
import { suggestSlug } from '../../shared/slug';
import ActiveToggle from './ActiveToggle';
import { CatalogLink } from './CatalogHint';
import ChoiceList from './ChoiceList';
import DangerZone from './DangerZone';
import DeckPhotoList from './DeckPhotoList';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import EntityForm from './EntityForm';
import FormPanel from './FormPanel';
import ListEditor from './ListEditor';
import MarkdownEditor from './MarkdownEditor';
import MediaPicker from './MediaPicker';
import SelectField from './SelectField';
import TextField from './TextField';
import { adminFetch } from './lib/api';
import type { FieldMeta } from './lib/form-state';
import {
  readerFormSchema,
  readerFormState,
  readerReadiness,
  readerRequestBody,
  readerViewHref,
  selectedTools,
  type ConnectionChoice,
  type ReaderFormMode,
  type ReaderFormState,
} from './lib/reader-form';
import { useEntityForm } from './lib/use-entity-form';

const READERS_API = '/api/admin/readers';

interface ReaderFormProps {
  /**
   * Bản ghi ban đầu (`record` của `getReaderForEdit`); `null` khi thêm mới. Chỉ bản ghi, không kèm
   * `last_saved` (email người lưu không gửi xuống trình duyệt; dòng "Lưu lần cuối" render ở server).
   */
  initial: ReaderRecord | null;
  lineages: LineageRecord[];
  tools: ToolRecord[];
  mode: ReaderFormMode;
}

/** Nhãn các trường cho tóm tắt lỗi (theo path lỗi của API); `copy`: chữ sao chép được khi 409. */
function fieldMeta(): FieldMeta[] {
  return [
    { path: 'id', label: ta('reader.field.id') },
    { path: 'display_name', label: ta('reader.field.name'), copy: true },
    { path: 'lineage_id', label: ta('reader.field.lineage') },
    { path: 'thumbnail_id', label: ta('reader.section.thumbnail') },
    { path: 'short_bio.vi', label: ta('reader.field.shortBio'), copy: true },
    { path: 'short_bio.en', label: ta('reader.field.shortBioEn'), copy: true },
    { path: 'full_bio.vi', label: ta('reader.field.fullBio'), copy: true },
    { path: 'full_bio.en', label: ta('reader.field.fullBioEn'), copy: true },
    { path: 'specialties.vi', label: ta('reader.field.specialties'), copy: true },
    { path: 'suited_audience.vi', label: ta('reader.field.audience'), copy: true },
    { path: 'tool_ids', label: ta('reader.section.tools') },
    { path: 'intro_audio_id', label: ta('reader.field.intro') },
    { path: 'connection', label: ta('reader.field.connection') },
    { path: 'connection_audio_id', label: ta('reader.field.connection') },
    { path: 'deck_photo_ids', label: ta('reader.section.deck') },
    { path: 'is_active', label: ta('active.label') },
  ];
}

export default function ReaderForm({ initial, lineages, tools, mode }: ReaderFormProps) {
  const readerId = initial?.id ?? '';
  // Tạo mới: đường dẫn đi theo tên cho tới khi người dùng tự sửa ô đường dẫn.
  const idTouched = useRef(false);
  const form = useEntityForm<ReaderFormState>({
    initial: readerFormState(initial),
    schema: readerFormSchema(mode),
    save: async (value) => {
      const body = readerRequestBody(value, mode);
      const result =
        mode === 'create'
          ? await adminFetch<ReaderRecord>('POST', READERS_API, body)
          : await adminFetch<ReaderRecord>(
              'PUT',
              `${READERS_API}/${encodeURIComponent(readerId)}`,
              body,
            );
      if (!result.ok) return result;
      if (mode === 'create') form.leave(`${adminReaderHref(result.data.id)}?created=1`);
      return { ok: true, data: readerFormState(result.data) };
    },
  });

  const { value, baseline } = form.state;
  const err = form.fieldError;
  const seq = form.state.seq;
  const savedName = baseline.display_name || ta('reader.new.name');
  const chosenTools = selectedTools(value, tools);
  const lineage = lineages.find((l) => l.id === value.lineage_id);

  const remove = async () => {
    const result = await adminFetch<void>(
      'DELETE',
      `${READERS_API}/${encodeURIComponent(readerId)}`,
    );
    if (result.ok) form.leave(ADMIN_READERS_HREF);
    else form.fail(ta('reader.delete.failed'), result);
  };

  return (
    <EntityForm
      form={form}
      fields={fieldMeta()}
      submitLabel={mode === 'create' ? ta('reader.create') : undefined}
      viewHref={readerViewHref(baseline)}
      savedNotice={
        baseline.is_active
          ? undefined
          : { title: ta('reader.savedHidden.title'), body: ta('reader.savedHidden.body') }
      }
      back={{ href: ADMIN_READERS_HREF, label: ta('reader.back') }}
    >
      <FormPanel title={ta('reader.section.visible')} body="stack-sm">
        <ActiveToggle
          checked={value.is_active}
          savedActive={baseline.is_active}
          onChange={(on) => form.set('is_active', on)}
          hint={ta('reader.active.hint')}
          readiness={{ items: readerReadiness(value, tools), okText: ta('reader.ready.ok') }}
          confirmOff={{
            title: ta('reader.hide.title', { name: savedName }),
            body: (
              <>
                <p>{ta('reader.hide.body', { name: savedName })}</p>
                <p class="hint">{ta('reader.hide.form')}</p>
              </>
            ),
            cancelLabel: ta('reader.hide.cancel'),
            confirmLabel: ta('reader.hide.confirm'),
          }}
        />
      </FormPanel>

      <FormPanel title={ta('reader.section.basic')}>
        <TextField
          path="display_name"
          label={ta('reader.field.name')}
          value={value.display_name}
          hint={ta('reader.field.name.hint')}
          maxLength={LIMITS.displayName}
          error={err('display_name')}
          onInput={(name) =>
            form.update((s) => ({
              ...s,
              display_name: name,
              ...(mode === 'create' && !idTouched.current && { id: suggestSlug(name) }),
            }))
          }
        />
        {mode === 'create' && (
          <TextField
            path="id"
            label={ta('reader.field.id')}
            value={value.id}
            prefix={`#${readerAnchor('')}`}
            code
            hint={ta('reader.field.id.hint')}
            error={err('id')}
            onInput={(id) => {
              idTouched.current = true;
              form.set('id', id);
            }}
          />
        )}
        <SelectField
          path="lineage_id"
          label={ta('reader.field.lineage')}
          value={value.lineage_id}
          placeholder={ta('reader.field.lineage.placeholder')}
          options={lineages.map((l) => ({ value: l.id, label: localize(l.name, 'vi') ?? l.id }))}
          hint={
            <CatalogLink
              text={ta('reader.field.lineage.hint')}
              href={ADMIN_CATALOG_LINEAGES_HREF}
            />
          }
          error={err('lineage_id')}
          preview={
            lineage &&
            ta('reader.field.lineage.preview', {
              lineage: ta('readers.lineage', {
                name: localize(lineage.name, 'vi') ?? '',
                figure: localize(lineage.figure, 'vi') ?? '',
              }),
            })
          }
          onChange={(id) => form.set('lineage_id', id)}
        />
      </FormPanel>

      <FormPanel title={ta('reader.section.thumbnail')} desc={ta('reader.section.thumbnail.desc')}>
        <MediaPicker
          kind="image"
          card
          path="thumbnail_id"
          what={ta('reader.thumbnail.what')}
          value={value.thumbnail}
          savedId={baseline.thumbnail?.id ?? null}
          emptyNote={ta('reader.thumbnail.empty')}
          error={err('thumbnail_id')}
          onChange={(media) => form.set('thumbnail', media)}
        />
      </FormPanel>

      <FormPanel title={ta('reader.section.bio')}>
        <div class="stack-sm">
          <TextField
            path="short_bio.vi"
            label={ta('reader.field.shortBio')}
            value={value.short_bio.vi}
            rows={4}
            maxLength={LIMITS.shortText}
            hint={ta('reader.field.shortBio.hint')}
            error={err('short_bio.vi')}
            onInput={(text) => form.set('short_bio.vi', text)}
          />
          <EnglishFieldDisclosure
            open={baseline.short_bio.en !== ''}
            error={err('short_bio.en')}
            errorSeq={seq}
          >
            <TextField
              path="short_bio.en"
              label={ta('reader.field.shortBioEn')}
              value={value.short_bio.en}
              rows={3}
              lang="en"
              maxLength={LIMITS.shortText}
              hint={ta('reader.field.enHint')}
              error={err('short_bio.en')}
              onInput={(text) => form.set('short_bio.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
        <div class="stack-sm">
          <MarkdownEditor
            path="full_bio.vi"
            label={ta('reader.field.fullBio')}
            value={value.full_bio.vi}
            rows={10}
            maxLength={LIMITS.markdown}
            hint={ta('reader.field.fullBio.hint')}
            videoHint
            error={err('full_bio.vi')}
            errorSeq={seq}
            onChange={(text) => form.set('full_bio.vi', text)}
          />
          <EnglishFieldDisclosure
            open={baseline.full_bio.en !== ''}
            error={err('full_bio.en')}
            errorSeq={seq}
          >
            <MarkdownEditor
              path="full_bio.en"
              label={ta('reader.field.fullBioEn')}
              value={value.full_bio.en}
              rows={6}
              lang="en"
              maxLength={LIMITS.markdown}
              hint={ta('reader.field.fullBioEn.hint')}
              error={err('full_bio.en')}
              errorSeq={seq}
              onChange={(text) => form.set('full_bio.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
      </FormPanel>

      <FormPanel title={ta('reader.section.lists')}>
        <ListEditor
          path="specialties.vi"
          legend={ta('reader.field.specialties')}
          itemLabel={ta('reader.field.specialties')}
          addLabel={ta('reader.field.specialties.add')}
          emptyText={ta('reader.field.specialties.empty')}
          hint={ta('reader.field.specialties.hint')}
          items={value.specialties.vi}
          error={err('specialties.vi')}
          errorAt={(i) => err(`specialties.vi.${i}`)}
          onChange={(items) => form.set('specialties.vi', items)}
        />
        <ListEditor
          path="suited_audience.vi"
          legend={ta('reader.field.audience')}
          itemLabel={ta('reader.field.audience.item')}
          addLabel={ta('reader.field.audience.add')}
          emptyText={ta('reader.field.audience.empty')}
          hint={ta('reader.field.audience.hint')}
          optional
          items={value.suited_audience.vi}
          error={err('suited_audience.vi')}
          errorAt={(i) => err(`suited_audience.vi.${i}`)}
          onChange={(items) => form.set('suited_audience.vi', items)}
        />
      </FormPanel>

      <FormPanel title={ta('reader.section.tools')}>
        <ChoiceList
          path="tool_ids"
          type="checkbox"
          legend={ta('reader.field.tools')}
          hint={
            <CatalogLink text={ta('reader.field.tools.hint')} href={ADMIN_CATALOG_TOOLS_HREF} />
          }
          options={tools.map((tool) => ({
            value: tool.id,
            label: localize(tool.name, 'vi') ?? tool.id,
            sub: tool.photos.length
              ? ta('reader.tool.photos', { n: tool.photos.length })
              : ta('reader.tool.noPhotos'),
          }))}
          selected={value.tool_ids}
          error={err('tool_ids')}
          onChange={(ids) => form.set('tool_ids', ids)}
        />
      </FormPanel>

      <FormPanel title={ta('reader.section.audio')} desc={ta('reader.section.audio.desc')}>
        <div class="field">
          <p class="label">{ta('reader.field.intro')}</p>
          <MediaPicker
            kind="audio"
            path="intro_audio_id"
            what={ta('reader.intro.what')}
            value={value.intro_audio}
            savedId={baseline.intro_audio?.id ?? null}
            emptyNote={ta('reader.intro.empty')}
            error={err('intro_audio_id')}
            onChange={(media) => form.set('intro_audio', media)}
          />
          <p class="hint">{ta('reader.intro.hint')}</p>
        </div>
        <ChoiceList
          path="connection"
          type="radio"
          legend={ta('reader.field.connection')}
          hint={ta('reader.field.connection.hint')}
          options={(['same', 'own', 'none'] as const).map((choice) => ({
            value: choice,
            label: ta(`reader.connection.${choice}`),
            sub: ta(`reader.connection.${choice}.sub`),
          }))}
          selected={[value.connection]}
          error={err('connection')}
          onChange={([choice]) => form.set('connection', choice as ConnectionChoice)}
        />
        {value.connection === 'own' && (
          <MediaPicker
            kind="audio"
            path="connection_audio_id"
            what={ta('reader.connection.what')}
            value={value.connection_audio}
            savedId={baseline.connection === 'own' ? (baseline.connection_audio?.id ?? null) : null}
            error={err('connection_audio_id')}
            onChange={(media) => form.set('connection_audio', media)}
          />
        )}
      </FormPanel>

      <FormPanel title={ta('reader.section.deck')} desc={ta('reader.section.deck.desc')}>
        <DeckPhotoList
          tools={chosenTools}
          photos={value.deck_photos}
          savedIds={baseline.deck_photos.map((photo) => photo.id)}
          error={err('deck_photo_ids')}
          onChange={(photos) => form.set('deck_photos', photos)}
        />
      </FormPanel>

      {mode === 'edit' && (
        <DangerZone
          title={ta('reader.delete.title')}
          desc={ta('reader.delete.desc')}
          buttonLabel={ta('reader.delete.button', { name: savedName })}
          disabledReason={baseline.is_active ? ta('reader.delete.disabled') : undefined}
          confirm={{
            title: ta('reader.delete.confirmTitle', { name: savedName }),
            body: (
              <>
                <ul class="dlg-list">
                  <li>{ta('reader.delete.what')}</li>
                  <li>{ta('reader.delete.offerings', { name: savedName })}</li>
                  <li>{ta('reader.delete.media')}</li>
                </ul>
                <p>{ta('reader.delete.undo')}</p>
              </>
            ),
            cancelLabel: ta('reader.delete.cancel'),
            confirmLabel: ta('reader.delete.confirm'),
          }}
          onConfirm={remove}
        />
      )}
    </EntityForm>
  );
}
