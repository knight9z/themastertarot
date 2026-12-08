import { describe, expect, it } from 'vitest';
import {
  parseVideoUrl,
  renderMarkdown,
  renderMarkdownInline,
  unwrapParagraphs,
  videoEmbedHtml,
} from '../../src/shared/markdown';

const YT = 'https://youtu.be/dQw4w9WgXcQ';

describe('renderMarkdown', () => {
  it('trả null khi rỗng, null hoặc chỉ khoảng trắng', () => {
    expect(renderMarkdown(null)).toBeNull();
    expect(renderMarkdown('')).toBeNull();
    expect(renderMarkdown('  \n\t ')).toBeNull();
  });

  it('escape HTML thô, không sinh thẻ script', () => {
    const html = renderMarkdown('<script>alert(1)</script>') as string;
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
  });

  it('bỏ link javascript:', () => {
    const html = renderMarkdown('[x](javascript:alert(1))') as string;
    expect(html).not.toContain('href="javascript:');
  });

  it('chỉ http, https, mailto thành link', () => {
    expect(renderMarkdown('[a](https://example.com)')).toContain('<a href="https://example.com"');
    expect(renderMarkdown('[a](mailto:a@b.vn)')).toContain('<a href="mailto:a@b.vn"');
    for (const bad of ['tel:123', 'ftp://a.b', '//evil.com', 'javascript:alert(1)', '/relative']) {
      expect(renderMarkdown(`[x](${bad})`), bad).not.toContain('<a ');
    }
  });

  it('giữ link https thường', () => {
    expect(renderMarkdown('[a](https://example.com)')).toContain('href="https://example.com"');
  });

  it('**đậm** thành <strong>', () => {
    expect(renderMarkdown('**đậm**')).toBe('<p><strong>đậm</strong></p>\n');
  });

  it('hai dòng liền nhau có <br> (D-05)', () => {
    expect(renderMarkdown('dòng 1\ndòng 2')).toContain('<br>');
  });

  it('tiêu đề # và ## thành h3, từ ### thành h4', () => {
    const html = renderMarkdown('# a\n\n## b\n\n### c') as string;
    expect(html).toContain('<h3>a</h3>');
    expect(html).toContain('<h3>b</h3>');
    expect(html).toContain('<h4>c</h4>');
    expect(html).not.toContain('<h1');
  });

  it('headingBase 4 (mô tả dài dưới tên Reader h3): # và ## thành h4, từ ### thành h5', () => {
    const html = renderMarkdown('# a\n\n## b\n\n### c', { headingBase: 4 }) as string;
    expect(html).toContain('<h4>a</h4>');
    expect(html).toContain('<h4>b</h4>');
    expect(html).toContain('<h5>c</h5>');
    expect(html).not.toContain('<h3');
    // Lần gọi sau không mang theo cấp của lần trước.
    expect(renderMarkdown('# a')).toContain('<h3>a</h3>');
  });

  describe('nhúng video', () => {
    it('dòng chỉ có link YouTube thành figure.video, không có iframe', () => {
      const html = renderMarkdown(`Mở đầu\n\n${YT}\n\nKết`) as string;
      expect(html).toContain('<figure class="video" data-state="idle" data-provider="youtube"');
      expect(html).toContain(
        'data-embed-src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"',
      );
      expect(html).toContain('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
      for (const cls of [
        'video-frame',
        'video-poster',
        'video-play',
        'video-player',
        'video-error',
        'video-link',
      ]) {
        expect(html).toContain(cls);
      }
      expect(html).toContain('role="alert"');
      expect(html).toContain('<button');
      expect(html).not.toContain('<iframe');
      expect(html).toContain('Mở đầu');
      expect(html).toContain('Kết');
    });

    it('nhận youtube.com/watch?v= và dạng <link>', () => {
      const a = renderMarkdown('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5') as string;
      const b = renderMarkdown('<https://youtu.be/dQw4w9WgXcQ>') as string;
      expect(a).toContain('data-provider="youtube"');
      expect(b).toContain('data-provider="youtube"');
    });

    it('nhãn lấy từ i18n', () => {
      const html = renderMarkdown(YT) as string;
      expect(html).toContain('aria-label="Phát video trong trang"');
      expect(html).toContain('Chưa tải được video.');
      expect(html).toContain('Xem video trên YouTube');
      expect(html).toContain('(mở ở tab mới)');
    });

    it('ảnh poster YouTube có kích thước (480×360, đúng ảnh hqdefault)', () => {
      expect(renderMarkdown(YT)).toMatch(
        /<img class="video-poster" src="https:\/\/i\.ytimg\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg" width="480" height="360" /,
      );
    });

    it('chế độ video của lần render trước không rò sang lần sau', () => {
      expect(renderMarkdown(YT, { videoMode: 'placeholder' })).toContain('md-pv-video');
      expect(renderMarkdown(YT)).toContain('<figure');
      expect(renderMarkdown(YT, { videoMode: 'placeholder' })).not.toContain('<figure');
      expect(renderMarkdownInline(YT)).not.toContain('<figure');
    });

    it('videoMode placeholder chỉ có p.md-pv-video', () => {
      const html = renderMarkdown(YT, { videoMode: 'placeholder' }) as string;
      expect(html).toContain('<p class="md-pv-video">Website hiện khung video YouTube ở đây.</p>');
      expect(html).not.toContain('<figure');
      expect(html).not.toContain('<iframe');
    });

    it('id YouTube sai dạng giữ là link thường', () => {
      const html = renderMarkdown('https://youtu.be/abc') as string;
      expect(html).not.toContain('<figure');
      expect(html).toContain('<a href="https://youtu.be/abc"');
    });

    it('video Facebook: không có video-poster', () => {
      const html = renderMarkdown(
        'https://www.facebook.com/tramdonghanh/videos/1234567890',
      ) as string;
      expect(html).toContain('data-provider="facebook"');
      expect(html).toContain('https://www.facebook.com/plugins/video.php?href=');
      expect(html).not.toContain('video-poster');
      expect(html).not.toContain('<iframe');
    });

    it('link Facebook không phải video giữ là link thường', () => {
      const html = renderMarkdown('https://www.facebook.com/tramdonghanh') as string;
      expect(html).not.toContain('<figure');
      expect(html).toContain('<a href="https://www.facebook.com/tramdonghanh"');
    });

    it('tên miền khác giữ là link thường', () => {
      const other = renderMarkdown('https://vimeo.com/1') as string;
      expect(other).not.toContain('<figure');
      expect(other).toContain('<a href="https://vimeo.com/1"');
      expect(renderMarkdown('https://evil.example/watch?v=dQw4w9WgXcQ')).not.toContain('<figure');
      expect(renderMarkdown('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ')).not.toContain(
        '<figure',
      );
    });

    it('link YouTube giữa câu giữ là link thường', () => {
      const html = renderMarkdown(`Xem ${YT} nhé`) as string;
      expect(html).not.toContain('<figure');
      expect(html).toContain(`<a href="${YT}"`);
    });

    it('link có chữ khác không thành video', () => {
      expect(renderMarkdown(`[xem](${YT})`)).not.toContain('<figure');
    });
  });
});

describe('parseVideoUrl', () => {
  it('nhận link YouTube và Facebook thường', () => {
    expect(parseVideoUrl(YT)).toEqual({ provider: 'youtube', id: 'dQw4w9WgXcQ', url: YT });
    expect(parseVideoUrl('https://www.facebook.com/watch/?v=1')?.provider).toBe('facebook');
  });

  it('từ chối link có tên đăng nhập, mật khẩu hoặc cổng', () => {
    for (const raw of [
      'https://user@youtu.be/dQw4w9WgXcQ',
      'https://user:pw@www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ',
      'https://a:b@www.facebook.com/watch/?v=1',
      'https://www.facebook.com:444/reel/1',
    ]) {
      expect(parseVideoUrl(raw), raw).toBeNull();
      expect(renderMarkdown(raw), raw).not.toContain('<figure');
    }
  });
});

describe('videoEmbedHtml', () => {
  const labels = { play: 'Phát', error: 'Lỗi', link: 'Xem', newTab: ' (tab mới)' };

  it('nhãn "mở tab mới" lấy từ labels', () => {
    const html = videoEmbedHtml({ provider: 'youtube', id: 'dQw4w9WgXcQ', url: YT }, labels);
    expect(html).toContain('<span class="sr-only"> (tab mới)</span>');
  });

  it('id không hợp lệ bị từ chối', () => {
    expect(() =>
      videoEmbedHtml({ provider: 'youtube', id: '"><img src=x onerror=1>', url: YT }, labels),
    ).toThrow();
  });

  it('escape url và nhãn', () => {
    const html = videoEmbedHtml(
      { provider: 'youtube', id: 'dQw4w9WgXcQ', url: 'https://youtu.be/dQw4w9WgXcQ?a="x"' },
      { ...labels, play: '"><b>' },
    );
    expect(html).not.toContain('<b>');
    expect(html).not.toContain('a="x"');
  });
});

describe('renderMarkdownInline', () => {
  it('trả null khi rỗng, null hoặc chỉ khoảng trắng', () => {
    expect(renderMarkdownInline(null)).toBeNull();
    expect(renderMarkdownInline('  ')).toBeNull();
  });

  it('không bọc <p>, dòng nối có <br>, giữ nhấn mạnh', () => {
    expect(renderMarkdownInline('Chọn **gói**\ntiếp')).toBe('Chọn <strong>gói</strong><br>\ntiếp');
  });

  it('escape HTML thô và chỉ http, https, mailto thành link', () => {
    expect(renderMarkdownInline('<b>x</b>')).toBe('&lt;b&gt;x&lt;/b&gt;');
    expect(renderMarkdownInline('[a](https://example.com)')).toContain(
      'href="https://example.com"',
    );
    expect(renderMarkdownInline('[x](javascript:alert(1))')).not.toContain('<a ');
  });
});

describe('unwrapParagraphs', () => {
  it('bỏ <p> bao ngoài, giữ <br> của ba dòng tagline (DS-123)', () => {
    const html = renderMarkdown('Dòng một,\ndòng hai,\ndòng ba.')!;
    expect(unwrapParagraphs(html)).toBe('Dòng một,<br>\ndòng hai,<br>\ndòng ba.');
  });

  it('nhiều đoạn nối bằng <br>, giữ chữ đậm', () => {
    expect(unwrapParagraphs(renderMarkdown('Một **đậm**\n\nHai')!)).toBe(
      'Một <strong>đậm</strong><br>Hai',
    );
  });
});
