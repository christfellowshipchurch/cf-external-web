import { useEffect, useState } from 'react';

import { FinderStickyBar } from '~/components/finders/finder-sticky-bar.component';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import type { AppliedFilterChip } from '../group-filter-options';
import { useGroupFinderCopy } from '../group-finder-copy';

/** How far the page scrolls before the desktop bar slims down. */
const SLIM_AFTER_PX = 160;
const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Groups Finder 2.0 filter bar (CFDP-4686): one full-width Filters button
 * with the hint (Figma "Filter bar": 53 px on phones, 76 px on desktop).
 * With filters applied it becomes a box with the count, Clear all and a
 * removable chip for each filter ("Filter block" Figma). Search lives in the
 * page header, and while a search is on the header carries Filters, so the
 * bar hides.
 *
 * On desktop the bar sticks and, once the page scrolls, slims to one row with
 * the count. On phones it scrolls away and the header's slim bar (CFDP-4609)
 * carries Filters and Search.
 */
export function GroupFinderFiltersBar({
  query,
  desktopSearchOpen = false,
  chips,
  onRemoveChip,
  onClearAll,
  onOpenFilters,
}: {
  query: string | undefined;
  /** The desktop search screen (CFDP-4689) carries Filters, so the bar hides there. */
  desktopSearchOpen?: boolean;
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
    // Only desktop slims: on phones the bar isn't sticky, and resizing the
    // box there would move the results under the reader's finger.
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const update = () =>
      setSlim(desktop.matches && window.scrollY > SLIM_AFTER_PX);
    update();
    window.addEventListener('scroll', update, { passive: true });
    desktop.addEventListener('change', update);
    return () => {
      window.removeEventListener('scroll', update);
      desktop.removeEventListener('change', update);
    };
  }, []);

  const countBadge =
    filterCount > 0 ? (
      <span
        aria-hidden
        className='flex size-5 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-extrabold text-white'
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
        query?.trim() && 'hidden',
        desktopSearchOpen && 'md:hidden',
      )}
    >
      <div
        className={cn(
          'mx-auto flex w-full min-w-0 max-w-screen-content pb-2 pt-1.5 transition-[padding] duration-200',
          slim ? 'md:py-2' : 'md:py-4',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col rounded-2xl bg-[#E6F4FA]',
            expanded && 'gap-2.5 py-3 pl-4 pr-3.5',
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
                'flex min-w-0 items-center text-navy',
                expanded
                  ? 'gap-2.5'
                  : cn(
                      'flex-1 gap-3 rounded-2xl pl-[18px] pr-5 transition-colors hover:bg-[#D3EAF3] md:px-6',
                      slim ? 'min-h-12' : 'min-h-[53px] md:min-h-[76px]',
                    ),
              )}
            >
              <Icon
                name='slider'
                size={expanded ? 22 : 24}
                className='shrink-0'
              />
              <span
                className={cn(
                  'shrink-0 font-extrabold leading-[1.3]',
                  expanded ? 'text-[17px]' : 'text-lg md:text-xl',
                )}
              >
                {copy.header.filters}
              </span>
              {filterCount === 0 && !slim ? (
                <span className='truncate text-[15px] leading-[1.3] text-[#5e6670]'>
                  {copy.filtersBar.hint}
                </span>
              ) : null}
              {/* Slim, the count sits at the far right; expanded, next to the label. */}
              <span className={cn(!expanded && 'ml-auto')}>{countBadge}</span>
            </button>
            {expanded ? (
              <button
                type='button'
                onClick={onClearAll}
                className='ml-auto shrink-0 text-sm font-bold text-ocean'
              >
                {copy.filtersBar.clearAll}
              </button>
            ) : null}
          </div>
          {expanded ? (
            // Phones keep the chips on one row that scrolls sideways under a
            // fade; desktop wraps them.
            <div className='relative -mr-3.5 min-w-0'>
              <ul className='flex gap-1.5 overflow-x-auto pr-9 scrollbar-hide md:flex-wrap md:overflow-visible md:pr-3.5'>
                {chips.map((chip) => (
                  <li key={chip.key} className='shrink-0 md:shrink'>
                    <button
                      type='button'
                      onClick={() => onRemoveChip(chip)}
                      aria-label={copy.filtersBar.remove(chip.label)}
                      className='inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full bg-white py-[5px] pl-[11px] pr-2 text-[13px] font-bold text-navy transition-colors hover:bg-white/70'
                    >
                      <span className='truncate'>{chip.label}</span>
                      <Icon name='x' size={12} className='shrink-0' />
                    </button>
                  </li>
                ))}
              </ul>
              <span
                aria-hidden
                className='pointer-events-none absolute inset-y-0 right-0 w-9 bg-gradient-to-r from-[#E6F4FA00] to-[#E6F4FA] md:hidden'
              />
            </div>
          ) : null}
        </div>
      </div>
    </FinderStickyBar>
  );
}
