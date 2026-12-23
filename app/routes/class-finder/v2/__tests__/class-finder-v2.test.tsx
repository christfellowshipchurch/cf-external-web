import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  renderWithRouter,
  screen,
  userEvent,
  waitFor,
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
    groupFinderV2: true,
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
  summary: '',
  subtitle: '',
  coverImage: { sources: [{ uri: 'https://example.com/a.jpg' }] },
});

const SESSIONS = [
  session('1', 'Celebrate Recovery', 'Jupiter', 'Care & Recovery'),
  session('2', 'Celebrate Recovery', 'Okeechobee', 'Care & Recovery'),
  session('3', 'Financial Peace', 'Jupiter', 'Finances'),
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

  it('shows The Journey for Spiritual Growth even when no class has that topic', async () => {
    renderPage('/class-finder?topic=Spiritual+Growth');

    expect(
      await screen.findByRole('heading', { name: 'The Journey' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('No classes match yet')).not.toBeInTheDocument();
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
});
