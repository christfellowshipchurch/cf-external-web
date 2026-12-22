import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getGroupMatchSummary,
  withSoftGroupFilters,
} from '../soft-filter-search-client';

type Request = { indexName: string; params: Record<string, unknown> };

const INDEX = 'dev_webv3_groups';

function mainRequest(params: Record<string, unknown>): Request {
  return { indexName: INDEX, params: { hitsPerPage: 12, page: 0, ...params } };
}

function countRequest(params: Record<string, unknown>): Request {
  return { indexName: INDEX, params: { hitsPerPage: 0, ...params } };
}

/** Fake client: answers each request with the nbHits `answer` returns for it. */
function createClient(answer: (request: Request) => number) {
  const search = vi.fn(async (requests: Request[]) => ({
    results: requests.map((request) => ({
      nbHits: answer(request),
      hits: [],
      params: JSON.stringify(request.params),
    })),
  }));
  return { search, transporter: {} };
}

describe('withSoftGroupFilters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes requests through untouched when no facet filter is picked', async () => {
    const client = createClient(() => 40);
    const requests = [mainRequest({ query: 'men' })];

    const response = await withSoftGroupFilters(client).search(requests);

    expect(client.search).toHaveBeenCalledWith(requests);
    expect(response.results[0]).not.toHaveProperty('exactNbHits');
  });

  it('ranks picked filters instead of hiding groups', async () => {
    const client = createClient((request) =>
      request.params.hitsPerPage === 0 ? 2 : 182,
    );
    const facetFilters = [
      ['topics:Bible Study', 'topics:Sports'],
      ['groupFor:Men'],
    ];

    const response = await withSoftGroupFilters(client).search([
      mainRequest({ facetFilters }),
    ]);

    const sent = client.search.mock.calls[0][0];
    // Main query: at least one pick must match; each pick met ranks higher.
    expect(sent[0].params).toMatchObject({
      facetFilters: [['topics:Bible Study', 'topics:Sports', 'groupFor:Men']],
      optionalFilters: ['topics:Bible Study', 'topics:Sports', 'groupFor:Men'],
    });
    // Exact count: every topic on its own, so a group needs both.
    expect(sent[1].params).toMatchObject({
      hitsPerPage: 0,
      facetFilters: [
        ['groupFor:Men'],
        ['topics:Bible Study'],
        ['topics:Sports'],
      ],
    });
    expect(response.results).toHaveLength(1);
    expect(response.results[0]).toMatchObject({ nbHits: 182, exactNbHits: 2 });
  });

  it('keeps an OR between picks of a one-value attribute in the exact count', async () => {
    const client = createClient(() => 5);

    await withSoftGroupFilters(client).search([
      mainRequest({ facetFilters: [['groupFor:Men', 'groupFor:Women']] }),
    ]);

    expect(client.search.mock.calls[0][0][1].params.facetFilters).toEqual([
      ['groupFor:Men', 'groupFor:Women'],
    ]);
  });

  it('ranks a time-of-day pick instead of hiding groups at other times', async () => {
    const client = createClient(() => 5);

    await withSoftGroupFilters(client).search([
      mainRequest({
        facetFilters: [
          ['meetingTimeOfDay:Morning', 'meetingTimeOfDay:Evening'],
        ],
      }),
    ]);

    const sent = client.search.mock.calls[0][0];
    expect(sent[0].params.optionalFilters).toEqual([
      'meetingTimeOfDay:Morning',
      'meetingTimeOfDay:Evening',
    ]);
    // A group has one time, so the exact count keeps the OR.
    expect(sent[1].params.facetFilters).toEqual([
      ['meetingTimeOfDay:Morning', 'meetingTimeOfDay:Evening'],
    ]);
  });

  it('drops the picks from facet count queries', async () => {
    const client = createClient(() => 10);

    await withSoftGroupFilters(client).search([
      mainRequest({
        facetFilters: [['topics:Sports'], ['meetingDay:Tuesday']],
      }),
      countRequest({
        facetFilters: [['meetingDay:Tuesday']],
        facets: 'topics',
      }),
    ]);

    expect(client.search.mock.calls[0][0][1].params.facetFilters).toEqual([]);
  });

  it('takes the main result’s facets from groups without the picks, so a pick hides no options', async () => {
    // Only non-Spanish groups have Podcast: the picked (Spanish) main query
    // sees no Podcast, the hard-limits-only query does.
    const search = vi.fn(async (requests: Request[]) => ({
      results: requests.map((request) => {
        const picked = JSON.stringify(request.params.facetFilters).includes(
          'language:Spanish',
        );
        return {
          nbHits: 5,
          hits: [],
          facets: {
            topics: picked ? { Prayer: 5 } : { Prayer: 9, Podcast: 1 },
          },
        };
      }),
    }));

    const response = await withSoftGroupFilters({ search }).search([
      mainRequest({
        facetFilters: [['language:Spanish']],
        facets: ['topics'],
      }),
    ]);

    expect(response.results).toHaveLength(1);
    expect(response.results[0]).toMatchObject({
      nbHits: 5,
      facets: { topics: { Prayer: 9, Podcast: 1 } },
    });
  });

  it('falls back to every group as a closest match when nothing meets a pick', async () => {
    const client = createClient((request) =>
      (request.params.facetFilters as unknown[]).length > 0 ? 0 : 75,
    );

    const response = await withSoftGroupFilters(client).search([
      mainRequest({ facetFilters: [['topics:Podcast']] }),
    ]);

    expect(client.search).toHaveBeenCalledTimes(2);
    expect(client.search.mock.calls[1][0][0].params.facetFilters).toEqual([]);
    expect(response.results[0]).toMatchObject({
      nbHits: 75,
      exactNbHits: 0,
      closestMatch: true,
    });
  });

  it('adds the nearest group within the limits when a search finds nothing', async () => {
    const search = vi.fn(async (requests: Request[]) => ({
      results: requests.map((request) => ({
        nbHits: request.params.removeWordsIfNoResults ? 50 : 0,
        hits: request.params.removeWordsIfNoResults
          ? [{ objectID: 'walk' }]
          : [],
      })),
    }));

    const response = await withSoftGroupFilters({ search }).search([
      mainRequest({
        query: 'hiking',
        filters: 'campusName:"Jupiter"',
        facetFilters: [['topics:Sports']],
      }),
    ]);

    const closest = search.mock.calls.at(-1)![0][0].params;
    // Keeps the search words but needs only one, exactly (no typos, half
    // words or "a", so "zzzq" or "a zzzq" find nothing unrelated); keeps the hard limits
    // and ranks by the picks.
    expect(closest).toMatchObject({
      query: 'hiking',
      removeWordsIfNoResults: 'allOptional',
      typoTolerance: false,
      queryType: 'prefixNone',
      removeStopWords: ['en', 'es'],
      hitsPerPage: 1,
      filters: 'campusName:"Jupiter"',
      optionalFilters: ['topics:Sports'],
    });
    expect(response.results[0]).toMatchObject({
      nbHits: 0,
      closestMatchHits: [{ objectID: 'walk' }],
    });
  });

  it('adds no closest group to an empty result without a search', async () => {
    const search = vi.fn(async (requests: Request[]) => ({
      results: requests.map(() => ({ nbHits: 0, hits: [] })),
    }));

    const response = await withSoftGroupFilters({ search }).search([
      mainRequest({ query: '' }),
    ]);

    expect(search).toHaveBeenCalledTimes(1);
    expect(response.results[0]).not.toHaveProperty('closestMatchHits');
  });

  it('accepts the { requests } form of a v5 search call', async () => {
    const client = createClient(() => 3);

    const response = await withSoftGroupFilters(client).search({
      requests: [mainRequest({ facetFilters: [['language:Spanish']] })],
    } as never);

    expect(response.results[0]).toMatchObject({ exactNbHits: 3 });
  });

  it('keeps the client’s other properties for SSR cache hydration', () => {
    const client = createClient(() => 0);

    expect(withSoftGroupFilters(client).transporter).toBe(client.transporter);
  });
});

describe('getGroupMatchSummary', () => {
  it('shows how many groups match everything when some match only part', () => {
    expect(getGroupMatchSummary(3, { exactNbHits: 1 })).toBe(
      '1 matches everything you picked',
    );
    expect(getGroupMatchSummary(30, { exactNbHits: 4 })).toBe(
      '4 match everything you picked',
    );
    expect(getGroupMatchSummary(30, { exactNbHits: 0 })).toBe(
      'none match everything you picked',
    );
  });

  it('says nothing when every group matches, no filter is on, or it is a closest match', () => {
    expect(getGroupMatchSummary(4, { exactNbHits: 4 })).toBeNull();
    expect(getGroupMatchSummary(4, {})).toBeNull();
    expect(
      getGroupMatchSummary(40, { exactNbHits: 0, closestMatch: true }),
    ).toBeNull();
  });
});
