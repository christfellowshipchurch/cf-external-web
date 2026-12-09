import { useEffect, useState } from 'react';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

/**
 * Search box lives outside `<InstantSearch>` so typing does not block first paint.
 * Commits to the URL (debounced); the route loader refetches and the grid updates from loader data.
 */

export function GroupFinderQueryInput({
  query,
  onQueryCommit,
  variant = 'bar',
}: {
  query: string | undefined;
  onQueryCommit: (nextQuery: string) => void;
  /** `hero`: the larger rounded field in the Groups Finder 2.0 desktop header. */
  variant?: 'bar' | 'hero';
}) {
  const [localQuery, setLocalQuery] = useState(query ?? '');

  useEffect(() => {
    setLocalQuery(query ?? '');
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = localQuery.trim();
      const committed = (query ?? '').trim();
      if (trimmed !== committed) {
        onQueryCommit(localQuery);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [localQuery, onQueryCommit, query]);

  const isHero = variant === 'hero';

  return (
    <div
      className={cn(
        'flex shrink-0 items-center focus-within:border-ocean',
        isHero
          ? 'h-14 w-[360px] gap-2.5 rounded-full border-[1.5px] border-[#E3E7EC] bg-white px-[18px] lg:w-[480px]'
          : 'w-full md:w-[240px] lg:w-[250px] xl:w-[266px] rounded-lg border border-[#DEE0E3] py-2',
      )}
    >
      <Icon
        name='searchAlt'
        className={cn('text-neutral-default', !isHero && 'ml-3')}
        size={isHero ? 22 : 16}
      />
      <input
        type='search'
        value={localQuery}
        onChange={(event) => setLocalQuery(event.target.value)}
        placeholder='Search by group name'
        aria-label='Search groups'
        className={cn(
          'w-full flex-grow text-base text-neutral-default placeholder:text-neutral-default focus:outline-none',
          isHero ? 'py-1' : 'px-2 py-1 md:text-sm',
        )}
      />
    </div>
  );
}
