import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';

import { getPreviousNavigationHref } from '~/lib/navigation-history';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { GroupSearchField } from './group-search-field.component';
import {
  GROUP_FINDER_BACK_FALLBACK,
  resolveGroupFinderBackHref,
} from '../group-finder-back-href';
import { GROUP_FINDER_PARAMS } from '../../group-finder-url-state';
import { type GroupFinderLang, useGroupFinderCopy } from '../group-finder-copy';
import { rememberGroupFinderLang } from '../remembered-lang';

const LANGUAGE_OPTIONS: {
  lang: GroupFinderLang;
  label: string;
  short: string;
}[] = [
  { lang: 'en', label: 'English', short: 'EN' },
  { lang: 'es', label: 'Español', short: 'ES' },
];

/**
 * The English · Español switch (CFDP-4638): the same URL with `lang` changed,
 * so the search, filters and results stay as they are. A click also
 * remembers the choice for the next visit (CFDP-4659).
 */
function useLanguageHref() {
  const [searchParams] = useSearchParams();
  return (lang: GroupFinderLang) => {
    const next = new URLSearchParams(searchParams);
    if (lang === 'es') next.set(GROUP_FINDER_PARAMS.LANG, 'es');
    else next.delete(GROUP_FINDER_PARAMS.LANG);
    const search = next.toString();
    return { search: search ? `?${search}` : '' };
  };
}

/**
 * Desktop utility row: "🌐 English · Español" (Figma 3597-1910). The group
 * detail page shows it too (CFDP-4667).
 */
export function LanguageSwitchRow() {
  const copy = useGroupFinderCopy();
  const hrefFor = useLanguageHref();
  return (
    <nav
      aria-label={copy.header.languageSwitch}
      className='flex items-center justify-end gap-2 text-sm font-bold text-[#0b2e44]'
    >
      <Icon name='globe' size={16} color='currentColor' />
      {LANGUAGE_OPTIONS.map((option, i) => (
        <span key={option.lang} className='flex items-center gap-2'>
          {i > 0 && (
            <span aria-hidden className='text-[#b4bec6]'>
              ·
            </span>
          )}
          {option.lang === copy.lang ? (
            <span aria-current='true' lang={option.lang}>
              {option.label}
            </span>
          ) : (
            <Link
              to={hrefFor(option.lang)}
              replace
              preventScrollReset
              onClick={() => rememberGroupFinderLang(option.lang)}
              lang={option.lang}
              hrefLang={option.lang}
              className='font-medium text-ocean underline hover:text-navy'
            >
              {option.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

/**
 * Mobile compact header toggle: EN | ES (Figma 3597-1523). The group detail
 * page floats it over the cover (CFDP-4667).
 */
export function LanguageToggle({ className }: { className?: string }) {
  const copy = useGroupFinderCopy();
  const hrefFor = useLanguageHref();
  return (
    <nav
      aria-label={copy.header.languageSwitch}
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded-full bg-[#f3f6f9] p-[3px]',
        className,
      )}
    >
      {LANGUAGE_OPTIONS.map((option) => {
        const current = option.lang === copy.lang;
        return (
          <Link
            key={option.lang}
            to={hrefFor(option.lang)}
            replace
            preventScrollReset
            onClick={() => rememberGroupFinderLang(option.lang)}
            lang={option.lang}
            hrefLang={option.lang}
            aria-label={option.label}
            aria-current={current ? 'true' : undefined}
            className={cn(
              'rounded-full px-2.5 py-[5px] text-xs font-extrabold leading-[1.2]',
              current ? 'bg-[#0b2e44] text-white' : 'text-[#5e6670]',
            )}
          >
            {option.short}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Groups Finder 2.0 page header (CFDP-4609).
 *
 * Mobile: a compact header (Back, brand mark, title, Search) replaces the site
 * navbar, which the route hides on phones. Once it scrolls away, a slim bar
 * with Back, title, Filters and Search stays pinned to the top.
 *
 * Desktop: the white "Groups" header under the site navbar, with the search
 * field on the right. While a search is on, a full-width search field and a
 * round Filters button replace it, and the filter bar hides.
 *
 * Filters opens the filter panel (CFDP-4596). Search, and the desktop search
 * field, open the search screen (CFDP-4600).
 */
export function GroupFinderHeader({
  query,
  filterCount,
  onOpenFilters,
  onOpenSearch,
  onClearSearch,
}: {
  query: string | undefined;
  filterCount: number;
  onOpenFilters: () => void;
  onOpenSearch: () => void;
  onClearSearch: () => void;
}) {
  const copy = useGroupFinderCopy();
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

  const backLink = (iconSize: number) => (
    <Link
      to={backHref}
      aria-label={copy.header.back}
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
            {copy.header.title}
          </h1>
          <LanguageToggle />
          <button
            type='button'
            aria-haspopup='dialog'
            aria-label={copy.header.searchGroups}
            onClick={onOpenSearch}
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
            {copy.header.title}
          </p>
          <button
            type='button'
            onClick={onOpenFilters}
            aria-haspopup='dialog'
            aria-label={
              filterCount > 0
                ? copy.header.filtersApplied(filterCount)
                : copy.header.filters
            }
            className='flex items-center gap-1.5 rounded-full bg-[#E6F4FA] py-2 pl-2.5 pr-3 text-sm font-bold leading-[1.2] text-text-primary'
          >
            <Icon name='sliderAlt' size={16} color='currentColor' />
            {copy.header.filters}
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
            aria-haspopup='dialog'
            aria-label={copy.header.searchGroups}
            onClick={onOpenSearch}
            className='flex size-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#D9E2E8] bg-white text-text-primary'
          >
            <Icon name='searchAlt' size={17} color='currentColor' />
          </button>
        </div>
      </div>

      <div className='hidden bg-white pt-8 content-padding md:block'>
        <div className='mx-auto max-w-screen-content'>
          <LanguageSwitchRow />
        </div>
      </div>
      {query?.trim() ? (
        // Searching: one row with the search and a round Filters button
        // replaces the title and the filter bar ("Search – Desktop" Figma).
        <div className='hidden bg-white pb-2 pt-4 content-padding md:block'>
          <div className='mx-auto flex max-w-screen-content items-center gap-4'>
            <GroupSearchField
              variant='row'
              query={query}
              onOpen={onOpenSearch}
              onClear={onClearSearch}
            />
            <button
              type='button'
              onClick={onOpenFilters}
              aria-haspopup='dialog'
              aria-label={
                filterCount > 0
                  ? copy.header.filtersApplied(filterCount)
                  : copy.header.filters
              }
              className='relative flex size-[52px] shrink-0 items-center justify-center rounded-full bg-[#E6F4FA] text-navy transition-colors hover:bg-[#D3EAF3]'
            >
              <Icon name='slider' size={24} className='shrink-0' />
              {filterCount > 0 ? (
                <span
                  aria-hidden
                  className='absolute -right-1 -top-1 flex size-[22px] items-center justify-center rounded-full border-2 border-white bg-ocean text-xs font-bold text-white'
                >
                  {filterCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      ) : (
        <div className='hidden bg-white pb-4 pt-7 content-padding md:block'>
          <div className='mx-auto flex max-w-screen-content items-end gap-10'>
            <div className='flex min-w-0 flex-1 flex-col gap-2.5'>
              <h1 className='text-[56px] font-extrabold leading-[1.05] text-text-primary lg:text-[72px]'>
                {copy.header.title}
              </h1>
              <p className='text-xl leading-[1.4] text-text-secondary'>
                {copy.header.subtitle}
              </p>
            </div>
            <GroupSearchField
              variant='hero'
              query={query}
              onOpen={onOpenSearch}
              onClear={onClearSearch}
            />
          </div>
        </div>
      )}
    </>
  );
}
