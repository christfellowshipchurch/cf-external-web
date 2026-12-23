import { getServerAlgoliaIndexes } from '~/lib/.server/algolia-indexes.server';
import { type AlgoliaIndexMap, getAlgoliaIndexes } from '~/lib/algolia-indexes';

/**
 * TEMPORARY, remove at launch (CFDP-4665): the new class pages read
 * `dev_webv3_classes` while they're being built, because only it has the
 * workshop, date and on demand fields. Every other index stays the same, and
 * so do today's class pages. Production never reads it, even with the flag on.
 */
export function getClassAlgoliaIndexes(
  groupFinderV2: boolean,
): AlgoliaIndexMap {
  const indexes = getServerAlgoliaIndexes();
  return groupFinderV2 && process.env.VERCEL_ENV !== 'production'
    ? { ...indexes, classes: getAlgoliaIndexes('dev').classes }
    : indexes;
}
