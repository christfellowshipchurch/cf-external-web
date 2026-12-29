import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/.server/algolia-request-audit.server', () => ({
  createAuditedServerAlgoliaClient: vi.fn(),
}));
vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValues: vi.fn(),
}));
vi.mock('~/lib/.server/group-finder-settings', () => ({
  isJourneyCardOn: vi.fn(),
}));
vi.mock('~/lib/.server/journey-sessions', () => ({
  getJourneySessionOptions: vi.fn(),
}));
vi.mock('../class-finder-server-state.server', () => ({
  getClassFinderServerState: vi.fn(),
}));

import { createAuditedServerAlgoliaClient } from '~/lib/.server/algolia-request-audit.server';
import { isJourneyCardOn } from '~/lib/.server/group-finder-settings';
import { getJourneySessionOptions } from '~/lib/.server/journey-sessions';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { getClassFinderServerState } from '../class-finder-server-state.server';
import { loader } from '../loader';

const searchSingleIndex = vi.fn();

const load = async (search = '', cookie = '') => {
  const response = await loader({
    request: new Request(`https://example.com/class-finder${search}`, {
      headers: { Cookie: cookie },
    }),
    params: {},
    context: {},
  } as never);
  return response.json();
};

describe('class finder loader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('ALGOLIA_APP_ID', 'app');
    vi.stubEnv('ALGOLIA_SEARCH_API_KEY', 'key');
    vi.mocked(getClassFinderServerState).mockResolvedValue({
      initialResults: {},
    });
    vi.mocked(fetchDefinedValues).mockResolvedValue([]);
    vi.mocked(getJourneySessionOptions).mockResolvedValue({
      campuses: [],
      options: [],
    });
    vi.mocked(isJourneyCardOn).mockResolvedValue(true);
    vi.mocked(createAuditedServerAlgoliaClient).mockReturnValue({
      searchSingleIndex,
    } as never);
    searchSingleIndex.mockResolvedValue({ hits: [] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([
    ['true', true],
    ['false', false],
  ])(
    'returns groupFinderV2 for GROUP_FINDER_V2=%s',
    async (value, expected) => {
      vi.stubEnv('GROUP_FINDER_V2', value);
      expect((await load()).groupFinderV2).toBe(expected);
    },
  );

  it.each([
    ['true', ['parenting-workshop', 'alpha']],
    ['false', ['alpha']],
  ])(
    'shows workshops only with 2.0 on (GROUP_FINDER_V2=%s)',
    async (value, expected) => {
      vi.stubEnv('GROUP_FINDER_V2', value);
      const rockClass = (url: string, isWorkshop: string) => ({
        value: url,
        attributeValues: {
          url: { value: url },
          image: { value: 'abc-guid' },
          interestedToggle: { value: 'True' },
          isWorkshop: { value: isWorkshop },
        },
      });
      vi.mocked(fetchDefinedValues).mockResolvedValue([
        rockClass('parenting-workshop', 'True'),
        rockClass('alpha', 'False'),
      ]);

      const { interestOnlyHits } = await load();

      expect(
        interestOnlyHits.map(({ pathName }: { pathName: string }) => pathName),
      ).toEqual(expected);
    },
  );

  describe('saved campus', () => {
    const cookie = 'other=1; class_campus=Port%20St.%20Lucie';

    it('opens the plain finder at the saved campus, keeping tracking params', async () => {
      vi.stubEnv('GROUP_FINDER_V2', 'true');

      const response = await load('?utm_source=mail', cookie).catch((e) => e);

      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(
        '/class-finder?utm_source=mail&campus=Port+St.+Lucie',
      );
    });

    it('is applied only while it is still a campus', async () => {
      vi.stubEnv('GROUP_FINDER_V2', 'true');
      searchSingleIndex.mockResolvedValue({
        hits: [{ campusName: 'Port St. Lucie' }],
      });

      const known = await load('', cookie).catch((e) => e);
      expect(known.status).toBe(302);
      expect(await load('', 'class_campus=Closed')).toHaveProperty(
        'serverState',
      );
    });

    it.each([
      ['a link with its own filter', 'true', '?time=workshop', cookie],
      ['a link with a search', 'true', '?q=peace', cookie],
      [
        'a visitor who chose to see every class',
        'true',
        '',
        `${cookie}; class_campus_paused=1`,
      ],
      ['a broken cookie', 'true', '', 'class_campus=%E0%A4%A'],
      ['the flag off', 'false', '', cookie],
    ])('is ignored for %s', async (_case, flag, search, cookieHeader) => {
      vi.stubEnv('GROUP_FINDER_V2', flag);
      expect(await load(search, cookieHeader)).toHaveProperty('serverState');
    });
  });

  it.each([
    ['the new design', 'true', 'prod', 'dev_webv3_classes'],
    ['today’s finder', 'false', 'dev', 'prod_webv3_classes'],
  ])(
    'reads the right classes index for %s, in production too',
    async (_case, flag, indexEnv, index) => {
      vi.stubEnv('ALGOLIA_INDEX_ENV', indexEnv);
      vi.stubEnv('GROUP_FINDER_V2', flag);
      vi.stubEnv('VERCEL_ENV', 'production');

      const { algoliaIndexes } = await load();

      expect(algoliaIndexes.classes).toBe(index);
      expect(algoliaIndexes.locations).toBe(`${indexEnv}_webv3_locations`);
      expect(getClassFinderServerState).toHaveBeenCalledWith(
        expect.objectContaining({ indexName: index }),
      );
    },
  );

  it('lists campuses in /locations order, without Online', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    const geo = { lat: 26.8, lng: -80.1 };
    searchSingleIndex.mockResolvedValue({
      hits: [
        { campusName: 'Trinity', order: 11, _geoloc: geo },
        { campusName: 'Online (CF Everywhere)', order: 0, _geoloc: geo },
        { campusName: 'Jupiter', order: '4' },
      ],
    });

    expect((await load()).campuses).toEqual([
      { name: 'Jupiter', geo: null },
      { name: 'Trinity', geo },
    ]);
  });

  it('finds the next open first session of The Journey at each campus', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    const option = (campusId: number, startsAt: string, fields = {}) =>
      ({
        sessionNumber: 1,
        campusId,
        startsAt,
        isFull: false,
        isPast: false,
        ...fields,
      }) as never;
    vi.mocked(getJourneySessionOptions).mockResolvedValue({
      campuses: [
        { id: 1, name: 'Jupiter' },
        { id: 2, name: 'Stuart' },
      ] as never,
      options: [
        option(1, '2026-12-20T09:00', { isPast: true }),
        option(1, '2026-12-27T09:00', { sessionNumber: 2 }),
        option(1, '2027-01-03T09:00', { isFull: true }),
        option(2, '2027-01-03T10:00'),
        option(1, '2027-01-10T09:00'),
        option(2, '2027-01-10T10:00'),
      ],
    });

    expect((await load()).nextJourneys).toEqual([
      { campus: 'Stuart', startsAt: '2027-01-03T10:00' },
      { campus: 'Jupiter', startsAt: '2027-01-10T09:00' },
    ]);
  });

  it('keeps the Journey card off when only its dates are slow', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    vi.mocked(isJourneyCardOn).mockResolvedValue(false);
    vi.mocked(getJourneySessionOptions).mockReturnValue(new Promise(() => {}));
    vi.useFakeTimers();
    try {
      const page = load();
      await vi.advanceTimersByTimeAsync(3000);
      expect((await page).isJourneyCardOn).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens with an undated Journey card when Rock hangs', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    vi.mocked(getJourneySessionOptions).mockReturnValue(new Promise(() => {}));
    vi.mocked(isJourneyCardOn).mockReturnValue(new Promise(() => {}));
    vi.useFakeTimers();
    try {
      const page = load();
      await vi.advanceTimersByTimeAsync(3000);
      expect(await page).toMatchObject({
        nextJourneys: [],
        isJourneyCardOn: true,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves today’s search alone with the flag off', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');
    await load('?q=peace&campus=Jupiter&time=workshop');

    expect(searchSingleIndex).not.toHaveBeenCalled();
    expect(getJourneySessionOptions).not.toHaveBeenCalled();
    expect(isJourneyCardOn).not.toHaveBeenCalled();
    expect(
      vi.mocked(getClassFinderServerState).mock.calls[0][0].urlState,
    ).toEqual({ query: 'peace', refinementList: { campus: ['Jupiter'] } });
  });

  it('still returns the flag when Algolia and Rock are down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    vi.mocked(getClassFinderServerState).mockRejectedValue(new Error('down'));
    vi.mocked(fetchDefinedValues).mockRejectedValue(new Error('down'));
    searchSingleIndex.mockRejectedValue(new Error('down'));
    vi.mocked(getJourneySessionOptions).mockRejectedValue(new Error('down'));

    expect(await load()).toMatchObject({
      groupFinderV2: true,
      serverState: { initialResults: {} },
      interestOnlyHits: [],
      campuses: [],
      nextJourneys: [],
    });
  });
});
