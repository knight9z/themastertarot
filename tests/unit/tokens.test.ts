import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/tokens.css', 'utf8');

function tokenValue(name: string): string | undefined {
  const match = css.match(new RegExp(`${name}:\\s*([^;]+);`));
  return match?.[1]?.trim().replace(/\s+/g, ' ');
}

// design-system.md mục 4.1: màu dùng chung (công khai và quản trị).
const sharedColours: Record<string, string> = {
  '--paper': '#FFFFFF',
  '--lilac-50': '#F7F3FC',
  '--lilac-100': '#EFE8F9',
  '--lilac-200': '#E2D6F4',
  '--lilac-300': '#C9B6EA',
  '--gold-300': '#E9D7A6',
  '--gold-400': '#D3AE57',
  '--gold-500': '#C9A24B',
  '--gold-600': '#B88F35',
  '--gold-700': '#8A6A1F',
  '--ink': '#000000',
  '--ink-soft': '#554E61',
};

// design-system.md mục 4.1 (bảng token riêng của quản trị), mục 7, 8, 15.
const adminTokens: Record<string, string> = {
  '--gold-50': '#FBF6E9',
  '--line-strong': '#857C93',
  '--danger-700': '#A4262C',
  '--danger-50': '#FCEFEF',
  '--success-700': '#1F6B3D',
  '--success-50': '#EEF6F0',
  '--overlay': 'rgba(20, 10, 40, .45)',
  '--r-field': '8px',
  '--admin-nav-w': '264px',
  '--savebar-h': '72px',
  '--shadow-bar': '0 -10px 18px -14px rgba(58, 36, 104, .40)',
  '--shadow-dialog': '0 24px 48px -16px rgba(20, 10, 40, .45)',
};

// design-system.md mục 5.2, 6, 7, 8.
const scaleTokens: Record<string, string> = {
  '--fs-12': '.75rem',
  '--fs-14': '.875rem',
  '--fs-16': '1rem',
  '--fs-18': '1.125rem',
  '--fs-21': '1.3125rem',
  '--fs-24': '1.5rem',
  '--fs-30': '1.875rem',
  '--fs-36': '2.25rem',
  '--fs-48': '3rem',
  '--fs-56': '3.5rem',
  '--sp-1': '4px',
  '--sp-2': '8px',
  '--sp-3': '12px',
  '--sp-4': '16px',
  '--sp-5': '24px',
  '--sp-6': '32px',
  '--sp-7': '48px',
  '--sp-8': '64px',
  '--sp-9': '96px',
  '--r-card': '14px',
  '--r-card-inner': '9px',
  '--r-panel': '10px',
  '--r-mini': '4px',
  '--r-pill': '999px',
  '--shadow-lying': '0 1px 0 rgba(138, 106, 31, .18), 0 10px 18px -14px rgba(58, 36, 104, .45)',
  '--shadow-lifted': '0 2px 4px rgba(58, 36, 104, .10), 0 26px 40px -22px rgba(58, 36, 104, .55)',
  '--shadow-chip': '0 1px 3px rgba(58, 36, 104, .25)',
};

// design-system.md mục 6.2 (nhịp và khung).
const layoutTokens: Record<string, string> = {
  '--gutter': 'clamp(16px, 5vw, 40px)',
  '--section-y': 'clamp(56px, 10vw, 112px)',
  '--measure': '36rem',
  '--header-h': '56px',
};

describe('tokens.css', () => {
  it.each(Object.entries(sharedColours))('token màu chung %s = %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });

  it.each(Object.entries(adminTokens))('token riêng của quản trị %s = %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });

  it.each(Object.entries(scaleTokens))(
    'token thang chữ, khoảng cách, bo góc, bóng %s',
    (name, value) => {
      expect(tokenValue(name)).toBe(value);
    },
  );

  it.each(Object.entries(layoutTokens))('token bố cục %s = %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });

  it('chữ nội dung là đen thuần (CON-15)', () => {
    expect(tokenValue('--ink')).toBe('#000000');
  });

  it('có token cỡ chữ 56 px (DS-27)', () => {
    expect(tokenValue('--fs-56')).toBe('3.5rem');
  });

  it('khai báo hai họ font hiển thị và nội dung', () => {
    expect(tokenValue('--font-display')).toMatch(/^"Fraunces",/);
    expect(tokenValue('--font-body')).toMatch(/^"Be Vietnam Pro",/);
  });

  it('chỉ có một file token trong src', () => {
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(path);
        else if (entry.name === 'tokens.css') found.push(path);
      }
    };
    walk('src');
    expect(found).toEqual(['src/styles/tokens.css']);
  });
});
