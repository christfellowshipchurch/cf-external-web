import {
  Link,
  useLoaderData,
  useLocation,
  useSearchParams,
} from 'react-router';
import { liteClient as algoliasearch } from 'algoliasearch/lite';
import {
  Configure,
  InstantSearch,
  InstantSearchSSRProvider,
  useHits,
  useInfiniteHits,
  useInstantSearch,
  usePagination,
  useRefinementList,
  useStats,
} from 'react-instantsearch';

import { FinderResultsStats } from '~/components/finders/finder-results-stats.component';
import { FinderStickyBar } from '~/components/finders/finder-sticky-bar.component';
import { GroupRemindMeSheet } from '~/components/group-remind-me/group-remind-me-sheet.component';
import { GroupFinderNotifyModal } from '~/components/modals';
import { useResponsive } from '~/hooks/use-responsive';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import {
  buildGroupFinderInstantSearchUiState,
  GroupFinderInstantSearchSync,
} from '../components/group-finder-instant-search-sync.component';
import { GroupFinderQueryInput } from '../components/group-finder-query-input.component';
import type { LoaderReturnType } from '../loader';
import type { GroupType } from '../types';
import { GroupHit } from '../components/group-hit.component';
import { GROUP_CARD_TAG_ATTRIBUTES } from '../v2/group-card-tags';
import { GroupFinderResultsV2 } from '../v2/partials/group-finder-results-v2.partial';
import {
  getGroupMatchSummary,
  type SoftFilterResultFields,
  withSoftGroupFilters,
} from '../v2/soft-filter-search-client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { GroupFinderOverflowFiltersPanel } from '../components/group-finder-overflow-filters.component';
import {
  parseGroupFinderUrlState,
  groupFinderUrlStateToParams,
  groupFinderEmptyState,
  hasGroupFinderAppliedFilters,
  type GroupFinderUrlState,
} from '../group-finder-url-state';
import { useAlgoliaUrlSync } from '~/hooks/use-algolia-url-sync';
import {
  SearchFilters,
  type SearchFilterDesktopItem,
} from '~/components/finders/search-filters';
import { useScrollToSearchResultsOnLoad } from '~/hooks/use-scroll-to-search-results-on-load';
import { ActiveFilters } from '~/components/finders/search-filters/active-filter.component';
import {
  getGroupSearchDesktopFilters,
  GROUP_FINDER_MORE_POPUP_TITLE,
} from '../group-search-filters.data';
import {
  buildMinMaxAgeFilter,
  GROUP_FINDER_FACET_ATTRIBUTES,
  GROUP_FINDER_LOADER_HITS_PER_PAGE,
  GROUP_FINDER_V2_FACET_ATTRIBUTES,
  GROUP_FINDER_V2_HITS_PER_PAGE,
} from '../components/build-group-finder-algolia-search';
import {
  buildGroupFinderV2HardParams,
  getGroupFinderRadius,
  isNoLimitRadius,
  NO_LIMIT_RADIUS,
} from '../v2/hard-search-params';
import { GroupFinderDistanceControl } from '../v2/components/distance-control.component';
import { LocationPrompt } from '../v2/components/location-prompt.component';
import { GroupFinderCampusControl } from '../v2/components/campus-control.component';
import { GroupFinderHeader } from '../v2/components/group-finder-header.component';
import { GroupFinderFiltersBar } from '../v2/components/group-finder-filters-bar.component';
import { GroupFiltersPanel } from '../v2/components/group-filters-panel.component';
import {
  GroupSearchDesktopScreen,
  GroupSearchScreen,
} from '../v2/components/group-search-screen.component';
import {
  type AppliedFilterChip,
  getAppliedFilterChips,
} from '../v2/group-filter-options';
import type { StartingPoint } from '../v2/place-search';
import { GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES } from '../v2/group-search-match';
import { getGroupSearchCorrection } from '../v2/group-search-correction';
import { GroupSearchCorrection } from '../v2/components/group-search-correction.component';
import {
  GROUP_FINDER_COPY,
  GROUP_FINDER_SPANISH_TAGS,
  GroupFinderCopyContext,
  useGroupFinderCopy,
} from '../v2/group-finder-copy';
import {
  type SpanishFirstResultFields,
  withSpanishGroupsFirst,
} from '../v2/spanish-first-search-client';
import { withSpanishSearchTerms } from '../v2/spanish-search-terms';

/**
 * Group finder data flow (SSR-friendly):
 *
 * 1. Route loader builds InstantSearch server state so first paint has real group cards.
 * 2. InstantSearch hydrates those results with the client Algolia search key.
 * 3. Same-route query param changes do not re-run this loader (`route.tsx`); filters/search fetch client-side.
 *
 * See also `.github/ALGOLIA-URL-STATE-REUSABILITY.md` (Pattern A).
 */

function coordinatesFromUrlState(
  urlState: ReturnType<typeof parseGroupFinderUrlState>,
) {
  // Zip/GPS searches are represented outside Algolia's refinementList because
  // InstantSearch stores geo as Configure props. Keep lat/lng in our URL state
  // so full page loads and browser navigation can recreate the same search.
  if (
    urlState.lat != null &&
    urlState.lng != null &&
    Number.isFinite(urlState.lat) &&
    Number.isFinite(urlState.lng)
  ) {
    return { lat: urlState.lat, lng: urlState.lng };
  }
  return null;
}

/**
 * Whether the "Virtual" meeting-type filter is currently active. Virtual groups
 * are faceted under `meetingType` as either "Virtual" or "Online" in Algolia, so
 * treat either value as active. When active, group cards show "Online" in their
 * footer bar instead of a physical meeting location.
 */
function isVirtualMeetingTypeActive(
  urlState: ReturnType<typeof parseGroupFinderUrlState>,
): boolean {
  const values = urlState.refinementList?.meetingType ?? [];
  return values.some((v) => {
    const t = v.trim().toLowerCase();
    return t === 'virtual' || t === 'online';
  });
}

/** Snapshot for InstantSearch `initialUiState` and local age/geo state on first client render. */
function getInitialStateFromUrl(
  searchParams: URLSearchParams,
  indexName: string,
  groupFinderV2: boolean,
) {
  const urlState = parseGroupFinderUrlState(searchParams);
  // 2.0 shows more groups in place ("Show more groups"), so it never starts
  // on a later page.
  if (groupFinderV2) delete urlState.page;
  const ageInput = urlState.age ?? '';

  return {
    coordinates: coordinatesFromUrlState(urlState),
    ageInput,
    initialUiState: buildGroupFinderInstantSearchUiState(urlState, indexName),
  };
}

export const GroupSearch = () => {
  const loaderData = useLoaderData<LoaderReturnType>();
  const {
    ALGOLIA_APP_ID,
    ALGOLIA_SEARCH_API_KEY,
    serverState,
    minMaxAgeValues,
    algoliaIndexes,
    campusCityByName,
    campusGeoByName,
    googleMapsBrowserKey,
    showGroupsLaunchNotify,
    groupFinderV2,
    practiceTags,
    filterLists,
    popularSearches,
  } = loaderData;
  const groupIndexName = algoliaIndexes.groups;
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const urlState = useMemo(
    () => parseGroupFinderUrlState(searchParams),
    [searchParams],
  );

  // CFDP-4638: `?lang=es` shows Groups Finder 2.0 in Spanish.
  const spanish = groupFinderV2 && urlState.lang === 'es';
  const copy = GROUP_FINDER_COPY[spanish ? 'es' : 'en'];

  const isVirtualFilterActive = useMemo(
    () => isVirtualMeetingTypeActive(urlState),
    [urlState],
  );

  // Loader seeds first paint; hydrated interactions use the real client search key.
  // 2.0 filters rank results instead of hiding them (soft-filter-search-client).
  // In Spanish, Spanish groups come first (spanish-first-search-client), and
  // Spanish words also search their English tags (spanish-search-terms).
  const searchClient = useMemo(() => {
    const client = algoliasearch(ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY, {});
    if (!groupFinderV2) return client;
    return withSoftGroupFilters(
      spanish ? withSpanishGroupsFirst(withSpanishSearchTerms(client)) : client,
    );
  }, [ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY, groupFinderV2, spanish]);

  const { cancelDebounce, updateUrlIfChanged } = useAlgoliaUrlSync({
    searchParams,
    setSearchParams,
    toParams: groupFinderUrlStateToParams,
    debounceMs: 400,
  });

  // Captured once when this route mounts; later URL changes use the sync component.
  const initial = useMemo(
    () => getInitialStateFromUrl(searchParams, groupIndexName, groupFinderV2),
    [groupIndexName],
  );

  const [coordinates, setCoordinatesState] = useState<{
    lat: number | null;
    lng: number | null;
  } | null>(initial.coordinates);
  const [locationSource, setLocationSource] = useState<'zip' | 'gps' | null>(
    null,
  );
  const [ageInput, setAgeInputState] = useState<string>(initial.ageInput);

  // `setCoordinates` must keep a STABLE identity. It is passed down into
  // `FinderLocationSearch`, whose effects list it as a dependency; if it changed
  // on every `searchParams` update, those effects would re-run and re-apply the
  // last geocoded coordinates (with `page: 0`), wiping pagination and looping.
  // Read the latest searchParams/age from refs so the callback stays stable.
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const ageInputRef = useRef(ageInput);
  ageInputRef.current = ageInput;

  // Every URL write goes through here. The router only updates `searchParams`
  // on the next render, so one click that writes twice (e.g. a popup's Clear,
  // which resets each section in turn) would build the second URL from the
  // pre-click URL and undo the first. Advancing the ref here prevents that.
  const writeUrl = useCallback(
    (state: GroupFinderUrlState) => {
      searchParamsRef.current = groupFinderUrlStateToParams(state);
      updateUrlIfChanged(state);
    },
    [updateUrlIfChanged],
  );

  // Back/forward and loader navigation: rehydrate age/geo/campus from URL (not in refinementList alone).
  useEffect(() => {
    const urlState = parseGroupFinderUrlState(searchParams);
    setAgeInputState(urlState.age ?? '');
    // Keep the previous object identity when lat/lng are unchanged.
    // `coordinatesFromUrlState` mints a fresh object on every call, so writing
    // it unconditionally gave `coordinates` a new identity on *every* URL change
    // (e.g. pagination), which re-ran `mergeUrlState`/`desktopFilters` and
    // re-evaluated the geo `<Configure>`. With no geo this is a no-op (null ===
    // null), which is why the bugs were geo-only; this makes the geo path match.
    setCoordinatesState((prev) => {
      const next = coordinatesFromUrlState(urlState);
      if (
        (prev?.lat ?? null) === (next?.lat ?? null) &&
        (prev?.lng ?? null) === (next?.lng ?? null)
      ) {
        return prev;
      }
      return next;
    });
  }, [searchParams]);

  /** `keep` survives the reset; the 2.0 filter panel keeps the search query. */
  const clearAllFiltersFromUrl = (keep: Partial<GroupFinderUrlState> = {}) => {
    // Clear both InstantSearch-owned refinements and custom URL-only state
    // (age + geo). Canceling the debounce prevents an in-flight URL write from
    // re-applying stale filters after the user has cleared everything.
    cancelDebounce();
    setCoordinatesState(null);
    setLocationSource(null);
    setAgeInputState('');
    setSearchParams(
      groupFinderUrlStateToParams({ ...groupFinderEmptyState, ...keep }),
      { replace: true, preventScrollReset: true },
    );
  };

  const setCoordinates = useCallback(
    (next: typeof coordinates) => {
      setCoordinatesState(next);
      const noCoords =
        next == null ||
        next.lat == null ||
        next.lng == null ||
        Number.isNaN(next.lat) ||
        Number.isNaN(next.lng);
      if (noCoords) {
        setLocationSource(null);
      }

      const merged: GroupFinderUrlState = {
        ...parseGroupFinderUrlState(searchParamsRef.current),
        age: ageInputRef.current || undefined,
        page: 0,
      };
      if (noCoords) {
        delete merged.lat;
        delete merged.lng;
      } else {
        // Coordinates are later translated into Algolia geo Configure props by
        // ResponsiveConfigure. They stay in the URL so share links preserve the
        // user's zip/GPS location context.
        merged.lat = next.lat ?? undefined;
        merged.lng = next.lng ?? undefined;
      }
      writeUrl(merged);
    },
    [writeUrl],
  );

  const setAgeInput = (next: string) => {
    setAgeInputState(next);
    // Do not treat one-off keystrokes as a real age filter. This matches the
    // filter UI threshold and avoids URL churn while the user starts typing.
    const ageValue = next.trim().length >= 2 ? next.trim() : undefined;
    const merged: GroupFinderUrlState = {
      ...parseGroupFinderUrlState(searchParamsRef.current),
      age: ageValue,
      page: 0,
    };
    writeUrl(merged);
  };

  useScrollToSearchResultsOnLoad(searchParams, (params) => {
    const s = parseGroupFinderUrlState(params);
    // The 2.0 desktop search screen sits right above its results, and
    // scrolling would hide the box mid-typing (CFDP-4689).
    const searchStaysInView =
      groupFinderV2 && window.matchMedia('(min-width: 768px)').matches;
    return !!(
      (!searchStaysInView && (s.query?.trim?.()?.length ?? 0) > 0) ||
      (s.refinementList && Object.keys(s.refinementList ?? {}).length > 0) ||
      (s.age?.trim?.()?.length ?? 0) > 0
    );
  });

  const fromGroupFinderUrl =
    location.pathname +
    (searchParams.toString() ? `?${searchParams.toString()}` : '');

  const additionalClearAllFiltersActive = hasGroupFinderAppliedFilters(
    parseGroupFinderUrlState(searchParams),
    coordinates,
  );

  // Groups Finder 2.0 distance and campus controls write straight to the URL;
  // the URL effect above copies lat/lng back into `coordinates`.
  const updateV2UrlState = useCallback(
    (partial: Partial<GroupFinderUrlState>) => {
      writeUrl({
        ...parseGroupFinderUrlState(searchParamsRef.current),
        // Same 2-character rule as `setAgeInput`, so one typed digit isn't saved.
        age:
          ageInputRef.current.trim().length >= 2
            ? ageInputRef.current.trim()
            : undefined,
        ...partial,
        page: 0,
      });
    },
    [writeUrl],
  );

  const startingPoint: StartingPoint | null =
    coordinates?.lat != null && coordinates?.lng != null
      ? {
          lat: coordinates.lat,
          lng: coordinates.lng,
          label: urlState.place ?? copy.distance.yourLocation,
        }
      : null;
  const radius = getGroupFinderRadius(urlState);
  // The location pop-up only promises distances, so it doesn't bring in the
  // default limit, which could hide every group. A radius in the URL stays.
  const promptRadius = urlState.radius ?? NO_LIMIT_RADIUS;
  const onlineOnly = Boolean(urlState.onlineOnly);
  const campusOnly = Boolean(urlState.campusOnly);

  const clearCampus = () => {
    const { campusName: _drop, ...rest } = urlState.refinementList ?? {};
    updateV2UrlState({ refinementList: rest, campusOnly: undefined });
  };

  // Groups Finder 2.0 filter panel (CFDP-4596).
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Groups Finder 2.0 search screen (CFDP-4600).
  const [searchOpen, setSearchOpen] = useState(false);
  // Desktop search screen (CFDP-4689): open while a search is on, or once the
  // visitor clicks the search field, until Back.
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  // After Back, focus returns to the field that opened the screen.
  const [desktopSearchClosed, setDesktopSearchClosed] = useState(false);
  const searching = Boolean(urlState.query?.trim());
  const showDesktopSearch = desktopSearchOpen || searching;
  // "Search instead for …" (CFDP-4627): this query runs with typo tolerance
  // off until the visitor searches for something else.
  const [exactQuery, setExactQuery] = useState<string | null>(null);
  // Back to that query later is a new search, so typos are corrected again.
  useEffect(() => {
    setExactQuery((current) => (current === urlState.query ? current : null));
  }, [urlState.query]);
  const searchExactly =
    groupFinderV2 && !!urlState.query && exactQuery === urlState.query;
  const appliedFilterChips = getAppliedFilterChips(
    {
      ...urlState,
      age: ageInput.trim().length >= 2 ? ageInput : undefined,
    },
    copy,
    filterLists,
  );
  const removeFilterChip = ({ key }: AppliedFilterChip) => {
    // Rebuild from the latest URL, so two quick removals don't put back what
    // the first one removed.
    const chip = getAppliedFilterChips(
      parseGroupFinderUrlState(searchParamsRef.current),
      copy,
      filterLists,
    ).find((c) => c.key === key);
    if (key === 'age') setAgeInput('');
    else if (chip) updateV2UrlState(chip.remove);
  };
  // The language isn't a filter, so Clear all keeps it.
  const clearAllFilters = () =>
    clearAllFiltersFromUrl({ query: urlState.query, lang: urlState.lang });
  const v2Controls = groupFinderV2
    ? {
        distance: (
          <GroupFinderDistanceControl
            apiKey={googleMapsBrowserKey}
            startingPoint={startingPoint}
            radius={radius}
            onlineOnly={onlineOnly}
            onStartingPointChange={(point) =>
              updateV2UrlState({
                lat: point?.lat,
                lng: point?.lng,
                place: point?.label,
              })
            }
            onRadiusChange={(next) => updateV2UrlState({ radius: next })}
            onOnlineOnlyChange={(next) =>
              updateV2UrlState({ onlineOnly: next || undefined })
            }
          />
        ),
        campus: (
          <GroupFinderCampusControl
            campusGeoByName={campusGeoByName}
            startingPoint={startingPoint}
            campusOnly={campusOnly}
            onCampusOnlyChange={(next) =>
              updateV2UrlState({ campusOnly: next || undefined })
            }
            onClear={clearCampus}
          />
        ),
      }
    : null;

  const desktopFilters = getGroupSearchDesktopFilters({
    coordinates,
    setCoordinates,
    locationSource,
    onLocationKind: setLocationSource,
  });

  const isFilterPillSupplementallyActive = useCallback(
    (item: SearchFilterDesktopItem) => {
      if (item.id === 'people') return ageInput.trim().length >= 2;
      if (item.id === 'location')
        return (
          onlineOnly ||
          (coordinates?.lat != null &&
            coordinates?.lng != null &&
            !Number.isNaN(coordinates.lat) &&
            !Number.isNaN(coordinates.lng))
        );
      return false;
    },
    [ageInput, coordinates, onlineOnly],
  );

  // Merges InstantSearch refinements with age + lat/lng that live in URL but outside uiState.
  const mergeUrlState = useCallback(
    (partial: Partial<GroupFinderUrlState>) => {
      const merged: GroupFinderUrlState = {
        ...parseGroupFinderUrlState(searchParamsRef.current),
        age: ageInput || undefined,
        lat: coordinates?.lat ?? undefined,
        lng: coordinates?.lng ?? undefined,
        ...partial,
      };
      return merged;
    },
    [ageInput, searchParams, coordinates],
  );

  const commitQuery = useCallback(
    (nextQuery: string) => {
      const q = nextQuery.trim();
      writeUrl(
        mergeUrlState({
          query: q || undefined,
          page: 0,
        }),
      );
    },
    [mergeUrlState, writeUrl],
  );

  // Refinement/pagination -> URL. Same-path URL changes are blocked from
  // revalidating by route.tsx, so this write updates share/back-forward state
  // while the actual search happens client-side in InstantSearch.
  const syncUrlFromUiState = (indexUiState: Record<string, unknown>) => {
    // `indexUiState.page` is 1-based (InstantSearch), but `GroupFinderUrlState.page`
    // is 0-based (the parser/serializer add/remove the +1 for the URL). Convert
    // down by one so a round-trip preserves the page instead of inflating it.
    const rawPage = indexUiState.page;
    const pageZeroBased =
      typeof rawPage === 'number' && Number.isFinite(rawPage) && rawPage > 1
        ? Math.floor(rawPage) - 1
        : undefined;
    writeUrl(
      mergeUrlState({
        refinementList:
          (indexUiState.refinementList as Record<string, string[]>) ??
          undefined,
        // 2.0's "Show more groups" isn't a page you can link to.
        page: groupFinderV2 ? undefined : pageZeroBased,
      }),
    );
  };

  return (
    <GroupFinderCopyContext.Provider value={copy}>
      {groupFinderV2 && (
        <>
          <GroupFinderHeader
            query={urlState.query}
            filterCount={appliedFilterChips.length}
            onOpenFilters={() => setFiltersOpen(true)}
            onOpenSearch={() => setSearchOpen(true)}
            onClearSearch={() => commitQuery('')}
            onOpenDesktopSearch={() => setDesktopSearchOpen(true)}
            focusSearchField={desktopSearchClosed}
            desktopSearch={
              showDesktopSearch && (
                <GroupSearchDesktopScreen
                  query={urlState.query}
                  autoFocus={desktopSearchOpen}
                  onQueryChange={(next) => {
                    // Typing into a search the page loaded with keeps the
                    // screen up even once the box is empty.
                    setDesktopSearchOpen(true);
                    commitQuery(next);
                  }}
                  onBack={() => {
                    setDesktopSearchOpen(false);
                    setDesktopSearchClosed(true);
                    commitQuery('');
                  }}
                  popularSearches={popularSearches}
                  filterCount={appliedFilterChips.length}
                  onOpenFilters={() => setFiltersOpen(true)}
                />
              )
            }
          />
          <GroupSearchScreen
            open={searchOpen}
            onOpenChange={setSearchOpen}
            query={urlState.query}
            onSearch={commitQuery}
            popularSearches={popularSearches}
            filterCount={appliedFilterChips.length}
            onOpenFilters={() => {
              setSearchOpen(false);
              setFiltersOpen(true);
            }}
          />
          <LocationPrompt
            apiKey={googleMapsBrowserKey}
            startingPoint={startingPoint}
            radiusMiles={isNoLimitRadius(promptRadius) ? null : promptRadius}
            onlineOnly={onlineOnly}
            onStartingPointChange={(point) =>
              updateV2UrlState({
                lat: point.lat,
                lng: point.lng,
                place: point.label,
                radius: promptRadius,
              })
            }
          />
        </>
      )}
      <div
        className={cn(
          'flex w-full min-w-0 max-w-full flex-col gap-4 pagination-scroll-to',
          // Paging scrolls here; leave room for the 2.0 slim bar on phones.
          groupFinderV2 && 'max-md:scroll-mt-14',
        )}
        id='search'
      >
        <div className='flex flex-col'>
          <InstantSearchSSRProvider {...serverState}>
            <InstantSearch
              indexName={groupIndexName}
              searchClient={searchClient}
              initialUiState={
                Object.keys(initial.initialUiState).length > 0
                  ? initial.initialUiState
                  : undefined
              }
              onStateChange={({ uiState, setUiState }) => {
                setUiState(uiState);
                const indexState = uiState[groupIndexName];
                if (indexState)
                  syncUrlFromUiState(indexState as Record<string, unknown>);
              }}
              future={{
                preserveSharedStateOnUnmount: true,
              }}
            >
              <GroupFinderInstantSearchSync
                indexName={groupIndexName}
                ignorePage={groupFinderV2}
              />
              <ResponsiveConfigure
                ageInput={ageInput}
                coordinates={coordinates}
                minMaxAgeValues={minMaxAgeValues}
                hitsPerPageOverride={
                  groupFinderV2
                    ? GROUP_FINDER_V2_HITS_PER_PAGE
                    : GROUP_FINDER_LOADER_HITS_PER_PAGE
                }
                query={urlState.query}
                hardParams={
                  groupFinderV2
                    ? buildGroupFinderV2HardParams(
                        { ...urlState, age: ageInput },
                        buildMinMaxAgeFilter(ageInput, minMaxAgeValues),
                      )
                    : undefined
                }
                attributesToHighlight={
                  groupFinderV2 ? GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES : undefined
                }
                exactMatchOnly={searchExactly}
                spanish={spanish}
              />
              {(groupFinderV2
                ? GROUP_FINDER_V2_FACET_ATTRIBUTES
                : GROUP_FINDER_FACET_ATTRIBUTES
              ).map((attribute) => (
                <GroupFinderRefinementCollector
                  key={attribute}
                  attribute={attribute}
                />
              ))}

              {v2Controls ? (
                <>
                  <GroupFinderFiltersBar
                    query={urlState.query}
                    desktopSearchOpen={showDesktopSearch}
                    chips={appliedFilterChips}
                    onRemoveChip={removeFilterChip}
                    onClearAll={clearAllFilters}
                    onOpenFilters={() => setFiltersOpen(true)}
                  />
                  <GroupFiltersPanel
                    open={filtersOpen}
                    onOpenChange={setFiltersOpen}
                    chips={appliedFilterChips}
                    onRemoveChip={removeFilterChip}
                    onClearAll={clearAllFilters}
                    distanceControl={v2Controls.distance}
                    campusControl={v2Controls.campus}
                    ageInput={ageInput}
                    setAgeInput={setAgeInput}
                    filterLists={filterLists}
                  />
                </>
              ) : (
                <FinderStickyBar>
                  <div className='mx-auto flex w-full min-w-0 max-w-screen-content flex-col gap-3 py-4 md:flex-row md:items-center md:gap-4'>
                    <GroupFinderQueryInput
                      query={urlState.query}
                      onQueryCommit={commitQuery}
                    />
                    {/* Separates keyword search from the location/filter pills so
                    users don't type zip codes into the keyword field. */}
                    <div
                      aria-hidden
                      className='hidden h-8 w-px shrink-0 bg-[#DEE0E3] md:block'
                    />
                    <div className='min-w-0 w-full flex-1'>
                      <SearchFilters
                        onClearAllToUrl={clearAllFiltersFromUrl}
                        desktopFilters={desktopFilters}
                        compactInlineFilterCount={2}
                        filterPopupAgeInput={ageInput}
                        setFilterPopupAgeInput={setAgeInput}
                        isFilterPillSupplementallyActive={
                          isFilterPillSupplementallyActive
                        }
                        renderMorePanel={({
                          onHide,
                          onClearAllToUrl,
                          mobileBottomSheet,
                        }) => (
                          <GroupFinderOverflowFiltersPanel
                            onHide={onHide}
                            ageInput={ageInput}
                            setAgeInput={setAgeInput}
                            coordinates={coordinates}
                            setCoordinates={setCoordinates}
                            locationSource={locationSource}
                            onLocationKind={setLocationSource}
                            onClearAllToUrl={onClearAllToUrl}
                            mobileBottomSheet={mobileBottomSheet}
                            bottomSheetTitle={GROUP_FINDER_MORE_POPUP_TITLE}
                          />
                        )}
                      />
                    </div>
                  </div>
                  <ActiveFilters
                    onClearAllToUrl={clearAllFiltersFromUrl}
                    additionalFiltersActive={additionalClearAllFiltersActive}
                  />
                </FinderStickyBar>
              )}

              {groupFinderV2 ? (
                // The desktop search screen shows suggestions, not every
                // group, until something is typed.
                <div
                  className={cn(
                    'flex flex-col',
                    desktopSearchOpen && !searching && 'md:hidden',
                  )}
                >
                  <GroupFinderInstantSearchResultsV2
                    fromGroupFinderUrl={fromGroupFinderUrl}
                    isGeoSearch={
                      !onlineOnly &&
                      coordinates?.lat != null &&
                      coordinates?.lng != null
                    }
                    campusCityByName={campusCityByName}
                    practiceTags={practiceTags}
                    showGroupsLaunchNotify={showGroupsLaunchNotify}
                    query={urlState.query}
                    onOpenFilters={() => setFiltersOpen(true)}
                    onSearchExactly={setExactQuery}
                  />
                </div>
              ) : (
                <GroupFinderInstantSearchResults
                  fromGroupFinderUrl={fromGroupFinderUrl}
                  isGeoSearch={
                    coordinates?.lat != null && coordinates?.lng != null
                  }
                  isVirtualFilterActive={isVirtualFilterActive}
                  campusCityByName={campusCityByName}
                  showGroupsLaunchNotify={showGroupsLaunchNotify}
                />
              )}
            </InstantSearch>
          </InstantSearchSSRProvider>
        </div>
      </div>
    </GroupFinderCopyContext.Provider>
  );
};

function GroupFinderInstantSearchResults({
  fromGroupFinderUrl,
  isGeoSearch,
  isVirtualFilterActive,
  campusCityByName,
  showGroupsLaunchNotify,
}: {
  fromGroupFinderUrl: string;
  isGeoSearch: boolean;
  isVirtualFilterActive: boolean;
  campusCityByName: LoaderReturnType['campusCityByName'];
  showGroupsLaunchNotify: boolean;
}) {
  const { items } = useHits<GroupType>();
  const { nbHits } = useStats();
  const { status } = useInstantSearch();
  const { currentRefinement, nbPages, isFirstPage, isLastPage, refine } =
    usePagination();
  const isLoading = status === 'loading' || status === 'stalled';

  const scrollToSearchTop = () => {
    window.requestAnimationFrame(() => {
      const scrollTarget = document.querySelector('.pagination-scroll-to');
      scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const goToPage = (nextPage: number) => {
    refine(Math.max(0, nextPage));
    scrollToSearchTop();
  };

  return (
    <GroupFinderResultsLayout
      groupHits={items}
      groupNbHits={nbHits}
      groupNbPages={nbPages}
      groupPage={currentRefinement}
      isFirstPage={isFirstPage}
      isLastPage={isLastPage}
      isLoading={isLoading}
      fromGroupFinderUrl={fromGroupFinderUrl}
      onPageChange={goToPage}
      isGeoSearch={isGeoSearch}
      isVirtualFilterActive={isVirtualFilterActive}
      campusCityByName={campusCityByName}
      showGroupsLaunchNotify={showGroupsLaunchNotify}
    />
  );
}

/**
 * Groups Finder 2.0 results. "Show more groups" adds the next page below the
 * cards already shown (infinite hits) instead of paging.
 */
function GroupFinderInstantSearchResultsV2({
  fromGroupFinderUrl,
  isGeoSearch,
  campusCityByName,
  practiceTags,
  showGroupsLaunchNotify,
  query,
  onOpenFilters,
  onSearchExactly,
}: {
  fromGroupFinderUrl: string;
  isGeoSearch: boolean;
  campusCityByName: LoaderReturnType['campusCityByName'];
  practiceTags: LoaderReturnType['practiceTags'];
  showGroupsLaunchNotify: boolean;
  query?: string;
  /** "Adjust filters" opens the filter panel. */
  onOpenFilters: () => void;
  /** "Search instead for …" reruns this query with typo tolerance off. */
  onSearchExactly: (query: string) => void;
}) {
  const copy = useGroupFinderCopy();
  const { items, isLastPage, showMore } = useInfiniteHits<GroupType>();
  const { nbHits } = useStats();
  const { status, indexUiState, setIndexUiState, results } = useInstantSearch();
  // The language switch keeps the search but starts over at the first page:
  // groups shown by "Show more" were in the other language's order.
  const lang = useRef(copy.lang);
  useEffect(() => {
    if (lang.current === copy.lang) return;
    lang.current = copy.lang;
    setIndexUiState((state) => ({ ...state, page: undefined }));
  }, [copy.lang, setIndexUiState]);
  const isSearching = status === 'loading' || status === 'stalled';
  const softFilterResult = results as
    | (SoftFilterResultFields & SpanishFirstResultFields)
    | undefined;
  // Read from the results, not the URL, so the line matches the cards shown.
  const resultsQuery = results?.query ?? '';
  const correctedQuery = getGroupSearchCorrection(resultsQuery, items);
  // Set by "Show more groups" and cleared when that search settles, so a
  // new search or filter change still dims the grid as before.
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => {
    if (!isSearching) setLoadingMore(false);
  }, [isSearching]);
  const isLoadingMore = loadingMore && isSearching;
  const isLoading = isSearching && !isLoadingMore;

  return (
    <GroupFinderResultsV2
      groupHits={items}
      groupNbHits={nbHits}
      isLoading={isLoading}
      fromGroupFinderUrl={fromGroupFinderUrl}
      isGeoSearch={isGeoSearch}
      campusCityByName={campusCityByName}
      practiceTags={practiceTags}
      query={query}
      onAdjustFilters={onOpenFilters}
      isClosestMatch={softFilterResult?.closestMatch === true}
      searchClosestMatchHits={
        softFilterResult?.closestMatchHits as GroupType[] | undefined
      }
      loadingMoreCount={
        isLoadingMore
          ? Math.min(GROUP_FINDER_V2_HITS_PER_PAGE, nbHits - items.length)
          : 0
      }
      header={
        <>
          {correctedQuery && (
            <GroupSearchCorrection
              correctedQuery={correctedQuery}
              query={resultsQuery.trim()}
              onSearchInstead={() => onSearchExactly(resultsQuery)}
            />
          )}
          <GroupFinderResultsHeader
            hitCount={nbHits}
            showGroupsLaunchNotify={showGroupsLaunchNotify}
            matchSummary={getGroupMatchSummary(
              nbHits,
              softFilterResult ?? {},
              copy,
            )}
            groupFinderV2
          />
          {(softFilterResult?.spanishNbHits ?? 0) > 0 && (
            <p className='mb-4 flex items-center gap-2 rounded-xl bg-[#ddf3fa] px-3 py-2.5 text-sm font-bold leading-[1.35] text-[#0b2e44] md:mb-6'>
              <Icon name='translate' size={16} color='currentColor' />
              {copy.results.spanishFirst}
            </p>
          )}
        </>
      }
      showHeader={nbHits > 0 || showGroupsLaunchNotify}
      showGroupsLaunchNotify={showGroupsLaunchNotify}
      selectedTagFilters={Object.fromEntries(
        GROUP_CARD_TAG_ATTRIBUTES.map((attribute) => [
          attribute,
          indexUiState.refinementList?.[attribute] ?? [],
        ]),
      )}
      pagination={
        isLastPage ? null : (
          <div className='flex flex-col items-center gap-2.5 pt-10'>
            <button
              type='button'
              onClick={() => {
                setLoadingMore(true);
                showMore();
              }}
              disabled={isSearching}
              className='flex h-[52px] items-center justify-center rounded-lg border-[1.5px] border-ocean bg-white px-7 text-base font-bold leading-[1.3] text-ocean transition-colors hover:bg-[#E6F4FA] disabled:opacity-60'
            >
              {copy.results.showMore}
            </button>
            <p className='text-sm font-medium leading-[1.3] text-[#5e6670]'>
              {copy.results.showing(items.length, nbHits)}
            </p>
          </div>
        )
      }
    />
  );
}

function GroupFinderRefinementCollector({ attribute }: { attribute: string }) {
  useRefinementList({ attribute, limit: 50 });
  return null;
}

function GroupFinderResultsLayout({
  groupHits,
  groupNbHits,
  groupNbPages,
  groupPage,
  isFirstPage,
  isLastPage,
  isLoading,
  fromGroupFinderUrl,
  onPageChange,
  isGeoSearch,
  isVirtualFilterActive,
  campusCityByName,
  showGroupsLaunchNotify,
}: {
  groupHits: GroupType[];
  groupNbHits: number;
  groupNbPages: number;
  groupPage: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  isLoading: boolean;
  fromGroupFinderUrl: string;
  onPageChange: (nextPage: number) => void;
  isGeoSearch: boolean;
  isVirtualFilterActive: boolean;
  campusCityByName: LoaderReturnType['campusCityByName'];
  showGroupsLaunchNotify: boolean;
}) {
  return (
    <div className='flex flex-col bg-gray pt-4 pb-8 md:pt-12 md:pb-20 w-full content-padding'>
      <div className='max-w-screen-content mx-auto md:w-full'>
        <GroupFinderResultsHeader
          hitCount={groupNbHits}
          showGroupsLaunchNotify={showGroupsLaunchNotify}
        />
        <div className='min-h-[320px]'>
          {groupHits.length === 0 && !isLoading ? (
            <p className='text-text-secondary text-center py-8'>
              No groups found. Try adjusting your filters or search.
            </p>
          ) : (
            <div
              className={cn(
                'grid w-full max-w-[900px] items-stretch lg:max-w-[1296px] gap-y-6 sm:gap-x-6 md:gap-x-6 md:gap-y-8 lg:gap-x-4 lg:gap-y-12 xl:gap-x-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 mx-auto md:mx-0',
                isLoading && 'opacity-60 pointer-events-none',
              )}
            >
              {groupHits.map((hit) => (
                <GroupHit
                  key={hit.objectID}
                  hit={hit}
                  backUrl={fromGroupFinderUrl}
                  isGeoSearch={isGeoSearch}
                  isVirtualFilterActive={isVirtualFilterActive}
                  campusCityByName={campusCityByName}
                />
              ))}
            </div>
          )}
        </div>
        <GroupFinderPagination
          groupNbPages={groupNbPages}
          groupPage={groupPage}
          isFirstPage={isFirstPage}
          isLastPage={isLastPage}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}

function GroupFinderPagination({
  groupNbPages,
  groupPage,
  isFirstPage,
  isLastPage,
  onPageChange,
}: {
  groupNbPages: number;
  groupPage: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  if (groupNbPages <= 1) return null;

  return (
    <div className='mt-6 flex items-center justify-center gap-2 md:justify-start'>
      <GroupFinderPaginationButton
        isDisabled={isFirstPage}
        onClick={() => onPageChange(groupPage - 1)}
      >
        <Icon
          name='chevronLeft'
          size={32}
          color={isFirstPage ? '#CECECE' : '#0092BC'}
        />
      </GroupFinderPaginationButton>
      <p>
        {groupPage + 1} of {groupNbPages}
      </p>
      <GroupFinderPaginationButton
        isDisabled={isLastPage}
        onClick={() => onPageChange(groupPage + 1)}
      >
        <Icon
          name='chevronRight'
          size={32}
          color={isLastPage ? '#CECECE' : '#0092BC'}
        />
      </GroupFinderPaginationButton>
    </div>
  );
}

function GroupFinderResultsHeader({
  hitCount,
  showGroupsLaunchNotify,
  matchSummary,
  groupFinderV2 = false,
}: {
  hitCount: number;
  showGroupsLaunchNotify: boolean;
  /** 2.0 reads "13 groups" (Figma), not "13 Results". */
  groupFinderV2?: boolean;
  /** 2.0 only: "N groups · M match everything you picked" replaces the count. */
  matchSummary?: string | null;
}) {
  const copy = useGroupFinderCopy();
  const formattedHitCount = hitCount.toLocaleString();
  const groupCount = copy.results.groupCount(hitCount);
  const matchCountCopy = matchSummary
    ? `${groupCount} · ${matchSummary}`
    : groupFinderV2
      ? groupCount
      : null;

  if (groupFinderV2 && !showGroupsLaunchNotify) {
    return (
      <div className='mb-4 flex items-center justify-between gap-4 md:mb-6'>
        <p className='text-[15px] font-semibold leading-[1.3] text-[#5e6670]'>
          {matchCountCopy}
        </p>
        <Link
          to='/groups'
          className='shrink-0 text-[15px] font-bold leading-[1.3] text-ocean hover:underline'
        >
          {copy.results.whatAreGroups}
        </Link>
      </div>
    );
  }

  return (
    <div className='mb-4 md:mb-6 max-w-[1296px] lg:mr-auto'>
      <div className='hidden md:flex md:items-center md:justify-between md:gap-6'>
        {matchCountCopy ? (
          <p className='text-text-secondary mb-6'>{matchCountCopy}</p>
        ) : (
          <FinderResultsStats hitCount={hitCount} />
        )}
        {showGroupsLaunchNotify && (
          <div className='flex items-center gap-6 text-base text-text-primary'>
            <p>
              {groupFinderV2
                ? copy.results.moreAtLaunch
                : 'More groups available at our next launch.'}
            </p>
            <GroupFinderNotifyTrigger
              variant='desktop'
              groupFinderV2={groupFinderV2}
            />
          </div>
        )}
      </div>
      <div className='flex flex-col items-start gap-1 md:hidden'>
        {showGroupsLaunchNotify ? (
          <>
            <p className='text-sm leading-5 text-text-primary'>
              {matchCountCopy ?? `${formattedHitCount} Results`} -{' '}
              {groupFinderV2
                ? copy.results.moreAtLaunchShort
                : 'More available at our next groups launch.'}
            </p>
            <GroupFinderNotifyTrigger
              variant='mobile'
              groupFinderV2={groupFinderV2}
            />
          </>
        ) : (
          <p className='text-sm leading-5 text-text-primary'>
            {matchCountCopy ?? `${formattedHitCount} Results`}
          </p>
        )}
      </div>
    </div>
  );
}

function GroupFinderNotifyTrigger({
  variant,
  groupFinderV2,
}: {
  variant: 'desktop' | 'mobile';
  /** 2.0 opens the Remind me sheet (CFDP-4645); the current page keeps Notify Me. */
  groupFinderV2: boolean;
}) {
  const copy = useGroupFinderCopy();
  const Wrapper = groupFinderV2 ? GroupRemindMeSheet : GroupFinderNotifyModal;
  const label = groupFinderV2 ? copy.results.remindMe : 'Get Notified';

  if (variant === 'mobile') {
    return (
      <Wrapper>
        <button
          type='button'
          className='inline-flex items-center gap-2 text-sm leading-none text-ocean'
        >
          <Icon name='bell' size={18} color='currentColor' />
          <span>{label}</span>
        </button>
      </Wrapper>
    );
  }

  return (
    <Wrapper>
      <button
        type='button'
        className='inline-flex min-h-10 items-center gap-2 rounded-[8px] bg-[#DAEAF1] px-4 text-base font-semibold text-ocean transition-colors hover:bg-[#CDE7F1]'
      >
        <Icon name='bell' size={18} color='currentColor' />
        <span>{label}</span>
      </button>
    </Wrapper>
  );
}

function GroupFinderPaginationButton({
  children,
  isDisabled = false,
  onClick,
}: {
  children: ReactNode;
  isDisabled?: boolean;
  onClick: () => void;
}) {
  if (isDisabled) {
    return (
      <span className='inline-flex cursor-not-allowed items-center justify-center opacity-50'>
        {children}
      </span>
    );
  }

  return (
    <button
      type='button'
      onClick={onClick}
      className='inline-flex cursor-pointer items-center justify-center'
    >
      {children}
    </button>
  );
}

export const ResponsiveConfigure = ({
  ageInput,
  coordinates,
  minMaxAgeValues = [],
  /** When set, skips responsive 5–12 caps (e.g. class finder groups many hits by `classType` client-side). */
  hitsPerPageOverride,
  query,
  hardParams,
  attributesToHighlight,
  exactMatchOnly = false,
  spanish = false,
}: {
  ageInput?: string;
  coordinates: {
    lat: number | null;
    lng: number | null;
  } | null;
  minMaxAgeValues?: string[];
  hitsPerPageOverride?: number;
  query?: string;
  /** Groups Finder 2.0: replaces the age filter and geo params (radius, online only, campus only). */
  hardParams?: {
    filters?: string;
    aroundLatLng?: string;
    aroundRadius: number | 'all';
  };
  /** Groups Finder 2.0: highlights for the card match note. */
  attributesToHighlight?: string[];
  /** Groups Finder 2.0 "Search instead for …": typo tolerance off. */
  exactMatchOnly?: boolean;
  /**
   * Groups Finder 2.0 in Spanish. The tag puts the language in the search
   * state, so "Show more groups" doesn't reuse English pages cached for the
   * same filters after the switch.
   */
  spanish?: boolean;
}) => {
  const { isSmall, isMedium, isLarge, isXLarge } = useResponsive();

  const hitsPerPage =
    hitsPerPageOverride ??
    (() => {
      switch (true) {
        case isXLarge || isLarge:
          return 12;
        case isMedium:
          return 9;
        case isSmall:
          return 5;
        default:
          return 5;
      }
    })();

  const ageFilter = buildMinMaxAgeFilter(ageInput, minMaxAgeValues);

  // No `key` here: a key tied to coordinates/age remounts Configure whenever the
  // geo filter changes. Under `preserveSharedStateOnUnmount`, that remount strands
  // the previous `query`/geo params in InstantSearch, so clearing a geo search left
  // the old query active and stuck on 0 results until a page refresh. Keeping
  // Configure mounted lets it reactively apply (and remove) params as props change.
  // `query ?? ''` ensures the query param is always explicitly set, never stranded.
  return (
    <Configure
      hitsPerPage={hitsPerPage}
      filters={hardParams ? hardParams.filters : ageFilter}
      query={query ?? ''}
      aroundLatLng={
        hardParams
          ? hardParams.aroundLatLng
          : coordinates?.lat != null && coordinates?.lng != null
            ? `${coordinates.lat}, ${coordinates.lng}`
            : undefined
      }
      aroundRadius={hardParams ? hardParams.aroundRadius : 'all'}
      aroundLatLngViaIP={false}
      getRankingInfo={true}
      {...(attributesToHighlight && { attributesToHighlight })}
      {...(exactMatchOnly && { typoTolerance: false })}
      {...(spanish && { analyticsTags: GROUP_FINDER_SPANISH_TAGS })}
    />
  );
};
