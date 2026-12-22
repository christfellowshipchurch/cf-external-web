import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const flag = vi.hoisted(() => ({ on: true }));

vi.mock('~/lib/.server/feature-flags', () => ({
  isGroupFinderV2Enabled: () => flag.on,
}));
vi.mock('~/lib/.server/algolia-indexes.server', () => ({
  getServerAlgoliaIndexes: () => ({ groups: 'groups', locations: 'locations' }),
}));
// Algolia is down: the loader should still answer instead of failing the page.
vi.mock('~/lib/.server/algolia-request-audit.server', () => ({
  createAuditedServerAlgoliaClient: () => ({
    searchSingleIndex: vi.fn().mockRejectedValue(new Error('algolia down')),
  }),
}));
const isGroupsRemindMeFormOn = vi.hoisted(() => vi.fn());
vi.mock('~/lib/.server/group-finder-settings', () => ({
  isGroupsRemindMeFormOn,
}));
vi.mock('../group-finder-server-state.server', () => ({
  getGroupFinderServerState: vi.fn(),
}));
const fetchPracticeTags = vi.hoisted(() => vi.fn());
vi.mock('../practice-tags.server', () => ({ fetchPracticeTags }));
const fetchGroupFilterLists = vi.hoisted(() => vi.fn());
vi.mock('../group-filter-lists.server', () => ({ fetchGroupFilterLists }));

const fetchPopularSearches = vi.hoisted(() => vi.fn());
vi.mock('../popular-searches.server', () => ({ fetchPopularSearches }));

import { loader } from '../loader';
import { PRACTICE_TAGS } from '../v2/group-card-tags';
import { DEFAULT_GROUP_FILTER_LISTS } from '../v2/group-filter-options';
import { POPULAR_GROUP_SEARCHES } from '../v2/popular-searches';

function load(path: string, cookie?: string) {
  const request = new Request(`https://example.com${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
  return loader({ request, params: {}, context: {} } as never);
}

async function redirectOf(path: string, cookie?: string) {
  try {
    const response = await load(path, cookie);
    return { status: response.status, location: null };
  } catch (thrown) {
    const response = thrown as Response;
    return {
      status: response.status,
      location: response.headers.get('Location'),
    };
  }
}

describe('group finder loader: remembered language (CFDP-4659)', () => {
  const env = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = {
      ...env,
      ALGOLIA_APP_ID: 'app',
      ALGOLIA_SEARCH_API_KEY: 'key',
    };
    flag.on = true;
  });

  afterAll(() => {
    process.env = env;
  });

  it('opens the Spanish finder, keeping the search, when Español was picked', async () => {
    expect(
      await redirectOf(
        '/group-finder?q=prayer',
        'other=1; group_finder_lang=es',
      ),
    ).toEqual({ status: 302, location: '/group-finder?q=prayer&lang=es' });
  });

  it('redirects to the page, not the data URL, on a client navigation', async () => {
    expect(
      await redirectOf('/group-finder.data', 'group_finder_lang=es'),
    ).toEqual({ status: 302, location: '/group-finder?lang=es' });
  });

  it('keeps an explicit lang, so shared links open in their language', async () => {
    expect(
      await redirectOf('/group-finder?lang=en', 'group_finder_lang=es'),
    ).toEqual({ status: 200, location: null });
  });

  it('stays in English after switching back to English', async () => {
    expect(await redirectOf('/group-finder', 'group_finder_lang=en')).toEqual({
      status: 200,
      location: null,
    });
  });

  it('ignores the remembered choice with GROUP_FINDER_V2 off', async () => {
    flag.on = false;
    expect(await redirectOf('/group-finder', 'group_finder_lang=es')).toEqual({
      status: 200,
      location: null,
    });
  });
});

describe('group finder loader: practice tags (CFDP-4634)', () => {
  const env = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = {
      ...env,
      ALGOLIA_APP_ID: 'app',
      ALGOLIA_SEARCH_API_KEY: 'key',
    };
    flag.on = true;
    fetchPracticeTags.mockResolvedValue(['Sports']);
    fetchPopularSearches.mockResolvedValue(['Men', 'Prayer']);
  });

  afterAll(() => {
    process.env = env;
  });

  it('returns the practice tags read from Rock, even when Algolia is down', async () => {
    const data = await (await load('/group-finder')).json();
    expect(data.practiceTags).toEqual(['Sports']);
  });

  it('skips Rock and returns the code list with GROUP_FINDER_V2 off', async () => {
    flag.on = false;
    const data = await (await load('/group-finder')).json();
    expect(fetchPracticeTags).not.toHaveBeenCalled();
    expect(data.practiceTags).toEqual([...PRACTICE_TAGS]);
  });

  it('returns the popular searches read from Redis, even when Algolia is down', async () => {
    const data = await (await load('/group-finder')).json();
    expect(data.popularSearches).toEqual(['Men', 'Prayer']);
  });

  it('skips Redis and returns the static chips with GROUP_FINDER_V2 off', async () => {
    flag.on = false;
    const data = await (await load('/group-finder')).json();
    expect(fetchPopularSearches).not.toHaveBeenCalled();
    expect(data.popularSearches).toEqual([...POPULAR_GROUP_SEARCHES]);
  });
});

describe('group finder loader: Remind Me switch (CFDP-4235)', () => {
  const env = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = {
      ...env,
      ALGOLIA_APP_ID: 'app',
      ALGOLIA_SEARCH_API_KEY: 'key',
    };
    flag.on = true;
    fetchPracticeTags.mockResolvedValue([]);
  });

  afterAll(() => {
    process.env = env;
  });

  it.each([true, false])(
    'returns the Rock setting (%s) with GROUP_FINDER_V2 on or off',
    async (on) => {
      isGroupsRemindMeFormOn.mockResolvedValue(on);
      for (const v2 of [true, false]) {
        flag.on = v2;
        const data = await (await load('/group-finder')).json();
        expect(data.showGroupsLaunchNotify).toBe(on);
      }
    },
  );
});

describe('group finder loader: filter lists (CFDP-4235)', () => {
  const env = { ...process.env };
  const fromRock = {
    peopleWhoAre: [{ value: 'Single', label: 'Single' }],
    topicBands: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = {
      ...env,
      ALGOLIA_APP_ID: 'app',
      ALGOLIA_SEARCH_API_KEY: 'key',
    };
    flag.on = true;
    fetchPracticeTags.mockResolvedValue([]);
    fetchGroupFilterLists.mockResolvedValue(fromRock);
  });

  afterAll(() => {
    process.env = env;
  });

  it('returns the lists read from Rock with GROUP_FINDER_V2 on', async () => {
    const data = await (await load('/group-finder')).json();
    expect(data.filterLists).toEqual(fromRock);
  });

  it('skips Rock and returns the code lists with GROUP_FINDER_V2 off', async () => {
    flag.on = false;
    const data = await (await load('/group-finder')).json();
    expect(fetchGroupFilterLists).not.toHaveBeenCalled();
    expect(data.filterLists).toEqual(DEFAULT_GROUP_FILTER_LISTS);
  });
});
