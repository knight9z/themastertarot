// Khung quản trị và trang đầu (T5.7; PG-10, PG-12 đầu trang, PG-24 404; CMP-02, CMP-17–CMP-19,
// CMP-76, CMP-83–CMP-85). Dữ liệu trang đầu đọc ở frontmatter (loadAdminHome, test workers);
// ở đây render component với dữ liệu đã dựng sẵn.
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import AdminHomeContent from '../../src/components/admin/AdminHomeContent.astro';
import AdminPageHead from '../../src/components/admin/AdminPageHead.astro';
import GateShell from '../../src/components/admin/GateShell.astro';
import FormNotice, { LoadError } from '../../src/components/admin/FormNotice';
import AdminLayout from '../../src/layouts/AdminLayout.astro';
import RestPage from '../../src/pages/admin/[...rest].astro';
import { visibleSectionGroups } from '../../src/server/admin/sections';
import type { AdminHomeView } from '../../src/shared/admin-views';
import type { AdminUser } from '../../src/shared/api-types';
import { LOGOUT_HREF } from '../../src/shared/routes';
import { renderComponent, renderPage } from './helpers/render';
import { parse } from 'node-html-parser';

const text = (el: HTMLElement | null | undefined) => el?.text.replace(/\s+/g, ' ').trim() ?? '';

function links(root: HTMLElement, label: string): HTMLElement[] {
  return root.querySelectorAll('a').filter((a) => text(a).startsWith(label));
}

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

const MEO: AdminUser = {
  id: 2,
  email: 'meo@example.vn',
  displayName: 'Mèo',
  role: 'reader',
  readerId: 'meo',
};

const UNLINKED: AdminUser = { ...MEO, id: 3, email: 'moi@example.vn', readerId: null };

const OWNER_VIEW: AdminHomeView = {
  greetingName: null,
  myProfile: null,
  unlinked: false,
  agreementNote: false,
  sections: visibleSectionGroups(OWNER),
};

const MEO_VIEW: AdminHomeView = {
  greetingName: 'Mèo',
  myProfile: {
    id: 'meo',
    displayName: 'Mèo',
    thumbnailUrl: 'https://media.example.test/images/a.webp',
    isActive: true,
    lastSaved: { at: '02/12/2026 08:05', by: 'Mèo' },
  },
  unlinked: false,
  agreementNote: true,
  sections: visibleSectionGroups(MEO),
};

const UNLINKED_VIEW: AdminHomeView = {
  greetingName: 'Mèo',
  myProfile: null,
  unlinked: true,
  agreementNote: true,
  sections: visibleSectionGroups(UNLINKED),
};

const renderLayout = (user: AdminUser, current: string | null = 'home') =>
  renderComponent(AdminLayout, { title: 'Trang đầu', user, current });

describe('AdminLayout', () => {
  it('head: noindex, title theo PG-10; một main#main, một nav#admin-nav, skip link', async () => {
    const root = await renderLayout(OWNER);
    expect(root.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(text(root.querySelector('title'))).toBe('Trang đầu | Quản trị The Masters Tarot');
    expect(root.querySelectorAll('main#main')).toHaveLength(1);
    expect(root.querySelectorAll('nav#admin-nav')).toHaveLength(1);
    expect(root.querySelector('a.skip-link')?.getAttribute('href')).toBe('#main');
    expect(root.querySelector('body')?.classList.contains('is-gated')).toBe(false);
    expect(root.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/favicon.svg');
  });

  it('khung trang chặn (GateShell) cũng có favicon', async () => {
    const root = await renderComponent(GateShell, { title: 'Chưa đăng nhập' });
    expect(root.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/favicon.svg');
  });

  it('thanh trên: wordmark và nhãn Quản trị như trang chặn, link về /admin; email và vai trò', async () => {
    const root = await renderLayout(OWNER);
    const brand = root.querySelector('.admin-bar a.brand');
    expect(brand?.getAttribute('href')).toBe('/admin');
    expect(text(brand?.querySelector('.wordmark'))).toBe('The Masters Tarot');
    expect(text(brand?.querySelector('.brand-tag'))).toBe('Quản trị');
    expect(text(root.querySelector('.bar-user .user-email'))).toBe('owner@example.vn');
    expect(text(root.querySelector('.bar-user .user-role'))).toBe('Chủ dự án');
    expect(root.querySelector('.bar-logout')?.getAttribute('href')).toBe(LOGOUT_HREF);
  });

  it('gắn Snackbar đúng một lần; nút Menu là island, link menu render phía server', async () => {
    const root = await renderLayout(OWNER);
    expect(root.querySelectorAll('.toast')).toHaveLength(1);
    expect(root.querySelectorAll('[role="status"].toast')).toHaveLength(1);
    expect(root.querySelectorAll('astro-island').length).toBeGreaterThanOrEqual(2);
    // Link menu nằm ngoài island: có trong HTML khi không có JS.
    expect(root.querySelector('#admin-nav')?.closest('astro-island')).toBeNull();
  });

  it('menu owner: đúng thứ tự, có Cài đặt chung, không có Hồ sơ của tôi; mục hiện tại aria-current', async () => {
    const root = await renderLayout(OWNER, 'readers');
    const nav = root.querySelector('#admin-nav')!;
    const labels = nav.querySelectorAll('.nav-list .nav-link').map(text);
    expect(labels).toEqual([
      'Trang đầu',
      'Reader',
      'Gói dịch vụ',
      'Danh mục',
      'Chủ đề',
      'Hướng dẫn trải bài',
      'Nội dung chung',
      'Thông điệp vũ trụ',
      'Thư viện ảnh và audio',
      'Cài đặt chung',
      'Nhật ký thay đổi',
    ]);
    expect(nav.querySelectorAll('.nav-group-title').map(text)).toEqual([
      'Reader và gói',
      'Nội dung trang',
      'Tệp và hệ thống',
    ]);
    expect(links(nav, 'Cài đặt chung')[0]?.getAttribute('href')).toBe('/admin/settings');
    const current = nav.querySelectorAll('[aria-current]');
    expect(current).toHaveLength(1);
    expect(current[0]?.getAttribute('aria-current')).toBe('page');
    expect(current[0]?.getAttribute('href')).toBe('/admin/readers');
  });

  it('chân menu: email và vai trò, Xem website mở tab mới, Đăng xuất tới /cdn-cgi/access/logout', async () => {
    const root = await renderLayout(OWNER);
    const foot = root.querySelector('#admin-nav .nav-foot')!;
    expect(text(foot.querySelector('.nav-user'))).toContain('owner@example.vn');
    const site = links(foot, 'Xem website')[0];
    expect(site?.getAttribute('href')).toBe('/');
    expect(site?.getAttribute('target')).toBe('_blank');
    expect(site?.getAttribute('rel')).toBe('noopener');
    expect(text(site?.querySelector('.sr-only'))).toBe('(mở tab mới)');
    expect(links(foot, 'Đăng xuất')[0]?.getAttribute('href')).toBe('/cdn-cgi/access/logout');
  });

  it('menu Reader gắn meo: có Hồ sơ của tôi → /admin/readers/meo, không có Cài đặt chung', async () => {
    const root = await renderLayout(MEO, 'profile');
    const nav = root.querySelector('#admin-nav')!;
    const mine = links(nav, 'Hồ sơ của tôi')[0];
    expect(mine?.getAttribute('href')).toBe('/admin/readers/meo');
    expect(mine?.getAttribute('aria-current')).toBe('page');
    expect(links(nav, 'Cài đặt chung')).toHaveLength(0);
    expect(text(root.querySelector('.bar-user .user-role'))).toBe('Reader');
  });

  it('Reader chưa gắn hồ sơ: không có Hồ sơ của tôi; trang không có mục hiện tại', async () => {
    const root = await renderLayout(UNLINKED, null);
    expect(links(root.querySelector('#admin-nav')!, 'Hồ sơ của tôi')).toHaveLength(0);
    expect(root.querySelectorAll('#admin-nav [aria-current]')).toHaveLength(0);
  });

  it('page--wide khi wide', async () => {
    const root = await renderComponent(AdminLayout, {
      title: 'x',
      user: OWNER,
      current: 'home',
      wide: true,
    });
    expect(root.querySelector('main#main > .page')?.classList.contains('page--wide')).toBe(true);
  });
});

describe('AdminHomeContent (PG-10)', () => {
  it('owner: "Chào bạn", có Cài đặt chung kèm thẻ "Chỉ chủ dự án", không có thẻ hồ sơ', async () => {
    const root = await renderComponent(AdminHomeContent, { view: OWNER_VIEW });
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(text(root.querySelector('h1'))).toBe('Chào bạn');
    expect(text(root.querySelector('.page-lead'))).toContain(
      'Bấm Lưu là nội dung lên website ngay',
    );
    expect(root.querySelector('.mine')).toBeNull();
    expect(root.querySelector('.notice')).toBeNull();

    const groups = root.querySelectorAll('section.sec-group');
    expect(groups.map((g) => text(g.querySelector('h2')))).toEqual([
      'Reader và gói',
      'Nội dung trang',
      'Tệp và hệ thống',
    ]);
    const settings = links(root, 'Cài đặt chung')[0];
    expect(settings?.getAttribute('href')).toBe('/admin/settings');
    expect(text(settings?.querySelector('.tag'))).toBe('Chỉ chủ dự án');
    expect(text(settings?.querySelector('.sec-desc'))).not.toBe('');
    expect(root.querySelectorAll('.sec-link')).toHaveLength(10);

    const site = links(root.querySelector('.page-foot')!, 'Xem website')[0];
    expect(site?.getAttribute('target')).toBe('_blank');
  });

  it('Reader gắn meo: MyProfileCard (ảnh, tên, trạng thái, lần lưu cuối, Sửa hồ sơ của tôi), nhắc Q-A21, không có Cài đặt chung', async () => {
    const root = await renderComponent(AdminHomeContent, { view: MEO_VIEW });
    expect(text(root.querySelector('h1'))).toBe('Chào Mèo');
    const card = root.querySelector('.mine')!;
    expect(card).not.toBeNull();
    expect(card.querySelector('img')?.getAttribute('src')).toBe(
      'https://media.example.test/images/a.webp',
    );
    expect(text(card.querySelector('.mine-kicker'))).toBe('Hồ sơ của tôi');
    expect(text(card.querySelector('.mine-name'))).toBe('Mèo');
    expect(card.querySelector('.state-pill')?.getAttribute('data-on')).toBe('true');
    expect(text(card.querySelector('.state-pill'))).toBe('Đang hiện trên website');
    expect(text(card.querySelector('.meta'))).toBe('Lưu lần cuối 02/12/2026 08:05 bởi Mèo');
    expect(links(card, 'Sửa hồ sơ của tôi')[0]?.getAttribute('href')).toBe('/admin/readers/meo');
    const view = links(card, 'Xem trên website')[0];
    expect(view?.getAttribute('href')).toBe('/ve-chung-toi#reader-meo');
    expect(view?.getAttribute('target')).toBe('_blank');

    expect(links(root, 'Cài đặt chung')).toHaveLength(0);
    expect(root.querySelectorAll('.sec-link')).toHaveLength(9);
    const note = root.querySelectorAll('.notice--info').map(text).join(' ');
    expect(note).toContain('mỗi Reader chỉ sửa hồ sơ của mình');
    expect(text(root)).not.toContain('chưa gắn với hồ sơ Reader nào');
  });

  it('hồ sơ đang ẩn, chưa có ảnh, chưa lưu lần nào: chấm trạng thái tắt, không có dòng lưu', async () => {
    const view: AdminHomeView = {
      ...MEO_VIEW,
      myProfile: { ...MEO_VIEW.myProfile!, thumbnailUrl: null, isActive: false, lastSaved: null },
    };
    const card = (await renderComponent(AdminHomeContent, { view })).querySelector('.mine')!;
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.mine-thumb')).not.toBeNull();
    expect(card.querySelector('.state-pill')?.getAttribute('data-on')).toBe('false');
    expect(card.querySelector('.meta')).toBeNull();
  });

  it('Reader chưa gắn hồ sơ: thông báo info thay thẻ', async () => {
    const root = await renderComponent(AdminHomeContent, { view: UNLINKED_VIEW });
    expect(root.querySelector('.mine')).toBeNull();
    const notice = root
      .querySelectorAll('.notice--info')
      .find((n) => text(n).includes('Tài khoản của bạn chưa gắn với hồ sơ Reader nào'));
    expect(notice).toBeDefined();
    expect(text(notice?.querySelector('.notice-title'))).toBe(
      'Tài khoản của bạn chưa gắn với hồ sơ Reader nào',
    );
    expect(text(notice)).toContain('Bạn vẫn mở được hồ sơ trong mục Reader.');
    const open = links(notice!, 'Mở danh sách Reader')[0];
    expect(open?.getAttribute('href')).toBe('/admin/readers');
    expect(open?.closest('.notice-actions')).not.toBeNull();
  });
});

describe('/admin/[...rest]: 404 trong khung (PG-24)', () => {
  it('status 404, giữ khung và menu, thẻ AccessGate 404 với "Về trang đầu quản trị"', async () => {
    const res = await renderPage(RestPage, {
      locals: { user: OWNER, requestId: 'req-404' },
      url: 'https://example.com/admin/khong-co',
    });
    expect(res.status).toBe(404);
    const root = parse(await res.text());
    expect(root.querySelector('#admin-nav')).not.toBeNull();
    expect(root.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelectorAll('main#main')).toHaveLength(1);
    const card = root.querySelector('main#main .gate-card.gate-card--inline')!;
    expect(text(card.querySelector('h1'))).toBe('Không tìm thấy mục này');
    expect(links(card, 'Về trang đầu quản trị')[0]?.getAttribute('href')).toBe('/admin');
    expect(text(root.querySelector('title'))).toBe(
      'Không tìm thấy mục này | Quản trị The Masters Tarot',
    );
    expect(root.querySelectorAll('#admin-nav [aria-current]')).toHaveLength(0);
  });
});

describe('AdminPageHead (CMP-18)', () => {
  it('link quay lại, h1, câu dẫn, "Lưu lần cuối … bởi …"', async () => {
    const root = await renderComponent(AdminPageHead, {
      title: 'Hồ sơ Mèo',
      lead: 'Câu dẫn',
      back: { label: 'Danh sách Reader', href: '/admin/readers' },
      lastSaved: { at: '02/12/2026 00:30', by: 'a@x' },
    });
    expect(links(root, 'Danh sách Reader')[0]?.getAttribute('href')).toBe('/admin/readers');
    expect(text(root.querySelector('h1.page-title'))).toBe('Hồ sơ Mèo');
    expect(text(root.querySelector('.page-lead'))).toBe('Câu dẫn');
    expect(text(root.querySelector('.meta'))).toBe('Lưu lần cuối 02/12/2026 00:30 bởi a@x');
  });

  it('bản ghi mới (lastSaved null): không có dòng lưu, không có link quay lại khi không truyền', async () => {
    const root = await renderComponent(AdminPageHead, { title: 'Thêm Reader', lastSaved: null });
    expect(root.querySelector('.meta')).toBeNull();
    expect(root.querySelector('a.back')).toBeNull();
    expect(root.querySelector('.page-lead')).toBeNull();
  });
});

describe('FormNotice và LoadError (CMP-84, CMP-85)', () => {
  it('error: role=alert, tabindex=-1; success, info: không lấy focus, không phải alert', async () => {
    const error = await renderComponent(FormNotice, { tone: 'error', title: 'Lỗi' });
    const box = error.querySelector('.notice')!;
    expect(box.classList.contains('notice--error')).toBe(true);
    expect(box.getAttribute('role')).toBe('alert');
    expect(box.getAttribute('tabindex')).toBe('-1');
    expect(text(box.querySelector('.notice-title'))).toBe('Lỗi');

    for (const tone of ['success', 'info'] as const) {
      const root = await renderComponent(FormNotice, { tone, title: 'x' });
      const el = root.querySelector('.notice')!;
      expect(el.classList.contains(`notice--${tone}`)).toBe(true);
      expect(el.getAttribute('role')).not.toBe('alert');
      expect(el.hasAttribute('tabindex')).toBe(false);
    }
  });

  it('LoadError mất mạng: lời thường, nút Tải lại, lớp load-error', async () => {
    const root = await renderComponent(LoadError, {
      kind: 'network',
      title: 'Chưa tải được danh sách Reader',
    });
    const box = root.querySelector('.notice.notice--error.load-error')!;
    expect(box.getAttribute('role')).toBe('alert');
    expect(text(box.querySelector('.notice-title'))).toBe('Chưa tải được danh sách Reader');
    expect(text(box)).toContain('Kiểm tra wifi hoặc 4G');
    // Không có onRetry: Tải lại là link tới chính trang, dùng được khi chưa hydrate.
    expect(box.querySelectorAll('button')).toHaveLength(0);
    const reload = links(box, 'Tải lại')[0];
    expect(reload?.getAttribute('href')).toBe('');
    expect(reload?.classList.contains('btn')).toBe(true);
  });

  it('LoadError lỗi máy chủ: có mã request để gửi người bảo trì', async () => {
    const root = await renderComponent(LoadError, { kind: 'server', requestId: 'req-2b81d04f' });
    const box = root.querySelector('.load-error')!;
    expect(text(box.querySelector('.notice-title'))).toBe('Chưa tải được nội dung');
    expect(text(box.querySelector('strong'))).toBe('req-2b81d04f');
    expect(text(box)).toContain('người bảo trì kỹ thuật');
  });

  it('LoadError hết phiên: Đăng nhập lại ở tab mới (/admin) và Tải lại', async () => {
    const root = await renderComponent(LoadError, { kind: 'session' });
    const box = root.querySelector('.load-error')!;
    expect(text(box.querySelector('.notice-title'))).toBe('Phiên đăng nhập đã hết hạn');
    const login = links(box, 'Đăng nhập lại ở tab mới')[0];
    expect(login?.getAttribute('href')).toBe('/admin');
    expect(login?.getAttribute('target')).toBe('_blank');
    expect(links(box, 'Tải lại')).toHaveLength(1);
  });

  it('LoadError không tìm thấy: link về danh sách, không có nút Tải lại', async () => {
    const root = await renderComponent(LoadError, {
      kind: 'not_found',
      title: 'Không tìm thấy hồ sơ này',
      back: { href: '/admin/readers', label: 'Về danh sách Reader' },
    });
    const box = root.querySelector('.load-error')!;
    expect(text(box.querySelector('.notice-title'))).toBe('Không tìm thấy hồ sơ này');
    expect(links(box, 'Về danh sách Reader')[0]?.getAttribute('href')).toBe('/admin/readers');
    expect(box.querySelectorAll('button')).toHaveLength(0);
    expect(links(box, 'Tải lại')).toHaveLength(0);
  });

  it('LoadError có onRetry (trong island): Tải lại là nút', async () => {
    const root = await renderComponent(LoadError, { kind: 'server', onRetry: () => {} });
    const box = root.querySelector('.load-error')!;
    expect(box.querySelectorAll('button').map(text)).toEqual(['Tải lại']);
    expect(links(box, 'Tải lại')).toHaveLength(0);
  });
});
