import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  renderWithRouter,
  screen,
  userEvent,
  waitFor,
  within,
} from '~/test-utils/render';

type SearchRequest = {
  indexName: string;
  params?: { query?: string; facetFilters?: (string | string[])[] };
};

const { search, loaderData } = vi.hoisted(() => ({
  search: vi.fn(),
  loaderData: {
    ALGOLIA_APP_ID: 'app',
    ALGOLIA_SEARCH_API_KEY: 'key',
    algoliaIndexes: { classes: 'test_classes' },
    serverState: { initialResults: {} },
    rockCoverImagesByPath: {},
    interestOnlyHits: [] as unknown[],
    campuses: [
      {
        name: 'Christ Fellowship Español Jupiter',
        geo: { lat: 26.93, lng: -80.11 },
      },
      { name: 'Okeechobee', geo: { lat: 27.24, lng: -80.83 } },
      { name: 'Jupiter', geo: { lat: 26.93, lng: -80.12 } },
    ],
    groupFinderV2: true,
    nextJourneys: [
      { campus: 'Boca Raton', startsAt: '2027-01-03T09:00' },
      { campus: 'Jupiter', startsAt: '2027-01-10T10:30' },
    ],
    isJourneyCardOn: true,
    now: '2026-12-23T17:00:00.000Z',
  },
}));

vi.mock('algoliasearch/lite', () => ({ liteClient: () => ({ search }) }));
vi.mock('react-router', async () => ({
  ...(await vi.importActual<typeof import('react-router')>('react-router')),
  useLoaderData: () => loaderData,
}));

import { ClassFinderV2Page } from '../class-finder-v2';

const session = (id: string, name: string, campus: string, topic: string) => ({
  objectID: id,
  title: name,
  classType: name,
  pathName: name.toLowerCase().replaceAll(' ', '-'),
  campus,
  topic,
  language: 'English',
  format: 'In Person',
  schedule: 'Tuesday at 6:30 PM',
  frequency: 'Weekly',
  startDateTime: '2027-01-05T18:30:00',
  endDateTime: '2027-03-02T18:30:00',
  summary: '',
  subtitle: '',
  coverImage: { sources: [{ uri: 'https://example.com/a.jpg' }] },
});

const SESSIONS = [
  session('1', 'Celebrate Recovery', 'Jupiter', 'Care & Recovery'),
  session('2', 'Celebrate Recovery', 'Okeechobee', 'Care & Recovery'),
  {
    ...session('3', 'Financial Peace', 'Jupiter', 'Finances'),
    isWorkshop: true,
  },
];

/** Matches a query against the name, and facet filters the way Algolia does. */
function runSearch({ indexName, params = {} }: SearchRequest) {
  const { query = '', facetFilters = [] } = params;
  const hits = SESSIONS.filter(
    (hit) =>
      hit.title.toLowerCase().includes(query.toLowerCase()) &&
      facetFilters.every((group) =>
        [group].flat().some((filter) => {
          const [attribute, value] = filter.split(':');
          return hit[attribute as keyof typeof hit] === value;
        }),
      ),
  );
  return {
    index: indexName,
    query,
    hits,
    nbHits: hits.length,
    nbPages: 1,
    page: 0,
    hitsPerPage: 1000,
    processingTimeMS: 1,
    params: '',
    facets: {},
  };
}

function CurrentUrl() {
  return <output data-testid='url'>{useLocation().search}</output>;
}

const renderPage = (route = '/class-finder') =>
  renderWithRouter(
    <>
      <ClassFinderV2Page />
      <CurrentUrl />
    </>,
    { route },
  );

describe('Classes and Workshops page (CFDP-4696)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The setup file's mock can't be called with `new`.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    search.mockImplementation(async (requests: SearchRequest[]) => ({
      results: requests.map(runSearch),
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('counts each class once and leaves The Journey out of the count', async () => {
    renderPage();

    expect(await screen.findByText('2 results')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'The Journey' }),
    ).toBeInTheDocument();
  });

  it('shows the no-results message for a search with no match, and Clear filters brings everything back', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('2 results');

    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(await screen.findByText('No classes match yet')).toBeInTheDocument();
    expect(screen.getByText('0 results')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent('?q=zzz'),
    );

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('2 results')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
    await waitFor(() =>
      expect(screen.getByTestId('url')).toBeEmptyDOMElement(),
    );
  });

  it('applies filters from the link and removes one with its chip', async () => {
    const user = userEvent.setup();
    renderPage('/class-finder?campus=Okeechobee&topic=Finances');

    expect(
      await screen.findByText('0 results at Okeechobee'),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Filters, 2 applied' }).length,
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Remove Okeechobee' }));
    expect(await screen.findByText('1 result')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Financial Peace' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent('?topic=Finances'),
    );
  });

  it('shows the error screen, not "no classes", when the search fails', async () => {
    const user = userEvent.setup();
    search.mockRejectedValue(new Error('down'));
    renderPage();

    expect(
      await screen.findByText('We couldn’t load classes'),
    ).toBeInTheDocument();
    expect(screen.queryByText('No classes match yet')).not.toBeInTheDocument();

    search.mockImplementation(async (requests: SearchRequest[]) => ({
      results: requests.map(runSearch),
    }));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 results')).toBeInTheDocument();
  });

  it('repeats the failed search, not the one before it, on Try again', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('2 results');

    search.mockRejectedValue(new Error('down'));
    await user.type(screen.getByRole('searchbox'), 'fin');
    await screen.findByText('We couldn’t load classes');
    // The URL is written 400 ms late, so this acts before it has the search.
    expect(screen.getByTestId('url')).not.toHaveTextContent('q=fin');

    search.mockImplementation(async (requests: SearchRequest[]) => ({
      results: requests.map(runSearch),
    }));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 result')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('fin');
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent('?q=fin'),
    );
  });

  it('lists classes that are not at the picked campus last, uncounted', async () => {
    renderPage('/class-finder?campus=Okeechobee');

    expect(
      await screen.findByText('1 result at Okeechobee'),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual([
      'The Journey',
      'Celebrate Recovery',
      'Financial Peace',
      'Need help finding a group or class?',
    ]);
    expect(screen.getByText('Not at Okeechobee · Jupiter')).toBeInTheDocument();
    // The class page starts on the campus, even if it isn't saved.
    expect(
      screen.getByRole('link', { name: /Celebrate Recovery/ }),
    ).toHaveAttribute('href', expect.stringMatching(/\?campus=Okeechobee$/));
  });

  it.each([
    ['only a campus', '?campus=Stuart', 2],
    ['a campus and a topic', '?campus=Okeechobee&topic=Finances', 0],
    ['a campus and a search', '?campus=Okeechobee&q=peace', 0],
    ['a language', '?language=Spanish', 0],
  ])(
    'says nothing matches for %s, listing classes elsewhere only for a campus alone',
    async (_case, search, listed) => {
      renderPage(`/class-finder${search}`);

      expect(
        await screen.findByText('No classes match yet'),
      ).toBeInTheDocument();
      expect(screen.queryAllByText(/^Not at /)).toHaveLength(listed);
    },
  );

  it('keeps The Journey when the search finds a Spiritual Growth class', async () => {
    SESSIONS.push(session('4', 'Freedom', 'Jupiter', 'Spiritual Growth'));
    try {
      renderPage('/class-finder?q=freedom');
      expect(await screen.findByText('1 result')).toBeInTheDocument();
      expect(screen.getByText('Start here')).toBeInTheDocument();
    } finally {
      SESSIONS.pop();
    }
  });

  it.each([
    ['', 'Next: Sun, Jan 3 · Boca Raton'],
    ['?campus=Jupiter', 'Next: Sun, Jan 10 · Jupiter'],
    ['?q=journey', 'Next: Sun, Jan 3 · Boca Raton'],
    ['?topic=Finances', null],
    ['?q=peace', null],
  ])('pins The Journey with its next date for "%s"', async (search, next) => {
    renderPage(`/class-finder${search}`);
    await screen.findByText('Need help finding a group or class?');

    if (next) {
      expect(
        await screen.findByRole('link', { name: /Start here/ }),
      ).toHaveTextContent(next);
    } else {
      await screen.findByText(/^1 result/);
      expect(screen.queryByText('Start here')).not.toBeInTheDocument();
    }
  });

  it('shows The Journey for Spiritual Growth even when no class has that topic', async () => {
    renderPage('/class-finder?topic=Spiritual+Growth');

    expect(
      await screen.findByRole('heading', { name: 'The Journey' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('No classes match yet')).not.toBeInTheDocument();
    expect(screen.queryByText('0 results')).not.toBeInTheDocument();
  });

  it.each([
    ['', '2 results'],
    ['?q=journey', 'No classes match yet'],
    ['?topic=Spiritual+Growth', 'No classes match yet'],
  ])(
    'leaves out The Journey for "%s" when staff turn it off',
    async (search, text) => {
      loaderData.isJourneyCardOn = false;
      try {
        renderPage(`/class-finder${search}`);
        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(screen.queryByText('Start here')).not.toBeInTheDocument();
      } finally {
        loaderData.isJourneyCardOn = true;
      }
    },
  );

  it('hides The Journey when a time commitment is picked', async () => {
    renderPage('/class-finder?topic=Spiritual+Growth&time=workshop');

    expect(await screen.findByText('No classes match yet')).toBeInTheDocument();
    expect(screen.getByText('0 workshops')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'The Journey' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the rest of a failed search when a filter is removed', async () => {
    const user = userEvent.setup();
    renderPage('/class-finder?campus=Jupiter');
    await screen.findByText('2 results at Jupiter');

    search.mockRejectedValue(new Error('down'));
    await user.type(screen.getByRole('searchbox'), 'fin');
    await screen.findByText('We couldn’t load classes');
    // The URL is written 400 ms late, so this acts before it has the search.
    expect(screen.getByTestId('url')).not.toHaveTextContent('q=fin');

    search.mockImplementation(async (requests: SearchRequest[]) => ({
      results: requests.map(runSearch),
    }));
    await user.click(screen.getByRole('button', { name: 'Remove Jupiter' }));
    expect(await screen.findByText('1 result')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent(/^\?q=fin$/),
    );
  });

  describe('Filters panel (CFDP-4698)', () => {
    const cookies = () => document.cookie;
    const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(
        screen.getAllByRole('button', { name: /^Filters/ }).at(-1)!,
      );
      return within(await screen.findByRole('dialog'));
    };
    const stubLocation = (
      getCurrentPosition: (
        ok: (position: unknown) => void,
        fail: (error: unknown) => void,
      ) => void,
    ) =>
      vi.stubGlobal('navigator', {
        ...window.navigator,
        userAgent: window.navigator.userAgent,
        clipboard: window.navigator.clipboard,
        geolocation: { getCurrentPosition },
      });

    beforeEach(() => {
      document.cookie = 'class_campus=; Max-Age=0; Path=/';
      document.cookie = 'class_campus_paused=; Max-Age=0; Path=/';
    });

    it('applies nothing until Show results, whose count matches the page', async () => {
      const user = userEvent.setup();
      renderPage();
      await screen.findByText('2 results');

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: 'Finances' }));
      expect(
        panel.getByRole('button', { name: 'Show 1 result' }),
      ).toBeInTheDocument();
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(
        screen.getAllByRole('button', { name: 'Filters' }).at(-1),
      ).toHaveFocus();
      expect(screen.getByText('2 results')).toBeInTheDocument();
      expect(screen.getByTestId('url')).toBeEmptyDOMElement();

      const reopened = await openPanel(user);
      expect(
        reopened.getByRole('button', { name: 'Finances' }),
      ).toHaveAttribute('aria-pressed', 'false');
      await user.click(reopened.getByRole('button', { name: 'Finances' }));
      await user.click(reopened.getByRole('button', { name: 'Show 1 result' }));
      expect(await screen.findByText('1 result')).toBeInTheDocument();
      expect(screen.getByTestId('url')).toHaveTextContent('?topic=Finances');
    });

    it('says when nothing matches', async () => {
      const user = userEvent.setup();
      renderPage();
      await screen.findByText('2 results');

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: 'Leadership' }));
      expect(
        panel.getByRole('button', { name: 'No classes match' }),
      ).toBeInTheDocument();
    });

    it('saves a picked campus and forgets it when its chip is removed', async () => {
      const user = userEvent.setup();
      renderPage();
      await screen.findByText('2 results');

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: /Any campus/ }));
      expect(
        panel.getByRole('button', { name: 'Back to filters' }),
      ).toHaveFocus();
      await user.click(panel.getByRole('button', { name: 'Okeechobee' }));
      expect(panel.getByRole('button', { name: /Okeechobee/ })).toHaveFocus();
      expect(cookies()).not.toContain('class_campus');
      await user.click(panel.getByRole('button', { name: 'Show 1 result' }));

      expect(
        await screen.findByText('1 result at Okeechobee'),
      ).toBeInTheDocument();
      expect(cookies()).toContain('class_campus=Okeechobee');

      await user.click(
        screen.getByRole('button', { name: 'Remove Okeechobee' }),
      );
      expect(cookies()).not.toContain('class_campus');
    });

    it.each([
      ['nothing saved', '', '?campus=Jupiter&campus=Okeechobee'],
      ['another campus saved', 'Trinity', '?campus=Jupiter&topic=Finances'],
    ])(
      'leaves the saved campus alone when a link’s campus is removed, with %s',
      async (_case, saved, link) => {
        const user = userEvent.setup();
        if (saved) document.cookie = `class_campus=${saved}; Path=/`;
        renderPage(`/class-finder${link}`);

        await user.click(
          await screen.findByRole('button', { name: 'Remove Jupiter' }),
        );
        await waitFor(() =>
          expect(screen.getByTestId('url')).not.toHaveTextContent('Jupiter'),
        );
        expect(cookies()).toBe(saved && `class_campus=${saved}`);
      },
    );

    it('pauses the saved campus once every class shows, until one is picked', async () => {
      const user = userEvent.setup();
      document.cookie = 'class_campus=Jupiter; Path=/';
      renderPage('/class-finder?time=workshop');

      await user.click(
        await screen.findByRole('button', { name: 'Remove Workshops' }),
      );
      await screen.findByText('2 results');
      expect(cookies()).toContain('class_campus=Jupiter');
      expect(cookies()).toContain('class_campus_paused=1');

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: /Any campus/ }));
      await user.click(panel.getByRole('button', { name: 'Okeechobee' }));
      await user.click(panel.getByRole('button', { name: 'Show 1 result' }));
      expect(cookies()).toBe('class_campus=Okeechobee');
    });

    it('reads Virtual in an old link as Online and On demand', async () => {
      renderPage('/class-finder?format=Virtual');

      expect(
        await screen.findByRole('button', { name: 'Remove Online' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Remove On demand' }),
      ).toBeInTheDocument();
    });

    it('picks the nearest campus, not an Español one, and then shows miles', async () => {
      const user = userEvent.setup();
      renderPage();
      await screen.findByText('2 results');
      stubLocation((ok) =>
        ok({
          coords: { latitude: 26.93, longitude: -80.1 },
        }),
      );

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: /Any campus/ }));
      expect(panel.queryByText(/mi away/)).not.toBeInTheDocument();
      await user.click(
        panel.getByRole('button', { name: /Use my current location/ }),
      );

      expect(panel.getByText('Jupiter is 1.2 mi away')).toBeInTheDocument();
      await user.click(panel.getByRole('button', { name: /Jupiter/ }));
      expect(panel.getAllByText(/mi away/)).toHaveLength(3);

      await user.click(panel.getByRole('button', { name: 'Back to filters' }));
      await user.click(panel.getByRole('button', { name: 'Show 2 results' }));
      expect(await screen.findAllByText('Jupiter · 1.2 mi')).toHaveLength(2);
    });

    it('keeps the campus list working when location is denied', async () => {
      const user = userEvent.setup();
      renderPage();
      await screen.findByText('2 results');
      stubLocation((_ok, fail) => fail({ code: 1, PERMISSION_DENIED: 1 }));

      const panel = await openPanel(user);
      await user.click(panel.getByRole('button', { name: /Use my location/ }));
      expect(panel.getByRole('alert')).toHaveTextContent(
        'Location access was denied',
      );
      await user.click(panel.getByRole('button', { name: /Any campus/ }));
      await user.click(panel.getByRole('button', { name: 'Okeechobee' }));
      expect(
        panel.getByRole('button', { name: 'Show 1 result' }),
      ).toBeInTheDocument();
    });

    it('opens the workshops link with only workshops and a chip', async () => {
      renderPage('/class-finder?time=workshop');

      expect(await screen.findByText('1 workshop')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Remove Workshops' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Celebrate Recovery' }),
      ).not.toBeInTheDocument();
    });
  });
});
