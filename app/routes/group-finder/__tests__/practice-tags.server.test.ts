import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchDefinedValues = vi.hoisted(() => vi.fn());

vi.mock('~/lib/.server/rock-defined-values', () => ({ fetchDefinedValues }));
vi.mock('~/lib/.server/fetch-rock-data', () => ({ TTL: { LONG: 86400 } }));

import { TTL } from '~/lib/.server/fetch-rock-data';
import { fetchPracticeTags } from '../practice-tags.server';
import { PRACTICE_TAGS } from '../v2/group-card-tags';

const topic = (value: string, isPracticeTag?: string) => ({
  value,
  attributeValues:
    isPracticeTag === undefined
      ? {}
      : { isPracticeTag: { value: isPracticeTag } },
});

describe('fetchPracticeTags', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads active Group Topics with their attributes, cached for a day', async () => {
    fetchDefinedValues.mockResolvedValue([]);
    await fetchPracticeTags();
    expect(fetchDefinedValues).toHaveBeenCalledWith(
      expect.objectContaining({
        definedTypeId: 629,
        activeOnly: true,
        attributes: 'simple',
        ttl: TTL.LONG,
      }),
    );
  });

  it('returns the topics marked Yes in Rock', async () => {
    fetchDefinedValues.mockResolvedValue([
      topic('Bible Study', 'True'),
      topic(' Sports ', 'true'),
      topic('Book Club', 'False'),
      topic('Prayer', ''),
    ]);
    expect(await fetchPracticeTags()).toEqual(['Bible Study', 'Sports']);
  });

  it('returns no practice tags when every topic is marked No', async () => {
    fetchDefinedValues.mockResolvedValue([
      topic('Bible Study', 'False'),
      topic('Sports', 'False'),
    ]);
    expect(await fetchPracticeTags()).toEqual([]);
  });

  it('falls back to the code list when no topic has the attribute', async () => {
    fetchDefinedValues.mockResolvedValue([
      topic('Bible Study'),
      topic('Sports'),
    ]);
    expect(await fetchPracticeTags()).toEqual([...PRACTICE_TAGS]);
  });

  it('falls back to the code list when Rock fails', async () => {
    fetchDefinedValues.mockRejectedValue(new Error('rock down'));
    expect(await fetchPracticeTags()).toEqual([...PRACTICE_TAGS]);
    expect(console.error).toHaveBeenCalled();
  });
});
