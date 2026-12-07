import { describe, expect, it } from 'vitest';
import Counter from './fixtures/Counter';
import Hello from './fixtures/Hello.astro';
import { renderComponent } from './helpers/render';

describe('smoke unit', () => {
  it('render được component Astro trong Node', async () => {
    const root = await renderComponent(Hello, { name: 'Mèo' });
    expect(root.querySelector('p')?.text).toBe('Xin chào Mèo');
  });

  it('render được island Preact trong Node', async () => {
    const root = await renderComponent(Counter, { start: 2 });
    expect(root.querySelector('output')?.text).toBe('2');
  });
});
