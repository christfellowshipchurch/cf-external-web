import type { LoaderFunctionArgs } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/.server/error-types', () => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

vi.mock('~/lib/.server/algolia-indexes.server', () => ({
  getServerAlgoliaIndexes: () => ({
    groups: 'dev_webv3_groups',
    contentItems: 'dev_webv3_contentItems',
    classes: 'dev_webv3_classes',
    locations: 'dev_webv3_locations',
    missions: 'dev_webv3_missions',
    missionsPrivate: 'dev_webv3_missionsPrivate',
    studiesAndResources: 'dev_webv3_studiesAndResources',
    eventFinderItems: 'dev_webv3_eventFinderItems',
  }),
}));

vi.mock('../group-detail-rock.server', () => ({
  fetchGroupDetailFromRock: vi.fn(),
  isRockGroupGuid: (value: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value.trim(),
    ),
  normalizeGroupGuid: (value: string) => value.trim().toUpperCase(),
}));

import { fetchGroupDetailFromRock } from '../group-detail-rock.server';
import { loader } from '../loader';

const mockFetchGroup = fetchGroupDetailFromRock as ReturnType<typeof vi.fn>;

const GROUP_GUID = '3c69d26a-b472-4bdc-b7ee-400001ae2c97';

function makeArgs(path: string) {
  return {
    params: { path },
    request: new Request(`http://localhost/group-finder/${path}`),
    context: {},
  } as unknown as LoaderFunctionArgs;
}

async function loadJson(path: string) {
  const result = await loader(makeArgs(path));
  if (result instanceof Response) {
    return result.json();
  }
  return result;
}

describe('group-single loader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ALGOLIA_APP_ID = 'test-app-id';
    process.env.ALGOLIA_SEARCH_API_KEY = 'test-search-key';
  });

  it('loads a Private group by guid without going through Algolia', async () => {
    mockFetchGroup.mockResolvedValue({
      isPublic: false,
      group: { title: 'Private Group', groupGuid: GROUP_GUID.toUpperCase() },
    });

    const data = await loadJson(GROUP_GUID);

    expect(mockFetchGroup).toHaveBeenCalledWith(
      GROUP_GUID.toUpperCase(),
      expect.any(Object),
    );
    expect(data.group.title).toBe('Private Group');
    expect(data.isPublic).toBe(false);
    expect(data.groupGuid).toBe(GROUP_GUID.toUpperCase());
  });

  it('returns Group Not Found data for a non-guid path instead of querying Rock', async () => {
    const data = await loadJson('not-a-group');

    expect(mockFetchGroup).not.toHaveBeenCalled();
    expect(data.group).toBeNull();
  });

  describe('areaMap (CFDP-4624)', () => {
    const saved = {
      flag: process.env.GROUP_FINDER_V2,
      key: process.env.GOOGLE_MAPS_API_KEY,
      token: process.env.ROCK_TOKEN,
    };
    beforeEach(() => {
      process.env.GROUP_FINDER_V2 = 'true';
      process.env.GOOGLE_MAPS_API_KEY = 'test-maps-key';
      process.env.ROCK_TOKEN = 'test-rock-token';
    });
    afterEach(() => {
      for (const [k, v] of [
        ['GROUP_FINDER_V2', saved.flag],
        ['GOOGLE_MAPS_API_KEY', saved.key],
        ['ROCK_TOKEN', saved.token],
      ] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });

    function withGroup(group: Record<string, unknown>) {
      mockFetchGroup.mockResolvedValue({
        isPublic: true,
        nextMeetingDate: null,
        group: { title: 'G', groupGuid: GROUP_GUID.toUpperCase(), ...group },
      });
      return loadJson(GROUP_GUID);
    }

    it('draws a home as a circle of at least 1 km radius around a 2-decimal point', async () => {
      const data = await withGroup({
        meetingType: 'In Person',
        meetingLocationType: 'Home',
        _geoloc: { lat: 27.1312, lng: -80.2689 },
      });
      const src = new URL(data.areaMap.src, 'http://x');
      expect(src.searchParams.get('center')).toBe('27.13,-80.27');
      expect(data.areaMap.src).not.toContain('test-maps-key');
      // Web Mercator metres per pixel at zoom 14, latitude 27.13.
      const metersPerPixel =
        (156543.03392 * Math.cos((27.13 * Math.PI) / 180)) / 2 ** 14;
      expect(data.areaMap.areaRadius * metersPerPixel).toBeGreaterThanOrEqual(
        1000,
      );
    });

    it('treats a group with no location type like a home', async () => {
      const data = await withGroup({
        meetingType: 'In Person',
        meetingLocationType: '',
        _geoloc: { lat: 26.81, lng: -80.13 },
      });
      expect(data.areaMap.areaRadius).toBeGreaterThan(0);
    });

    it.each(['Church', 'Public Place'])(
      'shows a pin for a %s',
      async (type) => {
        const data = await withGroup({
          meetingType: 'In Person',
          meetingLocationType: type,
          _geoloc: { lat: 26.7714, lng: -80.32743 },
        });
        expect(data.areaMap.areaRadius).toBeNull();
      },
    );

    it('has no map for online groups, groups without coordinates, or with the flag off', async () => {
      const home = {
        meetingType: 'In Person',
        meetingLocationType: 'Home',
        _geoloc: { lat: 27.13, lng: -80.27 },
      };
      expect(
        (await withGroup({ ...home, meetingType: 'Virtual' })).areaMap,
      ).toBeNull();
      expect((await withGroup({ ...home, _geoloc: null })).areaMap).toBeNull();
      process.env.GROUP_FINDER_V2 = 'false';
      expect((await withGroup(home)).areaMap).toBeNull();
    });

    it("points the share image at this deploy's image route, only with the flag on", async () => {
      expect((await withGroup({})).shareImage).toBe(
        `http://localhost/api/group-share-image/${GROUP_GUID.toUpperCase()}`,
      );
      process.env.GROUP_FINDER_V2 = 'false';
      expect((await withGroup({})).shareImage).toBeNull();
    });
  });

  describe('groupFinderV2 flag', () => {
    const KEYS = [
      'GROUP_FINDER_V2',
      'VERCEL_ENV',
      'SHOW_UNAPPROVED_CONTENT',
    ] as const;
    const saved: Record<string, string | undefined> = {};

    beforeEach(() => {
      for (const key of KEYS) {
        saved[key] = process.env[key];
        delete process.env[key];
      }
    });

    afterEach(() => {
      for (const key of KEYS) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    });

    it('is false when GROUP_FINDER_V2 is unset outside dev and previews', async () => {
      const data = await loadJson('not-a-group');
      expect(data.groupFinderV2).toBe(false);
    });

    it('is true when GROUP_FINDER_V2 is true', async () => {
      process.env.GROUP_FINDER_V2 = 'true';
      const data = await loadJson('not-a-group');
      expect(data.groupFinderV2).toBe(true);
    });

    it('reads the member range from Rock only with the flag on (CFDP-4608)', async () => {
      mockFetchGroup.mockResolvedValue({
        isPublic: true,
        nextMeetingDate: null,
        groupSize: '8-12',
        group: { title: 'G', groupGuid: GROUP_GUID.toUpperCase() },
      });

      process.env.GROUP_FINDER_V2 = 'false';
      await loadJson(GROUP_GUID);
      expect(mockFetchGroup).toHaveBeenLastCalledWith(
        GROUP_GUID.toUpperCase(),
        { groupSize: false },
      );

      process.env.GROUP_FINDER_V2 = 'true';
      const data = await loadJson(GROUP_GUID);
      expect(mockFetchGroup).toHaveBeenLastCalledWith(
        GROUP_GUID.toUpperCase(),
        { groupSize: true },
      );
      expect(data.groupSize).toBe('8-12');
    });
  });
});
