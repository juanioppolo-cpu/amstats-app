import { describe, expect, it } from 'vitest';

describe('test harness', () => {
  it('runs TypeScript tests', () => {
    expect({ platform: 'supabase', frontend: 'vite' }).toEqual({
      platform: 'supabase',
      frontend: 'vite',
    });
  });

  it('provides a browser document for UI tests', () => {
    expect(document).toBeDefined();
  });
});
