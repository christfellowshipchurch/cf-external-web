import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoaderFunctionArgs } from 'react-router';
import { loader } from '../loader';

const callLoader = (query: string) =>
  loader({
    request: new Request(`http://localhost/maps-embed${query}`),
  } as LoaderFunctionArgs);

describe('maps-embed loader', () => {
  const originalBrowserKey = process.env.GOOGLE_MAPS_BROWSER_API_KEY;
  const originalServerKey = process.env.GOOGLE_MAPS_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_MAPS_BROWSER_API_KEY = 'browser-key';
    process.env.GOOGLE_MAPS_API_KEY = 'server-key';
  });

  afterEach(() => {
    process.env.GOOGLE_MAPS_BROWSER_API_KEY = originalBrowserKey;
    process.env.GOOGLE_MAPS_API_KEY = originalServerKey;
  });

  it('redirects with the browser key, never the server key', async () => {
    const response = (await callLoader('?address=Palm%20Beach')) as Response;
    const location = response.headers.get('Location') ?? '';

    expect(response.status).toBe(302);
    expect(location).toContain('key=browser-key');
    expect(location).not.toContain('server-key');
    expect(location).toContain('q=Palm%20Beach');
  });

  it('returns 503 when the browser key is not set', async () => {
    delete process.env.GOOGLE_MAPS_BROWSER_API_KEY;

    await expect(callLoader('?address=Palm%20Beach')).rejects.toMatchObject({
      status: 503,
    });
  });

  it('returns 400 for a missing or overlong address', async () => {
    await expect(callLoader('')).rejects.toMatchObject({ status: 400 });
    await expect(
      callLoader(`?address=${'a'.repeat(201)}`),
    ).rejects.toMatchObject({ status: 400 });
  });
});
