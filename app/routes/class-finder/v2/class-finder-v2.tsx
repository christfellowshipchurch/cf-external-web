import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { liteClient as algoliasearch } from 'algoliasearch/lite';
import {
  Configure,
  InstantSearch,
  InstantSearchSSRProvider,
  useHits,
  useInstantSearch,
} from 'react-instantsearch';
import { useLoaderData, useSearchParams } from 'react-router';

import { createInstantSearchUrlSync } from '~/components/finders/instant-search-url-sync/create-instant-search-url-sync';
import { useAlgoliaUrlSync } from '~/hooks/use-algolia-url-sync';
import type { LatLng } from '~/routes/group-finder/v2/components/campus-control.component';

import { CLASS_FINDER_LOADER_HITS_PER_PAGE } from '../finder/components/build-class-finder-algolia-search';
import type { LoaderReturnType } from '../finder/loader';
import type { ClassHitType } from '../types';
import { toClassCampuses } from './class-campuses';
import { getClassFilterChips, toggleClassFilter } from './class-filter-chips';
import {
  type ClassFilters,
  type ClassFinderV2UrlState,
  classFinderV2UrlStateToParams,
  parseClassFinderV2UrlState,
} from './class-finder-v2-url-state';
import { ClassFiltersPanel } from './components/class-filters-panel.component';
import { ClassFinderFiltersBar } from './components/class-finder-filters-bar.component';
import { ClassFinderHeader } from './components/class-finder-header.component';
import { getMatchingClasses } from './matching-classes';
import { ClassFinderResults } from './partials/class-finder-results.partial';
import { forgetCampus, pauseSavedCampus, saveCampus } from './saved-campus';

/** InstantSearch only runs the search. The filters stay out of it. */
const parseQuery = (params: URLSearchParams) => ({
  query: parseClassFinderV2UrlState(params).query,
});

/**
 * Classes and Workshops page (CFDP-4696, filters CFDP-4698). The loader's
 * search fills the first paint; after that InstantSearch owns the search and
 * copies it to the URL. The URL itself holds the filters, and the page applies
 * them to the sessions the search found (`matching-classes.ts`).
 */
export function ClassFinderV2Page() {
  const {
    ALGOLIA_APP_ID,
    ALGOLIA_SEARCH_API_KEY,
    serverState,
    algoliaIndexes: { classes: indexName },
  } = useLoaderData<LoaderReturnType>();
  const [searchParams, setSearchParams] = useSearchParams();

  const { InstantSearchUrlSync, buildUiState } = useMemo(
    () => createInstantSearchUrlSync({ indexName, parseUrlState: parseQuery }),
    [indexName],
  );
  // Only the first URL counts here. InstantSearchUrlSync follows later ones.
  const [initialUiState] = useState(() =>
    buildUiState(parseQuery(searchParams)),
  );
  const searchClient = useMemo(
    () => algoliasearch(ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY, {}),
    [ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY],
  );
  // What the visitor last searched for. When a search fails, InstantSearch goes
  // back to the last one that worked, and the URL is written late.
  const [requestedQuery, setRequestedQuery] = useState(
    () => parseQuery(searchParams).query,
  );

  const filters = useMemo(
    () => parseClassFinderV2UrlState(searchParams).refinementList ?? {},
    [searchParams],
  );
  // The loader opens a plain link at the saved campus. So on a plain URL, the
  // visitor cleared it to see every class, and Back should show them again.
  const isPlainUrl =
    Object.keys(parseClassFinderV2UrlState(searchParams)).length === 0;
  useEffect(() => {
    if (isPlainUrl) pauseSavedCampus();
  }, [isPlainUrl]);

  const latestFilters = useRef(filters);
  latestFilters.current = filters;
  const { debouncedUpdateUrl, cancelDebounce, updateUrlIfChanged } =
    useAlgoliaUrlSync<ClassFinderV2UrlState>({
      searchParams,
      setSearchParams,
      // A late write of the search keeps the filters the URL has by then.
      toParams: ({ query, refinementList = latestFilters.current }) =>
        classFinderV2UrlStateToParams({ query, refinementList }),
    });

  const changeFilters = (next: ClassFilters, query = requestedQuery) => {
    forgetCampus(
      (filters.campus ?? []).filter((name) => !next.campus?.includes(name)),
    );
    cancelDebounce();
    updateUrlIfChanged({ query, refinementList: next });
  };

  // Without results (the server's search failed) the provider would still tell
  // InstantSearch to skip its first search, and nothing would ever load.
  const ssrState = serverState.initialResults[indexName] ? serverState : {};

  return (
    <InstantSearchSSRProvider {...ssrState}>
      <InstantSearch
        indexName={indexName}
        searchClient={searchClient}
        initialUiState={initialUiState}
        onStateChange={({ uiState, setUiState }) => {
          setUiState(uiState);
          const { query } = uiState[indexName] ?? {};
          setRequestedQuery(query);
          debouncedUpdateUrl({ query });
        }}
        future={{ preserveSharedStateOnUnmount: true }}
      >
        <InstantSearchUrlSync />
        <Configure hitsPerPage={CLASS_FINDER_LOADER_HITS_PER_PAGE} />
        <ClassFinderContent
          requestedQuery={requestedQuery}
          filters={filters}
          onFiltersChange={changeFilters}
          onClearAll={() => changeFilters({}, '')}
        />
      </InstantSearch>
    </InstantSearchSSRProvider>
  );
}

function ClassFinderContent({
  requestedQuery,
  filters,
  onFiltersChange,
  onClearAll,
}: {
  requestedQuery: string | undefined;
  filters: ClassFilters;
  onFiltersChange: (filters: ClassFilters) => void;
  /** Drops the filters and the search in the URL. */
  onClearAll: () => void;
}) {
  const loaderData = useLoaderData<LoaderReturnType>();
  const { rockCoverImagesByPath, interestOnlyHits } = loaderData;
  const now = useMemo(() => new Date(loaderData.now), [loaderData.now]);
  const { items: sessions } = useHits<ClassHitType>();
  const { indexUiState, setIndexUiState, status, results } = useInstantSearch();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  // Kept here, not in the panel, so the miles are still there on reopening it.
  const [location, setLocation] = useState<LatLng | null>(null);

  const { query } = indexUiState;
  const findClasses = useMemo(
    () => (wanted: ClassFilters) =>
      getMatchingClasses({
        sessions,
        interestOnlyHits,
        rockCoverImagesByPath,
        query,
        filters: wanted,
        now,
      }),
    [sessions, interestOnlyHits, rockCoverImagesByPath, query, now],
  );
  const classes = useMemo(() => findClasses(filters), [findClasses, filters]);

  // Locations couldn't be read: offer the campuses that have classes.
  const campuses = useMemo(
    () =>
      loaderData.campuses.length > 0
        ? loaderData.campuses
        : toClassCampuses(
            [...new Set(sessions.map(({ campus }) => campus))]
              .sort()
              .map((campusName) => ({ campusName })),
          ),
    [loaderData.campuses, sessions],
  );

  const isCountKnown =
    status === 'idle' && Boolean(results) && !results.__isArtificial;
  const chips = getClassFilterChips(filters);
  const openFilters = (event: MouseEvent<HTMLButtonElement>) => {
    openerRef.current = event.currentTarget;
    setFiltersOpen(true);
  };

  return (
    <div className='flex min-h-svh flex-col'>
      <div className='bg-white px-4 min-[900px]:px-12'>
        <div className='mx-auto max-w-[1240px]'>
          <ClassFinderHeader
            filterCount={chips.length}
            onOpenFilters={openFilters}
          />
          <ClassFinderFiltersBar
            chips={chips}
            onRemoveChip={(chip) =>
              onFiltersChange(toggleClassFilter(filters, chip))
            }
            onOpenFilters={openFilters}
          />
        </div>
      </div>
      <ClassFinderResults
        classes={classes}
        filters={filters}
        nextJourneys={loaderData.nextJourneys}
        isJourneyCardOn={loaderData.isJourneyCardOn}
        campuses={campuses}
        location={location}
        now={now}
        onClearFilters={() => {
          setIndexUiState({});
          onClearAll();
        }}
        onRestoreSearch={() => setIndexUiState({ query: requestedQuery })}
      />
      <ClassFiltersPanel
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        openerRef={openerRef}
        filters={filters}
        onApply={(next) => {
          onFiltersChange(next);
          // A campus that was already on came from the link or an earlier pick.
          const campus = next.campus?.[0];
          if (campus && campus !== filters.campus?.[0]) saveCampus(campus);
          setFiltersOpen(false);
        }}
        countClasses={(wanted) =>
          isCountKnown
            ? findClasses(wanted).filter(({ isMatch }) => isMatch).length
            : null
        }
        campuses={campuses}
        location={location}
        onLocationChange={setLocation}
      />
    </div>
  );
}
