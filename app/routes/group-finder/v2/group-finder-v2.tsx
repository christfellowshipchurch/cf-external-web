import { GroupSearch } from '../partials/group-search.partial';

/**
 * Groups Finder 2.0 page. The page header (CFDP-4609) is rendered by
 * `GroupSearch`, which owns the search query it shares with the filter strip.
 */
export function GroupFinderV2Page() {
  return (
    <div className='flex flex-col min-h-svh'>
      <div className='flex flex-col flex-1 w-full'>
        <GroupSearch />
      </div>
    </div>
  );
}
