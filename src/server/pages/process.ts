// Loader trang Quy trình `/quy-trinh` (api-specification.md mục 4, database-design.md mục 8):
// một `db.batch` gồm cài đặt chung và năm khoá `site_content`. `PROCESS_CONTENT_KEYS` và
// `toProcessContent` dùng lại cho khối Cách đăng ký của Trang chủ.
import type { Database } from '../db/client';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import {
  siteContentQuery,
  toSiteContent,
  type SiteContent,
} from '../modules/site-content/repository';
import type { SiteContentKey } from '../../shared/enums';
import { parseSteps } from '../../shared/guide-parse';
import type { Locale } from '../../shared/localized';
import { renderMarkdown, renderMarkdownInline } from '../../shared/markdown';
import type { ProcessContentView, ProcessPageView, ProcessStepsView } from '../../shared/views';

export const PROCESS_CONTENT_KEYS = [
  'process_steps',
  'reader_choice_guidance',
  'result_delivery',
  'energy_connection',
  'payment_summary',
] as const satisfies readonly SiteContentKey[];

/** Tách các bước theo D-07; không có danh sách thì `null` (trang hiện văn xuôi). */
export function toProcessSteps(markdown: string | null): ProcessStepsView | null {
  if (markdown === null) return null;
  const parsed = parseSteps(markdown);
  if (parsed === null) return null;
  return {
    stepsHtml: parsed.steps.map((step) => renderMarkdownInline(step) ?? ''),
    afterHtml: renderMarkdown(parsed.after),
  };
}

export function toProcessContent(content: SiteContent): ProcessContentView {
  return {
    processStepsHtml: content.html('process_steps'),
    processSteps: toProcessSteps(content.markdown('process_steps')),
    readerChoiceGuidanceHtml: content.html('reader_choice_guidance'),
    resultDeliveryHtml: content.html('result_delivery'),
    energyConnectionHtml: content.html('energy_connection'),
    paymentSummaryHtml: content.html('payment_summary'),
  };
}

export async function loadProcessPage(db: Database, locale: Locale): Promise<ProcessPageView> {
  const [settingsRows, contentRows] = await db.batch([
    siteSettingsQuery(db),
    siteContentQuery(db, PROCESS_CONTENT_KEYS),
  ]);
  return {
    ...toProcessContent(toSiteContent(contentRows, locale)),
    links: toSiteLinks(settingsRows),
  };
}
