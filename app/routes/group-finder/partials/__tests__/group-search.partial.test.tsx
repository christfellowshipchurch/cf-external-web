import { render, waitFor } from '@testing-library/react';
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

// No network: every search comes back empty.
vi.mock('algoliasearch/lite', () => ({
  liteClient: () => ({
    // InstantSearch sends an array; the 2.0 wrapper sends `{ requests }`.
    search: (requests: unknown[] | { requests: unknown[] }) =>
      Promise.resolve({
        results: (Array.isArray(requests) ? requests : requests.requests).map(
          () => ({
            hits: [],
            nbHits: 0,
            page: 0,
            nbPages: 0,
            hitsPerPage: 12,
            processingTimeMS: 1,
            query: '',
            params: '',
            exhaustiveNbHits: true,
          }),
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
    Configure: (props: Record<string, unknown>) => {
      mocks.configure(props);
      return null;
    },
  };
});

import { NavbarVisibilityProvider } from '~/providers/navbar-visibility-context';

import { GroupSearch } from '../group-search.partial';

describe('GroupSearch client search params', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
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
      ],
    },
    { flag: 'off', groupFinderV2: false, expected: undefined },
  ])(
    'asks for match-note highlights only with the flag $flag',
    async ({ groupFinderV2, expected }) => {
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
    },
  );
});
