// Các mục quản trị theo thứ tự của system-architecture.md mục 4.4 (page-specifications.md mục
// 2.4): một nguồn cho menu (AdminNav, CMP-17) và danh sách mục ở trang đầu (AdminSectionList,
// CMP-19). Chỉ là dữ liệu; lọc theo quyền ở server (`visibleSectionGroups`, `can()`), kết quả đi vào
// component qua props.
import type { AdminKey } from '../i18n/t';
import {
  ADMIN_CONTENT_HREF,
  ADMIN_GUIDES_HREF,
  ADMIN_HISTORY_HREF,
  ADMIN_READERS_HREF,
  ADMIN_SETTINGS_HREF,
  ADMIN_TOPICS_HREF,
} from './routes';

/** Mục đang mở của khung quản trị (`aria-current`). `profile`: "Hồ sơ của tôi". */
export type AdminNavKey =
  | 'home'
  | 'profile'
  | 'readers'
  | 'packages'
  | 'catalog'
  | 'topics'
  | 'guides'
  | 'content'
  | 'blessings'
  | 'media'
  | 'settings'
  | 'history';

export type AdminSection = {
  key: AdminNavKey;
  href: string;
  /** Id symbol trong sprite của AdminLayout. */
  icon: string;
  label: AdminKey;
  desc: AdminKey;
  /** Chỉ người sửa được cài đặt chung thấy (F-AD10); hiện thẻ "Chỉ chủ dự án". */
  ownerOnly?: true;
};

export type AdminSectionGroup = { title: AdminKey; items: readonly AdminSection[] };

export const ADMIN_SECTION_GROUPS: readonly AdminSectionGroup[] = [
  {
    title: 'nav.group.readers',
    items: [
      {
        key: 'readers',
        href: ADMIN_READERS_HREF,
        icon: 'i-user',
        label: 'nav.readers',
        desc: 'nav.readers.desc',
      },
      {
        key: 'packages',
        href: '/admin/packages',
        icon: 'i-tag',
        label: 'nav.packages',
        desc: 'nav.packages.desc',
      },
      {
        key: 'catalog',
        href: '/admin/catalog',
        icon: 'i-layers',
        label: 'nav.catalog',
        desc: 'nav.catalog.desc',
      },
    ],
  },
  {
    title: 'nav.group.pages',
    items: [
      {
        key: 'topics',
        href: ADMIN_TOPICS_HREF,
        icon: 'i-list',
        label: 'nav.topics',
        desc: 'nav.topics.desc',
      },
      {
        key: 'guides',
        href: ADMIN_GUIDES_HREF,
        icon: 'i-book',
        label: 'nav.guides',
        desc: 'nav.guides.desc',
      },
      {
        key: 'content',
        href: ADMIN_CONTENT_HREF,
        icon: 'i-page',
        label: 'nav.content',
        desc: 'nav.content.desc',
      },
      {
        key: 'blessings',
        href: '/admin/blessings',
        icon: 'i-quote',
        label: 'nav.blessings',
        desc: 'nav.blessings.desc',
      },
    ],
  },
  {
    title: 'nav.group.system',
    items: [
      {
        key: 'media',
        href: '/admin/media',
        icon: 'i-image',
        label: 'nav.media',
        desc: 'nav.media.desc',
      },
      {
        key: 'settings',
        href: ADMIN_SETTINGS_HREF,
        icon: 'i-settings',
        label: 'nav.settings',
        desc: 'nav.settings.desc',
        ownerOnly: true,
      },
      {
        key: 'history',
        href: ADMIN_HISTORY_HREF,
        icon: 'i-history',
        label: 'nav.history',
        desc: 'nav.history.desc',
      },
    ],
  },
];
