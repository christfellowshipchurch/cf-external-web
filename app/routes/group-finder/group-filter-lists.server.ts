import { TTL } from '~/lib/.server/fetch-rock-data';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { DefinedTypeIds } from '~/lib/rock-config';

import {
  DEFAULT_GROUP_FILTER_LISTS,
  type GroupFilterLists,
  type GroupFilterOption,
  type TopicBand,
} from './v2/group-filter-options';

type AttributeValue = { value?: string | null } | undefined;

type FilterValue = {
  value?: string;
  attributeValues?: {
    topicCategory?: AttributeValue;
    filterLabel?: AttributeValue;
    spanishLabel?: AttributeValue;
  };
};

const text = (attribute: AttributeValue) => attribute?.value?.trim() ?? '';

/** Active values of a defined type, in the order the groups team set in Rock. */
const readValues = (definedTypeId: number) =>
  fetchDefinedValues<FilterValue>({
    definedTypeId,
    activeOnly: true,
    orderBy: 'Order',
    fields: ['Value'],
    attributes: 'simple',
    ttl: TTL.SHORT,
  });

const toOption = (
  value: string,
  label: string,
  attributes: FilterValue['attributeValues'],
): GroupFilterOption => {
  const labelEs = text(attributes?.spanishLabel);
  return labelEs ? { value, label, labelEs } : { value, label };
};

/**
 * Interests: each active Group Topic with a Topic Category, in Rock's order.
 * Categories keep the code list's order; a topic with no category stays off
 * the panel. Null when the Topic Category attribute is gone or no topic has a
 * category.
 */
async function readTopicBands(): Promise<TopicBand[] | null> {
  const topics = await readValues(DefinedTypeIds.groupTopics);
  if (!topics.some((topic) => topic.attributeValues?.topicCategory))
    return null;

  const bands = new Map<string, GroupFilterOption[]>(
    DEFAULT_GROUP_FILTER_LISTS.topicBands.map((band) => [band.title, []]),
  );
  for (const topic of topics) {
    const value = topic.value?.trim();
    const band = text(topic.attributeValues?.topicCategory);
    if (!value || !band) continue;
    if (!bands.has(band)) bands.set(band, []);
    bands.get(band)!.push(toOption(value, value, topic.attributeValues));
  }
  const filled = [...bands]
    .filter(([, options]) => options.length > 0)
    .map(([title, options]) => ({ title, options }));
  return filled.length > 0 ? filled : null;
}

/**
 * "Meet people who are": each active Meet People Who value, in Rock's order,
 * read as its Filter Label (the value itself when blank). Null when the
 * Filter Label attribute is gone or no value is set up.
 */
async function readPeopleWhoAre(): Promise<GroupFilterOption[] | null> {
  const values = await readValues(DefinedTypeIds.meetPeopleWho);
  if (!values.some((item) => item.attributeValues?.filterLabel)) return null;

  const options = values.flatMap((item) => {
    const value = item.value?.trim();
    if (!value) return [];
    const label = text(item.attributeValues?.filterLabel) || value;
    return [toOption(value, label, item.attributeValues)];
  });
  return options.length > 0 ? options : null;
}

/** Logs a failed list read and falls back to the code list. */
const orFallback = async <T>(
  read: Promise<T | null>,
  name: string,
  fallback: T,
) => {
  try {
    return (await read) ?? fallback;
  } catch (error) {
    console.error(
      `[group-finder] ${name} filter list fetch failed; using the code list`,
      error,
    );
    return fallback;
  }
};

/**
 * The 2.0 filter lists the groups team edits from the Groups and Classes
 * Dashboard 2.0 in Rock (CFDP-4235). Each list falls back to its code list on its
 * own, so one bad read never empties the panel. Never throws.
 */
export async function fetchGroupFilterLists(): Promise<GroupFilterLists> {
  const [topicBands, peopleWhoAre] = await Promise.all([
    orFallback(
      readTopicBands(),
      'Interests',
      DEFAULT_GROUP_FILTER_LISTS.topicBands,
    ),
    orFallback(
      readPeopleWhoAre(),
      'Meet People Who',
      DEFAULT_GROUP_FILTER_LISTS.peopleWhoAre,
    ),
  ]);
  return { topicBands, peopleWhoAre };
}
