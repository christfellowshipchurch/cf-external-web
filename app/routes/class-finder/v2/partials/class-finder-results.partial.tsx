import { useMemo } from 'react';
import { useHits, useInstantSearch } from 'react-instantsearch';
import { Link, useLoaderData, useLocation } from 'react-router';

import { cn } from '~/lib/utils';
import {
  getGroupFinderResultsView,
  GroupFinderLoadError,
  GroupFinderResultsCountSkeleton,
  GroupHitSkeleton,
  useGroupFinderLoadState,
} from '~/routes/group-finder/v2/components/group-finder-loading-states.component';
import {
  GROUP_FINDER_COPY,
  GroupFinderCopyContext,
  type GroupFinderCopy,
} from '~/routes/group-finder/v2/group-finder-copy';

import { ABOUT_CLASSES_PATH } from '../../constants';
import { ClassHitComponent } from '../../finder/components/class-hit-component.component';
import {
  groupClassTypeHits,
  syntheticHitsFromGrouped,
} from '../../finder/components/group-class-type-hits';
import { pickInterestOnlyClassHits } from '../../finder/components/interest-only-class-cards';
import {
  JOURNEY_CARD_URL,
  journeyCard,
  shouldShowJourneyCard,
} from '../../finder/components/journey-pinned-card';
import type { LoaderReturnType } from '../../finder/loader';
import type { ClassHitType } from '../../types';
import type { ClassFilterChip, ClassRefinements } from '../class-filter-chips';
import {
  ClassFinderHelpBox,
  ClassFinderNoResults,
} from '../components/class-finder-help.component';

const GRID_CLASS =
  'grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[900px]:grid-cols-3 min-[900px]:gap-6';

const SKELETON_COUNT = 6;

/** The Groups Finder 2.0 error screen, talking about classes. */
const CLASS_ERROR_COPY: GroupFinderCopy = {
  ...GROUP_FINDER_COPY.en,
  loadError: {
    ...GROUP_FINDER_COPY.en.loadError,
    title: 'We couldn’t load classes',
    talkToTeam: 'Or talk to our team',
  },
};

/**
 * Count row, class cards and help box (CFDP-4696), with the Groups Finder 2.0
 * loading and error screens. Every class shows on one page.
 */
export function ClassFinderResults({
  chips,
  onClearFilters,
  onRestoreSearch,
}: {
  chips: ClassFilterChip[];
  onClearFilters: () => void;
  /** Puts back the search that failed, so Try again repeats that one. */
  onRestoreSearch: () => void;
}) {
  const { rockCoverImagesByPath, interestOnlyHits } =
    useLoaderData<LoaderReturnType>();
  const { pathname, search } = useLocation();
  const { items } = useHits<ClassHitType>();
  const { status, results, indexUiState } = useInstantSearch();
  const { isStalled, hasLoadError, retry } = useGroupFinderLoadState();

  const query = indexUiState.query;
  const refinementList = indexUiState.refinementList as
    | ClassRefinements
    | undefined;

  const classes = useMemo(() => {
    const indexed = syntheticHitsFromGrouped(
      groupClassTypeHits(items, rockCoverImagesByPath),
    );
    return [
      ...pickInterestOnlyClassHits(indexed, interestOnlyHits, {
        query,
        refinementList,
      }),
      ...indexed,
    ];
  }, [items, rockCoverImagesByPath, interestOnlyHits, query, refinementList]);

  const isLoading =
    status === 'loading' ||
    status === 'stalled' ||
    // No results yet, as when the server's search failed. Not the same as none.
    Boolean(results?.__isArtificial);
  // The Journey is an event, not a class, so the count leaves it out.
  const showJourney = !query?.trim() && shouldShowJourneyCard(refinementList);
  const view = getGroupFinderResultsView({
    hasLoadError,
    isLoading,
    isStalled,
    // On its own, The Journey still beats the no-results message.
    nbHits: classes.length + (showJourney ? 1 : 0),
    shownHitCount: classes.length,
  });

  const campuses = chips
    .filter(({ attribute }) => attribute === 'campus')
    .map(({ label }) => label);
  const count = `${classes.length} ${classes.length === 1 ? 'result' : 'results'}`;

  return (
    <>
      <div className='bg-white px-4 pb-2.5 pt-3.5 min-[900px]:px-12 min-[900px]:py-5'>
        <div className='mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[15px] leading-[1.2]'>
          {view === 'skeleton' ? (
            <div className='[&>div]:mb-0!'>
              <GroupFinderResultsCountSkeleton />
            </div>
          ) : (
            <p aria-live='polite' className='font-semibold text-[#5e6670]'>
              {view !== 'error' &&
                (campuses.length > 0
                  ? `${count} at ${campuses.join(' or ')}`
                  : count)}
            </p>
          )}
          <Link
            to={ABOUT_CLASSES_PATH}
            className='font-bold text-ocean hover:underline'
          >
            What are classes and workshops?
          </Link>
        </div>
      </div>

      <div className='flex-1 bg-[#f3f6f9] px-4 pb-8 pt-4 min-[900px]:px-12 min-[900px]:pb-[88px] min-[900px]:pt-7'>
        <div className='mx-auto flex max-w-[1240px] flex-col gap-3 min-[900px]:gap-6'>
          {view === 'error' ? (
            <GroupFinderCopyContext.Provider value={CLASS_ERROR_COPY}>
              <GroupFinderLoadError
                onRetry={() => {
                  onRestoreSearch();
                  retry();
                }}
              />
            </GroupFinderCopyContext.Provider>
          ) : view === 'empty' ? (
            <ClassFinderNoResults onClearFilters={onClearFilters} />
          ) : view === 'skeleton' ? (
            <div
              role='status'
              aria-label='Loading classes'
              className={cn(GRID_CLASS, '[&>div]:bg-white')}
            >
              {Array.from({ length: SKELETON_COUNT }, (_, i) => (
                <GroupHitSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div
              className={cn(
                GRID_CLASS,
                // Today's card caps its own width. CFDP-4697 replaces it.
                '[&>a>div]:max-w-none',
                isLoading && 'pointer-events-none opacity-60',
              )}
            >
              {showJourney && (
                <ClassHitComponent hit={journeyCard} to={JOURNEY_CARD_URL} />
              )}
              {classes.map((hit) => (
                <ClassHitComponent
                  key={hit.pathName}
                  hit={hit}
                  fromClassFinderUrl={pathname + search}
                />
              ))}
            </div>
          )}
          {view !== 'error' && <ClassFinderHelpBox />}
        </div>
      </div>
    </>
  );
}
