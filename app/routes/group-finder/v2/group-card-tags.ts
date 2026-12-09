import { type GroupType, splitGroupTopics } from '../types';

/** Filters whose values show up as tags on a group card. */
export const GROUP_CARD_TAG_ATTRIBUTES = [
  'groupFor',
  'peopleWhoAre',
  'topics',
] as const;

export type GroupCardTagFilters = Partial<
  Record<(typeof GROUP_CARD_TAG_ATTRIBUTES)[number], string[]>
>;

/**
 * Practice tags describe what almost every group does, so a group without one
 * never shows it as missing (✕). Every other tag is distinguishing (activities,
 * life-stage topics, audience) and shows ✕ when filtered and missing.
 */
export const PRACTICE_TAGS: ReadonlySet<string> = new Set([
  'Bible Study',
  'Prayer',
  'Message Discussion',
  'Friendship',
]);

const MAX_CARD_TAGS = 3;

export type GroupCardTagState = 'match' | 'missing' | 'plain';

export type GroupCardTag = { label: string; state: GroupCardTagState };

/**
 * Card tags for the filters picked: matches, then missing, then plain. Shows
 * up to three, or every match when more than three match.
 */
export function getGroupCardTags(
  hit: Pick<GroupType, 'groupFor' | 'peopleWhoAre' | 'topics'>,
  selectedFilters: GroupCardTagFilters = {},
): GroupCardTag[] {
  const trimmed = (values: string[] = []) =>
    values.map((value) => value.trim()).filter(Boolean);
  const selected = new Set(
    GROUP_CARD_TAG_ATTRIBUTES.flatMap((attribute) =>
      trimmed(selectedFilters[attribute]),
    ),
  );
  const groupFor = hit.groupFor?.trim();
  // A group has one audience: once it matches a picked one, the others aren't missing.
  const pickedGroupFor = trimmed(selectedFilters.groupFor);
  const skipGroupForMissing = !!groupFor && pickedGroupFor.includes(groupFor);
  // "Anyone" says nothing about the group, so it only shows when filtered for.
  const showGroupFor =
    groupFor && (groupFor !== 'Anyone' || selected.has('Anyone'));
  const groupTags = [
    ...new Set([
      ...(showGroupFor ? [groupFor] : []),
      ...splitGroupTopics(hit.peopleWhoAre),
      ...splitGroupTopics(hit.topics),
    ]),
  ];
  const groupTagSet = new Set(groupTags);

  const matches = groupTags.filter((tag) => selected.has(tag));
  const missing = [...selected].filter(
    (tag) =>
      !groupTagSet.has(tag) &&
      !PRACTICE_TAGS.has(tag) &&
      !(skipGroupForMissing && pickedGroupFor.includes(tag)),
  );
  const plain = groupTags.filter((tag) => !selected.has(tag));

  return [
    ...matches.map((label) => ({ label, state: 'match' as const })),
    ...missing.map((label) => ({ label, state: 'missing' as const })),
    ...plain.map((label) => ({ label, state: 'plain' as const })),
  ].slice(0, Math.max(MAX_CARD_TAGS, matches.length));
}
