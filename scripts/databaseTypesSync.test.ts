import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('generated database contracts', () => {
  it('keeps the browser and Edge outputs byte-exact', async () => {
    const [browserTypes, edgeTypes] = await Promise.all([
      readFile('src/shared/api/database.types.ts'),
      readFile('supabase/functions/_shared/database.types.ts'),
    ]);

    expect(edgeTypes.equals(browserTypes)).toBe(true);
  });
});
