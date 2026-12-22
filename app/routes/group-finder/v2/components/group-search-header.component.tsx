import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { useGroupFinderCopy } from '../group-finder-copy';

/**
 * Groups Finder 2.0 search header (CFDP-4686, Figma "Search – Mobile"
 * 3604-3928): a back control, the search field and a round Filters button
 * with the applied-filter count. The page shows it while a search is on, and
 * the phone search screen uses it with a live input. `back` is left out on
 * desktop, where the site navbar sits above. Under 390 px it tightens so the
 * placeholder still fits.
 */
export function GroupSearchHeader({
  back,
  children,
  filterCount,
  onOpenFilters,
  className,
  filtersClassName,
}: {
  back?: ReactNode;
  /** The search field: `GroupSearchField` or the search screen's input. */
  children: ReactNode;
  filterCount: number;
  onOpenFilters: () => void;
  className?: string;
  filtersClassName?: string;
}) {
  const copy = useGroupFinderCopy();
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 max-[390px]:gap-2 md:gap-4',
        className,
      )}
    >
      {back}
      {children}
      <button
        type='button'
        onClick={onOpenFilters}
        aria-haspopup='dialog'
        aria-label={
          filterCount > 0
            ? copy.header.filtersApplied(filterCount)
            : copy.header.filters
        }
        className={cn(
          'relative flex size-[52px] shrink-0 items-center justify-center rounded-full bg-[#E6F4FA] text-navy transition-colors hover:bg-[#D3EAF3] max-[390px]:size-11',
          filtersClassName,
        )}
      >
        <Icon name='slider' size={24} className='shrink-0' />
        {filterCount > 0 ? (
          <span
            aria-hidden
            className='absolute -right-1 -top-1 flex size-[22px] items-center justify-center rounded-full border-2 border-white bg-ocean text-xs font-extrabold text-white'
          >
            {filterCount}
          </span>
        ) : null}
      </button>
    </div>
  );
}

/** The back arrow's look in the search header, for a link or a button. */
export const SEARCH_HEADER_BACK_CLASS =
  'flex h-[52px] w-7 shrink-0 items-center justify-center text-text-primary max-[390px]:w-6';
