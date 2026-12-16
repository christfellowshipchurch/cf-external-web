import { type GroupHighlight, type GroupType } from '../types';
import { GROUP_FINDER_COPY, type GroupFinderCopy } from './group-finder-copy';

/**
 * Highlighted attributes Groups Finder 2.0 asks Algolia for. Algolia
 * highlights these whether or not they are searchable, so the match note
 * reads the highlights, never the query text. The typo correction line
 * (`group-search-correction.ts`) reads them too, so the rest of the
 * searchable attributes are here as well.
 */
export const GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES = [
  'leaders.firstName',
  'leaders.lastName',
  'topics',
  'peopleWhoAre',
  'groupFor',
  'title',
  'summary',
  'campusName',
  'meetingLocation',
];

/** Why a card matched the search (Spec 6), when it says more than the card shows. */
export type GroupSearchMatch =
  | { kind: 'leader'; note: string }
  | { kind: 'topic'; note: string; topics: string[] };

const isMatch = (highlight: GroupHighlight | null | undefined) =>
  highlight != null && highlight.matchLevel !== 'none';

/**
 * The card's match note. A leader match outranks a topic match, as in the
 * searchable attribute order. Group name, description and campus matches get
 * no note: the card already shows them.
 */
export function getGroupSearchMatch(
  hit: Pick<GroupType, 'leaders' | 'topics' | '_highlightResult'> &
    Partial<Pick<GroupType, 'peopleWhoAre' | 'groupFor'>>,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): GroupSearchMatch | null {
  const highlights = hit._highlightResult;
  if (!highlights) return null;

  const leaders = Array.isArray(hit.leaders) ? hit.leaders : [];
  const leaderHighlights = Array.isArray(highlights.leaders)
    ? highlights.leaders
    : [];
  // A multi-word search ("Young Adults") partly matches a leader named Young,
  // so a leader counts only when one name part has every word or both match.
  const leader = leaders.find((_, i) => {
    const { firstName, lastName } = leaderHighlights[i] ?? {};
    return (
      firstName?.matchLevel === 'full' ||
      lastName?.matchLevel === 'full' ||
      (isMatch(firstName) && isMatch(lastName))
    );
  });
  if (leader) {
    const name = [leader.firstName, leader.lastName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' ');
    if (name) return { kind: 'leader', note: copy.card.ledBy(name) };
  }

  // Card tags: topics, "people who are" and audience (Rule 6 "Topic / tag").
  // Highlights line up with each raw array, blanks included. Only a full
  // match counts: "Bible Basics" matches the title, not the Bible Study tag.
  // Tags stay whole so they match the card's tags.
  const fullMatches = (values: unknown, tagHighlights: unknown) => {
    const list = Array.isArray(values) ? values : [];
    const marks = Array.isArray(tagHighlights) ? tagHighlights : [];
    return list
      .filter((_, i) => marks[i]?.matchLevel === 'full')
      .map((value) => String(value).trim())
      .filter(Boolean);
  };
  const groupFor = hit.groupFor?.trim();
  const matchedTopics = [
    ...new Set([
      ...fullMatches(hit.topics, highlights.topics),
      ...fullMatches(hit.peopleWhoAre, highlights.peopleWhoAre),
      // "Anyone" says nothing about a group, so it never becomes a match.
      ...(groupFor &&
      groupFor !== 'Anyone' &&
      highlights.groupFor?.matchLevel === 'full'
        ? [groupFor]
        : []),
    ]),
  ];
  if (matchedTopics.length > 0) {
    return {
      kind: 'topic',
      note: copy.card.topic(matchedTopics.map(copy.tagLabel).join(', ')),
      topics: matchedTopics,
    };
  }

  return null;
}
