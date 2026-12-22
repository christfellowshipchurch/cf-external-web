import { useEffect, useState } from 'react';
import { useInstantSearch } from 'react-instantsearch';
import { Link, useLocation } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';
import { useGroupFinderCopy } from '../group-finder-copy';

export type GroupFinderResultsView = 'error' | 'empty' | 'skeleton' | 'results';

/**
 * Which results block to show. An error beats everything. Only a finished
 * zero-hit search is empty; a page past the end still has hits. Fast searches keep
 * the current cards (dimmed) to avoid a skeleton flash; skeletons take over
 * once InstantSearch marks the search stalled, or at once with no cards to keep.
 */
export function getGroupFinderResultsView({
  hasLoadError,
  isLoading,
  isStalled,
  nbHits,
  shownHitCount,
}: {
  hasLoadError: boolean;
  isLoading: boolean;
  isStalled: boolean;
  nbHits: number;
  shownHitCount: number;
}): GroupFinderResultsView {
  if (hasLoadError) return 'error';
  if (!isLoading && nbHits === 0) return 'empty';
  if (isStalled || (isLoading && shownHitCount === 0)) return 'skeleton';
  return 'results';
}

/** How long a search may run before the finder gives up and shows the error state. */
export const GROUP_FINDER_LOAD_TIMEOUT_MS = 10_000;

/**
 * True once a search has been loading for `timeoutMs` without finishing.
 * Bump `attempt` on retry to restart the clock while a request is still pending.
 */
export function useLoadTimedOut(
  isLoading: boolean,
  attempt: number,
  timeoutMs = GROUP_FINDER_LOAD_TIMEOUT_MS,
): boolean {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    setTimedOut(false);
    if (!isLoading) return;
    const timer = window.setTimeout(() => setTimedOut(true), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [isLoading, attempt, timeoutMs]);

  return timedOut;
}

/**
 * Stalled, failed and timed-out state of the finder's search, plus a retry that
 * reruns the same search (InstantSearch keeps the query and filters).
 */
export function useGroupFinderLoadState() {
  // catchError: a failed Algolia request sets status 'error' instead of throwing.
  const { status, refresh } = useInstantSearch({ catchError: true });
  const isLoading = status === 'loading' || status === 'stalled';
  const [attempt, setAttempt] = useState(0);
  const timedOut = useLoadTimedOut(isLoading, attempt);

  return {
    isStalled: status === 'stalled',
    hasLoadError: status === 'error' || timedOut,
    retry: () => {
      setAttempt((n) => n + 1);
      refresh();
    },
  };
}

function Bar({ className }: { className?: string }) {
  return <div className={cn('rounded-full bg-[#e3e7ea]', className)} />;
}

/**
 * Placeholder with the same six grid rows and sizes as `GroupHit`, so the real
 * cards drop in without moving anything.
 */
export function GroupHitSkeleton() {
  return (
    <div
      aria-hidden
      className='relative row-span-6 grid animate-pulse grid-rows-subgrid gap-y-3 rounded-[24px] bg-[#f3f5f6] p-5'
    >
      {/* Where & when */}
      <div className='flex flex-col gap-2 py-0.5'>
        <Bar className='h-4 w-3/5' />
        <Bar className='h-3.5 w-2/5' />
      </div>

      {/* Photo collage */}
      <div className='flex w-full items-center justify-center gap-2 py-3'>
        <div className='aspect-[134/138] w-[45%] max-w-[134px] rounded-[14px] bg-[#e3e7ea]' />
        <div className='aspect-[134/138] w-[45%] max-w-[134px] rounded-[14px] bg-[#e3e7ea]' />
      </div>

      {/* Title: two lines of the card title (27px, 24px on desktop) */}
      <div className='flex h-[57px] md:h-[50px] flex-col justify-around'>
        <Bar className='h-6 w-4/5 rounded-lg' />
        <Bar className='h-6 w-1/2 rounded-lg' />
      </div>

      {/* Summary: three lines of 15px text */}
      <div className='flex h-[65px] flex-col justify-around'>
        <Bar className='h-3.5 w-full' />
        <Bar className='h-3.5 w-full' />
        <Bar className='h-3.5 w-3/4' />
      </div>

      {/* Tags */}
      <div className='flex gap-2'>
        <Bar className='h-8 w-[22%]' />
        <Bar className='h-8 w-[26%]' />
        <Bar className='h-8 w-[22%]' />
      </div>

      {/* Campus pill + arrow */}
      <div className='flex items-end self-end pr-12'>
        <Bar className='h-[33px] w-2/5' />
      </div>
      <div className='absolute bottom-3 right-3 size-11 rounded-full bg-[#e3e7ea]' />
    </div>
  );
}

/** Stands in for the "N Results" line while results load. */
export function GroupFinderResultsCountSkeleton() {
  return (
    <div
      aria-hidden
      className='mb-4 h-5 w-[88px] animate-pulse rounded-full bg-[#e3e7ea] md:mb-12 md:h-6'
    />
  );
}

/**
 * Shown when the search request fails or runs past the timeout. The filter bar
 * above it stays as it was, so Try again reruns the same search.
 */
export function GroupFinderLoadError({ onRetry }: { onRetry: () => void }) {
  const { pathname, search } = useLocation();
  const copy = useGroupFinderCopy();
  return (
    <div
      role='alert'
      className='flex flex-col items-center gap-3 px-2 pt-10 text-center md:pt-16'
    >
      <span className='flex size-24 items-center justify-center rounded-full bg-[#e6f4fa] text-ocean'>
        <Icon name='wifiOff' size={44} color='currentColor' />
      </span>
      <h2 className='mt-3 text-2xl font-extrabold leading-[1.2] text-[#0b2e44] md:text-4xl md:leading-[1.15]'>
        {copy.loadError.title}
      </h2>
      <p className='max-w-[320px] text-base leading-[1.45] text-[#5e6670] md:max-w-none md:text-lg'>
        {copy.loadError.body}
      </p>
      <button
        type='button'
        onClick={onRetry}
        className='mt-2 inline-flex h-[52px] items-center justify-center gap-2.5 rounded-[10px] bg-ocean px-[26px] text-base font-bold leading-[1.3] text-white transition-colors hover:bg-navy'
      >
        <Icon name='refresh' size={20} color='white' />
        {copy.loadError.retry}
      </button>
      <Link
        to={talkToTeamHref(pathname + search)}
        className='mt-2 text-[15px] font-bold leading-[1.3] text-ocean hover:underline'
      >
        {copy.loadError.talkToTeam}
      </Link>
    </div>
  );
}
