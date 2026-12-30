import {
  groupClassTypeHits,
  isCompleteClassFinderHit,
  syntheticHitsFromGrouped,
} from '../finder/components/group-class-type-hits';
import { pickInterestOnlyClassHits } from '../finder/components/interest-only-class-cards';
import type { ClassHitType } from '../types';
import {
  type ClassFacts,
  type ClassMeeting,
  getClassFacts,
  isOnDemandSession,
  isOnlineSession,
  meetingTimeKey,
} from './class-facts';
import type { ClassFilters } from './class-finder-v2-url-state';

/** One class in the results, with what its card says about the filters. */
export type ClassCard = {
  /** Name, topic, photo and path. Its session fields are fillers. */
  hit: ClassHitType;
  /** From all the class's sessions, whatever the filters. */
  facts: ClassFacts;
  /** The meeting on the card: the soonest that fits the filters. */
  next: ClassMeeting | null;
  availability: ClassFacts['availability'];
  /** Other campuses with a meeting that fits the filters. Online doesn't count. */
  moreCampuses: number;
  /** `next` is at the picked campus. */
  isAtCampus: boolean;
  /** False for a class listed although it doesn't meet at the picked campus. */
  isMatch: boolean;
};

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
  if (isOnlineSession(session)) return format.includes('Online');
  return campus.length === 0 && format.includes('In Person');
}

/**
 * The card for a class that passed the topic and time filters. Null when the
 * other filters rule it out. A campus alone doesn't: the class is still listed,
 * but isn't a match. Sessions that are over never count.
 */
function toClassCard(
  hit: ClassHitType,
  facts: ClassFacts,
  sessions: ClassHitType[],
  filters: ClassFilters,
): ClassCard | null {
  const { campus = [], format = [], language = [] } = filters;
  const speaks = (session: ClassHitType) => allows(language, session.language);
  const isAsked = (session: ClassHitType) => isWhereAsked(session, filters);

  const meetings = facts.meetings.filter(({ session }) => speaks(session));
  const onDemand = sessions.filter(
    (session) => isOnDemandSession(session) && speaks(session),
  );
  const askedMeetings = meetings.filter(({ session }) => isAsked(session));
  const isOnDemandAsked = onDemand.some(isAsked);
  const isScheduled = facts.availability !== 'none';
  const isMatch = isScheduled
    ? askedMeetings.length > 0 || isOnDemandAsked
    : campus.length + format.length + language.length === 0;

  if (!isMatch) {
    // With a format picked too, the visitor said every way they'd take it.
    if (campus.length === 0 || format.length > 0) return null;
    const hasLanguage = meetings.length + onDemand.length > 0;
    if (language.length > 0 && !hasLanguage) return null;
  }

  const shown = isMatch ? askedMeetings : meetings;
  const atCampus = campus.length
    ? shown.find(({ session }) => allows(campus, session.campus))
    : undefined;
  const next = atCampus ?? shown[0] ?? null;
  const campuses = new Set(
    shown
      .filter(({ session }) => !isOnlineSession(session))
      .map(({ session }) => normalize(session.campus))
      .filter(Boolean),
  );
  if (next) campuses.delete(normalize(next.session.campus));

  return {
    hit,
    facts,
    next,
    availability: next
      ? 'scheduled'
      : onDemand.length > 0
        ? 'on-demand'
        : 'none',
    moreCampuses: campuses.size,
    isAtCampus: Boolean(atCampus),
    isMatch,
  };
}

/** At the picked campus, then scheduled, on demand and nothing scheduled. */
const sortKey = ({ isAtCampus, availability, next, hit }: ClassCard) => {
  const rank = isAtCampus
    ? 0
    : { scheduled: 1, 'on-demand': 2, none: 3 }[availability];
  return `${rank} ${next ? meetingTimeKey(next) : ''} ${hit.title} ${hit.pathName}`;
};

/**
 * The classes to show for a search and its filters, one card each, in order.
 * The results and the panel's "Show {n} results" button both count the ones
 * with `isMatch`, so they always agree.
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
  now,
}: {
  /** Every session Algolia found for the search. */
  sessions: ClassHitType[];
  interestOnlyHits: ClassHitType[];
  rockCoverImagesByPath: Record<string, string>;
  query?: string;
  filters: ClassFilters;
  now: Date;
}): ClassCard[] {
  const { topic, time, language = [], format = [] } = filters;
  const complete = sessions.filter((session) =>
    isCompleteClassFinderHit(session, rockCoverImagesByPath),
  );
  const indexed = syntheticHitsFromGrouped(
    groupClassTypeHits(complete, rockCoverImagesByPath),
  );
  // Classes with no sessions have no format or language to match.
  const interestOnly = pickInterestOnlyClassHits(indexed, interestOnlyHits, {
    query,
    refinementList: { language, format },
  });

  const sessionsByPath = new Map<string, ClassHitType[]>();
  for (const session of [...complete, ...interestOnly]) {
    const path = normalize(session.pathName);
    sessionsByPath.set(path, [...(sessionsByPath.get(path) ?? []), session]);
  }
  const factsByPath = new Map(
    getClassFacts([...complete, ...interestOnly], now).map((facts) => [
      normalize(facts.pathName),
      facts,
    ]),
  );

  const cards = [...indexed, ...interestOnly]
    .flatMap((hit) => {
      const path = normalize(hit.pathName);
      const classSessions = sessionsByPath.get(path) ?? [];
      const facts = factsByPath.get(path);
      if (!facts) return [];
      // A topic belongs to the class, so one mislabeled session doesn't hide it.
      if (!classSessions.some((session) => allows(topic, session.topic))) {
        return [];
      }
      if (!allows(time, facts.isWorkshop ? 'workshop' : 'class')) return [];
      return toClassCard(hit, facts, classSessions, filters) ?? [];
    })
    .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

  // When nothing matches, the design lists no classes from other campuses. With
  // only a campus picked they stay, or a campus with no classes looks empty.
  const isNarrowed = Boolean(
    query?.trim() || topic?.length || time?.length || language.length,
  );
  return isNarrowed && !cards.some(({ isMatch }) => isMatch) ? [] : cards;
}
