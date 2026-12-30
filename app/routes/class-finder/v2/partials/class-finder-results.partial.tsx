import { useInstantSearch } from 'react-instantsearch';
import { Link, useLocation } from 'react-router';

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

import {
  type LatLng,
  roundMiles,
} from '~/routes/group-finder/v2/components/campus-control.component';

import { ABOUT_CLASSES_PATH } from '../../constants';
import { type ClassCampus, withMiles } from '../class-campuses';
import { eitherOf } from '../class-card-lines';
import { getClassFilterChips } from '../class-filter-chips';
import type { ClassFilters } from '../class-finder-v2-url-state';
import { ClassCard } from '../components/class-card.component';
import {
  ClassFinderHelpBox,
  ClassFinderNoResults,
} from '../components/class-finder-help.component';
import {
  JourneyCard,
  type NextJourney,
  shouldPinJourney,
} from '../components/journey-card.component';
import type { ClassCard as ClassCardData } from '../matching-classes';

const GRID_CLASS =
  'grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[900px]:grid-cols-3 min-[900px]:gap-6';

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

/** "4 results", "2 workshops", "3 results at Jupiter or online". */
function getCountLabel(count: number, filters: ClassFilters): string {
  const onlyWorkshops =
    filters.time?.length === 1 && filters.time[0] === 'workshop';
  const noun = onlyWorkshops ? 'workshop' : 'result';
  const label = `${count} ${noun}${count === 1 ? '' : 's'}`;

  const { campus = [], format = [] } = filters;
  if (campus.length === 0) return label;
  // Online and on demand classes are in the count too, so name them.
  const places = [
    ...getClassFilterChips({ campus }).map((chip) => chip.label),
    ...getClassFilterChips({
      format: format.filter((value) => value !== 'In Person'),
    }).map((chip) => chip.label.toLowerCase()),
  ];
  return `${label} at ${eitherOf.format(places)}`;
}

/**
 * Count row, class cards and help box (CFDP-4696), with the Groups Finder 2.0
 * loading and error screens. Every class shows on one page.
 */
export function ClassFinderResults({
  classes,
  filters,
  nextJourneys,
  isJourneyCardOn,
  campuses,
  location,
  now,
  onClearFilters,
  onRestoreSearch,
}: {
  /** One card each, in order. Only those with `isMatch` are counted. */
  classes: ClassCardData[];
  filters: ClassFilters;
  nextJourneys: NextJourney[];
  /** Off hides The Journey whatever the search or filters. */
  isJourneyCardOn: boolean;
  campuses: ClassCampus[];
  /** Where the visitor is, once they share it. */
  location: LatLng | null;
  now: Date;
  onClearFilters: () => void;
  /** Puts back the search that failed, so Try again repeats that one. */
  onRestoreSearch: () => void;
}) {
  const { pathname, search } = useLocation();
  const { status, results, indexUiState } = useInstantSearch();
  const { isStalled, hasLoadError, retry } = useGroupFinderLoadState();

  const isLoading =
    status === 'loading' ||
    status === 'stalled' ||
    // No results yet, as when the server's search failed. Not the same as none.
    Boolean(results?.__isArtificial);
  // The Journey is an event, not a class, so the count leaves it out.
  const showJourney =
    isJourneyCardOn && shouldPinJourney(indexUiState.query, filters, classes);
  const matchCount = classes.filter(({ isMatch }) => isMatch).length;
  // The Journey is all a topic or search found, so "0 results" would read as a
  // mistake. A campus, format or language with no match still says so.
  const isJourneyTheResult =
    showJourney &&
    classes.length === 0 &&
    ![filters.campus, filters.format, filters.language].some(
      (picked) => picked?.length,
    );
  const milesByCampus = new Map(
    withMiles(campuses, location).map(({ name, miles }) => [name, miles]),
  );
  const milesTo = (campus: string | undefined) => {
    const miles = milesByCampus.get(campus?.trim() ?? '');
    return miles == null ? null : roundMiles(miles);
  };
  const view = getGroupFinderResultsView({
    hasLoadError,
    isLoading,
    isStalled,
    // On its own, The Journey still beats the no-results message.
    nbHits: classes.length + (showJourney ? 1 : 0),
    shownHitCount: classes.length,
  });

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
                !isJourneyTheResult &&
                getCountLabel(matchCount, filters)}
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
            <>
              {showJourney && (
                <JourneyCard
                  nextJourneys={nextJourneys}
                  campuses={filters.campus}
                />
              )}
              {/* Nothing matches: say so, then list classes elsewhere, if any. */}
              {!isLoading && matchCount === 0 && !isJourneyTheResult && (
                <ClassFinderNoResults onClearFilters={onClearFilters} />
              )}
              {classes.length > 0 && (
                <div
                  className={cn(
                    GRID_CLASS,
                    isLoading && 'pointer-events-none opacity-60',
                  )}
                >
                  {classes.map((card) => (
                    <ClassCard
                      key={card.hit.pathName}
                      card={card}
                      campuses={filters.campus}
                      miles={milesTo(card.next?.session.campus)}
                      location={location}
                      now={now}
                      fromClassFinderUrl={pathname + search}
                    />
                  ))}
                </div>
              )}
            </>
          )}
          {view !== 'error' && <ClassFinderHelpBox />}
        </div>
      </div>
    </>
  );
}
