import {
  formatSessionShortDate,
  formatSessionTime,
} from '~/lib/journey-sessions';

import {
  type ClassFacts,
  type ClassMeeting,
  getDaysUntil,
  isOnlineSession,
} from './class-facts';
import { classCampusLabel } from './class-filter-chips';
import type { ClassCard } from './matching-classes';

/** A meeting this many days away or fewer reads "This week". */
const THIS_WEEK_DAYS = 5;

/** "Jupiter or Stuart" */
export const eitherOf = new Intl.ListFormat('en-US', { type: 'disjunction' });

const placeLabel = ({ session }: ClassMeeting) =>
  isOnlineSession(session) ? 'Online' : classCampusLabel(session.campus);

/** "1-day workshop", "2-session workshop". Null for a class. */
export function getWorkshopLabel({
  isWorkshop,
  sessionCount,
}: ClassFacts): string | null {
  if (!isWorkshop) return null;
  if (!sessionCount) return 'workshop';
  return sessionCount === 1
    ? '1-day workshop'
    : `${sessionCount}-session workshop`;
}

/** "Jan 6" */
const monthDay = (date: string) => formatSessionShortDate(date).split(', ')[1];

/** "Jan 7 – Jun 17", for a session whose next date we can't tell. */
export const getDateRange = (startDate: string, endDate: string) =>
  `${monthDay(startDate)} – ${monthDay(endDate)}`;

/** When the class can be taken next, or its dates if we can't tell. */
export function getDateLine(
  { next, availability }: ClassCard,
  now: Date,
): { text: string; isThisWeek: boolean } {
  if (!next) {
    return {
      text:
        availability === 'on-demand' ? 'Start anytime' : 'No current sessions',
      isThisWeek: false,
    };
  }
  if (!next.date) {
    return {
      text: getDateRange(next.startDate, next.endDate),
      isThisWeek: false,
    };
  }
  const shortDate = formatSessionShortDate(next.date);
  const time = next.time && formatSessionTime(`${next.date}T${next.time}`);
  if (getDaysUntil(next.date, now) <= THIS_WEEK_DAYS) {
    const weekday = shortDate.slice(0, 3);
    return {
      text: `This week · ${time ? `${weekday} ${time}` : weekday}`,
      isThisWeek: true,
    };
  }
  return {
    text: time ? `${shortDate} · ${time}` : shortDate,
    isThisWeek: false,
  };
}

/** Where it can be taken next. Null when nothing is scheduled. */
export function getPlaceLine(
  { next, availability, moreCampuses, isAtCampus, isMatch }: ClassCard,
  {
    campuses = [],
    miles,
  }: {
    /** The picked campus. Old links can have more than one. */
    campuses?: string[];
    /** Miles to the class's campus, once the visitor shares a location. */
    miles?: number | null;
  } = {},
): string | null {
  if (!next) return availability === 'on-demand' ? 'On demand' : null;

  const place = placeLabel(next);
  if (isAtCampus) return miles == null ? place : `${place} · ${miles} mi`;
  // Online next to a campus is a match, so it isn't "Not at" anywhere.
  if (campuses.length > 0 && !isMatch) {
    return `Not at ${eitherOf.format(campuses.map(classCampusLabel))} · ${place}`;
  }
  return moreCampuses > 0 ? `${place} + ${moreCampuses} more` : place;
}
