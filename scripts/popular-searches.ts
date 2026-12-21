/**
 * Shows how the Groups Finder 2.0 popular-search list is filling up
 * (CFDP-4670). Read-only.
 *
 *   REDIS_URL=... pnpm popular-searches [--env production|preview|development]
 *
 * Reads production's counts by default. Needs that environment's REDIS_URL.
 */
import redis from '../app/lib/.server/redis-config';
import {
  pickPopularSearches,
  POPULAR_SEARCH_DAYS,
  POPULAR_SEARCH_MIN_COUNT,
  readPopularSearchCounts,
} from '../app/routes/group-finder/popular-searches.server';
import { POPULAR_GROUP_SEARCHES } from '../app/routes/group-finder/v2/popular-searches';

const envFlag = process.argv.indexOf('--env');
const env = envFlag >= 0 ? process.argv[envFlag + 1] : 'production';

async function main() {
  if (!process.env.REDIS_URL || !redis) {
    console.error('Set REDIS_URL to the Redis you want to read.');
    process.exitCode = 1;
    return;
  }

  const counts = await readPopularSearchCounts(env);
  const shown = pickPopularSearches(counts);
  const staticSlots = shown.filter(
    (term) => (counts.get(term) ?? 0) < POPULAR_SEARCH_MIN_COUNT,
  ).length;

  const rows = [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([term, searches]) => ({
      term,
      searches,
      onFinder: shown.includes(term) ? 'yes' : '',
    }));

  console.warn(
    `Popular group searches, ${env}, last ${POPULAR_SEARCH_DAYS} days. ` +
      `A term needs ${POPULAR_SEARCH_MIN_COUNT} searches to show.\n`,
  );
  // eslint-disable-next-line no-console
  if (rows.length) console.table(rows);
  else console.warn('No searches counted yet.');
  console.warn(`\nFinder shows: ${shown.join(', ')}`);
  console.warn(
    `${staticSlots} of ${POPULAR_GROUP_SEARCHES.length} chips still come from the static list.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => redis?.disconnect());
