import { describe, expect, it } from 'vitest';
import { parseRuntimeConfig } from './runtime';

describe('parseRuntimeConfig', () => {
  it('falls back to demo mode when Supabase configuration is missing in production', () => {
    expect(parseRuntimeConfig('production', {})).toEqual({
      mode: 'demo',
      supabase: null,
    });
  });

  it('accepts only explicit demo mode without Supabase', () => {
    expect(parseRuntimeConfig('demo', {})).toEqual({
      mode: 'demo',
      supabase: null,
    });
  });

  it('returns public production configuration', () => {
    expect(
      parseRuntimeConfig('production', {
        VITE_SUPABASE_URL: 'https://project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      }),
    ).toEqual({
      mode: 'production',
      supabase: {
        url: 'https://project.supabase.co',
        publishableKey: 'sb_publishable_test',
      },
    });
  });
});
