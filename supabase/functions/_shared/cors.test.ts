import { describe, expect, it } from 'vitest';
import {
  corsHeadersForRequest,
  handleCorsPreflight,
  parseAllowedOrigins,
} from './cors';

describe('parseAllowedOrigins', () => {
  it('keeps an exact comma-separated allowlist and discards wildcards', () => {
    expect(
      parseAllowedOrigins(
        'https://app.example.com, https://preview.example.com,*',
      ),
    ).toEqual([
      'https://app.example.com',
      'https://preview.example.com',
    ]);
  });
});

describe('corsHeadersForRequest', () => {
  it('returns the exact configured origin for an allowed browser request', () => {
    const request = new Request('https://functions.example.test', {
      headers: { Origin: 'https://app.example.com' },
    });

    expect(
      corsHeadersForRequest(request, ['https://app.example.com']),
    ).toEqual(
      expect.objectContaining({
        'Access-Control-Allow-Origin': 'https://app.example.com',
        Vary: 'Origin',
      }),
    );
  });

  it('never reflects an unconfigured origin', () => {
    const request = new Request('https://functions.example.test', {
      headers: { Origin: 'https://evil.example' },
    });

    expect(
      corsHeadersForRequest(request, ['https://app.example.com']),
    ).not.toHaveProperty('Access-Control-Allow-Origin');
  });
});

describe('handleCorsPreflight', () => {
  it('allows only configured origins with the supported method and headers', () => {
    const request = new Request('https://functions.example.test', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://app.example.com',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization, content-type',
      },
    });

    const response = handleCorsPreflight(request, [
      'https://app.example.com',
    ]);

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://app.example.com',
    );
  });

  it('rejects an unconfigured origin without reflecting it', () => {
    const request = new Request('https://functions.example.test', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil.example',
        'Access-Control-Request-Method': 'POST',
      },
    });

    const response = handleCorsPreflight(request, [
      'https://app.example.com',
    ]);

    expect(response.status).toBe(403);
    expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false);
  });

  it('rejects unsupported methods and request headers', () => {
    const unsupportedMethod = new Request(
      'https://functions.example.test',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://app.example.com',
          'Access-Control-Request-Method': 'DELETE',
        },
      },
    );
    const unsupportedHeader = new Request(
      'https://functions.example.test',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://app.example.com',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization, x-secret',
        },
      },
    );

    expect(
      handleCorsPreflight(unsupportedMethod, ['https://app.example.com'])
        .status,
    ).toBe(403);
    expect(
      handleCorsPreflight(unsupportedHeader, ['https://app.example.com'])
        .status,
    ).toBe(403);
  });
});
