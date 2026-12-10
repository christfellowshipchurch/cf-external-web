import { fetchContentItems } from '~/lib/.server/rock-content-items';
import { LoaderFunctionArgs } from 'react-router';
import { Trip, VolunteerAtChurchResource } from './types';
import { createImageUrlFromGuid } from '~/lib/utils';
import { getCoordinatesForCountry } from './country-coordinates';
import { ContentChannelIds, toPublicRockUrl } from '~/lib/rock-config';
import { fetchDreamTeamBuckets } from './dream-team-buckets.server';
import { getServerAlgoliaIndexes } from '~/lib/.server/algolia-indexes.server';
import type { AlgoliaIndexMap } from '~/lib/algolia-indexes';

const MISSION_TRIPS_CONTENT_CHANNEL_ID = ContentChannelIds.missionTrips;

// Seasonal card shown before the Rock Dream Team buckets; static so it survives a Rock failure.
const CHRISTMAS_DREAM_TEAM_CARD: VolunteerAtChurchResource = {
  name: 'Volunteer This Christmas',
  description: 'Join the Christmas Volunteers at your location.',
  tag: 'Christmas',
  image: '/assets/images/volunteer/christmas-dream-team.webp',
  pathname: toPublicRockUrl('https://rock.gocf.org/page/6159'),
  theme: 'christmas',
};

// Returns [] when Rock fails, so the rest of the volunteer page still renders.
const fetchVolunteerTrips = async () => {
  try {
    const rawTrips = await fetchContentItems({
      endpoint: 'ContentChannelItems',
      filterByDateRange: true,
      queryParams: {
        $filter: `ContentChannelId eq ${MISSION_TRIPS_CONTENT_CHANNEL_ID}`,
        loadAttributes: 'simple',
      },
    });

    if (!rawTrips) return [];
    return Array.isArray(rawTrips) ? rawTrips : [rawTrips];
  } catch (error) {
    console.error('Error fetching volunteer mission trips:', error);
    return [];
  }
};

export type LoaderReturnType = {
  volunteerTrips: Record<string, Trip[]>;
  dreamTeamBuckets: VolunteerAtChurchResource[];
  ALGOLIA_APP_ID: string;
  ALGOLIA_SEARCH_API_KEY: string;
  algoliaIndexes: AlgoliaIndexMap;
};

export async function loader({ request: _request }: LoaderFunctionArgs) {
  const [fetchedTrips, dreamTeamBuckets] = await Promise.all([
    fetchVolunteerTrips(),
    fetchDreamTeamBuckets(),
  ]);

  const volunteerTripsList: Trip[] = fetchedTrips.map(
    (item: {
      id: string;
      title: string;
      content: string;
      attributeValues?: {
        image?: { value: string };
        tripDate?: { value: string };
        missionsUrl?: { value: string };
        country?: { value: string };
      };
    }) => {
      const country = item.attributeValues?.country?.value || '';
      const resolvedCoordinates = getCoordinatesForCountry(country);
      return {
        id: Number(item.id) || 0,
        title: item.title,
        description: item.content,
        image: item.attributeValues?.image?.value
          ? createImageUrlFromGuid(item.attributeValues.image.value)
          : '',
        country,
        tripDate: item.attributeValues?.tripDate?.value || '',
        missionsUrl: item.attributeValues?.missionsUrl?.value || '',
        coordinates: resolvedCoordinates ?? undefined,
      };
    },
  );

  const groupedTrips = volunteerTripsList.reduce(
    (acc: Record<string, Trip[]>, trip: Trip) => {
      const country = trip.country;
      if (!acc[country]) {
        acc[country] = [];
      }
      acc[country].push(trip);
      return acc;
    },
    {} as Record<string, Trip[]>,
  );

  return Response.json({
    volunteerTrips: groupedTrips,
    dreamTeamBuckets: [CHRISTMAS_DREAM_TEAM_CARD, ...dreamTeamBuckets],
    ALGOLIA_APP_ID: process.env.ALGOLIA_APP_ID ?? '',
    ALGOLIA_SEARCH_API_KEY: process.env.ALGOLIA_SEARCH_API_KEY ?? '',
    algoliaIndexes: getServerAlgoliaIndexes(),
  } satisfies LoaderReturnType);
}
