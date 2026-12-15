import { type GroupType, splitGroupTopics } from '../types';

/** Filters whose values show up as tags on a group card. */
export const GROUP_CARD_TAG_ATTRIBUTES = [
  'groupFor',
  'peopleWhoAre',
  'topics',
  'language',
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

/** The `language` facet stores Spanish; the card reads Español, like the filter. */
const LANGUAGE_LABELS: Record<string, string> = { Spanish: 'Español' };

const MAX_CARD_TAGS = 3;

export type GroupCardTagState = 'match' | 'missing' | 'plain';

export type GroupCardTag = { label: string; state: GroupCardTagState };

/**
 * Card tags for the filters picked: matches, then missing, then plain. Shows
 * up to three, or every match when more than three match. Which picked tags
 * can show as missing (✕) follows Rule 7 in the Groups Finder rules (Figma
 * 4141-2).
 */
export function getGroupCardTags(
  hit: Pick<GroupType, 'groupFor' | 'peopleWhoAre' | 'topics' | 'language'>,
  selectedFilters: GroupCardTagFilters = {},
): GroupCardTag[] {
  const trimmed = (values: string[] = []) =>
    values.map((value) => value.trim()).filter(Boolean);
  const picked = Object.fromEntries(
    GROUP_CARD_TAG_ATTRIBUTES.map((attribute) => [
      attribute,
      trimmed(selectedFilters[attribute]),
    ]),
  ) as Record<(typeof GROUP_CARD_TAG_ATTRIBUTES)[number], string[]>;
  const selected = new Set(Object.values(picked).flat());

  const groupFor = hit.groupFor?.trim();
  const isAnyone = groupFor === 'Anyone';
  // "Anyone" says nothing about the group, so it only shows when an audience is picked.
  const showGroupFor = groupFor && (!isAnyone || picked.groupFor.length > 0);
  const lifeStages = splitGroupTopics(hit.peopleWhoAre);
  const language = hit.language?.trim();
  const groupTags = [
    ...new Set([
      ...(showGroupFor ? [groupFor] : []),
      ...lifeStages,
      ...splitGroupTopics(hit.topics),
      // Language shows only when filtered: nearly every group is English.
      ...(language && picked.language.includes(language) ? [language] : []),
    ]),
  ];
  const groupTagSet = new Set(groupTags);
  const isMissing = (tag: string) => !groupTagSet.has(tag);

  const missing = [
    // A group has one audience, and an Anyone group welcomes every audience.
    ...(isAnyone || (groupFor && picked.groupFor.includes(groupFor))
      ? []
      : picked.groupFor.filter((tag) => tag !== 'Anyone' && isMissing(tag))),
    // No life stage listed means everyone is welcome.
    ...(lifeStages.length > 0 ? picked.peopleWhoAre.filter(isMissing) : []),
    ...picked.topics.filter((tag) => isMissing(tag) && !PRACTICE_TAGS.has(tag)),
    // Every group has one language, so a different one is a real difference.
    ...(language && !picked.language.includes(language) ? picked.language : []),
  ];
  const matches = groupTags.filter((tag) => selected.has(tag));
  const plain = groupTags.filter((tag) => !selected.has(tag));

  const tag = (label: string, state: GroupCardTagState) => ({
    label: LANGUAGE_LABELS[label] ?? label,
    state,
  });
  return [
    ...matches.map((label) => tag(label, 'match')),
    ...[...new Set(missing)].map((label) => tag(label, 'missing')),
    ...plain.map((label) => tag(label, 'plain')),
  ].slice(0, Math.max(MAX_CARD_TAGS, matches.length));
}
