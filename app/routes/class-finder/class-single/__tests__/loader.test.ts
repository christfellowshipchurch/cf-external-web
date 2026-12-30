import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loader } from '../loader';

vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValuesByAttribute: vi.fn(),
}));

vi.mock('~/lib/.server/error-types', () => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

vi.mock('../../v2/class-campuses.server', () => ({
  fetchClassCampuses: vi.fn(async () => [{ name: 'Jupiter', geo: null }]),
}));

const searchSingleIndex = vi.fn().mockResolvedValue({ hits: [] });

vi.mock('algoliasearch', () => ({
  algoliasearch: vi.fn(() => ({
    searchSingleIndex,
  })),
}));

import { fetchDefinedValuesByAttribute } from '~/lib/.server/rock-defined-values';

const mockFetchClass = fetchDefinedValuesByAttribute as ReturnType<
  typeof vi.fn
>;

function makeParams(path: string, search = '', cookie = '') {
  return {
    params: { path },
    request: new Request(`http://localhost/class-finder/${path}${search}`, {
      headers: { Cookie: cookie },
    }),
    context: {},
  } as unknown as Parameters<typeof loader>[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ALGOLIA_APP_ID = 'test-app-id';
  process.env.ALGOLIA_SEARCH_API_KEY = 'test-search-key';
  searchSingleIndex.mockResolvedValue({ hits: [] });
});

describe('class-single loader — onDemandUrl', () => {
  it('returns onDemandUrl when Rock has a value for onDemandSignUpLink', async () => {
    mockFetchClass.mockResolvedValueOnce({
      attributeValues: {
        discussionGuide: { value: '' },
        classTrailer: { value: '' },
        onDemandSignUpLink: { value: '  https://example.com/on-demand  ' },
      },
    });

    const result = await loader(makeParams('some-class'));

    expect(result.onDemandUrl).toBe('https://example.com/on-demand');
    expect(mockFetchClass).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'DefinedValues/GetByAttributeValue',
        queryParams: expect.objectContaining({
          attributeKey: 'Url',
          value: 'some-class',
        }),
      }),
    );
  });

  it('returns empty string when Rock onDemandSignUpLink is blank', async () => {
    mockFetchClass.mockResolvedValueOnce({
      attributeValues: {
        discussionGuide: { value: '' },
        classTrailer: { value: '' },
        onDemandSignUpLink: { value: '   ' },
      },
    });

    const result = await loader(makeParams('some-class'));

    expect(result.onDemandUrl).toBe('');
  });

  it('returns empty string when Rock onDemandSignUpLink is missing', async () => {
    mockFetchClass.mockResolvedValueOnce({
      attributeValues: {
        discussionGuide: { value: '' },
        classTrailer: { value: '' },
      },
    });

    const result = await loader(makeParams('some-class'));

    expect(result.onDemandUrl).toBe('');
  });

  it('returns empty string when Rock finds no class with that url', async () => {
    mockFetchClass.mockResolvedValueOnce([]);

    const result = await loader(makeParams('some-class'));

    expect(result.onDemandUrl).toBe('');
  });

  it('returns empty string when Rock fetch throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      mockFetchClass.mockRejectedValueOnce(new Error('network error'));

      const result = await loader(makeParams('some-class'));

      expect(result.onDemandUrl).toBe('');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('class-single loader — Algolia', () => {
  it('returns null classHit when hero search has no hits', async () => {
    mockFetchClass.mockResolvedValueOnce([]);
    searchSingleIndex.mockResolvedValueOnce({ hits: [] });

    const result = await loader(makeParams('missing-class'));

    expect(result.classHit).toBeNull();
    expect(result.upcomingHits).toEqual([]);
    expect(result.groupHits).toEqual([]);
  });
});

describe('class-single loader — hero fields (Rock-first, Algolia fallback)', () => {
  const algoliaHit = {
    classType: 'Algolia Title',
    summary: 'Algolia summary',
    coverImage: { sources: [{ uri: 'https://cdn/algolia.jpg' }] },
  };

  function mockHeroHit() {
    // Hero search resolves first; subsequent upcoming/groups searches are empty.
    searchSingleIndex
      .mockResolvedValueOnce({ hits: [algoliaHit] })
      .mockResolvedValue({ hits: [] });
  }

  it('prefers Rock Defined Type values over the Algolia hit', async () => {
    mockFetchClass.mockResolvedValueOnce({
      value: 'Rock Title',
      description: '  Rock summary  ',
      attributeValues: {
        image: { value: '03418602-8c89-42d3-a569-18a3e6b8bec4' },
      },
    });
    mockHeroHit();

    const result = await loader(makeParams('financial-peace-university'));

    expect(result.heroTitle).toBe('Rock Title');
    expect(result.heroSummary).toBe('Rock summary');
    // Image GUID is resolved to a Rock GetImage URL rather than the Algolia uri.
    expect(result.heroCoverImageUri).toContain(
      '03418602-8c89-42d3-a569-18a3e6b8bec4',
    );
    expect(result.heroCoverImageUri).not.toBe('https://cdn/algolia.jpg');
  });

  it('leaves summary and cover image blank when Rock lacks them (no Algolia fallback); title still falls back', async () => {
    mockFetchClass.mockResolvedValueOnce({
      value: '',
      description: '   ',
      attributeValues: {
        image: { value: '' },
      },
    });
    mockHeroHit();

    const result = await loader(makeParams('foundations-of-faith'));

    expect(result.heroTitle).toBe('Algolia Title');
    expect(result.heroSummary).toBe('');
    expect(result.heroCoverImageUri).toBe('');
  });
});

describe('class-single loader — GROUP_FINDER_V2 flag', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['true', true],
    ['false', false],
  ])(
    'returns groupFinderV2 for GROUP_FINDER_V2=%s',
    async (value, expected) => {
      vi.stubEnv('GROUP_FINDER_V2', value);
      mockFetchClass.mockResolvedValueOnce([]);

      const result = await loader(makeParams('some-class'));

      expect(result.groupFinderV2).toBe(expected);
    },
  );
});

describe('class-single loader — workshops launch with Groups Finder 2.0', () => {
  const rockClass = (isWorkshop: string) => ({
    value: 'Parenting Workshop',
    description: 'About it',
    guid: 'class-guid',
    attributeValues: {
      image: { value: 'image-guid' },
      discussionGuide: { value: 'https://example.com/guide' },
      classTrailer: { value: 'trailer-id' },
      onDemandSignUpLink: { value: 'https://example.com/on-demand' },
      interestedToggle: { value: 'True' },
      isWorkshop: { value: isWorkshop },
    },
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hides a workshop with no sessions, and its content, with the flag off', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');
    mockFetchClass.mockResolvedValueOnce(rockClass('True'));

    expect(await loader(makeParams('parenting-workshop'))).toMatchObject({
      classHit: null,
      heroTitle: '',
      heroSummary: '',
      heroCoverImageUri: '',
      discussionGuideUrl: '',
      classTrailer: '',
      onDemandUrl: '',
      isInterestEnabled: false,
      classDefinedValueGuid: '',
    });
  });

  it.each([
    ['a workshop with the flag on', 'true', 'True'],
    ['a class with the flag off', 'false', 'False'],
  ])('shows %s', async (_, flag, isWorkshop) => {
    vi.stubEnv('GROUP_FINDER_V2', flag);
    mockFetchClass.mockResolvedValueOnce(rockClass(isWorkshop));

    const result = await loader(makeParams('parenting-workshop'));

    expect(result.classHit?.title).toBe('Parenting Workshop');
    expect(result.isInterestEnabled).toBe(true);
  });

  it('still shows a workshop that has sessions with the flag off', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');
    mockFetchClass.mockResolvedValueOnce(rockClass('True'));
    searchSingleIndex.mockResolvedValueOnce({
      hits: [{ classType: 'Parenting Workshop' }],
    });

    const result = await loader(makeParams('parenting-workshop'));

    expect(result.classHit).not.toBeNull();
    expect(result.heroSummary).toBe('About it');
  });
});

describe('class-single loader — 2.0 class page', () => {
  const session = (overrides: Record<string, unknown>) => ({
    objectID: '1',
    pathName: 'celebrate-recovery',
    classType: 'Celebrate Recovery',
    summary: 'From the index',
    coverImage: { sources: [{ uri: 'https://cdn/index.jpg' }] },
    campus: 'Jupiter',
    topic: 'Spanish',
    language: 'Spanish',
    format: 'In Person',
    // Eastern dates with the year, far enough out to stay upcoming.
    schedule: 'Once Sunday at 1:00 PM',
    startDateTime: '2099-01-04T13:00:00',
    endDateTime: '2099-01-04T14:00:00',
    ...overrides,
  });
  const rockClass = {
    value: "Don't Doubt",
    description: 'From Rock',
    attributeValues: {
      classTopic: { value: 'topic-guid', valueFormatted: 'Care & Recovery' },
    },
  };
  const searches = () =>
    searchSingleIndex.mock.calls.map(([{ indexName, searchParams }]) => ({
      index: String(indexName).replace(/^.*_/, ''),
      ...searchParams,
    }));

  beforeEach(() => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sums up every session, whatever session filters the URL has', async () => {
    mockFetchClass.mockResolvedValueOnce(rockClass);
    searchSingleIndex.mockResolvedValueOnce({
      hits: [
        session({}),
        session({ objectID: '2', campus: 'Stuart', language: 'English' }),
      ],
    });

    const result = await loader(
      makeParams(
        'celebrate-recovery',
        '?campus=Jupiter',
        'class_campus=Port%20St.%20Lucie',
      ),
    );

    expect(result.sessions.map(({ id }) => id)).toEqual(['1', '2']);
    expect(result.savedCampus).toBe('Port St. Lucie');
    expect(result.classFacts).toMatchObject({
      campusCount: 2,
      languages: ['English', 'Español'],
    });
    // A mislabeled session doesn't change the class's topic.
    expect(result.classTopic).toBe('Care & Recovery');
    const [, groups] = searches();
    expect(groups).toMatchObject({
      index: 'groups',
      filters: 'classType:"Celebrate Recovery"',
    });
  });

  it("sends the campuses and Rock's Summary for the on demand box", async () => {
    mockFetchClass.mockResolvedValue({
      ...rockClass,
      attributeValues: {
        summary: { value: ' At your own pace. ' },
        onDemandSignUpLink: { value: 'https://example.com/on-demand' },
      },
    });

    expect(await loader(makeParams('dont-doubt'))).toMatchObject({
      campuses: [{ name: 'Jupiter', geo: null }],
      onDemandSummary: 'At your own pace.',
    });

    vi.stubEnv('GROUP_FINDER_V2', 'false');
    expect(await loader(makeParams('dont-doubt'))).toMatchObject({
      campuses: [],
      onDemandSummary: '',
    });
  });

  it('finds groups for a class with no sessions', async () => {
    mockFetchClass.mockResolvedValueOnce(rockClass);
    searchSingleIndex.mockImplementation(async ({ indexName }) => ({
      hits: indexName.endsWith('groups') ? [{ objectID: 'g1' }] : [],
    }));

    const result = await loader(makeParams('dont-doubt'));

    expect(result.groupHits).toEqual([{ objectID: 'g1' }]);
    expect(searches().at(-1)?.filters).toBe('classType:"Don\'t Doubt"');
    expect(result.classFacts).toBeNull();
  });

  it('uses the index for a class Rock has no record of', async () => {
    mockFetchClass.mockResolvedValueOnce([]);
    searchSingleIndex.mockResolvedValueOnce({
      hits: [session({ topic: 'Relationships', isWorkshop: true })],
    });

    expect(await loader(makeParams('celebrate-recovery'))).toMatchObject({
      heroSummary: 'From the index',
      heroCoverImageUri: 'https://cdn/index.jpg',
      classTopic: 'Relationships',
      isWorkshop: true,
    });
  });

  it('still shows the class when the index cannot be read', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      mockFetchClass.mockResolvedValueOnce(rockClass);
      searchSingleIndex.mockRejectedValue(new Error('Algolia is down'));

      const result = await loader(makeParams('dont-doubt'));

      expect(result.heroSummary).toBe('From Rock');
      expect(result.classFacts).toBeUndefined();
      expect(result.sessions).toEqual([]);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('leaves the searches alone with the flag off', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');
    mockFetchClass.mockResolvedValueOnce(rockClass);
    searchSingleIndex.mockResolvedValueOnce({ hits: [session({})] });

    const result = await loader(
      makeParams('celebrate-recovery', '?campus=Jupiter'),
    );

    const [hero, sessions, groups] = searches();
    expect(hero.hitsPerPage).toBe(1);
    expect(sessions.facetFilters).toEqual([['campus:"Jupiter"']]);
    // Today's Join a Group follows the session filters.
    expect(groups.filters).toBe(
      'classType:"Celebrate Recovery" AND campusName:"Jupiter"',
    );
    expect(result).toMatchObject({ classTopic: '', isWorkshop: false });
    expect(result.classFacts).toBeUndefined();
    expect(result.sessions).toEqual([]);
  });
});
