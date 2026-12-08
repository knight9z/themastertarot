import MarkdownIt, { type Token } from 'markdown-it';
import { t } from '../i18n/t';

// Nguồn duy nhất của markup `figure.video` (CMP-51, TD-26): không có iframe phía server,
// trình duyệt tạo iframe từ `data-embed-src` khi người xem bấm phát (src/scripts/video.ts).

export type VideoProvider = 'youtube' | 'facebook';
export interface VideoRef {
  provider: VideoProvider;
  id: string;
  url: string;
}
export interface VideoLabels {
  play: string;
  error: string;
  link: string;
  /** Chữ cho trình đọc màn hình, có khoảng trắng đầu như `site.newTab`. */
  newTab: string;
}
export interface RenderOptions {
  // `placeholder`: tab "Xem trước" của trang quản trị, không tải trình phát.
  videoMode?: 'embed' | 'placeholder';
  /**
   * Cấp của `#` và `##` (mặc định 3, các cấp dưới thêm một). Chữ đặt dưới một tiêu đề h3 (mô tả dài
   * trong thẻ Reader) truyền 4 để tiêu đề trong chữ không cùng cấp với tên Reader.
   */
  headingBase?: 3 | 4;
}

type RenderEnv = { headingBase?: 3 | 4 };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const FACEBOOK_HOSTS = new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com']);
const FACEBOOK_VIDEO_PATH = /^\/(?:[^/]+\/videos\/|watch\/?$|reel\/|share\/[vr]\/)/;

const { escapeHtml } = new MarkdownIt().utils;

export function parseVideoUrl(raw: string): VideoRef | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  // Link thật của YouTube, Facebook không có tên đăng nhập, mật khẩu hay cổng.
  if (url.username || url.password || url.port) return null;
  let id: string | null = null;
  if (url.hostname === 'youtu.be') {
    id = url.pathname.slice(1);
  } else if (YOUTUBE_HOSTS.has(url.hostname) && url.pathname === '/watch') {
    id = url.searchParams.get('v');
  } else if (FACEBOOK_HOSTS.has(url.hostname)) {
    if (!FACEBOOK_VIDEO_PATH.test(url.pathname)) return null;
    return { provider: 'facebook', id: '', url: url.href };
  }
  if (id === null || !YOUTUBE_ID.test(id)) return null;
  return { provider: 'youtube', id, url: url.href };
}

export function videoEmbedHtml(video: VideoRef, labels: VideoLabels): string {
  const esc = escapeHtml;
  // Hàm xuất ra ngoài nên tự kiểm tra, không dựa vào việc người gọi đã qua parseVideoUrl.
  if (video.provider === 'youtube' && !YOUTUBE_ID.test(video.id)) {
    throw new Error('Id video YouTube không hợp lệ');
  }
  const embedSrc =
    video.provider === 'youtube'
      ? `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`
      : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(video.url)}&show_text=false&autoplay=true`;
  const poster =
    video.provider === 'youtube'
      ? `<img class="video-poster" src="https://i.ytimg.com/vi/${video.id}/hqdefault.jpg" width="480" height="360" alt="" loading="lazy" decoding="async">`
      : '';
  return (
    `<figure class="video" data-state="idle" data-provider="${esc(video.provider)}" data-embed-src="${esc(embedSrc)}" data-title="${esc(t('video.frameTitle'))}">` +
    `<div class="video-frame">${poster}` +
    `<button class="video-play" type="button" aria-label="${esc(labels.play)}"><svg class="icon" aria-hidden="true" focusable="false"><use href="#i-play"/></svg></button>` +
    `<div class="video-player"></div>` +
    `<div class="video-error" role="alert"><p>${esc(labels.error)}</p></div>` +
    `</div>` +
    `<figcaption class="video-link"><a class="link" href="${esc(video.url)}" target="_blank" rel="noopener">${esc(labels.link)} ` +
    `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-external"/></svg>` +
    `<span class="sr-only">${esc(labels.newTab)}</span></a></figcaption>` +
    `</figure>`
  );
}

function labelsFor(provider: VideoProvider): VideoLabels {
  const common = { play: t('video.play'), newTab: t('site.newTab') };
  return provider === 'youtube'
    ? { ...common, error: t('video.error'), link: t('video.linkYoutube') }
    : { ...common, error: t('video.errorFacebook'), link: t('video.linkFacebook') };
}

// Dòng chỉ chứa một link: chữ trần (linkify) hoặc <autolink>. `[chữ](url)` giữ là link thường.
function loneUrl(inline: Token): string | null {
  const kids = inline.children ?? [];
  const isAuto =
    kids.length === 3 &&
    kids[0].type === 'link_open' &&
    kids[1].type === 'text' &&
    kids[2].type === 'link_close' &&
    (kids[0].markup === 'autolink' || kids[0].markup === 'linkify');
  if (!isAuto) return null;
  const text = String(kids[0].attrGet('href') ?? '');
  return /^\S+$/.test(text) ? text : null;
}

function createRenderer() {
  const md = new MarkdownIt({ html: false, breaks: true, linkify: true });
  // Chỉ http, https, mailto thành link (component-library: Xem trước). markdown-it đã chuẩn hoá
  // địa chỉ trước khi gọi hàm này nên thủ thuật entity hay khoảng trắng không lọt.
  md.validateLink = (url) => /^(?:https?:|mailto:)/i.test(url.trim());
  return md;
}

/**
 * Markdown nội dòng (không bọc `<p>`, không khối, không nhúng video), cùng quy tắc link và
 * HTML thô như `renderMarkdown`. Dùng cho chữ đặt trong thẻ có sẵn, như từng bước `.step-text`.
 */
export function renderMarkdownInline(source: string | null): string | null {
  if (source === null || source.trim() === '') return null;
  return inlineRenderer.renderInline(source);
}

/**
 * Bỏ thẻ `<p>` bao ngoài HTML của `renderMarkdown` để đặt trong thẻ chỉ chứa nội dung dòng, như
 * `h1.tagline` (DS-123): xuống dòng giữ là `<br>`, hai đoạn nối bằng `<br>`.
 */
export function unwrapParagraphs(html: string): string {
  return html
    .trim()
    .replace(/<\/p>\s*<p>/g, '<br>')
    .replace(/^<p>/, '')
    .replace(/<\/p>$/, '');
}

type VideoMode = NonNullable<RenderOptions['videoMode']>;

/** Bộ render cho một chế độ video; dựng một lần mỗi chế độ (mục cuối file), không dựng lại mỗi lần gọi. */
function createBlockRenderer(mode: VideoMode) {
  const md = createRenderer();

  md.core.ruler.push('masters_tarot', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'heading_open' || tok.type === 'heading_close') {
        const base = (state.env as RenderEnv | undefined)?.headingBase ?? 3;
        tok.tag = `h${tok.tag === 'h1' || tok.tag === 'h2' ? base : base + 1}`;
      }
      if (
        tok.type === 'paragraph_open' &&
        tokens[i + 1]?.type === 'inline' &&
        tokens[i + 2]?.type === 'paragraph_close'
      ) {
        const raw = loneUrl(tokens[i + 1]);
        const video = raw === null ? null : parseVideoUrl(raw);
        if (video === null) continue;
        if (tok.level !== 0) continue; // trong danh sách hoặc trích dẫn: giữ link thường
        const block = new state.Token('html_block', '', 0);
        block.content =
          (mode === 'placeholder'
            ? `<p class="md-pv-video">${escapeHtml(
                t(video.provider === 'youtube' ? 'video.previewYoutube' : 'video.previewFacebook'),
              )}</p>`
            : videoEmbedHtml(video, labelsFor(video.provider))) + '\n';
        tokens.splice(i, 3, block);
      }
    }
  });

  return md;
}

// Mỗi chế độ video một bộ render riêng, nên chế độ của lần gọi trước không rò sang lần sau.
const inlineRenderer = createRenderer();
const blockRenderers: Record<VideoMode, ReturnType<typeof createRenderer>> = {
  embed: createBlockRenderer('embed'),
  placeholder: createBlockRenderer('placeholder'),
};

export function renderMarkdown(source: string | null, opts: RenderOptions = {}): string | null {
  if (source === null || source.trim() === '') return null;
  const env: RenderEnv = { headingBase: opts.headingBase };
  return blockRenderers[opts.videoMode ?? 'embed'].render(source, env);
}
