import { useRef } from 'react';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { useGroupFinderCopy } from '../group-finder-copy';

/**
 * Groups Finder 2.0 search field: looks like a search box and opens the
 * search screen (CFDP-4600). Shows the current search with a clear button,
 * as in the "Leader match" Figma (3604-4038).
 */
export function GroupSearchField({
  query,
  onOpen,
  onClear,
  variant = 'bar',
}: {
  query: string | undefined;
  onOpen: () => void;
  /** Shown as an ✕ while a search is on. */
  onClear?: () => void;
  /**
   * `hero`: the larger field in the desktop page header. `row`: the
   * full-width field that replaces the desktop title while a search is on.
   */
  variant?: 'bar' | 'hero' | 'row';
}) {
  const copy = useGroupFinderCopy();
  const current = query?.trim();
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const isHero = variant !== 'bar';

  return (
    <div
      className={cn(
        'flex items-center rounded-full border-[1.5px] border-[#D9E2E8] bg-white focus-within:border-ocean',
        variant === 'hero' && 'h-14 w-[360px] shrink-0 px-[18px] lg:w-[480px]',
        variant === 'row' && 'h-[52px] min-w-0 flex-1 px-[18px]',
        variant === 'bar' && 'h-12 w-full shrink-0 px-4',
      )}
    >
      <button
        ref={openButtonRef}
        type='button'
        onClick={onOpen}
        aria-haspopup='dialog'
        aria-label={
          current ? copy.searchField.current(current) : copy.header.searchGroups
        }
        className='flex h-full min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none'
      >
        <Icon
          name='searchAlt'
          size={isHero ? 22 : 18}
          className='shrink-0 text-text-primary'
        />
        <span
          className={cn(
            'truncate text-base',
            current ? 'text-text-primary' : 'text-[#9AA3AB]',
          )}
        >
          {current ||
            (isHero
              ? copy.searchField.placeholderHero
              : copy.searchField.placeholder)}
        </span>
      </button>
      {current && onClear && (
        <button
          type='button'
          onClick={() => {
            onClear();
            // The ✕ unmounts once the search is cleared; keep focus in the field.
            openButtonRef.current?.focus();
          }}
          aria-label={copy.searchField.clear}
          className='flex size-8 shrink-0 items-center justify-center text-text-secondary'
        >
          <Icon name='x' size={18} color='currentColor' />
        </button>
      )}
    </div>
  );
}
