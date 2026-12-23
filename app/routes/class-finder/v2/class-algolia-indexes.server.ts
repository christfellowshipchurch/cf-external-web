import { getServerAlgoliaIndexes } from '~/lib/.server/algolia-indexes.server';
import { type AlgoliaIndexMap, getAlgoliaIndexes } from '~/lib/algolia-indexes';

/**
 * TEMPORARY, remove at launch (CFDP-4665): the flag alone picks the classes
 * index, whatever `ALGOLIA_INDEX_ENV` says. The new class pages read
 * `dev_webv3_classes`, in production too, because only it has the workshop,
 * date and on demand fields. Today's class pages read `prod_webv3_classes`.
 * Every other index stays the same.
 */
export function getClassAlgoliaIndexes(
  groupFinderV2: boolean,
): AlgoliaIndexMap {
  return {
    ...getServerAlgoliaIndexes(),
    classes: getAlgoliaIndexes(groupFinderV2 ? 'dev' : 'prod').classes,
  };
}
