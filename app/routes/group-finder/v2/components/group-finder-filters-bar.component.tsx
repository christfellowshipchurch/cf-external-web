import { useEffect, useState } from 'react';

import { FinderStickyBar } from '~/components/finders/finder-sticky-bar.component';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import type { AppliedFilterChip } from '../group-filter-options';
import { useGroupFinderCopy } from '../group-finder-copy';
import { GroupSearchField } from './group-search-field.component';

/** How far the page scrolls before the bar slims down. */
const SLIM_AFTER_PX = 160;

/**
 * Groups Finder 2.0 filter strip: the search field (it opens the search
 * screen, CFDP-4600) plus the Filters button with its
 * applied-filter count. On desktop it sticks and slims once the page scrolls,
 * and search lives in the page header instead. With filters applied, the
 * desktop bar expands to list them as removable chips with Clear all
 * ("Filter block" Figma). While a search is on, the desktop header carries
 * Filters, so the bar hides there. On phones it scrolls away and the header's
 * slim bar (CFDP-4609) carries Filters and Search.
 */
export function GroupFinderFiltersBar({
  query,
  onOpenSearch,
  onClearSearch,
  chips,
  onRemoveChip,
  onClearAll,
  onOpenFilters,
}: {
  query: string | undefined;
  onOpenSearch: () => void;
  onClearSearch: () => void;
  chips: AppliedFilterChip[];
  onRemoveChip: (chip: AppliedFilterChip) => void;
  onClearAll: () => void;
  onOpenFilters: () => void;
}) {
  const copy = useGroupFinderCopy();
  const [slim, setSlim] = useState(false);
  const filterCount = chips.length;
  const expanded = filterCount > 0 && !slim;

  useEffect(() => {
    const onScroll = () => setSlim(window.scrollY > SLIM_AFTER_PX);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const countBadge =
    filterCount > 0 ? (
      <span
        aria-hidden
        className='flex size-6 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-white md:size-5'
      >
        {filterCount}
      </span>
    ) : null;

  return (
    <FinderStickyBar
      className={cn(
        // No line under the bar at rest; a soft shadow only once content
        // scrolls under it.
        'border-b-0 max-md:static',
        slim ? 'shadow-[0_4px_6px_rgba(0,26,46,0.06)]' : 'shadow-none',
        query?.trim() && 'md:hidden',
      )}
    >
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
        <div
          className={cn(
            'flex shrink-0 flex-col rounded-xl bg-[#E3F2F8] md:flex-1',
            expanded && 'md:gap-2.5 md:rounded-2xl md:py-3 md:pl-4 md:pr-3.5',
          )}
        >
          <div className='flex items-center gap-3'>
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
                'flex min-w-0 shrink-0 items-center gap-2 rounded-xl px-4 text-navy transition-colors hover:bg-[#D3EAF3] md:flex-1',
                slim ? 'min-h-10' : 'min-h-12',
                expanded &&
                  'md:min-h-0 md:flex-none md:px-0 md:hover:bg-transparent',
              )}
            >
              <Icon name='slider' size={20} className='shrink-0' />
              <span className='text-base font-bold'>{copy.header.filters}</span>
              {filterCount === 0 && !slim ? (
                <span className='hidden truncate text-sm text-text-secondary lg:inline'>
                  {copy.filtersBar.hint}
                </span>
              ) : null}
              {/* Collapsed, the count sits at the far right; expanded, next to the label. */}
              <span className={cn('md:ml-auto', expanded && 'md:ml-0')}>
                {countBadge}
              </span>
            </button>
            {expanded ? (
              <button
                type='button'
                onClick={onClearAll}
                className='ml-auto hidden text-sm font-bold text-ocean md:block'
              >
                {copy.filtersBar.clearAll}
              </button>
            ) : null}
          </div>
          {expanded ? (
            <ul className='hidden flex-wrap gap-1.5 md:flex'>
              {chips.map((chip) => (
                <li key={chip.key}>
                  <button
                    type='button'
                    onClick={() => onRemoveChip(chip)}
                    aria-label={copy.filtersBar.remove(chip.label)}
                    className='inline-flex max-w-full items-center gap-1 rounded-full bg-white py-[5px] pl-[11px] pr-2 text-[13px] font-bold text-navy transition-colors hover:bg-white/70'
                  >
                    <span className='truncate'>{chip.label}</span>
                    <Icon name='x' size={12} className='shrink-0' />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </FinderStickyBar>
  );
}
