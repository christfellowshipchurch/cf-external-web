import { type GroupHighlight, type GroupType } from '../types';

/**
 * Highlighted attributes Groups Finder 2.0 asks Algolia for. Algolia
 * highlights these whether or not they are searchable, so the match note
 * reads the highlights, never the query text.
 */
export const GROUP_SEARCH_HIGHLIGHT_ATTRIBUTES = [
  'leaders.firstName',
  'leaders.lastName',
  'topics',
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
  hit: Pick<GroupType, 'leaders' | 'topics' | '_highlightResult'>,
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
    if (name) return { kind: 'leader', note: `Led by ${name}` };
  }

  // Highlights line up with the record's raw topics array, blanks included.
  // Only a full match counts: "Bible Basics" matches the title, not the
  // Bible Study topic. Topics stay whole so they match the card's tags.
  const topics: string[] = Array.isArray(hit.topics) ? hit.topics : [];
  const topicHighlights = Array.isArray(highlights.topics)
    ? highlights.topics
    : [];
  const matchedTopics = topics
    .filter((_, i) => topicHighlights[i]?.matchLevel === 'full')
    .map((topic) => String(topic).trim())
    .filter(Boolean);
  if (matchedTopics.length > 0) {
    return {
      kind: 'topic',
      note: `Topic: ${matchedTopics.join(', ')}`,
      topics: matchedTopics,
    };
  }

  return null;
}
