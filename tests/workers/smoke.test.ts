import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('smoke workers', () => {
  it('truy vấn được D1 trong workerd', async () => {
    const row = await env.DB.prepare('select 1 as x').first<{ x: number }>();
    expect(row).toEqual({ x: 1 });
  });
});
