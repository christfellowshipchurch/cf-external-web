import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchDefinedValues = vi.hoisted(() => vi.fn());
vi.mock('~/lib/.server/rock-defined-values', () => ({ fetchDefinedValues }));
vi.mock('~/lib/.server/fetch-rock-data', () => ({ TTL: { SHORT: 300 } }));

import { DefinedTypeIds } from '~/lib/rock-config';

import { fetchGroupFilterLists } from '../group-filter-lists.server';
import {
  PEOPLE_WHO_ARE_OPTIONS,
  TOPIC_BANDS,
} from '../v2/group-filter-options';

const attr = (value?: string) => ({ value: value ?? '' });

const topic = (value: string, category?: string, spanish?: string) => ({
  value,
  attributeValues: {
    topicCategory: attr(category),
    spanishLabel: attr(spanish),
  },
});

const person = (value: string, label?: string, spanish?: string) => ({
  value,
  attributeValues: {
    filterLabel: attr(label),
    spanishLabel: attr(spanish),
  },
});

/** Answers each defined type's read with its own rows (or error). */
function rockReturns(rows: {
  topics?: unknown[] | Error;
  people?: unknown[] | Error;
}) {
  fetchDefinedValues.mockImplementation(
    async ({ definedTypeId }: { definedTypeId: number }) => {
      const result =
        definedTypeId === DefinedTypeIds.groupTopics
          ? rows.topics
          : rows.people;
      if (result instanceof Error) throw result;
      return result ?? [];
    },
  );
}

describe('fetchGroupFilterLists', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads active values in Rock order with the short cache', async () => {
    rockReturns({});
    await fetchGroupFilterLists();
    for (const definedTypeId of [
      DefinedTypeIds.groupTopics,
      DefinedTypeIds.meetPeopleWho,
    ]) {
      expect(fetchDefinedValues).toHaveBeenCalledWith(
        expect.objectContaining({
          definedTypeId,
          activeOnly: true,
          orderBy: 'Order',
          attributes: 'simple',
          ttl: 300,
        }),
      );
    }
  });

  it('groups topics into bands in the code order, leaving out topics with no category', async () => {
    rockReturns({
      topics: [
        topic('Friendship', 'Community & fun'),
        topic('Grief', 'Life & support', 'Duelo'),
        topic('Prayer', 'Spiritual growth', 'Oración'),
        topic('Retired topic'),
      ],
      people: [person('Single', 'Single')],
    });

    const { topicBands } = await fetchGroupFilterLists();

    expect(topicBands).toEqual([
      {
        title: 'Spiritual growth',
        options: [{ value: 'Prayer', label: 'Prayer', labelEs: 'Oración' }],
      },
      {
        title: 'Life & support',
        options: [{ value: 'Grief', label: 'Grief', labelEs: 'Duelo' }],
      },
      {
        title: 'Community & fun',
        options: [{ value: 'Friendship', label: 'Friendship' }],
      },
    ]);
  });

  it('labels people-who values with Filter Label, or the value when blank', async () => {
    rockReturns({
      people: [
        person('Parents', 'Parent', 'Padres'),
        person('Widowed'),
        person('  '),
      ],
    });

    const { peopleWhoAre } = await fetchGroupFilterLists();

    expect(peopleWhoAre).toEqual([
      { value: 'Parents', label: 'Parent', labelEs: 'Padres' },
      { value: 'Widowed', label: 'Widowed' },
    ]);
  });

  it('uses the code lists when the attributes are gone or nothing is set up', async () => {
    rockReturns({
      topics: [{ value: 'Prayer', attributeValues: {} }],
      people: [{ value: 'Single' }],
    });
    await expect(fetchGroupFilterLists()).resolves.toEqual({
      topicBands: TOPIC_BANDS,
      peopleWhoAre: PEOPLE_WHO_ARE_OPTIONS,
    });

    rockReturns({ topics: [topic('Prayer')] });
    expect((await fetchGroupFilterLists()).topicBands).toEqual(TOPIC_BANDS);
  });

  it('falls back one list at a time when Rock fails', async () => {
    rockReturns({
      topics: new Error('Rock down'),
      people: [person('Single', 'Single')],
    });

    await expect(fetchGroupFilterLists()).resolves.toEqual({
      topicBands: TOPIC_BANDS,
      peopleWhoAre: [{ value: 'Single', label: 'Single' }],
    });
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
