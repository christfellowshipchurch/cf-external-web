import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { buildCacheKey } from '~/lib/.server/cache-utils';
import { fetchContentItems } from '~/lib/.server/rock-content-items';
import { fetchGroups } from '~/lib/.server/rock-people-groups';
import { buildV2Search } from '~/lib/.server/rock-v2-search';
import { missionGroupRequest } from '~/routes/volunteer/outreach-opportunity/outreach-mission-rock.server';
import { missionTripsRequest } from '~/routes/volunteer/mission-trips.server';
import { action, loader } from '../api.admin.cache';

const mocks = vi.hoisted(() => ({
  invalidateItem: vi.fn(),
  deleteByPrefix: vi.fn(),
  collectItemCacheFootprint: vi.fn(),
  redis: null as unknown as {
    pipeline?: ReturnType<typeof vi.fn>;
    del?: ReturnType<typeof vi.fn>;
    get?: ReturnType<typeof vi.fn>;
    set?: ReturnType<typeof vi.fn>;
  } | null,
}));

vi.mock('~/lib/.server/redis-config', () => ({
  get default() {
    return mocks.redis;
  },
}));
// Real buildCacheKey/TTL: the volunteer-opportunity target must delete the
// exact key fetchRockData writes, so the key builder itself is not mocked.
vi.mock('~/lib/.server/cache-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/lib/.server/cache-utils')>()),
  invalidateItem: mocks.invalidateItem,
  deleteByPrefix: mocks.deleteByPrefix,
  collectItemCacheFootprint: mocks.collectItemCacheFootprint,
}));

vi.mock('~/lib/.server/rock-v2-search', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('~/lib/.server/rock-v2-search')>();
  return { ...actual, buildV2Search: vi.fn(actual.buildV2Search) };
});

const createArgs = (
  secret = 'test-secret',
  {
    method = 'POST',
    search = '?id=10',
  }: { method?: string; search?: string } = {},
) =>
  ({
    request: new Request(`http://localhost/api/admin/cache${search}`, {
      method,
      headers: { 'x-cache-secret': secret },
    }),
    params: {},
    context: {},
  }) as ActionFunctionArgs;

const createLoaderArgs = (secret = 'test-secret', search = '?id=10') =>
  ({
    request: new Request(`http://localhost/api/admin/cache${search}`, {
      method: 'GET',
      headers: { 'x-cache-secret': secret },
    }),
    params: {},
    context: {},
  }) as LoaderFunctionArgs;

const readData = (response: unknown) => (response as { data: unknown }).data;
const readStatus = (response: unknown) =>
  (response as { init?: { status?: number } }).init?.status;
const readHeaders = (response: unknown) =>
  (response as { init?: { headers?: Record<string, string> } }).init?.headers;

const fakePipeline = (existsResults: number[]) => ({
  exec: vi.fn().mockResolvedValue(existsResults.map((n) => [null, n])),
});

beforeEach(() => {
  mocks.redis = null;
  mocks.invalidateItem.mockReset();
  mocks.deleteByPrefix.mockReset();
  mocks.collectItemCacheFootprint.mockReset();
});

describe('admin content cache invalidation (POST)', () => {
  it('returns 503 instead of reporting success when Redis is unavailable', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await action(createArgs());

    expect(readStatus(response)).toBe(503);
    expect(readData(response)).toEqual({
      success: false,
      error: 'cache_unavailable',
    });
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('checks authorization before reporting cache availability', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await action(createArgs('wrong-secret'));

    expect(readStatus(response)).toBe(401);
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('returns a JSON 500 instead of a rejected promise / HTML page when invalidateItem throws', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    mocks.redis = { pipeline: vi.fn() };
    mocks.invalidateItem.mockRejectedValue(new Error('redis blip'));

    const response = await action(createArgs());

    expect(readStatus(response)).toBe(500);
    expect(readData(response)).toEqual({
      success: false,
      error: 'internal_error',
    });
  });
});

describe('admin cache invalidation (POST target=attribute-matrices)', () => {
  const matrixArgs = (
    secret = 'test-secret',
    search = '?target=attribute-matrices',
  ) => createArgs(secret, { search });

  beforeEach(() => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
  });

  it('flushes both v1 prefixes and the v2 reads — items alone would leave the parent $expand listing stale ids', async () => {
    mocks.redis = { pipeline: vi.fn() };
    mocks.deleteByPrefix.mockResolvedValue(1);

    await action(matrixArgs());

    expect(mocks.deleteByPrefix).toHaveBeenCalledTimes(3);
    expect(mocks.deleteByPrefix).toHaveBeenCalledWith(
      mocks.redis,
      'v2/models/attributematricesitem/search/attributeMatricesItem',
    );
    expect(mocks.deleteByPrefix).toHaveBeenCalledWith(
      mocks.redis,
      'AttributeMatrices',
    );
    expect(mocks.deleteByPrefix).toHaveBeenCalledWith(
      mocks.redis,
      'AttributeMatrixItems',
    );
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('reports deletedKeys as the sum of every flush, in the shape clear.lava checks', async () => {
    mocks.redis = { pipeline: vi.fn() };
    mocks.deleteByPrefix
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2);

    const response = await action(matrixArgs());

    expect(readData(response)).toEqual({
      success: true,
      target: 'attribute-matrices',
      deletedKeys: 9,
    });
  });

  it('rejects an unknown target with 400 and flushes nothing — a typo must not silently no-op or hit the id path', async () => {
    mocks.redis = { pipeline: vi.fn() };

    const response = await action(matrixArgs('test-secret', '?target=oops'));

    expect(readStatus(response)).toBe(400);
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('rejects target together with id — callers must pick one', async () => {
    mocks.redis = { pipeline: vi.fn() };

    const response = await action(
      matrixArgs('test-secret', '?id=10&target=attribute-matrices'),
    );

    expect(readStatus(response)).toBe(400);
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('treats a blank target as absent so the Rock workflow can still clear an item', async () => {
    mocks.redis = { pipeline: vi.fn() };
    mocks.invalidateItem.mockResolvedValue(2);

    const response = await action(matrixArgs('test-secret', '?id=10&target='));

    expect(mocks.invalidateItem).toHaveBeenCalledWith(mocks.redis, 10);
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
    expect(readData(response)).toEqual({
      success: true,
      id: '10',
      deletedKeys: 2,
    });
  });

  it('returns 401 before any Redis call on a bad secret', async () => {
    mocks.redis = { pipeline: vi.fn() };

    const response = await action(matrixArgs('wrong-secret'));

    expect(readStatus(response)).toBe(401);
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
  });

  it('returns 503 instead of reporting success when Redis is unavailable', async () => {
    const response = await action(matrixArgs());

    expect(readStatus(response)).toBe(503);
    expect(readData(response)).toEqual({
      success: false,
      error: 'cache_unavailable',
    });
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
  });

  it('returns a JSON 500 when deleteByPrefix throws', async () => {
    mocks.redis = { pipeline: vi.fn() };
    mocks.deleteByPrefix.mockRejectedValue(new Error('redis blip'));

    const response = await action(matrixArgs());

    expect(readStatus(response)).toBe(500);
    expect(readData(response)).toEqual({
      success: false,
      error: 'internal_error',
    });
  });
});

describe('admin cache invalidation (POST target=volunteer-opportunity)', () => {
  const GUID = 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE';
  const OTHER_GUID = '11111111-2222-3333-4444-555555555555';

  // Written from the spec, not from missionGroupRequest: if the page's Groups
  // query drifts, this key stops matching and the test fails.
  const groupsKey = (guid: string) =>
    buildCacheKey('Groups', {
      $filter: `Guid eq guid'${guid}'`,
      $top: '1',
      $expand: 'Campus,GroupType',
      loadAttributes: 'expanded',
    });

  const volunteerArgs = (search: string, secret = 'test-secret') =>
    createArgs(secret, { search });

  /** Fake Redis holding real keys, so we can see what survives a delete. */
  const seedRedis = (keys: string[]) => {
    const store = new Set(keys);
    const del = vi.fn(async (...toDelete: string[]) =>
      toDelete.reduce((n, k) => n + (store.delete(k) ? 1 : 0), 0),
    );
    mocks.redis = { pipeline: vi.fn(), del };
    return { store, del };
  };

  beforeEach(() => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
  });

  it('deletes the exact Groups key the opportunity page reads, so WhatToKnow edits show on the next view', async () => {
    const { store, del } = seedRedis([groupsKey(GUID)]);

    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(del).toHaveBeenCalledWith(groupsKey(GUID), expect.any(String));
    expect(store.has(groupsKey(GUID))).toBe(false);
    expect(readData(response)).toEqual({
      success: true,
      target: 'volunteer-opportunity',
      groupGuid: GUID,
      deletedKeys: 1,
    });
  });

  // The page reads the v2 search; its cached key must clear too.
  it('also deletes the v2 groups search key the page reads', async () => {
    vi.stubEnv('ROCK_API', 'https://rock.example.com/api/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ count: 0, items: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const cached: string[] = [];
    mocks.redis = {
      get: vi.fn(async () => null),
      set: vi.fn(async (key: string) => cached.push(key)),
    };
    // What the opportunity page caches when it reads the group on v2.
    await fetchGroups({ ...missionGroupRequest(GUID), ttl: 60 });
    const [v2Key] = cached;
    expect(v2Key).toMatch(/^rock:v2\/models\/groups\//);

    const { store } = seedRedis([groupsKey(GUID), v2Key]);
    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(store.size).toBe(0);
    expect(readData(response)).toMatchObject({ deletedKeys: 2 });
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('still deletes the v1 key when the v2 search key can’t be built', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(buildV2Search).mockImplementationOnce(() => {
      throw new Error('Unsupported $expand');
    });
    const { store, del } = seedRedis([groupsKey(GUID)]);

    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(del).toHaveBeenCalledWith(groupsKey(GUID));
    expect(store.size).toBe(0);
    expect(readData(response)).toMatchObject({ success: true, deletedKeys: 1 });
  });

  it('uppercases a lowercase GUID — the page loader caches under the uppercase key', async () => {
    const { store } = seedRedis([groupsKey(GUID)]);

    const response = await action(
      volunteerArgs(
        `?target=volunteer-opportunity&groupGuid=${GUID.toLowerCase()}`,
      ),
    );

    expect(store.has(groupsKey(GUID))).toBe(false);
    expect(readData(response)).toMatchObject({
      groupGuid: GUID,
      deletedKeys: 1,
    });
  });

  it('leaves other opportunities and unrelated Groups entries cached', async () => {
    const unrelatedGroupsKey = buildCacheKey('Groups', { $top: '50' });
    const { store, del } = seedRedis([
      groupsKey(GUID),
      groupsKey(OTHER_GUID),
      unrelatedGroupsKey,
    ]);

    await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(del).toHaveBeenCalledTimes(1);
    expect(store.has(groupsKey(OTHER_GUID))).toBe(true);
    expect(store.has(unrelatedGroupsKey)).toBe(true);
    expect(mocks.deleteByPrefix).not.toHaveBeenCalled();
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('reports deletedKeys 0 when the opportunity was not cached', async () => {
    seedRedis([]);

    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(readData(response)).toMatchObject({ success: true, deletedKeys: 0 });
  });

  it.each([
    ['missing', '?target=volunteer-opportunity'],
    ['blank', '?target=volunteer-opportunity&groupGuid='],
    ['not a GUID', '?target=volunteer-opportunity&groupGuid=abc'],
    [
      'truncated GUID',
      '?target=volunteer-opportunity&groupGuid=AAAAAAAA-BBBB-CCCC-DDDD',
    ],
  ])(
    'returns 400 and deletes nothing when groupGuid is %s',
    async (_, search) => {
      const { del } = seedRedis([groupsKey(GUID)]);

      const response = await action(volunteerArgs(search));

      expect(readStatus(response)).toBe(400);
      expect(del).not.toHaveBeenCalled();
    },
  );

  it('rejects target together with id — callers must pick one', async () => {
    const { del } = seedRedis([groupsKey(GUID)]);

    const response = await action(
      volunteerArgs(`?id=10&target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(readStatus(response)).toBe(400);
    expect(del).not.toHaveBeenCalled();
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('returns 401 before any Redis call on a bad secret', async () => {
    const { del } = seedRedis([groupsKey(GUID)]);

    const response = await action(
      volunteerArgs(
        `?target=volunteer-opportunity&groupGuid=${GUID}`,
        'wrong-secret',
      ),
    );

    expect(readStatus(response)).toBe(401);
    expect(del).not.toHaveBeenCalled();
  });

  it('returns 503 instead of reporting success when Redis is unavailable', async () => {
    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(readStatus(response)).toBe(503);
    expect(readData(response)).toEqual({
      success: false,
      error: 'cache_unavailable',
    });
  });

  it('returns a JSON 500 when the Redis delete throws', async () => {
    mocks.redis = {
      pipeline: vi.fn(),
      del: vi.fn().mockRejectedValue(new Error('redis blip')),
    };

    const response = await action(
      volunteerArgs(`?target=volunteer-opportunity&groupGuid=${GUID}`),
    );

    expect(readStatus(response)).toBe(500);
    expect(readData(response)).toEqual({
      success: false,
      error: 'internal_error',
    });
  });
});

describe('admin cache invalidation (POST target=mission-trips)', () => {
  const tripsArgs = (secret = 'test-secret') =>
    createArgs(secret, { search: '?target=mission-trips' });

  beforeEach(() => {
    vi.stubEnv('CACHE_INVALIDATION_SECRET', 'test-secret');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  /** Caches the trips list the way the volunteer page does, at `now`. */
  const cacheTripsListAt = async (now: string) => {
    vi.stubEnv('ROCK_API', 'https://rock.example.com/api/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ count: 0, items: [] }),
      }),
    );
    const cached: string[] = [];
    mocks.redis = {
      get: vi.fn(async () => null),
      set: vi.fn(async (key: string) => cached.push(key)),
    };
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
    await fetchContentItems({ ...missionTripsRequest(), ttl: 60 });
    return cached;
  };

  // A new trip isn't in the cached list, so no item-id clear can reach it.
  it('deletes the trips list the volunteer page cached, even from an earlier "now"', async () => {
    const [tripsKey] = await cacheTripsListAt('2026-12-11T15:00:00Z');
    expect(tripsKey).toMatch(/^rock:v2\/models\/contentchannelitems\//);

    vi.setSystemTime(new Date('2026-12-11T15:42:17Z'));
    const store = new Set([tripsKey]);
    const del = vi.fn(async (...keys: string[]) =>
      keys.reduce((n, k) => n + (store.delete(k) ? 1 : 0), 0),
    );
    mocks.redis = { pipeline: vi.fn(), del };

    const response = await action(tripsArgs());

    expect(store.size).toBe(0);
    expect(readData(response)).toEqual({
      success: true,
      target: 'mission-trips',
      deletedKeys: 1,
    });
  });

  it('reports zero when nothing is cached', async () => {
    mocks.redis = { pipeline: vi.fn(), del: vi.fn(async () => 0) };

    const response = await action(tripsArgs());

    expect(readData(response)).toEqual({
      success: true,
      target: 'mission-trips',
      deletedKeys: 0,
    });
  });

  it('rejects a wrong secret without touching Redis', async () => {
    const del = vi.fn();
    mocks.redis = { pipeline: vi.fn(), del };

    const response = await action(tripsArgs('wrong'));

    expect(readStatus(response)).toBe(401);
    expect(del).not.toHaveBeenCalled();
  });

  it('returns 503 when Redis is unavailable', async () => {
    mocks.redis = null;

    const response = await action(tripsArgs());

    expect(readStatus(response)).toBe(503);
  });

  it('returns 500 when the delete fails', async () => {
    mocks.redis = {
      pipeline: vi.fn(),
      del: vi.fn().mockRejectedValue(new Error('down')),
    };

    const response = await action(tripsArgs());

    expect(readStatus(response)).toBe(500);
    expect(readData(response)).toEqual({
      success: false,
      error: 'internal_error',
    });
  });
});

describe('admin content cache preview (GET loader)', () => {
  it('returns 401 before touching redis when the secret is missing or wrong', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await loader(createLoaderArgs('wrong-secret'));

    expect(readStatus(response)).toBe(401);
    expect(readData(response)).toEqual({
      success: false,
      error: 'Unauthorized',
    });
    expect(mocks.collectItemCacheFootprint).not.toHaveBeenCalled();
  });

  it('returns 400 when id is missing', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await loader(createLoaderArgs('test-secret', ''));

    expect(readStatus(response)).toBe(400);
    expect(readData(response)).toEqual({
      success: false,
      error: 'Missing required field: id',
    });
  });

  it('returns 400 when id is not numeric', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await loader(createLoaderArgs('test-secret', '?id=abc'));

    expect(readStatus(response)).toBe(400);
    expect(readData(response)).toEqual({
      success: false,
      error: 'Invalid id',
    });
  });

  it('returns 503 and never calls the collector when redis is null', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';

    const response = await loader(createLoaderArgs());

    expect(readStatus(response)).toBe(503);
    expect(readData(response)).toEqual({
      success: false,
      error: 'cache_unavailable',
    });
    expect(mocks.collectItemCacheFootprint).not.toHaveBeenCalled();
  });

  it('returns the full preview shape on success', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    mocks.redis = { pipeline: vi.fn().mockReturnValue(fakePipeline([1, 0])) };
    mocks.collectItemCacheFootprint.mockResolvedValue({
      itemIds: ['10', '20'],
      descendantIds: ['20'],
      cacheKeys: [
        'rock:ContentChannelItems:aaa',
        'rock:ContentChannelItems:bbb',
      ],
      indexKeys: ['cfitem:10', 'cfchildren:10', 'cfitem:20', 'cfchildren:20'],
    });

    const response = await loader(createLoaderArgs());

    expect(readStatus(response)).toBe(200);
    expect(readData(response)).toEqual({
      success: true,
      id: '10',
      itemIds: ['10', '20'],
      descendantIds: ['20'],
      indexedCacheKeyCount: 2,
      liveCacheKeyCount: 1,
      indexKeyCount: 4,
      cacheKeys: [
        'rock:ContentChannelItems:aaa',
        'rock:ContentChannelItems:bbb',
      ],
      cacheKeysTruncated: false,
    });
    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });

  it('truncates cacheKeys past 100 and flags cacheKeysTruncated', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    const manyKeys = Array.from({ length: 150 }, (_, i) => `rock:Foo:${i}`);
    mocks.redis = {
      pipeline: vi.fn().mockReturnValue(fakePipeline(manyKeys.map(() => 1))),
    };
    mocks.collectItemCacheFootprint.mockResolvedValue({
      itemIds: ['10'],
      descendantIds: [],
      cacheKeys: manyKeys,
      indexKeys: ['cfitem:10', 'cfchildren:10'],
    });

    const response = await loader(createLoaderArgs());
    const body = readData(response) as {
      cacheKeys: string[];
      cacheKeysTruncated: boolean;
      indexedCacheKeyCount: number;
    };

    expect(body.cacheKeys).toHaveLength(100);
    expect(body.cacheKeysTruncated).toBe(true);
    expect(body.indexedCacheKeyCount).toBe(150);
  });

  it('returns a JSON 500 instead of a rejected promise when the footprint collector rejects', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    mocks.redis = { pipeline: vi.fn() };
    mocks.collectItemCacheFootprint.mockRejectedValue(new Error('redis blip'));

    const response = await loader(createLoaderArgs());

    expect(readStatus(response)).toBe(500);
    expect(readData(response)).toEqual({
      success: false,
      error: 'internal_error',
    });
  });

  it('sets Cache-Control: no-store on a successful preview response', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    mocks.redis = { pipeline: vi.fn().mockReturnValue(fakePipeline([])) };
    mocks.collectItemCacheFootprint.mockResolvedValue({
      itemIds: ['10'],
      descendantIds: [],
      cacheKeys: [],
      indexKeys: ['cfitem:10', 'cfchildren:10'],
    });

    const response = await loader(createLoaderArgs());

    expect(readHeaders(response)).toMatchObject({
      'Cache-Control': 'no-store',
      Vary: 'x-cache-secret',
    });
  });

  it('never calls invalidateItem — the loader only previews', async () => {
    process.env.CACHE_INVALIDATION_SECRET = 'test-secret';
    mocks.redis = { pipeline: vi.fn().mockReturnValue(fakePipeline([])) };
    mocks.collectItemCacheFootprint.mockResolvedValue({
      itemIds: ['10'],
      descendantIds: [],
      cacheKeys: [],
      indexKeys: ['cfitem:10', 'cfchildren:10'],
    });

    await loader(createLoaderArgs());

    expect(mocks.invalidateItem).not.toHaveBeenCalled();
  });
});
