import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';
import { GROUP_FINDER_LOADER_HITS_PER_PAGE } from '../../components/build-group-finder-algolia-search';
import type { LoaderReturnType } from '../../loader';
import type { GroupType } from '../../types';
import type { GroupCardTagFilters } from '../group-card-tags';
import { useGroupFinderCopy } from '../group-finder-copy';
import {
  GroupFinderHelpStrip,
  GroupFinderNoResults,
} from '../components/group-finder-no-results.component';
import {
  GroupHitV2,
  groupCardThemesFor,
} from '../components/group-hit-v2.component';
import {
  GroupFinderLoadError,
  GroupFinderResultsCountSkeleton,
  GroupHitSkeleton,
  getGroupFinderResultsView,
  useGroupFinderLoadState,
} from '../components/group-finder-loading-states.component';

const RESULTS_GRID_CLASS =
  'grid w-full grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 min-[77.5rem]:grid-cols-4';

/**
 * Groups Finder 2.0 results: themed card grid, loading skeletons, the load
 * error and no-results states, and the help strip. Header and pagination come
 * from the shared search partial.
 */
export function GroupFinderResultsV2({
  groupHits,
  groupNbHits,
  isLoading,
  fromGroupFinderUrl,
  isGeoSearch,
  campusCityByName,
  query,
  onAdjustFilters,
  header,
  showHeader,
  showGroupsLaunchNotify = false,
  pagination,
  selectedTagFilters = {},
  practiceTags,
  isClosestMatch = false,
  searchClosestMatchHits = [],
  loadingMoreCount = 0,
}: {
  groupHits: GroupType[];
  groupNbHits: number;
  isLoading: boolean;
  fromGroupFinderUrl: string;
  isGeoSearch: boolean;
  campusCityByName: LoaderReturnType['campusCityByName'];
  query?: string;
  onAdjustFilters: () => void;
  header: ReactNode;
  /** Kept in the empty state when the launch "Get Notified" prompt is on. */
  showHeader: boolean;
  /** The header then carries the launch prompt, so it stays up while loading. */
  showGroupsLaunchNotify?: boolean;
  pagination: ReactNode;
  /** Picked tag filter values, so each card can mark its tags as match or missing. */
  selectedTagFilters?: GroupCardTagFilters;
  /** Topics that never show ✕ on a card. */
  practiceTags?: LoaderReturnType['practiceTags'];
  /** Nothing met any picked filter, so the grid shows the closest groups instead. */
  isClosestMatch?: boolean;
  /** A search found nothing: the nearest group that still meets the limits. */
  searchClosestMatchHits?: GroupType[];
  /**
   * "Show more groups" is fetching this many more. The cards already shown
   * stay as they are, with placeholders for the next ones below them.
   */
  loadingMoreCount?: number;
}) {
  const copy = useGroupFinderCopy();
  const { isStalled, hasLoadError, retry } = useGroupFinderLoadState();
  const view = getGroupFinderResultsView({
    hasLoadError,
    isLoading,
    isStalled: isStalled && loadingMoreCount === 0,
    nbHits: groupNbHits,
    shownHitCount: groupHits.length,
  });
  const themes = groupCardThemesFor(groupHits.map((hit) => hit.objectID));

  return (
    <div className='flex flex-col bg-white pt-4 pb-8 md:pt-12 md:pb-20 w-full content-padding'>
      <div className='max-w-screen-content mx-auto w-full'>
        {view === 'skeleton' && !showGroupsLaunchNotify ? (
          <GroupFinderResultsCountSkeleton />
        ) : (
          view !== 'error' && showHeader && header
        )}
        <div className='min-h-[320px]'>
          {view === 'error' ? (
            <GroupFinderLoadError onRetry={retry} />
          ) : view === 'empty' ? (
            // The message leads; a related group, if any, comes after the
            // help card (CFDP-4689).
            <div className='flex flex-col gap-10'>
              <GroupFinderNoResults
                query={query}
                onAdjustFilters={onAdjustFilters}
              />
              {query?.trim() && searchClosestMatchHits.length > 0 && (
                <section aria-labelledby='group-search-closest-match'>
                  <h2
                    id='group-search-closest-match'
                    className='mb-3 text-xs font-bold uppercase tracking-[0.08em] text-text-secondary'
                  >
                    {copy.results.closestMatch}
                  </h2>
                  <div className={RESULTS_GRID_CLASS}>
                    {searchClosestMatchHits.slice(0, 1).map((hit) => (
                      <GroupHitV2
                        key={hit.objectID}
                        hit={hit}
                        backUrl={fromGroupFinderUrl}
                        isGeoSearch={isGeoSearch}
                        campusCityByName={campusCityByName}
                        selectedTagFilters={selectedTagFilters}
                        practiceTags={practiceTags}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : view === 'skeleton' ? (
            <div
              role='status'
              aria-label={copy.results.loading}
              className={RESULTS_GRID_CLASS}
            >
              {Array.from(
                {
                  length: groupHits.length || GROUP_FINDER_LOADER_HITS_PER_PAGE,
                },
                (_, i) => (
                  <GroupHitSkeleton key={i} />
                ),
              )}
            </div>
          ) : (
            <>
              {isClosestMatch && !isLoading && (
                <GroupFinderClosestMatchNote
                  onAdjustFilters={onAdjustFilters}
                />
              )}
              <div
                className={cn(
                  RESULTS_GRID_CLASS,
                  isLoading && 'opacity-60 pointer-events-none',
                )}
              >
                {groupHits.map((hit, index) => (
                  <GroupHitV2
                    key={hit.objectID}
                    hit={hit}
                    backUrl={fromGroupFinderUrl}
                    isGeoSearch={isGeoSearch}
                    campusCityByName={campusCityByName}
                    theme={themes[index]}
                    alignRowsInGrid
                    selectedTagFilters={selectedTagFilters}
                    practiceTags={practiceTags}
                  />
                ))}
              </div>
              {loadingMoreCount > 0 && (
                <div
                  role='status'
                  aria-label={copy.results.loadingMore}
                  className={cn(RESULTS_GRID_CLASS, 'mt-8')}
                >
                  {Array.from({ length: loadingMoreCount }, (_, i) => (
                    <GroupHitSkeleton key={i} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        {view !== 'error' && pagination}
        {view !== 'error' && groupNbHits > 0 && (
          <div className='mt-10 md:mt-16'>
            <GroupFinderHelpStrip />
          </div>
        )}
      </div>
    </div>
  );
}

/** "Closest match" label over the grid when no group meets any picked filter. */
function GroupFinderClosestMatchNote({
  onAdjustFilters,
}: {
  onAdjustFilters: () => void;
}) {
  const copy = useGroupFinderCopy();
  return (
    <div className='mb-6 flex flex-col gap-3 rounded-2xl bg-[#e6f4fa] p-5 md:flex-row md:items-center md:justify-between md:gap-6'>
      <div className='flex flex-col gap-1'>
        <h2 className='text-xl font-extrabold leading-[1.2] text-[#0b2e44]'>
          {copy.results.closestMatch}
        </h2>
        <p className='text-base leading-[1.45] text-[#5e6670]'>
          {copy.results.closestMatchBody}
        </p>
      </div>
      <button
        type='button'
        onClick={onAdjustFilters}
        className='h-12 shrink-0 self-start rounded-[10px] border-[1.5px] border-ocean bg-white px-6 text-base font-bold leading-[1.3] text-ocean transition-colors hover:bg-white/70 md:self-auto'
      >
        {copy.results.adjustFilters}
      </button>
    </div>
  );
}
