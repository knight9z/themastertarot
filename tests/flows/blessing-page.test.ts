// Thông điệp vũ trụ (PG-07, PG-01 khối 2; CMP-46; T5.5) trên Worker đã build. HTML không chứa
// thông điệp (script lấy qua API), nên test ghép: HTML thật của trang + API thật + logic của script
// (loadTodayBlessing, blessingState, applyBlessingState trên khối đã parse) → khối hiện hay ẩn đúng
// EX-13 (Trang chủ ẩn khi trống), DS-133 (trang riêng hiện lá trống).
import { parse, type HTMLElement } from 'node-html-parser';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  applyBlessingState,
  blessingState,
  emptyBehaviorOf,
  loadTodayBlessing,
} from '../../src/scripts/blessing';
import { blessings } from '../../src/server/db/schema';
import { addBlessings, db, snapshotDb } from '../workers/fixtures';
import { directive, expectScriptsAllowed, fetchPage } from './helpers';

async function get(path: string): Promise<{ status: number; html: string; scriptSrc: string[] }> {
  const res = await fetchPage(path);
  const policy = res.headers.get('Content-Security-Policy') ?? '';
  return {
    status: res.status,
    html: await res.text(),
    scriptSrc: directive(policy, 'script-src') ?? [],
  };
}

function blessingSection(html: string): HTMLElement {
  const section = parse(html).querySelector('section[data-blessing]');
  expect(section).not.toBeNull();
  return section!;
}

/** Chạy logic của script với API thật trên Worker (storage trong bộ nhớ) rồi áp lên khối đã parse. */
async function runScript(section: HTMLElement) {
  const map = new Map<string, string>();
  const result = await loadTodayBlessing({
    storage: { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) },
    now: new Date(),
    fetchJson: async (url) => {
      const res = await fetchPage(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    newSeed: () => crypto.randomUUID(),
  });
  // Cùng hàm với initBlessingBlock: không chép lại cách đọc `data-blessing`.
  const state = blessingState(result, emptyBehaviorOf(section as unknown as Element));
  applyBlessingState(
    section as unknown as Element,
    state,
    result.status === 'ready' ? result.text : '',
  );
  return state;
}

const cardState = (section: HTMLElement) =>
  section.querySelector('figure.bcard')?.getAttribute('data-state');

let restore: () => Promise<void>;
/** File JS của site qua Worker đã build (binding ASSETS): 200, kiểu JavaScript. */
async function getScript(path: string): Promise<string> {
  const res = await fetchPage(path);
  expect(res.status).toBe(200);
  expect(res.headers.get('Content-Type')).toMatch(/javascript/);
  return res.text();
}

beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await db().delete(blessings);
});

describe('GET /thong-diep-vu-tru', () => {
  it('200, title, h1, lá đang tải, khối không ẩn, NextLinks tới /dich-vu và /ve-chung-toi#reader', async () => {
    const { status, html, scriptSrc } = await get('/thong-diep-vu-tru');
    expect(status).toBe(200);
    expect(html).toContain('<title>Thông điệp vũ trụ | The Masters Tarot</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(/<h1[^>]*>\s*Thông điệp vũ trụ\s*<\/h1>/);
    const section = blessingSection(html);
    expect(section.getAttribute('data-blessing')).not.toBe('hide-empty');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(section.querySelector('figure.bcard--page')?.getAttribute('data-state')).toBe('loading');
    expect(html).toContain('Hôm nay chưa có thông điệp mới.');
    expect(html).toContain('Khi bạn muốn hỏi kỹ hơn');
    expect(html).toMatch(/<a class="next-row[^"]*"[^>]*href="\/dich-vu"/);
    expect(html).toMatch(/<a class="next-row[^"]*"[^>]*href="\/ve-chung-toi#reader"/);
    expect(html).toMatch(/href="\/thong-diep-vu-tru" aria-current="page"/);
    // Script của khối là file của site (từ T5.10 Vite tách shared/dates thành chunk dùng chung với
    // island quản trị); không có handler inline.
    await expectScriptsAllowed(html, scriptSrc);
    expect(html).not.toMatch(/\son(click|load)=/);
  });

  it('script của khối: file /_astro/ gọi /api/blessing/today, chỉ kéo theo chunk không có Preact', async () => {
    const { html } = await get('/thong-diep-vu-tru');
    const src = /<script type="module" src="(\/_astro\/BlessingBlock[^"]*\.js)"><\/script>/.exec(
      html,
    )?.[1];
    expect(src).toBeDefined();
    // File của khối và mọi chunk nó import (đệ quy): không có chunk nào của Preact, của island.
    const files = new Map<string, string>();
    const queue = [(src ?? '').replace('/_astro/', '')];
    while (queue.length > 0) {
      const name = queue.shift() ?? '';
      if (files.has(name)) continue;
      const text = await getScript(`/_astro/${name}`);
      files.set(name, text);
      for (const m of text.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) queue.push(m[1] ?? '');
    }
    expect([...files.values()].join('\n')).toContain('/api/blessing/today');
    // Danh sách cho phép thay cho dò dấu hiệu của Preact (mã đã nén không còn tên nhận ra được):
    // chỉ file của khối và chunk ngày giờ dùng chung (src/shared/dates). Thêm chunk mới vào đồ thị
    // này thì phải xem lại nó không kéo Preact hay code của island vào trang công khai.
    expect([...files.keys()].map((name) => name.replace(/\.[\w-]+\.js$/, '')).sort()).toEqual([
      'BlessingBlock.astro_astro_type_script_index_0_lang',
      'dates',
    ]);
  });

  it('chưa có thông điệp: trang riêng hiện lá trống (DS-133)', async () => {
    const section = blessingSection((await get('/thong-diep-vu-tru')).html);
    expect(await runScript(section)).toBe('empty');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(cardState(section)).toBe('empty');
  });

  it('có thông điệp: trang riêng hiện thông điệp', async () => {
    await addBlessings([{ text: 'Thông điệp thử' }]);
    const section = blessingSection((await get('/thong-diep-vu-tru')).html);
    expect(await runScript(section)).toBe('ready');
    expect(cardState(section)).toBe('ready');
    expect(section.querySelector('.bcard-text')?.text).toBe('Thông điệp thử');
  });
});

describe('GET /: khối Thông điệp vũ trụ', () => {
  it('HTML server: #thong-diep hiện sẵn lá đang tải (cả khi không có JS), data-blessing="hide-empty"', async () => {
    const { status, html, scriptSrc } = await get('/');
    expect(status).toBe(200);
    const section = blessingSection(html);
    expect(section.id).toBe('thong-diep');
    expect(section.getAttribute('data-blessing')).toBe('hide-empty');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(cardState(section)).toBe('loading');
    expect(section.querySelector('.bcard-skel')).not.toBeNull();
    expect(section.querySelector('noscript')).not.toBeNull();
    await expectScriptsAllowed(html, scriptSrc);
    expect(html).not.toMatch(/\son(click|load)=/);
  });

  it('chưa có thông điệp: script ẩn cả khối, kể cả h2 (EX-13)', async () => {
    const section = blessingSection((await get('/')).html);
    expect(await runScript(section)).toBe('hidden');
    expect(section.hasAttribute('hidden')).toBe(true);
  });

  it('có thông điệp: khối vẫn hiện, lá bài có chữ thông điệp', async () => {
    await addBlessings([{ text: 'Thông điệp thử' }, { text: 'Thông điệp hai' }]);
    const section = blessingSection((await get('/')).html);
    expect(await runScript(section)).toBe('ready');
    expect(section.hasAttribute('hidden')).toBe(false);
    expect(cardState(section)).toBe('ready');
    expect(['Thông điệp thử', 'Thông điệp hai']).toContain(
      section.querySelector('.bcard-text')?.text,
    );
  });
});
