import { GROUP_FINDER_V2_FACET_ATTRIBUTES } from '../components/build-group-finder-algolia-search';
import { GROUP_FINDER_COPY, type GroupFinderCopy } from './group-finder-copy';

/**
 * Facet filters that rank instead of hide in Groups Finder 2.0 (Rule 3).
 * Age stays hard: it is sent in `filters`, not `facetFilters`.
 */
const SOFT_FILTER_ATTRIBUTES: ReadonlySet<string> = new Set(
  GROUP_FINDER_V2_FACET_ATTRIBUTES.filter(
    (attribute) => attribute !== 'minMaxAge',
  ),
);

/** A group can have several of these, so "matches everything" means it has every pick. */
const MULTI_VALUE_ATTRIBUTES: ReadonlySet<string> = new Set([
  'topics',
  'peopleWhoAre',
]);

type FacetFilterGroup = string | string[];
type SearchParams = Record<string, unknown> & {
  facetFilters?: unknown;
  hitsPerPage?: number;
};
type SearchRequest = Record<string, unknown> & { params?: SearchParams };
type SearchResult = Record<string, unknown> & { nbHits?: number };
type SearchResponse = { results: SearchResult[] } & Record<string, unknown>;

/** Extra fields on the main result; `useInstantSearch().results` exposes them. */
export type SoftFilterResultFields = {
  /** Groups that meet every picked filter. Set only when a soft filter is on. */
  exactNbHits?: number;
  /** Nothing met any picked filter, so these results ignore them. */
  closestMatch?: boolean;
  /**
   * The search found nothing, so this is the nearest group with some of the
   * search words that still meets the hard limits, ranked by the picks.
   */
  closestMatchHits?: unknown[];
};

function filterAttribute(filter: string) {
  return filter.startsWith('-') ? null : filter.slice(0, filter.indexOf(':'));
}

function isSoftGroup(group: FacetFilterGroup) {
  const filters = Array.isArray(group) ? group : [group];
  return (
    filters.length > 0 &&
    filters.every((filter) =>
      SOFT_FILTER_ATTRIBUTES.has(filterAttribute(filter) ?? ''),
    )
  );
}

/** InstantSearch sends `{ indexName, params }`; a bare v5 request puts params at the top. */
function paramsOf(request: SearchRequest): SearchParams {
  return request.params && typeof request.params === 'object'
    ? request.params
    : request;
}

function withParams(request: SearchRequest, params: SearchParams) {
  return request.params && typeof request.params === 'object'
    ? { ...request, params: { ...request.params, ...params } }
    : { ...request, ...params };
}

function splitFacetFilters(facetFilters: unknown) {
  if (!Array.isArray(facetFilters)) return null;
  const groups = facetFilters as FacetFilterGroup[];
  const hard = groups.filter((group) => !isSoftGroup(group));
  const soft = groups.filter(isSoftGroup).flat();
  return soft.length > 0 ? { hard, soft } : null;
}

/** Each multi-value pick must match on its own; one-value attributes keep their OR. */
function exactFacetFilters(hard: FacetFilterGroup[], soft: string[]) {
  const singleValueGroups = new Map<string, string[]>();
  const multiValueGroups: string[][] = [];
  for (const filter of soft) {
    const attribute = filterAttribute(filter) ?? '';
    if (MULTI_VALUE_ATTRIBUTES.has(attribute)) {
      multiValueGroups.push([filter]);
    } else {
      singleValueGroups.set(attribute, [
        ...(singleValueGroups.get(attribute) ?? []),
        filter,
      ]);
    }
  }
  return [...hard, ...singleValueGroups.values(), ...multiValueGroups];
}

/**
 * Wraps an Algolia client so Groups Finder 2.0 filters rank results instead
 * of removing them:
 * - main query: groups meeting at least one pick, ranked by picks met
 *   (`optionalFilters`); if none do, every group comes back as `closestMatch`
 * - an extra count-only query sets `exactNbHits` (groups meeting every pick)
 * - facet values and counts ignore the picks, so they read "groups that
 *   have this": count queries drop them, and the main result's facets come
 *   from one more query with only the hard limits
 */
export function withSoftGroupFilters<
  T extends { search: (...args: never[]) => Promise<unknown> },
>(client: T): T {
  const search = client.search.bind(client) as unknown as (
    requests: SearchRequest[],
    ...rest: unknown[]
  ) => Promise<SearchResponse>;

  const softSearch = async (
    searchMethodParams: SearchRequest[] | { requests: SearchRequest[] },
    ...rest: unknown[]
  ): Promise<SearchResponse> => {
    const requests = Array.isArray(searchMethodParams)
      ? searchMethodParams
      : searchMethodParams.requests;
    const mainIndex = requests.findIndex(
      (request) => paramsOf(request).hitsPerPage !== 0,
    );
    const split =
      mainIndex >= 0
        ? splitFacetFilters(paramsOf(requests[mainIndex]).facetFilters)
        : null;
    if (!split) {
      return withSearchClosestMatch(
        await search(requests, ...rest),
        requests,
        mainIndex,
        {},
      );
    }

    const { hard, soft } = split;
    const mainRequest = requests[mainIndex];
    const rewritten = requests.map((request, index) => {
      if (index === mainIndex) {
        return withParams(request, {
          facetFilters: [...hard, soft],
          optionalFilters: soft,
        });
      }
      const countSplit = splitFacetFilters(paramsOf(request).facetFilters);
      return countSplit
        ? withParams(request, { facetFilters: countSplit.hard })
        : request;
    });
    const exactRequest = withParams(mainRequest, {
      facetFilters: exactFacetFilters(hard, soft),
      optionalFilters: [],
      hitsPerPage: 0,
      page: 0,
      facets: [],
      analytics: false,
    });

    // The main query's own facets come only from groups matching a pick, so
    // picking Spanish would drop topics no Spanish group has.
    const facetRequest = withParams(mainRequest, {
      facetFilters: hard,
      optionalFilters: [],
      hitsPerPage: 0,
      page: 0,
      analytics: false,
    });

    const response = await search(
      [...rewritten, exactRequest, facetRequest],
      ...rest,
    );
    const results = response.results.slice(0, requests.length);
    const exactNbHits = response.results[requests.length]?.nbHits ?? 0;
    const hardFacets = response.results[requests.length + 1]?.facets;
    let main: SearchResult & SoftFilterResultFields = {
      ...results[mainIndex],
      ...(hardFacets ? { facets: hardFacets } : {}),
      exactNbHits,
    };

    if (!main.nbHits) {
      const closest = await search(
        [withParams(mainRequest, { facetFilters: hard })],
        ...rest,
      );
      main = { ...closest.results[0], exactNbHits: 0, closestMatch: true };
    }

    results[mainIndex] = main;
    return withSearchClosestMatch(
      { ...response, results },
      requests,
      mainIndex,
      { facetFilters: hard, optionalFilters: soft },
    );
  };

  /**
   * A search with no hits gets one closest group (Figma 3604-4166), but only
   * one that has some of the search words (CFDP-4689): "bible zzzq" offers a
   * Bible study, while "zzzq" offers nothing. Typos, half-typed words and
   * words like "a" or "de" don't count, or nonsense would still bring back
   * an unrelated group.
   */
  const withSearchClosestMatch = async (
    response: SearchResponse,
    requests: SearchRequest[],
    mainIndex: number,
    filterParams: SearchParams,
  ): Promise<SearchResponse> => {
    const mainRequest = mainIndex >= 0 ? requests[mainIndex] : undefined;
    const query = mainRequest ? paramsOf(mainRequest).query : undefined;
    const main = mainIndex >= 0 ? response.results[mainIndex] : undefined;
    if (!mainRequest || !main || main.nbHits || !String(query ?? '').trim()) {
      return response;
    }
    const closest = await search([
      withParams(mainRequest, {
        ...filterParams,
        removeWordsIfNoResults: 'allOptional',
        typoTolerance: false,
        queryType: 'prefixNone',
        removeStopWords: ['en', 'es'],
        hitsPerPage: 1,
        page: 0,
        facets: [],
        analytics: false,
      }),
    ]);
    const hits = (closest.results[0]?.hits as unknown[] | undefined) ?? [];
    if (hits.length === 0) return response;
    const results = [...response.results];
    results[mainIndex] = { ...main, closestMatchHits: hits };
    return { ...response, results };
  };

  // A plain copy: the client has getter-only fields (`_ua`) that block
  // assigning onto an object that inherits from it.
  return { ...client, search: softSearch };
}

/**
 * Second half of the result count copy, e.g. "1 matches everything you
 * picked". Null unless some shown groups meet only part of the picks.
 */
export function getGroupMatchSummary(
  nbHits: number,
  { exactNbHits, closestMatch }: SoftFilterResultFields,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string | null {
  if (closestMatch || exactNbHits == null || exactNbHits >= nbHits) {
    return null;
  }
  if (exactNbHits === 0) return copy.results.noExactMatches;
  return copy.results.exactMatches(exactNbHits);
}
