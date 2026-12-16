/**
 * Spanish groups first in the Spanish finder (CFDP-4638, Figma 3672-7088).
 *
 * Ranking can't do this: distance outranks filters in Algolia, and the
 * groups index settings are reset by the Rock sync (CFDP-4632). So each
 * request with hits runs as two queries in one round trip: Spanish groups,
 * and the rest. Together they cover every group once, so their counts and
 * facet counts add up to the unsplit search. The page is the Spanish groups,
 * then the rest, each in their usual order.
 *
 * A later page needs to know how many Spanish groups there are to find where
 * the rest start. The earlier page's count is remembered for that. Without
 * one (the first page came from the server), the rest are fetched from the
 * start, still in the same round trip. Only if the count changed between
 * pages are the rest fetched again.
 */

const SPANISH = 'language:Spanish';
const NOT_SPANISH = 'language:-Spanish';
const ALGOLIA_DEFAULT_HITS_PER_PAGE = 20;
/** Searches whose Spanish count is remembered; old ones are dropped first. */
const MAX_REMEMBERED_COUNTS = 50;
/** Algolia's largest `length`. */
const MAX_LENGTH = 1000;

type SearchParams = Record<string, unknown> & {
  facetFilters?: unknown;
  hitsPerPage?: number;
  page?: number;
};
type SearchRequest = Record<string, unknown> & { params?: SearchParams };
type Facets = Record<string, Record<string, number>>;
type SearchResult = Record<string, unknown> & {
  hits?: unknown[];
  nbHits?: number;
  facets?: Facets;
};
type SearchResponse = { results: SearchResult[] } & Record<string, unknown>;

/** Extra field on each split result; `useInstantSearch().results` exposes it. */
export type SpanishFirstResultFields = {
  /** Spanish groups among `nbHits`; they come first. */
  spanishNbHits?: number;
};

function paramsOf(request: SearchRequest): SearchParams {
  return request.params && typeof request.params === 'object'
    ? request.params
    : request;
}

/** The same search on any page, so a later page finds the earlier count. */
function searchKey(request: SearchRequest) {
  const { page: _page, hitsPerPage: _hits, ...params } = paramsOf(request);
  return JSON.stringify([request.indexName, params]);
}

function withLanguageFilter(
  request: SearchRequest,
  filter: string,
  offset: number,
  length: number,
  countInAnalytics: boolean,
) {
  // `offset`/`length` replace `page`/`hitsPerPage`.
  const {
    facetFilters,
    page: _page,
    hitsPerPage: _hits,
    ...params
  } = paramsOf(request);
  const existing = Array.isArray(facetFilters)
    ? facetFilters
    : facetFilters
      ? [facetFilters]
      : [];
  const next = {
    ...params,
    facetFilters: [...existing, filter],
    offset,
    length,
    // One search, so only one half counts in Algolia analytics.
    ...(!countInAnalytics && { analytics: false }),
  };
  // A bare v5 request is its own params.
  return request.params && typeof request.params === 'object'
    ? { ...request, params: next }
    : next;
}

/** The two halves share no group, so their facet counts add up. */
function addFacets(a: Facets | undefined, b: Facets | undefined) {
  if (!a && !b) return undefined;
  const sum: Facets = {};
  for (const facets of [a, b]) {
    for (const [attribute, values] of Object.entries(facets ?? {})) {
      const counts = (sum[attribute] ??= {});
      for (const [value, count] of Object.entries(values)) {
        counts[value] = (counts[value] ?? 0) + count;
      }
    }
  }
  return sum;
}

export function withSpanishGroupsFirst<
  T extends { search: (...args: never[]) => Promise<unknown> },
>(client: T): T {
  const search = client.search.bind(client) as unknown as (
    requests: SearchRequest[],
    ...rest: unknown[]
  ) => Promise<SearchResponse>;
  const spanishCounts = new Map<string, number>();
  const rememberSpanishCount = (key: string, count: number) => {
    spanishCounts.delete(key);
    spanishCounts.set(key, count);
    if (spanishCounts.size > MAX_REMEMBERED_COUNTS) {
      spanishCounts.delete(spanishCounts.keys().next().value!);
    }
  };

  const spanishFirstSearch = async (
    searchMethodParams: SearchRequest[] | { requests: SearchRequest[] },
    ...rest: unknown[]
  ): Promise<SearchResponse> => {
    const requests = Array.isArray(searchMethodParams)
      ? searchMethodParams
      : searchMethodParams.requests;
    const splits = requests.map((request) => {
      const { hitsPerPage, page = 0 } = paramsOf(request);
      if (hitsPerPage === 0) return null;
      const size = hitsPerPage ?? ALGOLIA_DEFAULT_HITS_PER_PAGE;
      const start = page * size;
      const key = searchKey(request);
      // The first page's rest always start at 0; a later page's need the count.
      const spanishCount = start === 0 ? 0 : spanishCounts.get(key);
      // Unknown count: the rest this page needs are among the first
      // `start + size`, so fetch those and slice.
      const rest =
        spanishCount !== undefined
          ? { offset: Math.max(0, start - spanishCount), length: size }
          : start + size <= MAX_LENGTH
            ? { offset: 0, length: start + size }
            : null;
      return { size, page, start, key, rest };
    });
    if (splits.every((split) => split === null)) {
      return search(requests, ...rest);
    }

    const batch: SearchRequest[] = [];
    const slots = requests.map((request, i) => {
      const split = splits[i];
      if (!split) {
        batch.push(request);
        return batch.length - 1;
      }
      batch.push(
        withLanguageFilter(request, SPANISH, split.start, split.size, true),
      );
      if (split.rest) {
        batch.push(
          withLanguageFilter(
            request,
            NOT_SPANISH,
            split.rest.offset,
            split.rest.length,
            false,
          ),
        );
      }
      return batch.length - (split.rest ? 2 : 1);
    });
    const response = await search(batch, ...rest);

    // Where this page's rest start, and whether the batch already has them.
    // Only a count that changed since the earlier page misses them.
    const restStarts = requests.map((_, i) => {
      const split = splits[i];
      if (!split) return 0;
      const spanish = response.results[slots[i]];
      const spanishNbHits = spanish?.nbHits ?? 0;
      rememberSpanishCount(split.key, spanishNbHits);
      return Math.max(0, split.start - spanishNbHits);
    });
    const refetch: { slot: number; request: SearchRequest }[] = [];
    requests.forEach((request, i) => {
      const split = splits[i];
      if (!split) return;
      const restOffset = restStarts[i];
      const needed =
        split.size - (response.results[slots[i]]?.hits?.length ?? 0);
      const fetched = split.rest;
      const restNbHits = fetched
        ? (response.results[slots[i] + 1]?.nbHits ?? 0)
        : 0;
      const covered =
        needed <= 0 ||
        (fetched !== null &&
          restOffset >= fetched.offset &&
          (restOffset + needed <= fetched.offset + fetched.length ||
            fetched.offset + fetched.length >= restNbHits));
      if (!covered) {
        refetch.push({
          slot: i,
          request: withLanguageFilter(
            request,
            NOT_SPANISH,
            restOffset,
            split.size,
            false,
          ),
        });
      }
    });
    const refetched =
      refetch.length > 0
        ? (
            await search(
              refetch.map((item) => item.request),
              ...rest,
            )
          ).results
        : [];

    const results = requests.map((_, i) => {
      const split = splits[i];
      const index = slots[i];
      if (!split) return response.results[index];
      const spanish = response.results[index];
      const refetchIndex = refetch.findIndex((item) => item.slot === i);
      const others =
        refetchIndex >= 0
          ? refetched[refetchIndex]
          : response.results[index + 1];
      // Refetched rest start at this page's offset; batched ones may start earlier.
      const skip =
        refetchIndex >= 0 ? 0 : restStarts[i] - (split.rest?.offset ?? 0);
      const spanishHits = spanish?.hits ?? [];
      const otherHits = (others?.hits ?? []).slice(
        skip,
        skip + Math.max(0, split.size - spanishHits.length),
      );
      const nbHits = (spanish?.nbHits ?? 0) + (others?.nbHits ?? 0);
      return {
        ...others,
        ...spanish,
        hits: [...spanishHits, ...otherHits],
        nbHits,
        page: split.page,
        hitsPerPage: split.size,
        nbPages: Math.ceil(nbHits / split.size),
        facets: addFacets(spanish?.facets, others?.facets),
        spanishNbHits: spanish?.nbHits ?? 0,
      } satisfies SearchResult & SpanishFirstResultFields;
    });
    return { ...response, results };
  };

  // A plain copy, as in `withSoftGroupFilters`: the client has getter-only fields.
  return { ...client, search: spanishFirstSearch };
}
