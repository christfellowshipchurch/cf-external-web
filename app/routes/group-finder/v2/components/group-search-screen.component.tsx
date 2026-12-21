import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';

import { Icon } from '~/primitives/icon/icon';
import { useGroupFinderCopy } from '../group-finder-copy';
import { countPopularSearch } from '../popular-searches';
import {
  addRecentGroupSearch,
  readRecentGroupSearches,
  removeRecentGroupSearch,
} from '../recent-searches';

/**
 * Groups Finder 2.0 search screen (CFDP-4600, Figma 3604-3723): the search
 * field with Cancel, recent searches, popular searches and a hint. Full screen
 * on phones, a centered panel on larger screens. A search runs on Enter or a
 * tap on a recent search or topic, and is saved to recent searches.
 */
export function GroupSearchScreen({
  open,
  onOpenChange,
  query,
  onSearch,
  popularSearches,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string | undefined;
  onSearch: (query: string) => void;
  /** Topic chips, most searched first (loader `popularSearches`). */
  popularSearches: readonly string[];
}) {
  const copy = useGroupFinderCopy();
  const [draft, setDraft] = useState(query ?? '');
  const [recent, setRecent] = useState<string[]>([]);

  // Storage is read when the screen opens, never during render (SSR).
  useEffect(() => {
    if (!open) return;
    setDraft(query ?? '');
    setRecent(readRecentGroupSearches());
  }, [open, query]);

  const search = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) addRecentGroupSearch(trimmed);
    onSearch(trimmed);
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-[500] bg-navy/50 max-md:hidden' />
        <Dialog.Content
          aria-describedby={undefined}
          className='fixed inset-0 z-[501] flex flex-col overflow-y-auto bg-white px-4 py-4 md:inset-x-auto md:left-1/2 md:top-24 md:bottom-auto md:max-h-[calc(100svh-8rem)] md:w-[36rem] md:-translate-x-1/2 md:rounded-3xl md:p-6 md:shadow-xl'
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
              search(draft);
            }}
            className='flex items-center gap-3'
          >
            <div className='flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full border-2 border-ocean bg-white px-4'>
              <Icon
                name='searchAlt'
                size={20}
                className='shrink-0 text-text-primary'
              />
              <input
                type='search'
                autoFocus
                enterKeyHint='search'
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={copy.searchField.placeholder}
                aria-label={copy.header.searchGroups}
                className='min-w-0 flex-1 text-base text-text-primary placeholder:text-[#9AA3AB] focus:outline-none'
              />
            </div>
            <Dialog.Close className='shrink-0 text-base font-bold text-ocean'>
              {copy.searchScreen.cancel}
            </Dialog.Close>
          </form>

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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
