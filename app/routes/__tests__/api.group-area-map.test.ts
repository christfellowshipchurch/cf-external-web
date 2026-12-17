import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getGroupAreaMap } from '~/lib/.server/group-area-map';
import { loader } from '~/routes/api.group-area-map';

const home = {
  meetingType: 'In Person',
  meetingLocationType: 'Home',
  _geoloc: { lat: 27.13, lng: -80.27 },
} as const;

const run = (path: string) =>
  loader({
    request: new Request(`http://localhost${path}`),
    params: {},
    context: {},
  } as Parameters<typeof loader>[0]);

describe('group area map image route', () => {
  const saved = {
    flag: process.env.GROUP_FINDER_V2,
    key: process.env.GOOGLE_MAPS_API_KEY,
    token: process.env.ROCK_TOKEN,
  };
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROUP_FINDER_V2 = 'true';
    process.env.GOOGLE_MAPS_API_KEY = 'test-maps-key';
    process.env.ROCK_TOKEN = 'test-rock-token';
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue(
      new Response('png', { headers: { 'content-type': 'image/png' } }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const [k, v] of [
      ['GROUP_FINDER_V2', saved.flag],
      ['GOOGLE_MAPS_API_KEY', saved.key],
      ['ROCK_TOKEN', saved.token],
    ] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('serves the map for a point the detail loader signed', async () => {
    const res = await run(getGroupAreaMap(home)!.src);

    expect(res.status).toBe(200);
    const google = new URL(fetchMock.mock.calls[0][0]);
    expect(google.searchParams.get('center')).toBe('27.13,-80.27');
    expect(google.searchParams.get('key')).toBe('test-maps-key');
  });

  // From the Keys to the panhandle. A rounded home can be ~750 m from the
  // center (CFDP-4620), so the circle must cover at least 1 km.
  it.each([24.55, 27.13, 30.98])(
    'frames a circle of at least 1 km around a home at latitude %s',
    async (lat) => {
      const { areaRadius, src } = getGroupAreaMap({
        ...home,
        _geoloc: { lat, lng: -80.27 },
      })!;
      await run(src);
      const zoom = Number(
        new URL(fetchMock.mock.calls[0][0]).searchParams.get('zoom'),
      );
      const metersPerPixel =
        (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

      expect(areaRadius! * metersPerPixel).toBeGreaterThanOrEqual(1000);
      // Inside the 320 px tall image, and not shrunk by zooming out too far.
      expect(areaRadius).toBeLessThanOrEqual(156);
      expect(areaRadius).toBeGreaterThan(78);
    },
  );

  it('maps a church at street level with a pin', async () => {
    await run(getGroupAreaMap({ ...home, meetingLocationType: 'Church' })!.src);

    const google = new URL(fetchMock.mock.calls[0][0]);
    expect(google.searchParams.get('zoom')).toBe('14');
  });

  it('refuses a zoom the loader did not sign', async () => {
    const src = getGroupAreaMap(home)!.src;
    const res = await run(src.replace(/zoom=\d+/, 'zoom=18'));

    expect(src).toMatch(/zoom=\d+/);
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a moved point, so the route cannot map an exact home', async () => {
    const src = getGroupAreaMap(home)!.src.replace(
      'center=27.13',
      'center=27.1312',
    );
    const res = await run(src);

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a point signed with the Google key, which is not secret', async () => {
    const { createHmac } = await import('node:crypto');
    const center = '27.1312,-80.2689';
    const sig = createHmac('sha256', 'test-maps-key')
      .update(center)
      .digest('base64url');
    const res = await run(
      `/api/group-area-map?${new URLSearchParams({ center, sig })}`,
    );

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses extra params, which would bypass the cache', async () => {
    const res = await run(`${getGroupAreaMap(home)!.src}&_=123`);

    expect(res.status).toBe(404);
  });

  it.each(['center=1,2', 'zoom=18', 'sig=x'])(
    'refuses a repeated %s, which would also bypass the cache',
    async (extra) => {
      const res = await run(`${getGroupAreaMap(home)!.src}&${extra}`);

      expect(res.status).toBe(404);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('is off with the flag off', async () => {
    const src = getGroupAreaMap(home)!.src;
    process.env.GROUP_FINDER_V2 = 'false';

    expect((await run(src)).status).toBe(404);
  });

  it('returns 502 when Google can’t be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const res = await run(getGroupAreaMap(home)!.src);

    expect(res.status).toBe(502);
  });

  it('returns 502 without leaking Google’s error when Google fails', async () => {
    fetchMock.mockResolvedValue(
      new Response('key test-maps-key denied', {
        status: 403,
        headers: { 'content-type': 'text/plain' },
      }),
    );
    const res = await run(getGroupAreaMap(home)!.src);

    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('test-maps-key');
  });
});
