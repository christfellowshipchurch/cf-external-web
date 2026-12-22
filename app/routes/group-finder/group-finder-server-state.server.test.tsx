import type { SearchClient } from 'algoliasearch';
import { describe, expect, it, vi } from 'vitest';

import {
  GROUP_FINDER_FACET_ATTRIBUTES,
  GROUP_FINDER_LOADER_HITS_PER_PAGE,
} from './components/build-group-finder-algolia-search';
import { getGroupFinderServerState } from './group-finder-server-state.server';
import { withSoftGroupFilters } from './v2/soft-filter-search-client';

const INDEX_NAME = 'test_groups';

function createSearchClient() {
  const search = vi.fn(async (requests: Array<Record<string, unknown>>) => ({
    results: requests.map((request) => ({
      exhaustiveNbHits: true,
      exhaustiveFacetsCount: true,
      facets: Object.fromEntries(
        GROUP_FINDER_FACET_ATTRIBUTES.map((attribute) => [
          attribute,
          { Test: 1 },
        ]),
      ),
      hits: [{ objectID: 'group-1', name: 'Test Group' }],
      hitsPerPage: GROUP_FINDER_LOADER_HITS_PER_PAGE,
      index: request.indexName,
      nbHits: 13,
      nbPages: 2,
      page: 1,
      params: '',
      processingTimeMS: 1,
      query: 'bible',
    })),
  }));

  return { client: { search } as unknown as SearchClient, search };
}

describe('/group-finder Algolia request count', () => {
  it('builds deep-linked main-grid state with one batched search', async () => {
    const server = createSearchClient();
    const serverState = await getGroupFinderServerState({
      searchClient: server.client,
      indexName: INDEX_NAME,
      minMaxAgeValues: ['18 to 25', '26 to 35'],
      urlState: {
        query: 'bible',
        refinementList: { meetingType: ['In Person'] },
        age: '21',
        lat: 26.8234,
        lng: -80.1387,
        page: 1,
      },
    });

    expect(server.search).toHaveBeenCalledTimes(1);
    const requests = server.search.mock.calls[0]?.[0];
    expect(requests?.[0]).toEqual(
      expect.objectContaining({
        indexName: INDEX_NAME,
        params: expect.objectContaining({
          aroundLatLng: '26.8234, -80.1387',
          filters: 'minMaxAge:"18 to 25"',
          hitsPerPage: GROUP_FINDER_LOADER_HITS_PER_PAGE,
          page: 1,
          query: 'bible',
        }),
      }),
    );
    expect(JSON.stringify(serverState)).toContain('group-1');
  });

  // The loader wraps the client only when GROUP_FINDER_V2 is on.
  it.each([
    { flag: 'off', soft: false },
    { flag: 'on', soft: true },
  ])('sends picked filters as $flag-flag filters', async ({ soft }) => {
    const server = createSearchClient();
    const serverState = await getGroupFinderServerState({
      searchClient: soft ? withSoftGroupFilters(server.client) : server.client,
      indexName: INDEX_NAME,
      minMaxAgeValues: [],
      urlState: { refinementList: { topics: ['Sports'] } },
    });

    const main = server.search.mock.calls[0]?.[0]?.[0] as {
      params: Record<string, unknown>;
    };
    if (soft) {
      expect(main.params.optionalFilters).toEqual(['topics:Sports']);
      expect(JSON.stringify(serverState)).toContain('"exactNbHits":13');
    } else {
      expect(main.params.facetFilters).toEqual([['topics:Sports']]);
      expect(main.params).not.toHaveProperty('optionalFilters');
      expect(JSON.stringify(serverState)).not.toContain('exactNbHits');
    }
  });

  // CFDP-4623: time of day is a 2.0 facet; the current finder never asks for it.
  it.each([
    { groupFinderV2: false, asked: false },
    { groupFinderV2: true, asked: true },
  ])(
    'asks for the time of day facet only when 2.0 is on ($groupFinderV2)',
    async ({ groupFinderV2, asked }) => {
      const server = createSearchClient();
      await getGroupFinderServerState({
        searchClient: server.client,
        indexName: INDEX_NAME,
        minMaxAgeValues: [],
        urlState: {},
        groupFinderV2,
      });

      const sent = JSON.stringify(server.search.mock.calls[0]?.[0]);
      expect(sent).toContain('meetingFrequency');
      expect(sent.includes('meetingTimeOfDay')).toBe(asked);
    },
  );

  it.each([
    {
      flag: 'off',
      groupFinderV2: false,
      aroundRadius: 'all',
      filters: undefined,
      attributesToHighlight: undefined,
    },
    {
      flag: 'on',
      groupFinderV2: true,
      aroundRadius: 40234,
      filters: 'campusName:"Jupiter"',
      attributesToHighlight: [
        'leaders.firstName',
        'leaders.lastName',
        'topics',
        'peopleWhoAre',
        'groupFor',
        'title',
        'summary',
        'campusName',
        'meetingLocation',
      ],
    },
  ])(
    'applies radius, campus only and match-note highlights only with the flag $flag',
    async ({ groupFinderV2, aroundRadius, filters, attributesToHighlight }) => {
      const server = createSearchClient();
      await getGroupFinderServerState({
        searchClient: server.client,
        indexName: INDEX_NAME,
        minMaxAgeValues: [],
        groupFinderV2,
        urlState: {
          lat: 26.8,
          lng: -80.1,
          radius: 25,
          campusOnly: true,
          refinementList: { campusName: ['Jupiter'] },
        },
      });

      const main = server.search.mock.calls[0]?.[0]?.[0] as {
        params: Record<string, unknown>;
      };
      expect(main.params.aroundRadius).toBe(aroundRadius);
      expect(main.params.filters).toBe(filters);
      expect(main.params.attributesToHighlight).toEqual(attributesToHighlight);
    },
  );

  // 2.0's "Show more groups" grows the list from the first page, so a link
  // with a page shows the first page, not only that page's groups.
  it.each([
    { flag: 'off', groupFinderV2: false, page: 2, hitsPerPage: 12 },
    { flag: 'on', groupFinderV2: true, page: 0, hitsPerPage: 24 },
  ])(
    'a linked page 3 asks for Algolia page $page of $hitsPerPage with the flag $flag',
    async ({ groupFinderV2, page, hitsPerPage }) => {
      const server = createSearchClient();
      await getGroupFinderServerState({
        searchClient: server.client,
        indexName: INDEX_NAME,
        minMaxAgeValues: [],
        groupFinderV2,
        urlState: { page: 2 },
      });

      const main = server.search.mock.calls[0]?.[0]?.[0] as {
        params: Record<string, unknown>;
      };
      expect(main.params.page ?? 0).toBe(page);
      expect(main.params.hitsPerPage).toBe(hitsPerPage);
    },
  );
});
