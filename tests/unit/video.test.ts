import { describe, expect, it } from 'vitest';
import { isAllowedEmbedSrc, videoReducer } from '../../src/scripts/video';
import { renderMarkdown } from '../../src/shared/markdown';

const embedSrcOf = (html: string) =>
  /data-embed-src="([^"]+)"/.exec(html)![1]!.replaceAll('&amp;', '&');

describe('videoReducer (CMP-51)', () => {
  it('idle + bấm phát → loading', () => {
    expect(videoReducer('idle', 'play')).toBe('loading');
  });

  it('loading + trình phát tải xong → ready', () => {
    expect(videoReducer('loading', 'loaded')).toBe('ready');
  });

  it('loading + lỗi tải (quá thời gian) → error', () => {
    expect(videoReducer('loading', 'failed')).toBe('error');
  });

  it('bấm lại khi đang tải hoặc đang phát không tải lần nữa; lỗi giữ lỗi', () => {
    expect(videoReducer('loading', 'play')).toBe('loading');
    expect(videoReducer('ready', 'play')).toBe('ready');
    expect(videoReducer('error', 'play')).toBe('error');
    expect(videoReducer('ready', 'failed')).toBe('ready');
  });
});

describe('isAllowedEmbedSrc', () => {
  it('nhận đúng địa chỉ trình phát do renderMarkdown sinh ra (youtube-nocookie, autoplay=1)', () => {
    const src = embedSrcOf(renderMarkdown('https://www.youtube.com/watch?v=dQw4w9WgXcQ')!);
    expect(src).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1');
    expect(isAllowedEmbedSrc(src)).toBe(true);

    const fb = renderMarkdown('https://www.facebook.com/tramdonghanh/videos/1234567890')!;
    expect(isAllowedEmbedSrc(embedSrcOf(fb))).toBe(true);
  });

  it('từ chối địa chỉ khác (không chèn iframe tuỳ ý)', () => {
    expect(isAllowedEmbedSrc('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe(false);
    expect(isAllowedEmbedSrc('javascript:alert(1)')).toBe(false);
    expect(isAllowedEmbedSrc('https://evil.example/embed/x')).toBe(false);
    expect(isAllowedEmbedSrc('http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(false);
    expect(isAllowedEmbedSrc('https://www.facebook.com/somepage')).toBe(false);
    expect(isAllowedEmbedSrc('not a url')).toBe(false);
    expect(isAllowedEmbedSrc(null)).toBe(false);
  });

  it('trình duyệt cũ không có URL.canParse (WebKit cũ, NFR-03): vẫn kiểm được, không ném lỗi', () => {
    const original = URL.canParse;
    // @ts-expect-error mô phỏng trình duyệt chưa có URL.canParse
    URL.canParse = undefined;
    try {
      expect(
        isAllowedEmbedSrc('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1'),
      ).toBe(true);
      expect(isAllowedEmbedSrc('not a url')).toBe(false);
      expect(isAllowedEmbedSrc('https://evil.example/embed/x')).toBe(false);
    } finally {
      URL.canParse = original;
    }
  });

  it('markup video mang tiêu đề cho iframe (data-title)', () => {
    expect(renderMarkdown('https://youtu.be/dQw4w9WgXcQ')).toContain('data-title="Video"');
  });
});
