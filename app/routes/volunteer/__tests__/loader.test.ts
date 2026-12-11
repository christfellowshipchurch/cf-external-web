import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { LoaderFunctionArgs } from 'react-router';

vi.mock('~/lib/.server/rock-content-items', () => ({
  fetchContentItems: vi.fn(),
}));

vi.mock('../dream-team-buckets.server', () => ({
  fetchDreamTeamBuckets: vi.fn(),
}));

vi.mock('~/lib/.server/algolia-indexes.server', () => ({
  getServerAlgoliaIndexes: () => ({}),
}));

import { fetchContentItems } from '~/lib/.server/rock-content-items';
import { missionTripsRequest } from '../mission-trips.server';
import { fetchDreamTeamBuckets } from '../dream-team-buckets.server';
import { loader, type LoaderReturnType } from '../loader';

const mockFetchContentItems = fetchContentItems as ReturnType<typeof vi.fn>;
const mockFetchBuckets = fetchDreamTeamBuckets as ReturnType<typeof vi.fn>;

const ROCK_BUCKET = {
  name: 'Welcome & Experience',
  description: 'Welcome guests.',
  tag: 'Front-Facing',
  image: 'https://cdn.example.com/GetImage.ashx?guid=x',
  pathname: '/volunteer/church/aaaa',
};

async function runLoader(): Promise<LoaderReturnType> {
  const response = (await loader({
    request: new Request('https://example.com/volunteer'),
  } as LoaderFunctionArgs)) as Response;
  return response.json();
}

beforeEach(() => {
  vi.clearAllMocks();
  mockFetchContentItems.mockResolvedValue([]);
});

describe('volunteer loader dreamTeamBuckets', () => {
  it('puts the Christmas card first, linking to the public Rock sign-up', async () => {
    mockFetchBuckets.mockResolvedValueOnce([ROCK_BUCKET]);

    const { dreamTeamBuckets } = await runLoader();

    expect(dreamTeamBuckets).toHaveLength(2);
    expect(dreamTeamBuckets[0]).toMatchObject({
      name: 'Volunteer This Christmas',
      theme: 'christmas',
      pathname: 'https://rock.christfellowship.church/page/6159',
    });
    expect(dreamTeamBuckets[1]).toEqual(ROCK_BUCKET);
  });

  it('still shows the Christmas card when the Rock bucket fetch comes back empty', async () => {
    // fetchDreamTeamBuckets returns [] when Rock fails.
    mockFetchBuckets.mockResolvedValueOnce([]);

    const { dreamTeamBuckets } = await runLoader();

    expect(dreamTeamBuckets.map((b) => b.name)).toEqual([
      'Volunteer This Christmas',
    ]);
  });
});

describe('volunteer loader volunteerTrips', () => {
  // The admin "Clear mission trips" button deletes the key built from this request.
  it('reads trips with the request the admin cache clear targets', async () => {
    mockFetchContentItems.mockResolvedValueOnce([]);
    mockFetchBuckets.mockResolvedValueOnce([]);

    await runLoader();

    expect(mockFetchContentItems).toHaveBeenCalledWith(missionTripsRequest());
  });

  it('still renders the page with no trips when the mission-trips fetch rejects', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchContentItems.mockRejectedValueOnce(new Error('Rock down'));
    mockFetchBuckets.mockResolvedValueOnce([ROCK_BUCKET]);

    const { volunteerTrips, dreamTeamBuckets } = await runLoader();

    expect(volunteerTrips).toEqual({});
    expect(dreamTeamBuckets).toHaveLength(2);
  });

  it('groups trips by country', async () => {
    mockFetchContentItems.mockResolvedValueOnce([
      {
        id: '7',
        title: 'Kenya Trip',
        content: 'Serve in Nairobi',
        attributeValues: { country: { value: 'Kenya' } },
      },
    ]);
    mockFetchBuckets.mockResolvedValueOnce([]);

    const { volunteerTrips } = await runLoader();

    expect(Object.keys(volunteerTrips)).toEqual(['Kenya']);
    expect(volunteerTrips.Kenya[0]).toMatchObject({
      id: 7,
      title: 'Kenya Trip',
    });
  });
});
