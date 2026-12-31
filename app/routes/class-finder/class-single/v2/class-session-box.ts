import {
  formatSessionShortDate,
  formatSessionTime,
} from '~/lib/journey-sessions';
import {
  type LatLng,
  milesBetween,
} from '~/routes/group-finder/v2/components/campus-control.component';

import type { ClassCampus } from '../../v2/class-campuses';
import type { ClassFacts } from '../../v2/class-facts';
import type { ClassSession } from './class-sessions';

/** The version of the box under the class summary (CFDP-4700, Figma Spec 1). */
export type SessionBox =
  /** No campus known yet. */
  | { kind: 'pick'; hasOnline: boolean }
  | { kind: 'at-campus'; session: ClassSession }
  | {
      kind: 'elsewhere';
      /** The soonest session at the nearest campus that has one. */
      inPerson: ClassSession | null;
      /** False when we can't tell which is nearest, so it's just the soonest. */
      isNearest: boolean;
      online: ClassSession | null;
    }
  | { kind: 'on-demand' }
  /** Nothing scheduled. */
  | { kind: 'none' };

const isSame = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** "Tue, Jan 5", or "Jan 7 – Jun 17" when we can't tell when it meets next. */
export const getNextDay = ({ next, range }: ClassSession): string =>
  next ? formatSessionShortDate(next) : range;

/** "Tue, Jan 5 · 6:30 PM" */
export const getNextLabel = (session: ClassSession): string =>
  session.next?.includes('T')
    ? `${getNextDay(session)} · ${formatSessionTime(session.next)}`
    : getNextDay(session);

/** Unknown dates come last. Sessions arrive by start date, which breaks ties. */
const soonest = (sessions: ClassSession[]): ClassSession | null =>
  [...sessions].sort((a, b) =>
    (a.next ?? '9999').localeCompare(b.next ?? '9999'),
  )[0] ?? null;

/** The campuses to pick from. Without the full list, those the class meets at. */
export function getBoxCampuses(
  campuses: ClassCampus[],
  sessions: ClassSession[],
): ClassCampus[] {
  if (campuses.length > 0) return campuses;
  const byName = new Map(
    sessions.flatMap(({ campus, geo, isOnline }) =>
      isOnline || !campus ? [] : [[campus, { name: campus, geo }]],
    ),
  );
  return [...byName.values()];
}

/**
 * The campus the box starts on: the one in the link (the finder's cards add it),
 * else the saved one. One that isn't in the picker (renamed or closed) doesn't
 * count.
 */
export function getStartingCampus(
  campuses: ClassCampus[],
  linkCampuses: string[] = [],
  savedCampus?: string,
): string | null {
  const find = (wanted: string) =>
    campuses.find(({ name }) => isSame(name, wanted))?.name;
  const fromLink =
    linkCampuses.length === 1 ? find(linkCampuses[0]) : undefined;
  return fromLink ?? (savedCampus ? find(savedCampus) : undefined) ?? null;
}

/**
 * Null when there's nothing true to say: the index couldn't be read, or the
 * class is on demand but Rock has no link for it.
 */
export function getSessionBox({
  sessions,
  availability,
  hasOnDemandLink,
  campus,
  campuses,
  location,
}: {
  sessions: ClassSession[];
  /** Undefined when the index couldn't be read. */
  availability: ClassFacts['availability'] | undefined;
  hasOnDemandLink: boolean;
  campus: string | null;
  campuses: ClassCampus[];
  location: LatLng | null;
}): SessionBox | null {
  if (sessions.length === 0) {
    if (hasOnDemandLink) return { kind: 'on-demand' };
    return availability === 'none' ? { kind: 'none' } : null;
  }

  const inPerson = sessions.filter(({ isOnline }) => !isOnline);
  const online = soonest(sessions.filter(({ isOnline }) => isOnline));
  if (!campus) return { kind: 'pick', hasOnline: online !== null };

  const atCampus = soonest(inPerson.filter((s) => isSame(s.campus, campus)));
  if (atCampus) return { kind: 'at-campus', session: atCampus };

  // From the visitor if they shared where they are, else from their campus.
  const from =
    location ?? campuses.find(({ name }) => isSame(name, campus))?.geo;
  const milesTo = ({ geo }: ClassSession) =>
    from && geo ? milesBetween(from, geo) : Infinity;
  const fewestMiles = Math.min(...inPerson.map(milesTo));
  return {
    kind: 'elsewhere',
    inPerson: soonest(inPerson.filter((s) => milesTo(s) === fewestMiles)),
    isNearest: Number.isFinite(fewestMiles),
    online,
  };
}
