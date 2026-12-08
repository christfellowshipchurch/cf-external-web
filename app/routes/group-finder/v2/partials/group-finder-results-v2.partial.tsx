import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';
import type { LoaderReturnType } from '../../loader';
import type { GroupType } from '../../types';
import {
  GroupFinderHelpStrip,
  GroupFinderNoResults,
} from '../components/group-finder-no-results.component';
import {
  GroupHitV2,
  groupCardThemesFor,
} from '../components/group-hit-v2.component';

/**
 * Groups Finder 2.0 results: themed card grid, the no-results state, and the
 * help strip. Header and pagination come from the shared search partial.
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
  pagination,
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
  pagination: ReactNode;
}) {
  // Only a true zero-hit search is empty; a page past the end still has hits.
  const hasNoResults = groupNbHits === 0 && !isLoading;
  const themes = groupCardThemesFor(groupHits.map((hit) => hit.objectID));

  return (
    <div className='flex flex-col bg-white pt-4 pb-8 md:pt-12 md:pb-20 w-full content-padding'>
      <div className='max-w-screen-content mx-auto w-full'>
        {showHeader && header}
        <div className='min-h-[320px]'>
          {hasNoResults ? (
            <GroupFinderNoResults
              query={query}
              onAdjustFilters={onAdjustFilters}
            />
          ) : (
            <div
              className={cn(
                'grid w-full grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 min-[77.5rem]:grid-cols-4',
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
                />
              ))}
            </div>
          )}
        </div>
        {pagination}
        {groupNbHits > 0 && (
          <div className='mt-10 md:mt-16'>
            <GroupFinderHelpStrip />
          </div>
        )}
      </div>
    </div>
  );
}
