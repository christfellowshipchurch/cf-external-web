import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const redis = vi.hoisted(() => {
  const multi = {
    zincrby: vi.fn(),
    expire: vi.fn(),
    exec: vi.fn(),
  };
  multi.zincrby.mockReturnValue(multi);
  multi.expire.mockReturnValue(multi);
  const pipeline = { zrange: vi.fn(), exec: vi.fn() };
  return {
    multi,
    pipeline,
    client: {
      get: vi.fn(),
      set: vi.fn(),
      multi: vi.fn(() => multi),
      pipeline: vi.fn(() => pipeline),
    },
  };
});

vi.mock('~/lib/.server/redis-config', () => ({ default: redis.client }));

import {
  fetchPopularSearches,
  pickPopularSearches,
  POPULAR_SEARCH_DAYS,
  readPopularSearchCounts,
  recordPopularSearch,
} from '../popular-searches.server';
import { POPULAR_GROUP_SEARCHES } from '../v2/popular-searches';

/** One day's ZRANGE WITHSCORES reply. */
const day = (counts: Record<string, number>) => [
  null,
  Object.entries(counts).flatMap(([term, n]) => [term, String(n)]),
];

describe('popular searches in Redis', () => {
  const env = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = { ...env, VERCEL_ENV: 'production' };
    redis.pipeline.exec.mockResolvedValue([]);
  });

  afterAll(() => {
    process.env = env;
  });

  it('counts a search in today’s key for this environment, kept past the window', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-21T15:00:00Z') });
    await recordPopularSearch('Men');
    vi.useRealTimers();

    const key = 'groupfinder:popular:production:day:2026-12-21';
    expect(redis.multi.zincrby).toHaveBeenCalledWith(key, 1, 'Men');
    expect(redis.multi.expire).toHaveBeenCalledWith(
      key,
      (POPULAR_SEARCH_DAYS + 1) * 86400,
    );
  });

  it('keeps preview searches out of production’s keys', async () => {
    process.env.VERCEL_ENV = 'preview';
    await recordPopularSearch('Men');
    expect(redis.multi.zincrby.mock.calls[0][0]).toMatch(
      /^groupfinder:popular:preview:day:/,
    );
  });

  it('does not throw when the count fails', async () => {
    redis.multi.exec.mockRejectedValue(new Error('redis down'));
    await expect(recordPopularSearch('Men')).resolves.toBeUndefined();
  });

  it('adds up every day in the window', async () => {
    redis.pipeline.exec.mockResolvedValue([
      day({ Men: 3, Prayer: 1 }),
      day({ Men: 2 }),
      [null, []],
    ]);
    const counts = await readPopularSearchCounts(
      'production',
      new Date('2026-12-21T15:00:00Z'),
    );

    expect(redis.pipeline.zrange).toHaveBeenCalledTimes(POPULAR_SEARCH_DAYS);
    expect(redis.pipeline.zrange).toHaveBeenNthCalledWith(
      2,
      'groupfinder:popular:production:day:2026-12-20',
      0,
      -1,
      'WITHSCORES',
    );
    expect(Object.fromEntries(counts)).toEqual({ Men: 5, Prayer: 1 });
  });

  it('puts terms with enough searches first, then fills from the static chips', () => {
    const list = pickPopularSearches(
      new Map([
        ['Prayer', 9],
        ['Men', 12],
        ['Couples', 4], // under the minimum
        ['marcus', 50], // not a known word
      ]),
    );

    expect(list.slice(0, 2)).toEqual(['Men', 'Prayer']);
    expect(list).not.toContain('Couples');
    expect(list).not.toContain('marcus');
    expect(list).toHaveLength(POPULAR_GROUP_SEARCHES.length);
    expect(new Set(list).size).toBe(list.length);
  });

  it('serves the cached list without reading the counts', async () => {
    redis.client.get.mockResolvedValue(JSON.stringify(['Men', 'Prayer']));
    expect(await fetchPopularSearches()).toEqual(['Men', 'Prayer']);
    expect(redis.client.pipeline).not.toHaveBeenCalled();
  });

  it('builds and caches the list for an hour on a miss', async () => {
    redis.client.get.mockResolvedValue(null);
    redis.pipeline.exec.mockResolvedValue([day({ Sports: 6 })]);

    const list = await fetchPopularSearches();

    expect(list[0]).toBe('Sports');
    expect(redis.client.set).toHaveBeenCalledWith(
      'groupfinder:popular:production:top',
      JSON.stringify(list),
      'EX',
      3600,
    );
  });

  it('falls back to the static chips when Redis fails', async () => {
    redis.client.get.mockRejectedValue(new Error('redis down'));
    expect(await fetchPopularSearches()).toEqual([...POPULAR_GROUP_SEARCHES]);
  });
});
