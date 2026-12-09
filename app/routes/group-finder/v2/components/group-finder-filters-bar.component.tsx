import { useEffect, useState } from 'react';

import { FinderStickyBar } from '~/components/finders/finder-sticky-bar.component';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { GroupSearchField } from './group-search-field.component';

/** How far the page scrolls before the bar slims down. */
const SLIM_AFTER_PX = 160;

/**
 * Groups Finder 2.0 filter strip: the search field (it opens the search
 * screen, CFDP-4600) plus the Filters button with its
 * applied-filter count. On desktop it sticks and slims once the page scrolls,
 * and search lives in the page header instead. On phones it scrolls away and
 * the header's slim bar (CFDP-4609) carries Filters and Search.
 */
export function GroupFinderFiltersBar({
  query,
  onOpenSearch,
  onClearSearch,
  filterCount,
  onOpenFilters,
}: {
  query: string | undefined;
  onOpenSearch: () => void;
  onClearSearch: () => void;
  filterCount: number;
  onOpenFilters: () => void;
}) {
  const [slim, setSlim] = useState(false);

  useEffect(() => {
    const onScroll = () => setSlim(window.scrollY > SLIM_AFTER_PX);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <FinderStickyBar className='max-md:static'>
      <div
        className={cn(
          'mx-auto flex w-full min-w-0 max-w-screen-content items-center gap-3 transition-[padding] duration-200',
          slim ? 'py-2' : 'py-4',
        )}
      >
        <div className='min-w-0 flex-1 md:hidden'>
          <GroupSearchField
            query={query}
            onOpen={onOpenSearch}
            onClear={onClearSearch}
          />
        </div>
        <button
          type='button'
          onClick={onOpenFilters}
          aria-haspopup='dialog'
          aria-label={
            filterCount > 0 ? `Filters, ${filterCount} applied` : 'Filters'
          }
          className={cn(
            'flex shrink-0 items-center gap-2 rounded-xl bg-[#E3F2F8] px-4 text-navy transition-colors hover:bg-[#D3EAF3] md:flex-1',
            slim ? 'min-h-10' : 'min-h-12',
          )}
        >
          <Icon name='slider' size={20} className='shrink-0' />
          <span className='text-base font-bold'>Filters</span>
          {!slim ? (
            <span className='hidden truncate text-sm text-text-secondary lg:inline'>
              Day, place, people, interests
            </span>
          ) : null}
          {filterCount > 0 ? (
            <span
              aria-hidden
              className='flex size-6 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-white md:ml-auto'
            >
              {filterCount}
            </span>
          ) : null}
        </button>
      </div>
    </FinderStickyBar>
  );
}
