import { TTL } from '~/lib/.server/fetch-rock-data';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';

import { PRACTICE_TAGS } from './v2/group-card-tags';

/** Group Topics: the `GroupTopic` values on group type 31 "Groups - Adult". */
const GROUP_TOPICS_DEFINED_TYPE_ID = 629;

type GroupTopicValue = {
  value?: string;
  attributeValues?: { isPracticeTag?: { value?: string | null } };
};

/**
 * Group topics the groups team marked as practice tags in Rock (Group Topics'
 * `IsPracticeTag`). Falls back to the code list when Rock can't be read or no
 * topic has the attribute, e.g. after it is deleted.
 */
export async function fetchPracticeTags(): Promise<string[]> {
  try {
    const topics = await fetchDefinedValues<GroupTopicValue>({
      definedTypeId: GROUP_TOPICS_DEFINED_TYPE_ID,
      activeOnly: true,
      fields: ['Value'],
      attributes: 'simple',
      ttl: TTL.LONG,
    });
    const flagged = topics.filter(
      (topic) => topic.attributeValues?.isPracticeTag !== undefined,
    );
    if (flagged.length === 0) return [...PRACTICE_TAGS];

    // An empty list is valid: every topic marked No shows ✕ when missing.
    return flagged
      .filter(
        (topic) =>
          (topic.attributeValues?.isPracticeTag?.value ?? '')
            .trim()
            .toLowerCase() === 'true',
      )
      .map((topic) => topic.value?.trim() ?? '')
      .filter(Boolean);
  } catch (error) {
    console.error(
      '[group-finder] practice tags fetch failed; using the code list',
      error,
    );
    return [...PRACTICE_TAGS];
  }
}
