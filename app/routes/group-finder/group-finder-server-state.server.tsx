import type { SearchClient } from 'algoliasearch';

import {
  getFinderServerState,
  type FinderServerState,
} from '~/components/finders/instant-search-ssr/get-finder-server-state.server';

import {
  buildMinMaxAgeFilter,
  GROUP_FINDER_FACET_ATTRIBUTES,
  GROUP_FINDER_LOADER_HITS_PER_PAGE,
  GROUP_FINDER_V2_FACET_ATTRIBUTES,
  GROUP_FINDER_V2_HITS_PER_PAGE,
} from './components/build-group-finder-algolia-search';
import type { GroupFinderUrlState } from './group-finder-url-state';
import { buildGroupFinderV2HardParams } from './v2/hard-search-params';
import { GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES } from './v2/group-search-match';
import { GROUP_FINDER_SPANISH_TAGS } from './v2/group-finder-copy';

export function buildGroupFinderServerUiState(
  indexName: string,
  urlState: GroupFinderUrlState,
) {
  const indexState: Record<string, unknown> = {};
  if (urlState.query) indexState.query = urlState.query;
  if (urlState.refinementList) {
    indexState.refinementList = urlState.refinementList;
  }
  if (urlState.page != null && urlState.page > 0) {
    indexState.page = urlState.page + 1;
  }

  return Object.keys(indexState).length > 0
    ? { [indexName]: indexState }
    : undefined;
}

export function getGroupFinderServerState({
  searchClient,
  indexName,
  urlState,
  minMaxAgeValues,
  groupFinderV2 = false,
}: {
  searchClient: SearchClient;
  indexName: string;
  urlState: GroupFinderUrlState;
  minMaxAgeValues: string[];
  groupFinderV2?: boolean;
}) {
  const hasCoordinates = urlState.lat != null && urlState.lng != null;
  const ageFilter = buildMinMaxAgeFilter(urlState.age, minMaxAgeValues);
  // Must match the client's `ResponsiveConfigure` so hydration reuses these results.
  const geoAndFilters = groupFinderV2
    ? buildGroupFinderV2HardParams(urlState, ageFilter)
    : {
        filters: ageFilter,
        aroundLatLng: hasCoordinates
          ? `${urlState.lat}, ${urlState.lng}`
          : undefined,
        aroundRadius: 'all' as const,
      };

  return getFinderServerState({
    searchClient,
    indexName,
    // 2.0's "Show more groups" always starts from the first page.
    initialUiState: buildGroupFinderServerUiState(
      indexName,
      groupFinderV2 ? { ...urlState, page: undefined } : urlState,
    ),
    configure: {
      hitsPerPage: groupFinderV2
        ? GROUP_FINDER_V2_HITS_PER_PAGE
        : GROUP_FINDER_LOADER_HITS_PER_PAGE,
      ...geoAndFilters,
      query: urlState.query ?? '',
      aroundLatLngViaIP: false,
      getRankingInfo: true,
      ...(groupFinderV2 && {
        attributesToHighlight: GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES,
      }),
      ...(groupFinderV2 &&
        urlState.lang === 'es' && {
          analyticsTags: GROUP_FINDER_SPANISH_TAGS,
        }),
    },
    refinementLists: (groupFinderV2
      ? GROUP_FINDER_V2_FACET_ATTRIBUTES
      : GROUP_FINDER_FACET_ATTRIBUTES
    ).map((attribute) => ({
      attribute,
      limit: 50,
    })),
  });
}

export type GroupFinderServerState = FinderServerState;
