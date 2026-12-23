import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loader } from '../loader';

vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValuesByAttribute: vi.fn(),
}));

vi.mock('~/lib/.server/error-types', () => ({
  AuthenticationError: class AuthenticationError extends Error {},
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

function makeParams(path: string, search = '') {
  return {
    params: { path },
    request: new Request(`http://localhost/class-finder/${path}${search}`),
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
