import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  loaderData: {} as Record<string, unknown>,
  configure: vi.fn(),
}));

vi.mock('react-router', async () => {
  const actual =
    await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useLoaderData: () => mocks.loaderData };
});

// A group that "sprots" matches only through a typo, as Algolia returns it.
const sportsTypoHit = {
  objectID: 'group-1',
  title: 'Pickleball Group',
  summary: '',
  campusName: 'Jupiter',
  coverImage: { sources: [] },
  leaders: null,
  topics: ['Sports'],
  groupFor: 'Anyone',
  _geoloc: null,
  _rankingInfo: { nbTypos: 1 },
  _highlightResult: {
    topics: [
      {
        value: '__ais-highlight__Sports__/ais-highlight__',
        matchLevel: 'full',
      },
    ],
  },
};

// No network: every search comes back empty, except "sprots" with typo
// tolerance on.
vi.mock('algoliasearch/lite', () => ({
  liteClient: () => ({
    // InstantSearch sends an array; the 2.0 wrapper sends `{ requests }`.
    search: (requests: unknown[] | { requests: unknown[] }) =>
      Promise.resolve({
        results: (Array.isArray(requests) ? requests : requests.requests).map(
          (request) => {
            const { params = {} } = request as {
              params?: { query?: string; typoTolerance?: boolean };
            };
            const typoHits =
              params.query === 'sprots' && params.typoTolerance !== false
                ? [sportsTypoHit]
                : [];
            return {
              hits: typoHits,
              nbHits: typoHits.length,
              page: 0,
              nbPages: typoHits.length,
              hitsPerPage: 12,
              processingTimeMS: 1,
              query: params.query ?? '',
              params: '',
              exhaustiveNbHits: true,
            };
          },
        ),
      }),
  }),
}));

// Records the search params GroupSearch hands InstantSearch on the client.
vi.mock('react-instantsearch', async () => {
  const actual = await vi.importActual<typeof import('react-instantsearch')>(
    'react-instantsearch',
  );
  return {
    ...actual,
    Configure: (props: Parameters<typeof actual.Configure>[0]) => {
      mocks.configure(props);
      return <actual.Configure {...props} />;
    },
  };
});

import { NavbarVisibilityProvider } from '~/providers/navbar-visibility-context';

import { LOCATION_PROMPT_SEEN_KEY } from '../../v2/location-prompt-seen';
import { GroupSearch } from '../group-search.partial';
import { DEFAULT_GROUP_FILTER_LISTS } from '../../v2/group-filter-options';

describe('GroupSearch client search params', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Not a first visit, so the location pop-up doesn't cover the page.
    localStorage.setItem(LOCATION_PROMPT_SEEN_KEY, 'true');
    // The 2.0 header constructs one with `new`.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // jsdom has no scrollIntoView; a search in the URL scrolls to the results.
  Element.prototype.scrollIntoView ??= () => {};

  it.each([
    {
      flag: 'on',
      groupFinderV2: true,
      expected: [
        'leaders.firstName',
        'leaders.lastName',
        'topics',
        'peopleWhoAre',
        'groupFor',
        'title',
        'summary',
        'campusName',
        'meetingLocation',
      ],
      hitsPerPage: 24,
    },
    {
      flag: 'off',
      groupFinderV2: false,
      expected: undefined,
      hitsPerPage: 12,
    },
  ])(
    'asks for $hitsPerPage groups, and match-note highlights only in 2.0, with the flag $flag',
    async ({ groupFinderV2, expected, hitsPerPage }) => {
      mocks.loaderData = {
        ALGOLIA_APP_ID: 'app',
        ALGOLIA_SEARCH_API_KEY: 'key',
        algoliaIndexes: { groups: 'test_groups', locations: 'test_locations' },
        serverState: { initialResults: {} },
        minMaxAgeValues: [],
        campusCityByName: {},
        campusGeoByName: {},
        googleMapsBrowserKey: null,
        showGroupsLaunchNotify: false,
        groupFinderV2,
        filterLists: DEFAULT_GROUP_FILTER_LISTS,
        popularSearches: ['Prayer'],
      };

      const router = createMemoryRouter(
        [
          {
            path: '/group-finder',
            element: (
              <NavbarVisibilityProvider>
                <GroupSearch />
              </NavbarVisibilityProvider>
            ),
          },
        ],
        { initialEntries: ['/group-finder?q=marcus'] },
      );
      render(<RouterProvider router={router} />);

      await waitFor(() => expect(mocks.configure).toHaveBeenCalled());
      const main = mocks.configure.mock.calls.at(-1)![0];
      expect(main.query).toBe('marcus');
      expect(main.attributesToHighlight).toEqual(expected);
      expect(main.hitsPerPage).toBe(hitsPerPage);
    },
  );

  it('turns typo tolerance off for "Search instead for" until the search changes', async () => {
    mocks.loaderData = {
      ALGOLIA_APP_ID: 'app',
      ALGOLIA_SEARCH_API_KEY: 'key',
      algoliaIndexes: { groups: 'test_groups', locations: 'test_locations' },
      serverState: { initialResults: {} },
      minMaxAgeValues: [],
      campusCityByName: {},
      campusGeoByName: {},
      googleMapsBrowserKey: null,
      showGroupsLaunchNotify: false,
      groupFinderV2: true,
      filterLists: DEFAULT_GROUP_FILTER_LISTS,
      popularSearches: ['Prayer'],
    };
    // First paint from the loader: "sprots" found Sports groups by a typo.
    mocks.loaderData.serverState = {
      initialResults: {
        test_groups: {
          state: { index: 'test_groups', query: 'sprots' },
          results: [
            {
              hits: [sportsTypoHit],
              nbHits: 1,
              page: 0,
              nbPages: 1,
              hitsPerPage: 12,
              processingTimeMS: 1,
              query: 'sprots',
              params: '',
              exhaustiveNbHits: true,
            },
          ],
        },
      },
    };
    const router = createMemoryRouter(
      [
        {
          path: '/group-finder',
          element: (
            <NavbarVisibilityProvider>
              <GroupSearch />
            </NavbarVisibilityProvider>
          ),
        },
      ],
      { initialEntries: ['/group-finder?q=sprots'] },
    );
    render(<RouterProvider router={router} />);
    const lastConfigure = () => mocks.configure.mock.calls.at(-1)![0];

    const searchInstead = await screen.findByRole('button', {
      name: 'Search instead for sprots',
    });
    expect(screen.getByText(/Showing results for/).textContent).toBe(
      'Showing results for Sports',
    );
    expect(lastConfigure()).not.toHaveProperty('typoTolerance');

    fireEvent.click(searchInstead);
    await waitFor(() => expect(lastConfigure().typoTolerance).toBe(false));
    await waitFor(() =>
      expect(screen.queryByText(/Showing results for/)).toBeNull(),
    );

    await act(() => router.navigate('/group-finder?q=golf'));
    await waitFor(() => expect(lastConfigure().query).toBe('golf'));
    expect(lastConfigure()).not.toHaveProperty('typoTolerance');

    // Back to the misspelled search corrects typos again.
    await act(() => router.navigate('/group-finder?q=sprots'));
    await waitFor(() => expect(lastConfigure().query).toBe('sprots'));
    expect(lastConfigure()).not.toHaveProperty('typoTolerance');
  });

  it.each([
    { flag: 'on', groupFinderV2: true },
    { flag: 'off', groupFinderV2: false },
  ])(
    'offers location on the first visit only with the flag on ($flag)',
    async ({ groupFinderV2 }) => {
      localStorage.clear();
      vi.stubGlobal('navigator', {
        ...navigator,
        userAgent: navigator.userAgent,
        geolocation: {
          getCurrentPosition: (
            ok: (position: {
              coords: { latitude: number; longitude: number };
            }) => void,
          ) => ok({ coords: { latitude: 26.9, longitude: -80.1 } }),
        },
      });
      mocks.loaderData = {
        ALGOLIA_APP_ID: 'app',
        ALGOLIA_SEARCH_API_KEY: 'key',
        algoliaIndexes: { groups: 'test_groups', locations: 'test_locations' },
        serverState: { initialResults: {} },
        minMaxAgeValues: [],
        campusCityByName: {},
        campusGeoByName: {},
        googleMapsBrowserKey: null,
        showGroupsLaunchNotify: false,
        groupFinderV2,
        filterLists: DEFAULT_GROUP_FILTER_LISTS,
        popularSearches: ['Prayer'],
      };
      const router = createMemoryRouter(
        [
          {
            path: '/group-finder',
            element: (
              <NavbarVisibilityProvider>
                <GroupSearch />
              </NavbarVisibilityProvider>
            ),
          },
        ],
        { initialEntries: ['/group-finder'] },
      );
      render(<RouterProvider router={router} />);
      await waitFor(() => expect(mocks.configure).toHaveBeenCalled());

      if (!groupFinderV2) {
        expect(screen.queryByText('See groups closest to you')).toBeNull();
        return;
      }
      fireEvent.click(
        await screen.findByRole('button', { name: 'Use my location' }),
      );
      // The search gets the location, which is what puts miles on the cards.
      await waitFor(() =>
        expect(mocks.configure.mock.calls.at(-1)![0].aroundLatLng).toBe(
          '26.9, -80.1',
        ),
      );
      // Showing distances must not hide groups past the 10-mile default.
      expect(mocks.configure.mock.calls.at(-1)![0].aroundRadius).toBe('all');
    },
  );
});
