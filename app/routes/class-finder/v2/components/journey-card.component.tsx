import { Link } from 'react-router';

import { formatSessionShortDate } from '~/lib/journey-sessions';
import { withRockGetImageSizing } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';

import {
  JOURNEY_CARD_TOPIC,
  JOURNEY_CARD_URL,
  journeyCard,
} from '../../finder/components/journey-pinned-card';
import { classCampusLabel } from '../class-filter-chips';
import type { ClassFilters } from '../class-finder-v2-url-state';
import type { ClassCard } from '../matching-classes';

/** The next Journey at one campus. `startsAt` is Eastern, `YYYY-MM-DDTHH:mm`. */
export type NextJourney = { campus: string; startsAt: string };

const JOURNEY_WORDS = `${journeyCard.title} ${JOURNEY_CARD_TOPIC}`
  .toLowerCase()
  .split(' ');

/**
 * Shown unless the search or topic rules out Spiritual Growth. A search keeps it
 * by finding The Journey itself or a Spiritual Growth class. It's neither a
 * workshop nor a class, so a time commitment filter hides it too.
 */
export function shouldPinJourney(
  query: string | undefined,
  { topic, time }: ClassFilters,
  classes: ClassCard[],
): boolean {
  if (time?.length) return false;
  if (topic?.length && !topic.includes(JOURNEY_CARD_TOPIC)) return false;
  const words = (query ?? '').trim().toLowerCase().split(/\s+/);
  return (
    words.every((word) => JOURNEY_WORDS.some((w) => w.startsWith(word))) ||
    classes.some(({ hit }) => hit.topic === JOURNEY_CARD_TOPIC)
  );
}

/** "Start here": The Journey, pinned above the classes (CFDP-4697). */
export function JourneyCard({
  nextJourneys,
  campuses = [],
}: {
  /** Soonest first. Empty when none is scheduled or Rock couldn't be read. */
  nextJourneys: NextJourney[];
  /** The picked campus, if any. */
  campuses?: string[];
}) {
  const next =
    nextJourneys.find(({ campus }) => campuses.includes(campus)) ??
    nextJourneys[0];

  return (
    <Link
      to={JOURNEY_CARD_URL}
      className='flex items-center gap-3.5 rounded-3xl bg-navy p-3 text-white transition-transform duration-300 hover:-translate-y-0.5 min-[900px]:p-4 min-[900px]:pr-7'
    >
      <img
        src={withRockGetImageSizing(journeyCard.coverImage.sources[0].uri, {
          maxwidth: 400,
          maxheight: 400,
          quality: 80,
          format: 'jpg',
        })}
        alt=''
        className='size-[72px] shrink-0 rounded-2xl object-cover min-[900px]:h-[120px] min-[900px]:w-[200px]'
      />
      <div className='min-w-0 flex-1'>
        <p className='text-xs font-extrabold uppercase leading-[1.2] tracking-[1px] text-[#9fd3e8]'>
          Start here
        </p>
        <h2 className='text-lg font-extrabold leading-[1.2] min-[900px]:text-[26px]'>
          {journeyCard.title}
        </h2>
        {next && (
          <p className='text-sm leading-[1.2] text-[#d6e7ef]'>
            Next: {formatSessionShortDate(next.startsAt)} ·{' '}
            {classCampusLabel(next.campus)}
          </p>
        )}
      </div>
      <Icon
        name='chevronRight'
        size={20}
        color='currentColor'
        className='shrink-0'
      />
    </Link>
  );
}
