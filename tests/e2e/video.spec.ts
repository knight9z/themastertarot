// Video nhúng tải lười (CMP-51, TD-26; src/scripts/video.ts) trên trình duyệt thật, chạy trên bản build
// (header CSP production, `frame-src` chỉ cho youtube-nocookie và plugin video của Facebook). Không
// request nào ra mạng thật: host trình phát và ảnh xem trước bị chặn bằng route. Dữ liệu: mô tả dài
// của Jane có link YouTube, của Lan Uyên có link video Facebook (seed-e2e.sql).
import type { Page } from '@playwright/test';
import { VIDEO_LOAD_TIMEOUT_MS } from '../../src/scripts/video';
import { BUILD_URL } from './servers';
import { collectErrors, expect, SAMPLE_JPEG, test } from './support';

const PLAYER_PAGE = '<!doctype html><title>player</title><p>player</p>';

/** Ảnh xem trước của YouTube; trình phát trả trang giả (`respond`) hoặc treo không trả lời. */
async function routeVideoHosts(page: Page, respond: boolean) {
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({ contentType: 'image/jpeg', body: SAMPLE_JPEG }),
  );
  for (const host of ['https://www.youtube-nocookie.com/**', 'https://www.facebook.com/**']) {
    await page.route(host, (route) => {
      if (respond) return route.fulfill({ contentType: 'text/html', body: PLAYER_PAGE });
      // Không trả lời: iframe không bao giờ báo `load`, trình phát hết thời gian chờ.
      return new Promise<void>(() => {});
    });
  }
}

/** Mở "Chi tiết" của Reader rồi trả về khối video trong đó. */
async function openVideo(page: Page, readerId: string) {
  await page.goto(`/ve-chung-toi#reader-${readerId}`);
  const details = page.locator(`#reader-${readerId} details.more`);
  await details.locator('summary').click();
  await expect(details).toHaveJSProperty('open', true);
  return details.locator('figure.video');
}

test.describe('Video nhúng (bản build, CSP production)', () => {
  test.use({ baseURL: BUILD_URL });

  test('YouTube: bấm phát → iframe youtube-nocookie, trạng thái ready, CSP không chặn', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await routeVideoHosts(page, true);
    const video = await openVideo(page, 'jane');
    await expect(video).toHaveAttribute('data-state', 'idle');
    await expect(video.locator('iframe')).toHaveCount(0);

    await video.getByRole('button', { name: 'Phát video trong trang' }).click();
    await expect(video).toHaveAttribute('data-state', 'ready');
    const iframe = video.locator('.video-player iframe');
    await expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/e2eVideo123?autoplay=1',
    );
    await expect(iframe).toHaveAttribute('title', 'Video');
    await expect(video.getByRole('link', { name: /^Xem video trên YouTube/ })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=e2eVideo123',
    );
    expect(errors).toEqual([]);
  });

  test('Facebook: bấm phát → iframe plugin video của Facebook, trạng thái ready', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await routeVideoHosts(page, true);
    const video = await openVideo(page, 'lan-uyen');
    await video.getByRole('button', { name: 'Phát video trong trang' }).click();
    await expect(video).toHaveAttribute('data-state', 'ready');
    await expect(video.locator('.video-player iframe')).toHaveAttribute(
      'src',
      /^https:\/\/www\.facebook\.com\/plugins\/video\.php\?href=/,
    );
    expect(errors).toEqual([]);
  });

  test('trình phát không tải xong trong 15 giây → lỗi, bỏ iframe, focus sang link dự phòng', async ({
    page,
  }) => {
    await page.clock.install();
    await routeVideoHosts(page, false);
    const video = await openVideo(page, 'jane');
    const play = video.getByRole('button', { name: 'Phát video trong trang' });
    await play.focus();
    await play.press('Enter');
    await expect(video).toHaveAttribute('data-state', 'loading');
    await expect(video.locator('.video-frame')).toHaveAttribute('aria-busy', 'true');

    await page.clock.fastForward(VIDEO_LOAD_TIMEOUT_MS);
    await expect(video).toHaveAttribute('data-state', 'error');
    await expect(video.locator('.video-frame')).not.toHaveAttribute('aria-busy');
    await expect(video.locator('iframe')).toHaveCount(0);
    await expect(video.getByRole('alert')).toHaveText(
      'Chưa tải được video. Bạn vẫn xem được trên YouTube bằng link bên dưới.',
    );
    // Nút phát vừa ẩn: focus không rơi về <body> mà sang link xem trên YouTube.
    await expect(video.getByRole('link', { name: /^Xem video trên YouTube/ })).toBeFocused();
  });
});
