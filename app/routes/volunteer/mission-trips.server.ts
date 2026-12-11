import type { FetchRockDataOptions } from '~/lib/.server/fetch-rock-data';
import { ContentChannelIds } from '~/lib/rock-config';

/**
 * The volunteer page's mission trips read. Shared with the admin cache
 * endpoint (`target=mission-trips`) so both build the same cache key.
 */
export const missionTripsRequest = () =>
  ({
    endpoint: 'ContentChannelItems',
    filterByDateRange: true,
    queryParams: {
      $filter: `ContentChannelId eq ${ContentChannelIds.missionTrips}`,
      loadAttributes: 'simple',
    },
  }) satisfies FetchRockDataOptions;
