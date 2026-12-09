import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { getPreviousNavigationHref } from '~/lib/navigation-history';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { GroupFinderQueryInput } from '../../components/group-finder-query-input.component';
import {
  GROUP_FINDER_BACK_FALLBACK,
  resolveGroupFinderBackHref,
} from '../group-finder-back-href';

/** The search and filter strip the header's Search buttons lead to. */
export const GROUP_FINDER_FILTERS_ID = 'group-finder-filters';

/**
 * Groups Finder 2.0 page header (CFDP-4609).
 *
 * Mobile: a compact header (Back, brand mark, title, Search) replaces the site
 * navbar, which the route hides on phones. Once it scrolls away, a slim bar
 * with Back, title, Filters and Search stays pinned to the top.
 *
 * Desktop: the white "Groups" header under the site navbar, with the search
 * field on the right.
 *
 * Filters opens the filter panel (CFDP-4596). Search scrolls back up to the
 * filter strip's search field until the search screens (CFDP-4600) exist.
 */
export function GroupFinderHeader({
  query,
  onQueryCommit,
  filterCount,
  onOpenFilters,
}: {
  query: string | undefined;
  onQueryCommit: (nextQuery: string) => void;
  filterCount: number;
  onOpenFilters: () => void;
}) {
  const { pathname } = useLocation();
  const [backHref, setBackHref] = useState(GROUP_FINDER_BACK_FALLBACK);
  const compactHeaderRef = useRef<HTMLDivElement>(null);
  const [showSlimBar, setShowSlimBar] = useState(false);

  useEffect(() => {
    setBackHref(
      resolveGroupFinderBackHref(
        getPreviousNavigationHref(pathname),
        document.referrer,
        window.location.origin,
      ),
    );
  }, [pathname]);

  useEffect(() => {
    const header = compactHeaderRef.current;
    if (!header) return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowSlimBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const scrollToSearch = () => {
    document
      .querySelector<HTMLInputElement>(
        `#${GROUP_FINDER_FILTERS_ID} input[type='search']`,
      )
      ?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backLink = (iconSize: number) => (
    <Link
      to={backHref}
      aria-label='Back'
      className='flex h-10 w-9 shrink-0 items-center justify-center text-text-primary'
    >
      <Icon name='arrowBack' size={iconSize} color='currentColor' />
    </Link>
  );

  return (
    <>
      <div className='md:hidden'>
        <div
          ref={compactHeaderRef}
          className='flex items-center gap-2.5 bg-white py-2.5 pl-2.5 pr-4'
        >
          {backLink(24)}
          <img
            src='/cf-icon.png'
            alt='Christ Fellowship'
            width={28}
            height={28}
            className='size-7 shrink-0'
          />
          <h1 className='min-w-0 flex-1 text-[30px] font-extrabold leading-[1.1] text-text-primary'>
            Groups
          </h1>
          <button
            type='button'
            aria-label='Search groups'
            onClick={scrollToSearch}
            className='flex size-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#D9E2E8] bg-white text-text-primary'
          >
            <Icon name='searchAlt' size={18} color='currentColor' />
          </button>
        </div>

        <div
          aria-hidden={!showSlimBar}
          inert={!showSlimBar}
          className={cn(
            'fixed inset-x-0 top-0 z-40 flex items-center gap-2 bg-white py-2 pl-1.5 pr-3 shadow-[0_4px_6px_rgba(0,26,46,0.12)] transition-transform duration-200',
            !showSlimBar && '-translate-y-full shadow-none',
          )}
        >
          {backLink(22)}
          <p className='min-w-0 flex-1 text-[19px] font-extrabold leading-[1.1] text-text-primary'>
            Groups
          </p>
          <button
            type='button'
            onClick={onOpenFilters}
            aria-haspopup='dialog'
            aria-label={
              filterCount > 0 ? `Filters, ${filterCount} applied` : 'Filters'
            }
            className='flex items-center gap-1.5 rounded-full bg-[#E6F4FA] py-2 pl-2.5 pr-3 text-sm font-bold leading-[1.2] text-text-primary'
          >
            <Icon name='sliderAlt' size={16} color='currentColor' />
            Filters
            {filterCount > 0 ? (
              <span
                aria-hidden
                className='flex size-5 items-center justify-center rounded-full bg-ocean text-xs text-white'
              >
                {filterCount}
              </span>
            ) : null}
          </button>
          <button
            type='button'
            aria-label='Search groups'
            onClick={scrollToSearch}
            className='flex size-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#D9E2E8] bg-white text-text-primary'
          >
            <Icon name='searchAlt' size={17} color='currentColor' />
          </button>
        </div>
      </div>

      <div className='hidden bg-white pb-4 pt-12 content-padding md:block'>
        <div className='mx-auto flex max-w-screen-content items-end gap-10'>
          <div className='flex min-w-0 flex-1 flex-col gap-2.5'>
            <h1 className='text-[56px] font-extrabold leading-[1.05] text-text-primary lg:text-[72px]'>
              Groups
            </h1>
            <p className='text-xl leading-[1.4] text-text-secondary'>
              Find people to do life with, near you or online.
            </p>
          </div>
          <GroupFinderQueryInput
            variant='hero'
            query={query}
            onQueryCommit={onQueryCommit}
          />
        </div>
      </div>
    </>
  );
}
