// Form sửa và thêm gói (PG-14): EntityForm với các khối theo thứ tự của đặc tả. Dữ liệu ban đầu render
// phía server (không gọi API khi mở form); lưu qua `POST` / `PUT /api/admin/packages`. Thêm mới: có ô
// "Đường dẫn trang gói" (gợi ý từ tên tới khi người dùng tự sửa), nhóm có thể chọn sẵn (từ "Thêm gói
// vào nhóm này"), tạo xong chuyển sang trang sửa của gói mới (`?created=1`); không có khối Xoá.
// Giá trống → website hiện "Liên hệ" (EX-11); không có Reader đang hiện → "Sắp ra mắt" (EX-10), chỉ
// cảnh báo, không chặn lưu. Phương pháp lấy từ PACKAGE_METHODS (không có Kinh Dịch, Q-C11).
import { useRef } from 'preact/hooks';
import { t, ta } from '../../i18n/t';
import type { PackageCategoryChoice, PackageReaderChoice } from '../../shared/admin-views';
import type { PackageRecord } from '../../shared/api-types';
import { PACKAGE_METHODS, type PackageMethod } from '../../shared/enums';
import { formatVnd } from '../../shared/format';
import { LIMITS } from '../../shared/limits';
import {
  ADMIN_CATALOG_CATEGORIES_HREF,
  ADMIN_PACKAGES_HREF,
  adminPackageHref,
  packageHref,
} from '../../shared/routes';
import { suggestSlug } from '../../shared/slug';
import ActiveToggle from './ActiveToggle';
import { CatalogLink } from './CatalogHint';
import DangerZone from './DangerZone';
import DeliverablesChoice from './DeliverablesChoice';
import EnglishFieldDisclosure from './EnglishFieldDisclosure';
import EntityForm from './EntityForm';
import FormPanel from './FormPanel';
import MarkdownEditor from './MarkdownEditor';
import MoneyField from './MoneyField';
import NumberField from './NumberField';
import OfferingChoice, { ReaderNote } from './OfferingChoice';
import RangeField from './RangeField';
import SelectField from './SelectField';
import TextField from './TextField';
import { adminFetch } from './lib/api';
import type { FieldMeta } from './lib/form-state';
import {
  packageFormSchema,
  packageFormState,
  packageReadiness,
  packageRequestBody,
  packageViewHref,
  type PackageFormMode,
  type PackageFormState,
} from './lib/package-form';
import { useEntityForm } from './lib/use-entity-form';

const PACKAGES_API = '/api/admin/packages';

interface PackageFormProps {
  /**
   * Bản ghi ban đầu (`record` của `getPackageForEdit`); `null` khi thêm mới. Chỉ bản ghi, không kèm
   * `last_saved` (email người lưu không gửi xuống trình duyệt; dòng "Lưu lần cuối" render ở server).
   */
  initial: PackageRecord | null;
  categories: PackageCategoryChoice[];
  readers: PackageReaderChoice[];
  mode: PackageFormMode;
  /** Thêm mới từ "Thêm gói vào nhóm này": nhóm chọn sẵn (trang đã kiểm là nhóm có thật). */
  defaultCategoryId?: string | null;
}

/** Nhãn các trường cho tóm tắt lỗi (theo path lỗi của API); `copy`: chữ sao chép được khi 409. */
export function fieldMeta(): FieldMeta[] {
  return [
    { path: 'is_active', label: ta('active.label') },
    { path: 'id', label: ta('package.field.id') },
    { path: 'name.vi', label: ta('package.field.name'), copy: true },
    { path: 'name.en', label: ta('package.field.nameEn'), copy: true },
    { path: 'category_id', label: ta('package.field.category') },
    { path: 'method', label: ta('package.field.method') },
    {
      path: 'price_vnd',
      label: ta('package.field.price'),
      copy: true,
      format: (v) => formatVnd(Number(v)),
    },
    { path: 'max_questions', label: ta('package.field.maxQuestions'), copy: true },
    { path: 'turnaround_days_min', label: ta('package.field.turnaround') },
    { path: 'turnaround_days_max', label: ta('package.field.turnaround') },
    { path: 'follow_up_scope.vi', label: ta('package.field.followUp'), copy: true },
    { path: 'follow_up_scope.en', label: ta('package.field.followUpEn'), copy: true },
    { path: 'deliverables', label: ta('package.section.deliverables') },
    { path: 'summary.vi', label: ta('package.field.summary'), copy: true },
    { path: 'summary.en', label: ta('package.field.summaryEn'), copy: true },
    { path: 'description.vi', label: ta('package.field.description'), copy: true },
    { path: 'description.en', label: ta('package.field.descriptionEn'), copy: true },
    { path: 'offerings', label: ta('package.section.readers') },
  ];
}

export default function PackageForm({
  initial,
  categories,
  readers,
  mode,
  defaultCategoryId = null,
}: PackageFormProps) {
  const packageId = initial?.id ?? '';
  // Tạo mới: đường dẫn đi theo tên cho tới khi người dùng tự sửa ô đường dẫn.
  const idTouched = useRef(false);
  const form = useEntityForm<PackageFormState>({
    initial: packageFormState(initial, defaultCategoryId),
    schema: packageFormSchema(mode),
    save: async (value) => {
      const body = packageRequestBody(value, mode);
      const result =
        mode === 'create'
          ? await adminFetch<PackageRecord>('POST', PACKAGES_API, body)
          : await adminFetch<PackageRecord>(
              'PUT',
              `${PACKAGES_API}/${encodeURIComponent(packageId)}`,
              body,
            );
      if (!result.ok) return result;
      if (mode === 'create') form.leave(`${adminPackageHref(result.data.id)}?created=1`);
      return { ok: true, data: packageFormState(result.data, null) };
    },
  });

  const { value, baseline } = form.state;
  const err = form.fieldError;
  const seq = form.state.seq;
  const savedName = baseline.name.vi || ta('package.new.name');
  const path = packageHref(mode === 'create' ? value.id : packageId);

  const remove = async () => {
    const result = await adminFetch<void>(
      'DELETE',
      `${PACKAGES_API}/${encodeURIComponent(packageId)}`,
    );
    if (result.ok) form.leave(ADMIN_PACKAGES_HREF);
    else form.fail(ta('package.delete.failed'), result);
  };

  return (
    <EntityForm
      form={form}
      fields={fieldMeta()}
      submitLabel={mode === 'create' ? ta('package.create') : undefined}
      viewHref={packageViewHref(baseline)}
      savedNotice={
        baseline.is_active
          ? undefined
          : { title: ta('package.savedHidden.title'), body: ta('package.savedHidden.body') }
      }
      back={{ href: ADMIN_PACKAGES_HREF, label: ta('package.back') }}
    >
      <FormPanel title={ta('package.section.visible')} body="stack-sm">
        <ActiveToggle
          checked={value.is_active}
          savedActive={baseline.is_active}
          onChange={(on) => form.set('is_active', on)}
          hint={ta('package.active.hint', { path })}
          readiness={{ items: packageReadiness(value), okText: ta('package.ready.ok') }}
          confirmOff={{
            title: ta('package.hide.title', { name: savedName }),
            body: (
              <>
                <p>{ta('package.hide.body', { path: packageHref(packageId) })}</p>
                <p class="hint">{ta('package.hide.links')}</p>
              </>
            ),
            cancelLabel: ta('package.hide.cancel'),
            confirmLabel: ta('package.hide.confirm'),
          }}
        />
        <ReaderNote readers={readers} offerings={value.offerings} />
      </FormPanel>

      <FormPanel title={ta('package.section.basic')}>
        <div class="stack-sm">
          <TextField
            path="name.vi"
            label={ta('package.field.name')}
            value={value.name.vi}
            hint={ta('package.field.name.hint')}
            maxLength={LIMITS.name}
            error={err('name.vi')}
            onInput={(name) =>
              form.update((s) => ({
                ...s,
                name: { ...s.name, vi: name },
                ...(mode === 'create' && !idTouched.current && { id: suggestSlug(name) }),
              }))
            }
          />
          <EnglishFieldDisclosure
            open={baseline.name.en !== ''}
            error={err('name.en')}
            errorSeq={seq}
          >
            <TextField
              path="name.en"
              label={ta('package.field.nameEn')}
              value={value.name.en}
              lang="en"
              maxLength={LIMITS.name}
              hint={ta('package.field.nameEn.hint')}
              error={err('name.en')}
              onInput={(text) => form.set('name.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
        {mode === 'create' && (
          <TextField
            path="id"
            label={ta('package.field.id')}
            value={value.id}
            prefix={packageHref('')}
            code
            hint={ta('package.field.id.hint')}
            error={err('id')}
            onInput={(id) => {
              idTouched.current = true;
              form.set('id', id);
            }}
          />
        )}
        <SelectField
          path="category_id"
          label={ta('package.field.category')}
          value={value.category_id}
          placeholder={ta('package.field.category.placeholder')}
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          hint={
            <CatalogLink
              text={ta('package.field.category.hint')}
              href={ADMIN_CATALOG_CATEGORIES_HREF}
            />
          }
          error={err('category_id')}
          onChange={(id) => form.set('category_id', id)}
        />
        <SelectField
          path="method"
          label={ta('package.field.method')}
          value={value.method}
          placeholder={ta('package.field.method.placeholder')}
          options={PACKAGE_METHODS.map((m) => ({ value: m, label: ta(`package.method.${m}`) }))}
          hint={ta('package.field.method.hint')}
          error={err('method')}
          onChange={(m) => form.set('method', m as PackageMethod | '')}
        />
      </FormPanel>

      <FormPanel title={ta('package.section.price')}>
        <MoneyField
          path="price_vnd"
          label={ta('package.field.price')}
          optional
          value={value.price_vnd}
          emptyPreview={
            <>
              <strong>{t('package.priceContact')}</strong>
              {ta('package.price.contactTail')}
            </>
          }
          error={err('price_vnd')}
          onChange={(price) => form.set('price_vnd', price)}
        />
        <NumberField
          path="max_questions"
          label={ta('package.field.maxQuestions')}
          optional
          unit={ta('package.field.maxQuestions.unit')}
          value={value.max_questions}
          hint={ta('package.field.maxQuestions.hint')}
          preview={(n) =>
            n === null ? null : <strong>{t('package.maxQuestions', { count: n })}</strong>
          }
          error={err('max_questions')}
          onChange={(n) => form.set('max_questions', n)}
        />
        <RangeField
          legend={ta('package.field.turnaround')}
          minPath="turnaround_days_min"
          maxPath="turnaround_days_max"
          min={value.turnaround_days_min}
          max={value.turnaround_days_max}
          unit={ta('package.field.turnaround.unit')}
          hint={ta('package.field.turnaround.hint')}
          preview={(min, max) => (
            <strong>
              {min === max
                ? t('package.turnaroundExact', { days: min })
                : t('package.turnaround', { min, max })}
            </strong>
          )}
          error={err('turnaround_days_min') ?? err('turnaround_days_max')}
          onChange={(min, max) =>
            form.update((s) => ({ ...s, turnaround_days_min: min, turnaround_days_max: max }))
          }
        />
        <div class="stack-sm">
          <TextField
            path="follow_up_scope.vi"
            label={ta('package.field.followUp')}
            optional
            value={value.follow_up_scope.vi}
            rows={3}
            maxLength={LIMITS.shortText}
            hint={ta('package.field.followUp.hint')}
            error={err('follow_up_scope.vi')}
            onInput={(text) => form.set('follow_up_scope.vi', text)}
          />
          <EnglishFieldDisclosure
            open={baseline.follow_up_scope.en !== ''}
            error={err('follow_up_scope.en')}
            errorSeq={seq}
          >
            <TextField
              path="follow_up_scope.en"
              label={ta('package.field.followUpEn')}
              value={value.follow_up_scope.en}
              rows={3}
              lang="en"
              maxLength={LIMITS.shortText}
              hint={ta('package.field.enHint')}
              error={err('follow_up_scope.en')}
              onInput={(text) => form.set('follow_up_scope.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
      </FormPanel>

      <FormPanel title={ta('package.section.deliverables')}>
        <DeliverablesChoice
          selected={value.deliverables}
          error={err('deliverables')}
          onChange={(items) => form.set('deliverables', items)}
        />
      </FormPanel>

      <FormPanel title={ta('package.section.intro')}>
        <div class="stack-sm">
          <TextField
            path="summary.vi"
            label={ta('package.field.summary')}
            value={value.summary.vi}
            rows={3}
            maxLength={LIMITS.shortText}
            hint={ta('package.field.summary.hint')}
            error={err('summary.vi')}
            onInput={(text) => form.set('summary.vi', text)}
          />
          <EnglishFieldDisclosure
            open={baseline.summary.en !== ''}
            error={err('summary.en')}
            errorSeq={seq}
          >
            <TextField
              path="summary.en"
              label={ta('package.field.summaryEn')}
              value={value.summary.en}
              rows={3}
              lang="en"
              maxLength={LIMITS.shortText}
              hint={ta('package.field.enHint')}
              error={err('summary.en')}
              onInput={(text) => form.set('summary.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
        <div class="stack-sm">
          <MarkdownEditor
            path="description.vi"
            label={ta('package.field.description')}
            value={value.description.vi}
            rows={10}
            maxLength={LIMITS.markdown}
            hint={ta('package.field.description.hint')}
            videoHint
            error={err('description.vi')}
            errorSeq={seq}
            onChange={(text) => form.set('description.vi', text)}
          />
          <EnglishFieldDisclosure
            open={baseline.description.en !== ''}
            error={err('description.en')}
            errorSeq={seq}
          >
            <MarkdownEditor
              path="description.en"
              label={ta('package.field.descriptionEn')}
              value={value.description.en}
              rows={6}
              lang="en"
              maxLength={LIMITS.markdown}
              hint={ta('package.field.descriptionEn.hint')}
              error={err('description.en')}
              errorSeq={seq}
              onChange={(text) => form.set('description.en', text)}
            />
          </EnglishFieldDisclosure>
        </div>
      </FormPanel>

      <FormPanel title={ta('package.section.readers')} desc={ta('package.section.readers.desc')}>
        <OfferingChoice
          readers={readers}
          offerings={value.offerings}
          error={err('offerings')}
          onChange={(offerings) => form.set('offerings', offerings)}
        />
      </FormPanel>

      {mode === 'edit' && (
        <DangerZone
          title={ta('package.delete.title')}
          desc={ta('package.delete.desc')}
          buttonLabel={ta('package.delete.button', { name: savedName })}
          disabledReason={baseline.is_active ? ta('package.delete.disabled') : undefined}
          confirm={{
            title: ta('package.delete.confirmTitle', { name: savedName }),
            body: (
              <>
                <ul class="dlg-list">
                  <li>{ta('package.delete.what')}</li>
                  <li>{ta('package.delete.path', { path: packageHref(packageId) })}</li>
                  <li>{ta('package.delete.readers')}</li>
                </ul>
                <p>{ta('package.delete.undo')}</p>
              </>
            ),
            cancelLabel: ta('package.delete.cancel'),
            confirmLabel: ta('package.delete.confirm'),
          }}
          onConfirm={remove}
        />
      )}
    </EntityForm>
  );
}
