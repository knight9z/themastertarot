import { localizedPath } from '../i18n/routes';
import type { GuideMethod } from './enums';

export const READER_LIST_HREF = `${localizedPath('about', 'vi')}#reader`;

export const readerAnchor = (id: string): string => `reader-${id}`;

export const packageHref = (id: string): string => `${localizedPath('services', 'vi')}/${id}`;

export const GUIDE_ANCHORS: Record<GuideMethod, string> = {
  tarot: 'tarot',
  astrology: 'ban-do-sao',
  i_ching: 'kinh-dich',
};
