import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { useGroupFinderCopy } from '../group-finder-copy';
import {
  GroupSearchHeader,
  SEARCH_HEADER_BACK_CLASS,
} from './group-search-header.component';
import { countPopularSearch } from '../popular-searches';
import {
  addRecentGroupSearch,
  readRecentGroupSearches,
  removeRecentGroupSearch,
} from '../recent-searches';

/** How long desktop waits after the last keystroke before it searches. */
const LIVE_SEARCH_DELAY_MS = 250;

/** Saves a search to recent searches and returns it trimmed. */
function saveSearch(value: string) {
  const trimmed = value.trim();
  if (trimmed) addRecentGroupSearch(trimmed);
  return trimmed;
}

/**
 * The live search box in the search header. `onClear` adds an ✕ while there
 * is text; the native one stays hidden, as its reserved space cut the
 * placeholder off (CFDP-4686).
 */
function GroupSearchInput({
  value,
  onChange,
  onClear,
  autoFocus = false,
  placeholder,
  desktop = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  autoFocus?: boolean;
  placeholder: string;
  /**
   * Desktop's field ("Search – Desktop", Figma 3604-4926): a gray border
   * that turns blue on focus, and the search in semibold. Phones always show
   * the focused field ("Search – Mobile · focused").
   */
  desktop?: boolean;
}) {
  const copy = useGroupFinderCopy();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      className={cn(
        'flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white pl-4 pr-3.5 max-[390px]:h-11 max-[390px]:gap-2 max-[390px]:px-3',
        desktop
          ? 'border-[1.5px] border-[#D9E2E8] focus-within:border-ocean'
          : 'border-2 border-ocean',
      )}
    >
      <Icon name='searchAlt' size={20} className='shrink-0 text-text-primary' />
      <input
        ref={inputRef}
        type='search'
        autoFocus={autoFocus}
        enterKeyHint='search'
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={copy.header.searchGroups}
        // Under 360 px the placeholder alone shrinks; the input stays 16 px
        // so iOS doesn't zoom.
        className={cn(
          'min-w-0 flex-1 text-base text-text-primary placeholder:text-[#9AA3AB] focus:outline-none max-[360px]:placeholder:text-[13px] [&::-webkit-search-cancel-button]:hidden',
          desktop && 'font-semibold placeholder:font-normal',
        )}
      />
      {onClear && value && (
        <button
          type='button'
          onClick={() => {
            onClear();
            inputRef.current?.focus();
          }}
          aria-label={copy.searchField.clear}
          className='flex size-8 shrink-0 items-center justify-center text-text-secondary'
        >
          <Icon name='x' size={16} color='currentColor' />
        </button>
      )}
    </div>
  );
}

/**
 * Recent searches, popular searches and a hint, under the search box while it
 * is empty. Storage is read once this mounts, never during render (SSR).
 */
function GroupSearchSuggestions({
  popularSearches,
  onSearch,
}: {
  popularSearches: readonly string[];
  /** A tap on a recent search or topic; it is already saved. */
  onSearch: (query: string) => void;
}) {
  const copy = useGroupFinderCopy();
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(readRecentGroupSearches()), []);
  const search = (value: string) => onSearch(saveSearch(value));

  return (
    <>
      {recent.length > 0 && (
        <section aria-labelledby='group-search-recent' className='mt-6'>
          <h2
            id='group-search-recent'
            className='text-xs font-bold uppercase tracking-[0.08em] text-text-secondary'
          >
            {copy.searchScreen.recent}
          </h2>
          <ul className='mt-1'>
            {recent.map((item) => (
              <li
                key={item}
                className='flex items-center border-b border-[#E3E7EC]'
              >
                <button
                  type='button'
                  onClick={() => search(item)}
                  className='flex min-w-0 flex-1 items-center gap-3 py-3 text-left text-base text-text-primary'
                >
                  <Icon
                    name='time'
                    size={20}
                    className='shrink-0 text-text-secondary'
                  />
                  <span className='truncate'>{item}</span>
                </button>
                <button
                  type='button'
                  aria-label={copy.searchScreen.removeRecent(item)}
                  onClick={() => setRecent(removeRecentGroupSearch(item))}
                  className='flex size-10 shrink-0 items-center justify-center text-text-secondary'
                >
                  <Icon name='x' size={18} color='currentColor' />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby='group-search-popular' className='mt-6'>
        <h2
          id='group-search-popular'
          className='text-xs font-bold uppercase tracking-[0.08em] text-text-secondary'
        >
          {copy.searchScreen.popular}
        </h2>
        <ul className='mt-3 flex flex-wrap gap-2'>
          {popularSearches.map((topic) => (
            <li key={topic}>
              <button
                type='button'
                onClick={() => search(topic)}
                className='flex items-center gap-2 rounded-full border-[1.5px] border-[#D9E2E8] px-4 py-2.5 text-base font-semibold text-text-primary transition-colors hover:border-ocean'
              >
                <Icon name='searchAlt' size={14} color='currentColor' />
                {/* The index is English, so the search keeps the English topic. */}
                {copy.tagLabel(topic)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className='mt-6 flex items-center gap-3 rounded-2xl bg-[#E6F4FA] p-4 text-base leading-[1.4] text-text-primary'>
        <Icon name='searchAlt' size={18} className='shrink-0 text-ocean' />
        {copy.searchScreen.hint}
      </p>
    </>
  );
}

/**
 * Groups Finder 2.0 phone search screen (CFDP-4600, Figma 3604-3723): the
 * search header (CFDP-4686) with Back, the field and Filters, then recent
 * searches, popular searches and a hint. A search runs on Enter or a tap on
 * a recent search or topic, and is saved to recent searches.
 */
export function GroupSearchScreen({
  open,
  onOpenChange,
  query,
  onSearch,
  popularSearches,
  filterCount,
  onOpenFilters,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string | undefined;
  onSearch: (query: string) => void;
  /** Topic chips, most searched first (loader `popularSearches`). */
  popularSearches: readonly string[];
  filterCount: number;
  /** Closes the search screen and opens the filter panel. */
  onOpenFilters: () => void;
}) {
  const copy = useGroupFinderCopy();
  const [draft, setDraft] = useState(query ?? '');

  useEffect(() => {
    if (open) setDraft(query ?? '');
  }, [open, query]);

  const search = (value: string) => {
    onSearch(value);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className='fixed inset-0 z-[501] flex flex-col overflow-y-auto bg-white p-4 max-[390px]:px-3'
        >
          <Dialog.Title className='sr-only'>
            {copy.header.searchGroups}
          </Dialog.Title>
          <form
            role='search'
            onSubmit={(event) => {
              event.preventDefault();
              // Only typed searches count; a chip tap would keep its own chip on top.
              countPopularSearch(draft);
              search(saveSearch(draft));
            }}
          >
            <GroupSearchHeader
              back={
                <Dialog.Close
                  aria-label={copy.header.back}
                  className={SEARCH_HEADER_BACK_CLASS}
                >
                  <Icon name='arrowBack' size={22} color='currentColor' />
                </Dialog.Close>
              }
              filterCount={filterCount}
              onOpenFilters={onOpenFilters}
            >
              <GroupSearchInput
                value={draft}
                onChange={setDraft}
                autoFocus
                placeholder={copy.searchField.placeholder}
              />
            </GroupSearchHeader>
          </form>
          <GroupSearchSuggestions
            popularSearches={popularSearches}
            onSearch={search}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Groups Finder 2.0 desktop search screen (CFDP-4689): in place of the page
 * header, Back, a full-width search box and Filters, under the language
 * switch. Results below update as the visitor types. While the box is empty
 * it shows recent and popular searches instead of results. Back, or Escape,
 * ends the search and returns to the Finder.
 */
export function GroupSearchDesktopScreen({
  query,
  autoFocus,
  onQueryChange,
  onBack,
  popularSearches,
  filterCount,
  onOpenFilters,
}: {
  query: string | undefined;
  /** True when the visitor just opened it, not when the page loads with a search. */
  autoFocus: boolean;
  /** Runs the search; called a moment after typing stops, and on Enter. */
  onQueryChange: (query: string) => void;
  onBack: () => void;
  popularSearches: readonly string[];
  filterCount: number;
  onOpenFilters: () => void;
}) {
  const copy = useGroupFinderCopy();
  const [draft, setDraft] = useState(query ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The last search this screen ran. The URL catches up a moment later, by
  // which time the visitor may have typed more, so that echo leaves the text
  // alone.
  const sent = useRef(query ?? '');
  const cancelPending = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancelPending, []);

  // A search from elsewhere (the browser's Back) replaces the text, and
  // whatever was still being typed no longer runs.
  useEffect(() => {
    if ((query ?? '') === sent.current) return;
    cancelPending();
    sent.current = query ?? '';
    setDraft(query ?? '');
  }, [query]);

  const send = (value: string) => {
    sent.current = value.trim();
    onQueryChange(value.trim());
  };
  const change = (value: string) => {
    setDraft(value);
    cancelPending();
    timer.current = setTimeout(() => {
      timer.current = null;
      send(value);
    }, LIVE_SEARCH_DELAY_MS);
  };
  const runNow = (value: string) => {
    cancelPending();
    setDraft(value);
    send(value);
  };
  const back = () => {
    cancelPending();
    onBack();
  };

  return (
    <div className='bg-white pb-2 pt-4 content-padding'>
      <div className='mx-auto max-w-screen-content'>
        <h1 className='sr-only'>{copy.header.title}</h1>
        <form
          role='search'
          onSubmit={(event) => {
            event.preventDefault();
            countPopularSearch(draft);
            runNow(saveSearch(draft));
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') back();
          }}
        >
          <GroupSearchHeader
            back={
              <button
                type='button'
                aria-label={copy.header.back}
                onClick={back}
                className={SEARCH_HEADER_BACK_CLASS}
              >
                <Icon name='arrowBack' size={22} color='currentColor' />
              </button>
            }
            filterCount={filterCount}
            onOpenFilters={onOpenFilters}
          >
            <GroupSearchInput
              value={draft}
              onChange={change}
              onClear={() => runNow('')}
              autoFocus={autoFocus}
              placeholder={copy.searchField.placeholderHero}
              desktop
            />
          </GroupSearchHeader>
        </form>
        {!draft.trim() && (
          // Lined up with the search box, past the back arrow.
          <div className='pb-6 pl-11'>
            <GroupSearchSuggestions
              popularSearches={popularSearches}
              onSearch={runNow}
            />
          </div>
        )}
      </div>
    </div>
  );
}
