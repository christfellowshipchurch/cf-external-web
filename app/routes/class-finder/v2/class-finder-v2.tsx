import { useMemo, useState } from 'react';
import { liteClient as algoliasearch } from 'algoliasearch/lite';
import {
  Configure,
  InstantSearch,
  InstantSearchSSRProvider,
  useInstantSearch,
  useRefinementList,
} from 'react-instantsearch';
import { useLoaderData, useSearchParams } from 'react-router';

import { createInstantSearchUrlSync } from '~/components/finders/instant-search-url-sync/create-instant-search-url-sync';
import { useAlgoliaUrlSync } from '~/hooks/use-algolia-url-sync';

import { AllClassFiltersPopup } from '../finder/components/all-filters.component';
import {
  CLASS_FINDER_FACET_ATTRIBUTES,
  CLASS_FINDER_LOADER_HITS_PER_PAGE,
} from '../finder/components/build-class-finder-algolia-search';
import {
  type ClassFinderUrlState,
  classFinderUrlStateToParams,
  parseClassFinderUrlState,
} from '../finder/components/class-finder-url-state';
import type { LoaderReturnType } from '../finder/loader';
import {
  type ClassRefinements,
  getClassFilterChips,
  withoutClassFilter,
} from './class-filter-chips';
import { ClassFinderFiltersBar } from './components/class-finder-filters-bar.component';
import { ClassFinderHeader } from './components/class-finder-header.component';
import { ClassFinderResults } from './partials/class-finder-results.partial';

/**
 * Classes and Workshops page (CFDP-4696). The loader's search fills the first
 * paint; after that InstantSearch owns the search and filters, and copies them
 * to the URL so links can be shared.
 *
 * The cards (CFDP-4697) and the filters panel (CFDP-4698) are still today's.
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
    () =>
      createInstantSearchUrlSync<ClassFinderUrlState>({
        indexName,
        parseUrlState: parseClassFinderUrlState,
      }),
    [indexName],
  );
  // Only the first URL counts here. InstantSearchUrlSync follows later ones.
  const [initialUiState] = useState(() =>
    buildUiState(parseClassFinderUrlState(searchParams)),
  );
  const searchClient = useMemo(
    () => algoliasearch(ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY, {}),
    [ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY],
  );
  // What the visitor last asked for. When a search fails, InstantSearch goes
  // back to the last one that worked, and the URL is written late.
  const [requested, setRequested] = useState<ClassFinderUrlState>(() =>
    parseClassFinderUrlState(searchParams),
  );
  const { debouncedUpdateUrl } = useAlgoliaUrlSync({
    searchParams,
    setSearchParams,
    toParams: classFinderUrlStateToParams,
  });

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
          const { query, refinementList } = uiState[indexName] ?? {};
          setRequested({ query, refinementList });
          debouncedUpdateUrl({ query, refinementList });
        }}
        future={{ preserveSharedStateOnUnmount: true }}
      >
        <InstantSearchUrlSync />
        <Configure hitsPerPage={CLASS_FINDER_LOADER_HITS_PER_PAGE} />
        {CLASS_FINDER_FACET_ATTRIBUTES.map((attribute) => (
          <RefinementCollector key={attribute} attribute={attribute} />
        ))}
        <ClassFinderContent requested={requested} />
      </InstantSearch>
    </InstantSearchSSRProvider>
  );
}

/** Registers a facet so filters from the URL apply even with no control on screen. */
function RefinementCollector({ attribute }: { attribute: string }) {
  useRefinementList({ attribute, limit: 50 });
  return null;
}

function ClassFinderContent({ requested }: { requested: ClassFinderUrlState }) {
  const { indexUiState, setIndexUiState, status } = useInstantSearch();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const wanted = status === 'error' ? requested : indexUiState;
  const refinements = wanted.refinementList as ClassRefinements | undefined;
  const chips = getClassFilterChips(refinements);
  const openFilters = () => setFiltersOpen(true);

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
              setIndexUiState({
                ...wanted,
                refinementList: withoutClassFilter(refinements, chip),
              })
            }
            onOpenFilters={openFilters}
          />
        </div>
      </div>
      <ClassFinderResults
        chips={chips}
        onClearFilters={() => setIndexUiState({})}
        onRestoreSearch={() => setIndexUiState({ ...requested })}
      />
      {/* Today's topic, language and format list, until CFDP-4698's panel. */}
      {filtersOpen && (
        <AllClassFiltersPopup
          showFormat
          mobileBottomSheet
          bottomSheetTitle='Filters'
          onHide={() => setFiltersOpen(false)}
        />
      )}
    </div>
  );
}
