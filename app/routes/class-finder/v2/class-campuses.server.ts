import type { Algoliasearch } from 'algoliasearch';

import {
  type ClassCampus,
  type LocationRecord,
  toClassCampuses,
} from './class-campuses';

/** Never throws: without it, the pickers list the campuses that have classes. */
export async function fetchClassCampuses(
  client: Pick<Algoliasearch, 'searchSingleIndex'>,
  indexName: string,
): Promise<ClassCampus[]> {
  try {
    const { hits } = await client.searchSingleIndex<LocationRecord>({
      indexName,
      searchParams: {
        query: '',
        hitsPerPage: 100,
        attributesToRetrieve: ['campusName', 'order', '_geoloc'],
        attributesToHighlight: [],
      },
    });
    return toClassCampuses(hits);
  } catch (error) {
    console.error('[class-finder] campus fetch failed', error);
    return [];
  }
}
