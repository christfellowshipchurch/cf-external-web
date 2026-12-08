import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';
import { GROUP_FINDER_LOADER_HITS_PER_PAGE } from '../../components/build-group-finder-algolia-search';
import type { LoaderReturnType } from '../../loader';
import type { GroupType } from '../../types';
import type { GroupCardTagFilters } from '../group-card-tags';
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
  isVirtualFilterActive,
  campusCityByName,
  query,
  onAdjustFilters,
  header,
  showHeader,
  showGroupsLaunchNotify = false,
  pagination,
  selectedTagFilters = {},
}: {
  groupHits: GroupType[];
  groupNbHits: number;
  isLoading: boolean;
  fromGroupFinderUrl: string;
  isGeoSearch: boolean;
  isVirtualFilterActive: boolean;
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
}) {
  const { isStalled, hasLoadError, retry } = useGroupFinderLoadState();
  const view = getGroupFinderResultsView({
    hasLoadError,
    isLoading,
    isStalled,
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
            <GroupFinderNoResults
              query={query}
              onAdjustFilters={onAdjustFilters}
            />
          ) : view === 'skeleton' ? (
            <div
              role='status'
              aria-label='Loading groups'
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
                  isVirtualFilterActive={isVirtualFilterActive}
                  campusCityByName={campusCityByName}
                  theme={themes[index]}
                  alignRowsInGrid
                  selectedTagFilters={selectedTagFilters}
                />
              ))}
            </div>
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
