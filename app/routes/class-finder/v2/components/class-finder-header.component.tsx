import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { SearchBox } from 'react-instantsearch';
import { Link } from 'react-router';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';

import { ABOUT_CLASSES_PATH } from '../../constants';
import { FilterCountBadge } from './class-finder-filters-bar.component';

const TITLE = 'Classes and Workshops';

const ClearIcon = () => <Icon name='x' size={18} color='currentColor' />;

function BackLink({ className }: { className?: string }) {
  return (
    <Link
      to={ABOUT_CLASSES_PATH}
      aria-label='Back'
      className={cn(
        'flex h-11 w-9 shrink-0 items-center justify-center text-[#0b2e44]',
        className,
      )}
    >
      <Icon name='chevronLeft' size={26} color='currentColor' />
    </Link>
  );
}

/**
 * Classes and Workshops header (CFDP-4696): title, search and, on desktop, the
 * line under the title. Below 900px it replaces the site navbar, and once it
 * scrolls away a slim bar with Back, title and Filters stays at the top.
 */
export function ClassFinderHeader({
  filterCount,
  onOpenFilters,
}: {
  filterCount: number;
  onOpenFilters: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const headerRef = useRef<HTMLDivElement>(null);
  const [showSlimBar, setShowSlimBar] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowSlimBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        ref={headerRef}
        className='grid gap-x-10 pt-2.5 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:items-center min-[900px]:gap-y-2.5 min-[900px]:pt-12'
      >
        <div className='flex items-center pb-2.5 min-[900px]:col-span-2 min-[900px]:pb-0'>
          <BackLink className='-ml-2 mr-1.5 min-[900px]:hidden' />
          <h1 className='text-2xl font-extrabold leading-[1.1] tracking-[-0.02em] text-[#0b2e44] min-[900px]:text-[60px] min-[900px]:leading-none'>
            {TITLE}
          </h1>
        </div>
        <p className='hidden max-w-[782px] text-xl leading-[1.2] text-[#5e6670] min-[900px]:block'>
          Discover a class or workshop that will help give you practical steps
          to grow in your journey with God.
        </p>
        <div className='flex h-[52px] items-center rounded-full border border-[#d6dde3] bg-white pl-[18px] pr-2.5 focus-within:border-ocean min-[900px]:w-[340px] min-[1100px]:w-[420px]'>
          <Icon name='search' size={20} className='shrink-0 text-[#0b2e44]' />
          <SearchBox
            placeholder='Search classes and workshops'
            translations={{ resetButtonTitle: 'Clear search' }}
            resetIconComponent={ClearIcon}
            classNames={{
              root: 'min-w-0 flex-1',
              form: 'flex items-center',
              // Our own clear button replaces the browser's.
              input:
                'h-10 min-w-0 flex-1 bg-transparent pl-3 text-base text-[#0b2e44] placeholder:text-[#7c8b95] focus:outline-none [&::-webkit-search-cancel-button]:hidden',
              reset:
                'flex size-8 shrink-0 items-center justify-center text-[#5e6670] [&[hidden]]:hidden',
              submit: 'hidden',
              loadingIndicator: 'hidden',
            }}
          />
        </div>
      </div>

      <div
        inert={!showSlimBar}
        className={cn(
          'fixed inset-x-0 top-0 z-40 flex items-center gap-1.5 bg-white py-1.5 pl-2 pr-4 shadow-[0_4px_6px_rgba(0,26,46,0.12)] transition-transform duration-200 min-[900px]:hidden',
          !showSlimBar && '-translate-y-full shadow-none',
        )}
      >
        <BackLink />
        <p className='min-w-0 flex-1 truncate text-base font-extrabold leading-[1.2] tracking-[-0.02em] text-[#0b2e44]'>
          {TITLE}
        </p>
        <button
          type='button'
          onClick={onOpenFilters}
          aria-haspopup='dialog'
          aria-label={
            filterCount > 0 ? `Filters, ${filterCount} applied` : 'Filters'
          }
          className='flex shrink-0 items-center gap-1.5 rounded-full bg-[#e6f4fa] py-2 pl-2.5 pr-3 text-sm font-bold leading-[1.2] text-[#0b2e44]'
        >
          <Icon name='slider' size={16} color='currentColor' />
          Filters
          <FilterCountBadge count={filterCount} />
        </button>
      </div>
    </>
  );
}
