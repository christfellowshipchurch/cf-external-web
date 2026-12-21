import redis from '~/lib/.server/redis-config';

import {
  POPULAR_GROUP_SEARCHES,
  POPULAR_SEARCH_COUNT,
  toPopularSearchTerm,
} from './v2/popular-searches';

/** Days of searches the popular list follows. */
export const POPULAR_SEARCH_DAYS = 30;
/** Searches a term needs in that window before it can show as a chip. */
export const POPULAR_SEARCH_MIN_COUNT = 5;
const TOP_LIST_TTL_SECONDS = 60 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Each environment counts in its own keys, so preview and local searches
 * never reach production's list.
 */
export const popularSearchEnv = (): string =>
  process.env.VERCEL_ENV || process.env.NODE_ENV || 'development';

/** One sorted set per UTC day (term -> searches), so old days age out. */
const dayKey = (env: string, date: Date) =>
  `groupfinder:popular:${env}:day:${date.toISOString().slice(0, 10)}`;
const topListKey = (env: string) => `groupfinder:popular:${env}:top`;

/** Adds one search for a term from `toPopularSearchTerm`. Never throws. */
export async function recordPopularSearch(term: string): Promise<void> {
  if (!redis) return;
  const key = dayKey(popularSearchEnv(), new Date());
  try {
    await redis
      .multi()
      .zincrby(key, 1, term)
      .expire(key, (POPULAR_SEARCH_DAYS + 1) * 24 * 60 * 60)
      .exec();
  } catch (error) {
    console.error('[popular-searches] count failed', error);
  }
}

/** Searches per term over the last `POPULAR_SEARCH_DAYS` days. */
export async function readPopularSearchCounts(
  env = popularSearchEnv(),
  now = new Date(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!redis) return counts;

  const pipeline = redis.pipeline();
  for (let day = 0; day < POPULAR_SEARCH_DAYS; day++) {
    pipeline.zrange(
      dayKey(env, new Date(now.getTime() - day * DAY_MS)),
      0,
      -1,
      'WITHSCORES',
    );
  }
  for (const [error, result] of (await pipeline.exec()) ?? []) {
    if (error) throw error;
    const pairs = Array.isArray(result) ? (result as string[]) : [];
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      const searches = Number(pairs[i + 1]);
      if (Number.isFinite(searches)) {
        counts.set(pairs[i], (counts.get(pairs[i]) ?? 0) + searches);
      }
    }
  }
  return counts;
}

/**
 * The chips to show: counted terms with enough searches, most searched first,
 * then the fallback chips until the list is full.
 */
export function pickPopularSearches(counts: Map<string, number>): string[] {
  const counted = [...counts]
    .filter(
      ([term, searches]) =>
        searches >= POPULAR_SEARCH_MIN_COUNT &&
        // Drops a term no longer on the word list.
        toPopularSearchTerm(term) === term,
    )
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([term]) => term);

  return [...new Set([...counted, ...POPULAR_GROUP_SEARCHES])].slice(
    0,
    POPULAR_SEARCH_COUNT,
  );
}

/**
 * The finder's popular searches, cached for an hour. Falls back to the static
 * chips when Redis is missing or fails; never throws.
 */
export async function fetchPopularSearches(): Promise<string[]> {
  if (!redis) return [...POPULAR_GROUP_SEARCHES];
  const env = popularSearchEnv();
  try {
    const cached: unknown = JSON.parse(
      (await redis.get(topListKey(env))) ?? 'null',
    );
    if (
      Array.isArray(cached) &&
      cached.length > 0 &&
      cached.every((term) => typeof term === 'string')
    ) {
      return cached;
    }

    const list = pickPopularSearches(await readPopularSearchCounts(env));
    await redis.set(
      topListKey(env),
      JSON.stringify(list),
      'EX',
      TOP_LIST_TTL_SECONDS,
    );
    return list;
  } catch (error) {
    console.error(
      '[popular-searches] read failed; using the static list',
      error,
    );
    return [...POPULAR_GROUP_SEARCHES];
  }
}
