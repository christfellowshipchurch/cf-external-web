/**
 * Spanish groups first in the Spanish finder (CFDP-4638, Figma 3672-7088).
 *
 * Ranking can't do this: distance outranks filters in Algolia, and the
 * groups index settings are reset by the Rock sync (CFDP-4632). So each
 * request with hits runs three ways at query time: once without hits for the
 * count and facets, once for Spanish groups and once for the rest. The page
 * is the Spanish groups, then the rest, each in their usual order.
 */

const SPANISH = 'language:Spanish';
const NOT_SPANISH = 'language:-Spanish';
const ALGOLIA_DEFAULT_HITS_PER_PAGE = 20;

type SearchParams = Record<string, unknown> & {
  facetFilters?: unknown;
  hitsPerPage?: number;
  page?: number;
};
type SearchRequest = Record<string, unknown> & { params?: SearchParams };
type SearchResult = Record<string, unknown> & {
  hits?: unknown[];
  nbHits?: number;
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

function withParams(request: SearchRequest, params: SearchParams) {
  return request.params && typeof request.params === 'object'
    ? { ...request, params: { ...request.params, ...params } }
    : { ...request, ...params };
}

function withLanguageFilter(
  request: SearchRequest,
  filter: string,
  offset: number,
  length: number,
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
    facets: [],
    analytics: false,
  };
  // A bare v5 request is its own params.
  return request.params && typeof request.params === 'object'
    ? { ...request, params: next }
    : next;
}

export function withSpanishGroupsFirst<
  T extends { search: (...args: never[]) => Promise<unknown> },
>(client: T): T {
  const search = client.search.bind(client) as unknown as (
    requests: SearchRequest[],
    ...rest: unknown[]
  ) => Promise<SearchResponse>;

  const spanishFirstSearch = async (
    searchMethodParams: SearchRequest[] | { requests: SearchRequest[] },
    ...rest: unknown[]
  ): Promise<SearchResponse> => {
    const requests = Array.isArray(searchMethodParams)
      ? searchMethodParams
      : searchMethodParams.requests;
    const splits = requests.map((request) => {
      const { hitsPerPage, page } = paramsOf(request);
      if (hitsPerPage === 0) return null;
      const size = hitsPerPage ?? ALGOLIA_DEFAULT_HITS_PER_PAGE;
      return { size, page: page ?? 0, start: (page ?? 0) * size };
    });
    if (splits.every((split) => split === null)) {
      return search(requests, ...rest);
    }

    // Count and facets, then Spanish groups. On the first page the rest start
    // at 0; later pages need the Spanish count first to know where.
    const batch: SearchRequest[] = [];
    const slots = requests.map((request, i) => {
      const split = splits[i];
      if (!split) {
        batch.push(request);
        return { index: batch.length - 1 };
      }
      batch.push(withParams(request, { hitsPerPage: 0, page: 0 }));
      batch.push(withLanguageFilter(request, SPANISH, split.start, split.size));
      if (split.page === 0) {
        batch.push(withLanguageFilter(request, NOT_SPANISH, 0, split.size));
      }
      return { index: batch.length - (split.page === 0 ? 3 : 2) };
    });
    const response = await search(batch, ...rest);

    const later: { request: SearchRequest; slot: number }[] = [];
    requests.forEach((request, i) => {
      const split = splits[i];
      if (!split || split.page === 0) return;
      const spanish = response.results[slots[i].index + 1];
      const spanishNbHits = spanish?.nbHits ?? 0;
      const spanishShown = spanish?.hits?.length ?? 0;
      if (spanishShown >= split.size) return;
      later.push({
        request: withLanguageFilter(
          request,
          NOT_SPANISH,
          Math.max(0, split.start - spanishNbHits),
          split.size - spanishShown,
        ),
        slot: i,
      });
    });
    const laterResults =
      later.length > 0
        ? (
            await search(
              later.map((item) => item.request),
              ...rest,
            )
          ).results
        : [];

    const results = requests.map((_, i) => {
      const split = splits[i];
      const { index } = slots[i];
      if (!split) return response.results[index];
      const count = response.results[index];
      const spanish = response.results[index + 1];
      const rest =
        split.page === 0
          ? response.results[index + 2]
          : laterResults[later.findIndex((item) => item.slot === i)];
      const spanishHits = spanish?.hits ?? [];
      const restHits = (rest?.hits ?? []).slice(
        0,
        Math.max(0, split.size - spanishHits.length),
      );
      const nbHits = count?.nbHits ?? 0;
      return {
        ...count,
        hits: [...spanishHits, ...restHits],
        page: split.page,
        hitsPerPage: split.size,
        nbPages: Math.ceil(nbHits / split.size),
        spanishNbHits: spanish?.nbHits ?? 0,
      } satisfies SearchResult & SpanishFirstResultFields;
    });
    return { ...response, results };
  };

  // A plain copy, as in `withSoftGroupFilters`: the client has getter-only fields.
  return { ...client, search: spanishFirstSearch };
}
