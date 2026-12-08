// Video nhúng tải lười (CMP-51, TD-26): markup `figure.video` do `videoEmbedHtml` trong
// src/shared/markdown.ts sinh, không có iframe phía server. Bấm nút phát mới chèn iframe
// (youtube-nocookie hoặc plugin video của Facebook, cùng địa chỉ trong `frame-src` của CSP).

export type VideoState = 'idle' | 'loading' | 'ready' | 'error';
export type VideoEvent = 'play' | 'loaded' | 'failed';

/** Trình phát không báo `load` trong khoảng này thì coi là lỗi, chỉ còn link dự phòng. */
export const VIDEO_LOAD_TIMEOUT_MS = 15_000;

export function videoReducer(state: VideoState, event: VideoEvent): VideoState {
  if (state === 'idle' && event === 'play') return 'loading';
  if (state === 'loading' && event === 'loaded') return 'ready';
  if (state === 'loading' && event === 'failed') return 'error';
  return state;
}

const YOUTUBE_EMBED = /^\/embed\/[A-Za-z0-9_-]{11}$/;

/** Chỉ chèn iframe tới đúng hai trình phát mà `videoEmbedHtml` sinh ra. */
export function isAllowedEmbedSrc(src: string | null | undefined): src is string {
  if (!src) return false;
  // Không dùng URL.canParse: WebKit cũ (trình duyệt trong app Zalo, Facebook trên iOS cũ) chưa có.
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.hostname === 'www.youtube-nocookie.com') return YOUTUBE_EMBED.test(url.pathname);
  return url.hostname === 'www.facebook.com' && url.pathname === '/plugins/video.php';
}

function start(figure: HTMLElement): void {
  let state: VideoState = 'idle';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = figure.querySelector<HTMLElement>('.video-frame');
  const set = (event: VideoEvent) => {
    const next = videoReducer(state, event);
    if (next === state) return;
    // Focus đang ở nút phát (sắp ẩn khi lỗi): chuyển sang link dự phòng, không để rơi về <body>.
    const hadFocus = figure.contains(document.activeElement);
    state = next;
    figure.dataset.state = next;
    if (next === 'loading') frame?.setAttribute('aria-busy', 'true');
    else frame?.removeAttribute('aria-busy');
    if (next !== 'loading') clearTimeout(timer);
    if (next === 'error' && hadFocus) figure.querySelector<HTMLElement>('.video-link a')?.focus();
  };

  figure.querySelector('.video-play')?.addEventListener('click', () => {
    if (state !== 'idle') return;
    const player = figure.querySelector('.video-player');
    const src = figure.dataset.embedSrc;
    // Kiểm tra trước khi đổi trạng thái để không bao giờ kẹt ở 'loading' mà không có đồng hồ.
    const allowed = player !== null && isAllowedEmbedSrc(src);
    set('play');
    if (!allowed) {
      set('failed');
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.title = figure.dataset.title ?? '';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.addEventListener('load', () => {
      set('loaded');
      iframe.focus();
    });
    timer = setTimeout(() => {
      set('failed');
      iframe.remove();
    }, VIDEO_LOAD_TIMEOUT_MS);
    iframe.src = src;
    player.appendChild(iframe);
  });
}

export function initVideos(doc: Document): void {
  for (const figure of doc.querySelectorAll<HTMLElement>('figure.video[data-state="idle"]')) {
    if (figure.dataset.ready) continue;
    figure.dataset.ready = '1';
    start(figure);
  }
}
