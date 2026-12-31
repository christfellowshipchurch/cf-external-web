import {
  formatSessionDateHeading,
  formatSessionTime,
} from '~/lib/journey-sessions';
import { toPublicRockUrl } from '~/lib/rock-config';
import type { LatLng } from '~/routes/group-finder/v2/components/campus-control.component';
import { isOnlineCampus } from '~/routes/group-finder/v2/group-campuses';

import type { ClassHitType } from '../../types';
import { getDateRange } from '../../v2/class-card-lines';
import {
  type SessionRun,
  countMeetings,
  getClassFacts,
  getOpenSessions,
  isOnlineSession,
} from '../../v2/class-facts';
import { classCampusLabel } from '../../v2/class-filter-chips';

/** A session as the class page lists it (CFDP-4701). */
export type ClassSession = {
  id: string;
  /** "Tuesday at 6:30 PM ET" */
  when: string;
  /** "January 5 - December 28", or "January 24 & 31 · 2 Sundays" for a workshop. */
  dates: string;
  /**
   * Eastern start of its next meeting: `2027-01-05T18:30`, or just the date
   * when the index has no time. Null when it's running but we can't tell.
   */
  next: string | null;
  /** "Jan 7 – Jun 17", shown when `next` is null. */
  range: string;
  /** Raw campus name, which the sign-up form needs. */
  campus: string;
  isOnline: boolean;
  /** Where its campus is. Null online, or when the index doesn't say. */
  geo: LatLng | null;
  /** "English", "Español" */
  language: string;
  groupId: number;
  /** Sign up on this Rock page instead of our form. */
  registrationUrl: string;
};

export type SessionFormat = 'all' | 'in-person' | 'online';

export type SessionFilters = {
  /** Null for all campuses. */
  campus: string | null;
  format: SessionFormat;
  /** Null for any language. */
  language: string | null;
};

export const NO_SESSION_FILTERS: SessionFilters = {
  campus: null,
  format: 'all',
  language: null,
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** A Sunday: January 4, 1970. */
const SUNDAY = 3 * DAY_MS;

const normalize = (value: string) => value.trim().toLowerCase();

const languageLabel = (language: string | undefined) => {
  const label = language?.trim() ?? '';
  return normalize(label) === 'spanish' ? 'Español' : label;
};

const toIsoDate = (day: number) => new Date(day).toISOString().slice(0, 10);

/** The weekday and date of a UTC-midnight day: ["Sunday", "January 24"]. */
const dayParts = (day: number) =>
  formatSessionDateHeading(toIsoDate(day)).split(', ');

function getWhen({ schedule }: ClassHitType, run: SessionRun): string {
  // "Every other Wednesday at 7:00 PM" says more than the weekday does.
  const text = schedule?.trim();
  if (run.repeats === 'other' && text && !/^once\b/i.test(text)) {
    return /\d\s*[ap]m$/i.test(text) ? `${text} ET` : text;
  }
  // Not the index's text here: a one-time session, or one whose dates were
  // picked by hand in Rock, reads "Once Sunday at …".
  const [weekday] = dayParts(SUNDAY + run.weekday * DAY_MS);
  return run.time
    ? `${weekday} at ${formatSessionTime(`1970-01-04T${run.time}`)} ET`
    : weekday;
}

function getDates(
  { sessionCount }: ClassHitType,
  run: SessionRun,
  isWorkshop: boolean,
): string {
  const [weekday, start] = dayParts(run.start);
  const [, end] = dayParts(run.end);
  if (run.start === run.end) return start;

  const meetings = countMeetings(run) ?? sessionCount;
  const isOnWeekday = [run.start, run.end].every(
    (day) => new Date(day).getUTCDay() === run.weekday,
  );
  if (isWorkshop && meetings === 2 && isOnWeekday) {
    const [startMonth] = start.split(' ');
    const [endMonth, endDate] = end.split(' ');
    const second = startMonth === endMonth ? endDate : end;
    return `${start} & ${second} · 2 ${weekday}s`;
  }
  return `${start} - ${end}`;
}

/** Every session that isn't over, in date order, ready to show. */
export function getClassSessions(
  hits: ClassHitType[],
  isWorkshop: boolean,
  now: Date = new Date(),
): ClassSession[] {
  // The finder's cards use these too, so both show the same next date.
  const nextById = new Map(
    getClassFacts(hits, now).flatMap(({ meetings }) =>
      meetings.map(({ session, date, time }) => [
        session.objectID,
        date && time ? `${date}T${time}` : date,
      ]),
    ),
  );
  return getOpenSessions(hits, now).map(({ session, run }) => {
    const isOnline = isOnlineSession(session);
    const { lat, lng } = session._geoloc ?? {};
    return {
      id: session.objectID,
      when: getWhen(session, run),
      dates: getDates(session, run, isWorkshop),
      next: nextById.get(session.objectID) ?? null,
      range: getDateRange(toIsoDate(run.start), toIsoDate(run.end)),
      campus: session.campus?.trim() ?? '',
      isOnline,
      geo: !isOnline && lat && lng ? { lat, lng } : null,
      language: languageLabel(session.language),
      groupId: session.groupId,
      registrationUrl: toPublicRockUrl(session.registrationURL?.trim() ?? ''),
    };
  });
}

/** "6:30 PM", or '' when we don't know the next date or its time. */
export const getNextTime = ({ next }: ClassSession): string =>
  next?.includes('T') ? formatSessionTime(next) : '';

/** "Online", "Royal Palm Beach" */
export const getSessionPlace = ({ isOnline, campus }: ClassSession): string =>
  isOnline ? 'Online' : classCampusLabel(campus);

/** The campuses to offer: those with an in-person session, by name. */
export const getSessionCampuses = (sessions: ClassSession[]): string[] =>
  [
    ...new Set(
      sessions.flatMap(({ campus, isOnline }) =>
        isOnline || !campus ? [] : [campus],
      ),
    ),
  ].sort((a, b) => classCampusLabel(a).localeCompare(classCampusLabel(b)));

export const getSessionLanguages = (sessions: ClassSession[]): string[] =>
  [...new Set(sessions.map(({ language }) => language).filter(Boolean))].sort();

/** Online sessions fit any campus, unless "In person" is on. */
export const filterSessions = (
  sessions: ClassSession[],
  { campus, format, language }: SessionFilters,
): ClassSession[] =>
  sessions.filter(
    (session) =>
      (format === 'all' || (format === 'online') === session.isOnline) &&
      (!campus || session.isOnline || session.campus === campus) &&
      (!language || session.language === language),
  );

/** The format filter's values in links to today's page. */
const LINK_FORMATS = new Map<string, SessionFormat>([
  ['in person', 'in-person'],
  ['in-person', 'in-person'],
  ['virtual', 'online'],
]);

/** The one option a link asks for. Several, or one we don't have, is no pick. */
function pickOne(options: string[], asked: string[] = []): string | null {
  const wanted = asked.map(normalize);
  const found = options.filter((option) => wanted.includes(normalize(option)));
  return found.length === 1 ? found[0] : null;
}

/**
 * Where the list starts: on the filters of a link to today's page, else on the
 * visitor's campus, else on everything. Never on filters that hide every session.
 */
export function getStartingFilters(
  sessions: ClassSession[],
  linkFilters: Record<string, string[]> = {},
  savedCampus?: string,
): SessionFilters {
  const campuses = getSessionCampuses(sessions);
  const { campus = [], format = [], language = [] } = linkFilters;
  const formats = new Set(
    format.flatMap((value) => LINK_FORMATS.get(normalize(value)) ?? []),
  );
  // Today's campus filter lists Online as a campus.
  if (campus.length > 0 && campus.every(isOnlineCampus)) formats.add('online');
  const fromLink: SessionFilters = {
    campus: pickOne(campuses, campus),
    format: formats.size === 1 ? [...formats][0] : 'all',
    language: pickOne(
      getSessionLanguages(sessions),
      language.map(languageLabel),
    ),
  };
  // What the link asked for, even if we can't use it: the saved campus could
  // hide the sessions it was about.
  if (campus.length + format.length + language.length > 0) {
    return filterSessions(sessions, fromLink).length > 0
      ? fromLink
      : NO_SESSION_FILTERS;
  }
  return {
    ...NO_SESSION_FILTERS,
    campus: pickOne(campuses, savedCampus ? [savedCampus] : []),
  };
}
