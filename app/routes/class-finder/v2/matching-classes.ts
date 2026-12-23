import {
  groupClassTypeHits,
  syntheticHitsFromGrouped,
} from '../finder/components/group-class-type-hits';
import { pickInterestOnlyClassHits } from '../finder/components/interest-only-class-cards';
import type { ClassHitType } from '../types';
import { isOnDemandSession, isOnlineSession } from './class-facts';
import type { ClassFilters } from './class-finder-v2-url-state';

const normalize = (value: string | undefined) =>
  value?.trim().toLowerCase() ?? '';

/** Nothing picked, or one of the picks. */
const allows = (picked: string[] | undefined, value: string | undefined) =>
  !picked?.length ||
  picked.some((pick) => normalize(pick) === normalize(value));

/**
 * Campus and format widen each other: a campus plus Online means "at that
 * campus or online". In person (only in old links) adds nothing to a campus.
 */
function isWhereAsked(
  session: ClassHitType,
  { campus = [], format = [] }: ClassFilters,
): boolean {
  if (campus.length === 0 && format.length === 0) return true;
  if (campus.length > 0 && allows(campus, session.campus)) return true;

  if (isOnDemandSession(session)) return format.includes('On Demand');
  if (isOnlineSession(session)) return format.includes('Virtual');
  return campus.length === 0 && format.includes('In Person');
}

/**
 * The classes to show for a search and its filters, one card each. The results
 * and the panel's "Show {n} results" button both use this, so they always agree.
 *
 * It filters in the page, not in Algolia, because Algolia can't join campus and
 * format with "or", or say how many classes (not sessions) match a draft filter.
 * That works because every session loads at once.
 */
export function getMatchingClasses({
  sessions,
  interestOnlyHits,
  rockCoverImagesByPath,
  query,
  filters,
}: {
  /** Every session Algolia found for the search. */
  sessions: ClassHitType[];
  interestOnlyHits: ClassHitType[];
  rockCoverImagesByPath: Record<string, string>;
  query?: string;
  filters: ClassFilters;
}): ClassHitType[] {
  const { topic, time, language } = filters;
  const workshops = new Set(
    sessions
      .filter(({ isWorkshop }) => isWorkshop)
      .map(({ pathName }) => normalize(pathName)),
  );
  const isTimeAsked = (isWorkshop?: boolean) =>
    allows(time, isWorkshop ? 'workshop' : 'class');

  // A topic belongs to the class, so one mislabeled session doesn't hide it.
  const pathsOnTopic = new Set(
    sessions
      .filter((session) => allows(topic, session.topic))
      .map(({ pathName }) => normalize(pathName)),
  );

  const toCards = (hits: ClassHitType[]) =>
    syntheticHitsFromGrouped(groupClassTypeHits(hits, rockCoverImagesByPath));

  const matching = toCards(
    sessions.filter(
      (session) =>
        pathsOnTopic.has(normalize(session.pathName)) &&
        isTimeAsked(workshops.has(normalize(session.pathName))) &&
        allows(language, session.language) &&
        isWhereAsked(session, filters),
    ),
  );

  // Classes with no sessions have no campus, format or language to match.
  const { time: _time, ...otherFilters } = filters;
  const interestOnly = pickInterestOnlyClassHits(
    toCards(sessions),
    interestOnlyHits.filter(({ isWorkshop }) => isTimeAsked(isWorkshop)),
    { query, refinementList: otherFilters },
  );

  return [...interestOnly, ...matching];
}
