// Tài liệu vận hành (T7.5) khớp với ứng dụng: ảnh trong hướng dẫn sử dụng là đúng bộ ảnh script
// `npm run docs:screenshots` chụp, mỗi ảnh nhỏ; tên nút in đậm trong hướng dẫn có thật trong
// src/i18n; lệnh `npm run …` nhắc trong tài liệu có trong package.json.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import admin from '../../src/i18n/admin.vi.json';
import errors from '../../src/i18n/errors.vi.json';
import ui from '../../src/i18n/ui.vi.json';
import { SHOTS } from '../screenshots/shots';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

const GUIDE = 'docs/operations/admin-guide.md';
const IMAGES = new URL('docs/operations/images/', root);
const MAX_IMAGE_BYTES = 150 * 1024;

const guide = existsSync(new URL(GUIDE, root)) ? read(GUIDE) : '';

/** Ảnh `![alt](images/tên.png)` trong hướng dẫn, theo thứ tự xuất hiện. */
function guideImages(): { alt: string; file: string }[] {
  return [...guide.matchAll(/!\[([^\]]*)\]\(images\/([^)\s]+)\)/g)].map((m) => ({
    alt: m[1] ?? '',
    file: m[2] ?? '',
  }));
}

/** Tham số mang số (đếm, giới hạn, phần trăm, vị trí); `{max}` của dung lượng có thêm đơn vị. */
const NUMERIC_PARAMS = new Set([
  'n',
  'max',
  'min',
  'total',
  'shown',
  'pos',
  'pct',
  'on',
  'off',
  'count',
  'len',
  'left',
  'done',
  'days',
  'added',
  'all',
  'active',
  'size',
]);
const NUMBER = String.raw`\d[\d.,]*(?: ?[KMG]?B)?`;
/** Tham số tên (Reader, gói, nhãn trường…): một tới bốn từ trọn vẹn, mỗi từ bắt đầu bằng chữ hoặc số. */
const WORD = String.raw`[\p{L}\p{N}][\p{L}\p{N}.@'’-]*`;
const NAME = `${WORD}(?: ${WORD}){0,3}`;

/** Mẫu i18n thành regex: `{số}` chỉ khớp số, `{tên}` chỉ khớp vài từ. */
function templateRegex(template: string): RegExp {
  const source = template
    .split(/(\{\w+\})/)
    .map((part) => {
      const param = /^\{(\w+)\}$/.exec(part)?.[1];
      if (param) return NUMERIC_PARAMS.has(param) ? NUMBER : NAME;
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return new RegExp(`^${source}$`, 'u');
}

// Bỏ mẫu chỉ gồm tham số và dấu (vd. `{label} {n}`, `{n}/{max}`): mẫu đó khớp mọi chữ.
const I18N_TEMPLATES = [admin, ui, errors]
  .flatMap((bundle) => Object.values(bundle as Record<string, string>))
  .filter((template) => /\p{L}/u.test(template.replace(/\{\w+\}/g, '')))
  .map(templateRegex);

const isI18nLabel = (text: string) => I18N_TEMPLATES.some((re) => re.test(text));

describe('isI18nLabel', () => {
  it('nhận đúng chữ của nhãn, kể cả nhãn có tham số; không nhận chữ thường', () => {
    expect(isI18nLabel('Lưu')).toBe(true);
    expect(isI18nLabel('Ẩn Mèo khỏi website?')).toBe(true);
    expect(isI18nLabel('một lần')).toBe(false);
    expect(isI18nLabel('Lưu ngay')).toBe(false);
  });

  it('tham số số chỉ khớp số; tham số tên chỉ khớp vài từ, trọn từ', () => {
    // "{n} thay đổi" (history.count) không được nhận nhãn thiếu số.
    expect(isI18nLabel('Xem thay đổi')).toBe(false);
    expect(isI18nLabel('Xem thay đổi (3 mục)')).toBe(true);
    expect(isI18nLabel('Còn thiếu 2 mục nên chưa bật được Hiện trên website')).toBe(true);
    expect(isI18nLabel('Còn thiếu vài mục nên chưa bật được Hiện trên website')).toBe(false);
    expect(isI18nLabel('Hồ sơ Lan Uyên')).toBe(true);
    // Tham số tên ở đầu hoặc cuối mẫu không nuốt cả một câu dài.
    expect(isI18nLabel('Hồ sơ của bạn được hiện ngay sau khi lưu xong')).toBe(false);
  });
});

describe('docs/operations/admin-guide.md', () => {
  it('có hướng dẫn', () => {
    expect(guide.length).toBeGreaterThan(0);
  });

  it('dùng đúng mọi ảnh script chụp, không ảnh nào thiếu hay thừa', () => {
    const referenced = new Set(guideImages().map((image) => image.file));
    expect([...referenced].sort()).toEqual(Object.values(SHOTS).sort());
  });

  it('mỗi ảnh có trong docs/operations/images, có chữ thay thế, ≤ 150 KB', () => {
    const images = guideImages();
    expect(images.length).toBeGreaterThan(0);
    for (const { alt, file } of images) {
      const url = new URL(file, IMAGES);
      expect(existsSync(url), file).toBe(true);
      expect(alt.trim(), `chữ thay thế của ${file}`).not.toBe('');
      expect(statSync(url).size, file).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
    }
  });

  it('thư mục ảnh không có file thừa', () => {
    const files = existsSync(IMAGES) ? readdirSync(IMAGES).sort() : [];
    expect(files).toEqual(Object.values(SHOTS).sort());
  });

  it('chữ in đậm là tên nút, nhãn có thật trong src/i18n (chữ đổi thì hướng dẫn phải đổi theo)', () => {
    const bold = [...guide.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1] ?? '');
    expect(bold.length).toBeGreaterThan(0);
    expect(bold.filter((label) => !isI18nLabel(label))).toEqual([]);
  });
});

describe('lệnh npm trong tài liệu', () => {
  const scripts = Object.keys(
    (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts,
  );

  it.each([
    'CLAUDE.md',
    'docs/operations/runbook.md',
    GUIDE,
    'docs/implementation/launch-checklist.md',
  ])('%s chỉ nhắc lệnh có trong package.json', (path) => {
    expect(existsSync(new URL(path, root)), path).toBe(true);
    const used = [...read(path).matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1] ?? '');
    expect(used.filter((name) => !scripts.includes(name))).toEqual([]);
  });

  it('có lệnh chụp lại ảnh của hướng dẫn', () => {
    expect(scripts).toContain('docs:screenshots');
  });
});

describe('chuỗi "Kiểm tra đầy đủ như CI" trong CLAUDE.md', () => {
  /** Lệnh `run:` một dòng của từng job trong .github/workflows/ci.yml. */
  function ciRunsByJob(): Map<string, string[]> {
    const jobs = new Map<string, string[]>();
    let job: string | undefined;
    for (const line of read('.github/workflows/ci.yml').split('\n')) {
      const header = /^ {2}([\w-]+):\s*$/.exec(line)?.[1];
      if (header) {
        job = header;
        jobs.set(job, []);
        continue;
      }
      const run = /^\s+(?:- )?run: (.+)$/.exec(line)?.[1];
      if (job && run) jobs.get(job)?.push(run.trim());
    }
    return jobs;
  }

  const chain = (/Kiểm tra đầy đủ như CI[^:]*: `([^`]+)`/.exec(read('CLAUDE.md'))?.[1] ?? '')
    .split('&&')
    .map((cmd) => cmd.trim());

  it('chạy mọi lệnh kiểm tra của job check, e2e, budgets (trừ bước cài đặt)', () => {
    const jobs = ciRunsByJob();
    const runs = ['check', 'e2e', 'budgets'].flatMap((name) => {
      expect(jobs.has(name), name).toBe(true);
      return jobs.get(name) ?? [];
    });
    const checks = runs.filter(
      (cmd) => cmd !== 'npm ci' && !cmd.startsWith('npx playwright install'),
    );
    expect(checks.length).toBeGreaterThan(5);
    expect(checks.filter((cmd) => !chain.includes(cmd))).toEqual([]);
  });
});
