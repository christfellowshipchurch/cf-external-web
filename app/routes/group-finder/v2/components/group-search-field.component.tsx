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
  variant = 'row',
  autoFocus = false,
}: {
  query: string | undefined;
  onOpen: () => void;
  /** Shown as an ✕ while a search is on. */
  onClear?: () => void;
  /**
   * `hero`: the larger field in the desktop page header. `row`: the field in
   * the search header (`GroupSearchHeader`) while a search is on.
   */
  variant?: 'hero' | 'row';
  /** Takes focus when it appears, as when the desktop search screen closes. */
  autoFocus?: boolean;
}) {
  const copy = useGroupFinderCopy();
  const current = query?.trim();
  const openButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div
      className={cn(
        'flex items-center rounded-full border-[1.5px] border-[#D9E2E8] bg-white focus-within:border-ocean',
        variant === 'hero' && 'h-14 w-[360px] shrink-0 px-[18px] lg:w-[480px]',
        variant === 'row' &&
          'h-[52px] min-w-0 flex-1 pl-4 pr-3.5 max-[390px]:h-11 max-[390px]:px-3',
      )}
    >
      <button
        ref={openButtonRef}
        type='button'
        onClick={onOpen}
        autoFocus={autoFocus}
        // The desktop field opens the search screen in the page (CFDP-4689).
        aria-haspopup={variant === 'row' ? 'dialog' : undefined}
        aria-label={
          current ? copy.searchField.current(current) : copy.header.searchGroups
        }
        className='flex h-full min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none'
      >
        <Icon
          name='searchAlt'
          size={variant === 'hero' ? 22 : 20}
          className='shrink-0 text-text-primary'
        />
        <span
          className={cn(
            'truncate text-base',
            current ? 'font-semibold text-text-primary' : 'text-[#9AA3AB]',
          )}
        >
          {current ||
            (variant === 'hero'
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
