// Thông điệp vũ trụ (PG-07, PG-01 khối 2; CMP-46; T5.5) trên Worker đã build. HTML không chứa
// thông điệp (script lấy qua API), nên test ghép: HTML thật của trang (data-empty) + API thật
// + logic của script (loadTodayBlessing, blessingState) → khối hiện hay ẩn đúng EX-13, DS-133.
import { exports } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { blessingState, loadTodayBlessing } from '../../src/scripts/blessing';
import { blessings } from '../../src/server/db/schema';
import { addBlessings, db, snapshotDb } from '../workers/fixtures';

async function get(path: string): Promise<{ status: number; html: string; csp: string }> {
  const res = await exports.default.fetch(`https://example.com${path}`);
  return {
    status: res.status,
    html: await res.text(),
    csp: res.headers.get('Content-Security-Policy') ?? '',
  };
}

async function sha256Base64(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

/** Thẻ mở `<section ... data-blessing ...>` của trang. */
function blessingSection(html: string): string {
  const match = /<section\b[^>]*\bdata-blessing\b[^>]*>/.exec(html);
  expect(match).not.toBeNull();
  return match![0];
}

function emptyBehavior(sectionTag: string): 'hide' | 'show' {
  const value = /data-empty="(hide|show)"/.exec(sectionTag)?.[1];
  expect(value).toBeDefined();
  return value as 'hide' | 'show';
}

/** Chạy logic của script với API thật trên Worker, storage trong bộ nhớ. */
async function stateFor(sectionTag: string) {
  const map = new Map<string, string>();
  const result = await loadTodayBlessing({
    storage: { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) },
    now: new Date(),
    fetchJson: async (url) => {
      const res = await exports.default.fetch(`https://example.com${url}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    newSeed: () => crypto.randomUUID(),
  });
  return blessingState(result, emptyBehavior(sectionTag));
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await db().delete(blessings);
});

describe('GET /thong-diep-vu-tru', () => {
  it('200, title, h1, lá đang tải, khối không ẩn, NextLinks tới /dich-vu và /ve-chung-toi#reader', async () => {
    const { status, html, csp } = await get('/thong-diep-vu-tru');
    expect(status).toBe(200);
    expect(html).toContain('<title>Thông điệp vũ trụ | The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(/<h1[^>]*>\s*Thông điệp vũ trụ\s*<\/h1>/);
    const section = blessingSection(html);
    expect(section).toContain('data-empty="show"');
    expect(section).not.toMatch(/\shidden[\s>=]/);
    expect(html).toMatch(/<figure[^>]*class="[^"]*bcard--page[^"]*"[^>]*data-state="loading"/);
    expect(html).toContain('Hôm nay chưa có thông điệp mới.');
    expect(html).toContain('Khi bạn muốn hỏi kỹ hơn');
    expect(html).toMatch(/<a class="next-row[^"]*"[^>]*href="\/dich-vu"/);
    expect(html).toMatch(/<a class="next-row[^"]*"[^>]*href="\/ve-chung-toi#reader"/);
    expect(html).toMatch(/href="\/thong-diep-vu-tru" aria-current="page"/);
    // Script của khối: inline có hash trong CSP hoặc file của site; không có handler inline.
    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts.some(([, , body = '']) => body.includes('/api/blessing/today'))).toBe(true);
    for (const [, attrs = '', body = ''] of scripts) {
      const src = /\ssrc="([^"]+)"/.exec(attrs)?.[1];
      if (src) expect(src).toMatch(/^\/_astro\//);
      else expect(csp).toContain(`'sha256-${await sha256Base64(body)}'`);
    }
    expect(html).not.toMatch(/\son(click|load)=/);
  });

  it('chưa có thông điệp: trang riêng hiện lá trống (DS-133)', async () => {
    const { html } = await get('/thong-diep-vu-tru');
    expect(await stateFor(blessingSection(html))).toBe('empty');
  });

  it('có thông điệp: trang riêng hiện thông điệp', async () => {
    await addBlessings([{ text: 'Thông điệp thử' }]);
    const { html } = await get('/thong-diep-vu-tru');
    expect(await stateFor(blessingSection(html))).toBe('ready');
  });
});

describe('GET /: khối Thông điệp vũ trụ', () => {
  it('chưa có thông điệp: khối ẩn sẵn và giữ ẩn (EX-13)', async () => {
    const { status, html } = await get('/');
    expect(status).toBe(200);
    const section = blessingSection(html);
    expect(section).toContain('id="thong-diep"');
    expect(section).toContain('data-empty="hide"');
    expect(section).toMatch(/\shidden[\s>=]/);
    expect(await stateFor(section)).toBe('hidden');
  });

  it('có thông điệp: khối hiện', async () => {
    await addBlessings([{ text: 'Thông điệp thử' }, { text: 'Thông điệp hai' }]);
    const { html } = await get('/');
    expect(await stateFor(blessingSection(html))).toBe('ready');
  });
});
