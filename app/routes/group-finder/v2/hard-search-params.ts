import { escapeAlgoliaFilterString } from '~/components/finders/finder-algolia.utils';

import {
  GROUP_FINDER_DEFAULT_RADIUS,
  GROUP_FINDER_RADIUS_STOPS,
  type GroupFinderUrlState,
} from '../group-finder-url-state';

const METERS_PER_MILE = 1609.344;
/** The "50+ mi" stop. */
export const NO_LIMIT_RADIUS = GROUP_FINDER_RADIUS_STOPS[3];

/** `meetingType` values Algolia uses for groups that meet by video. */
const ONLINE_MEETING_TYPES = ['Virtual', 'Online'];

/** The radius the distance control shows: the URL's, else the 10 mi default. */
export function getGroupFinderRadius(urlState: GroupFinderUrlState): number {
  return urlState.radius ?? GROUP_FINDER_DEFAULT_RADIUS;
}

export function isNoLimitRadius(radius: number): boolean {
  return radius === NO_LIMIT_RADIUS;
}

/**
 * Groups Finder 2.0 limits that hide groups instead of ranking them: distance
 * radius, Online only and "Only groups from this campus". They go in Algolia
 * `filters` and geo params, which the soft-filter client leaves alone.
 *
 * - Online only drops the starting point, so the radius no longer applies.
 * - The radius applies only with a starting point; 50+ mi means no limit.
 * - Campus only uses the picked campus (the picker allows one).
 */
export function buildGroupFinderV2HardParams(
  urlState: GroupFinderUrlState,
  ageFilter: string | undefined,
): {
  filters?: string;
  aroundLatLng?: string;
  aroundRadius: number | 'all';
} {
  const clauses: string[] = [];
  if (ageFilter) clauses.push(`(${ageFilter})`);
  if (urlState.onlineOnly) {
    clauses.push(
      `(${ONLINE_MEETING_TYPES.map((type) => `meetingType:"${type}"`).join(' OR ')})`,
    );
  }
  const campus = urlState.refinementList?.campusName?.[0];
  if (urlState.campusOnly && campus) {
    clauses.push(`campusName:"${escapeAlgoliaFilterString(campus)}"`);
  }

  const hasStartingPoint =
    !urlState.onlineOnly &&
    urlState.lat != null &&
    urlState.lng != null &&
    Number.isFinite(urlState.lat) &&
    Number.isFinite(urlState.lng);
  const radius = getGroupFinderRadius(urlState);

  return {
    filters: clauses.length > 0 ? clauses.join(' AND ') : undefined,
    aroundLatLng: hasStartingPoint
      ? `${urlState.lat}, ${urlState.lng}`
      : undefined,
    aroundRadius:
      hasStartingPoint && !isNoLimitRadius(radius)
        ? Math.round(radius * METERS_PER_MILE)
        : 'all',
  };
}
