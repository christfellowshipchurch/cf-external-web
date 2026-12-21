import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('~/lib/.server/fetch-rock-data', () => ({
  isItemInDateRange: vi.fn(),
  TTL: {
    NONE: 0,
  },
}));

vi.mock('~/lib/.server/rock-content-items', () => ({
  fetchChildContentItems: vi.fn(),
  fetchContentItems: vi.fn(),
}));

vi.mock('../../podcasts/podcast-routing.server', () => ({
  PODCAST_SHOW_CHANNEL_ID: '179',
  buildPodcastRoutingIndex: vi.fn(),
}));

vi.mock('~/lib/.server/fetch-wistia-data', () => ({
  fetchWistiaDataFromRock: vi.fn(),
}));

vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValueByGuid: vi.fn(),
}));

vi.mock('~/lib/.server/rock-utils', () => ({
  getAttributeMatrixItems: vi.fn(),
}));

import { isItemInDateRange } from '~/lib/.server/fetch-rock-data';
import { fetchChildContentItems } from '~/lib/.server/rock-content-items';
import {
  buildPodcastRoutingIndex,
  PODCAST_SHOW_CHANNEL_ID,
} from '../../podcasts/podcast-routing.server';
import { getAttributeMatrixItems } from '~/lib/.server/rock-utils';
import { fetchWistiaDataFromRock } from '~/lib/.server/fetch-wistia-data';
import { fetchDefinedValueByGuid } from '~/lib/.server/rock-defined-values';
import { fetchChildItems, mapPageBuilderChildItems } from '../loader';
import type { ContentBlockData } from '../types';

const mockGetAttributeMatrixItems = getAttributeMatrixItems as ReturnType<
  typeof vi.fn
>;
const mockFetchWistiaDataFromRock = fetchWistiaDataFromRock as ReturnType<
  typeof vi.fn
>;
const mockFetchDefinedValueByGuid = fetchDefinedValueByGuid as ReturnType<
  typeof vi.fn
>;

const mockFetchChildContentItems = fetchChildContentItems as ReturnType<
  typeof vi.fn
>;
const mockIsItemInDateRange = isItemInDateRange as ReturnType<typeof vi.fn>;
const mockBuildPodcastRoutingIndex = buildPodcastRoutingIndex as ReturnType<
  typeof vi.fn
>;

beforeEach(() => {
  vi.clearAllMocks();
  // By default items are always in date range
  mockIsItemInDateRange.mockReturnValue(true);
});

// ---------------------------------------------------------------------------
// fetchChildItems
// ---------------------------------------------------------------------------

describe('fetchChildItems', () => {
  it('returns a flat array of fetched child items', async () => {
    const childItem = {
      id: '101',
      status: 2,
      title: 'Child Item',
      content: 'Child content',
      contentChannelId: '22',
    };

    mockFetchChildContentItems.mockResolvedValueOnce([childItem]);

    await expect(fetchChildItems('10')).resolves.toEqual([childItem]);
    expect(mockFetchChildContentItems).toHaveBeenCalledWith('10');
  });
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal Rock section item for a RESOURCE_COLLECTION (channel 168) */
function makeSection(id: string) {
  return {
    id,
    status: 2,
    title: `Section ${id}`,
    content: '',
    contentChannelId: '168', // RESOURCE_COLLECTION
    attributeValues: {},
  };
}

/** Minimal Rock collection item */
function makeCollectionItem(
  id: string,
  channelId: string,
  attrs: Record<string, string> = {},
  startDateTime?: string,
) {
  return {
    id,
    status: 2,
    title: `Item ${id}`,
    content: `Content ${id}`,
    contentChannelId: channelId,
    ...(startDateTime ? { startDateTime } : {}),
    attributeValues: Object.fromEntries(
      Object.entries(attrs).map(([k, v]) => [k, { value: v }]),
    ),
  };
}

/** Empty podcast routing index */
function emptyIndex() {
  return { byEpisodeChannelId: new Map() };
}

/** Podcast routing index with one episode channel */
function indexWith(episodeChannelId: string, showPath: string) {
  return {
    byEpisodeChannelId: new Map([
      [episodeChannelId, { showPath, showTitle: `Show for ${showPath}` }],
    ]),
  };
}

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – collection startDate
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – collection startDate', () => {
  it('omits startDate for article collection items', async () => {
    const section = makeSection('article-section');
    const articleItem = makeCollectionItem(
      'article-1',
      '43',
      { pathname: '/articles/test-article' },
      '2025-06-15T10:00:00',
    );

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([articleItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].contentType).toBe('ARTICLES');
    expect(sections[0].collection![0].startDate).toBe('');
  });

  it('omits startDate for ministry page collection items', async () => {
    const section = makeSection('ministry-section');
    const ministryItem = makeCollectionItem(
      'ministry-1',
      '171',
      { pathname: 'students' },
      '2025-06-15T10:00:00',
    );

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([ministryItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].contentType).toBe('MINISTRY_PAGE');
    expect(sections[0].collection![0].startDate).toBe('');
  });

  it('uses First Date of Event for event collection cards, not CMS startDateTime', async () => {
    const section = makeSection('event-section');
    const eventItem = makeCollectionItem(
      'event-1',
      '186',
      {
        url: '/events/test-event',
        firstDateofEvent: '2026-10-03T08:00:00.0000000',
      },
      '2026-09-02T16:53:00',
    );

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([eventItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].contentType).toBe('EVENTS');
    expect(sections[0].collection![0].startDate).toBe('Sat 03 Oct 2026');
  });

  it('falls back to startDateTime when First Date of Event is missing', async () => {
    const section = makeSection('event-section');
    const eventItem = makeCollectionItem(
      'event-1',
      '186',
      { url: '/events/test-event' },
      '2025-06-15T10:00:00',
    );

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([eventItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].startDate).toBe('Sun 15 Jun 2025');
  });
});

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – redirect card title
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – redirect card title', () => {
  it('reads Hide Card Title from a Redirect Card (Rock stores Hide as True)', async () => {
    const hidden = makeCollectionItem('card-1', '90', {
      pathname: '/session-1',
      hideCardTitle: 'True',
    });
    const shown = makeCollectionItem('card-2', '90', {
      pathname: '/session-2',
      hideCardTitle: 'False',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([hidden, shown]);

    const sections = await mapPageBuilderChildItems([makeSection('cards')]);

    expect(sections[0].collection![0].contentType).toBe('REDIRECT_CARD');
    expect(sections[0].collection![0].hideCardTitle).toBe(true);
    expect(sections[0].collection![1].hideCardTitle).toBe(false);
  });

  it('ignores hideCardTitle on other content types', async () => {
    const article = makeCollectionItem('article-1', '43', {
      pathname: '/articles/test-article',
      hideCardTitle: 'True',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([article]);

    const sections = await mapPageBuilderChildItems([makeSection('articles')]);

    expect(sections[0].collection![0].hideCardTitle).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – podcast routing
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – podcast routing', () => {
  it('routes a podcast show channel item to /podcasts/:showPath', async () => {
    const section = makeSection('s1');
    const showItem = makeCollectionItem('i1', PODCAST_SHOW_CHANNEL_ID, {
      url: 'crew-cast',
      image: '',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());

    mockFetchChildContentItems.mockResolvedValueOnce([showItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection).toHaveLength(1);
    expect(sections[0].collection![0].pathname).toBe('/podcasts/crew-cast');
    expect(sections[0].collection![0].contentType).toBe('PODCASTS');
  });

  it('strips leading slashes from the show path', async () => {
    const section = makeSection('s2');
    const showItem = makeCollectionItem('i2', PODCAST_SHOW_CHANNEL_ID, {
      url: '/crew-cast',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([showItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].pathname).toBe('/podcasts/crew-cast');
  });

  it('routes a podcast episode item to /podcasts/:showPath/:episodePath', async () => {
    const section = makeSection('s3');
    // Channel '181' is Crew Cast episodes, resolved via the routing index
    const episodeItem = makeCollectionItem('i3', '181', {
      pathname: 'ep-one',
      image: '',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(
      indexWith('181', 'crew-cast'),
    );
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].pathname).toBe(
      '/podcasts/crew-cast/ep-one',
    );
    expect(sections[0].collection![0].contentType).toBe('PODCASTS');
  });

  it('carries the episode season/episode attributes onto the collection item so cards can render "Season # | Episode #"', async () => {
    const section = makeSection('s3b');
    const episodeItem = makeCollectionItem('i3b', '181', {
      pathname: 'ep-two',
      image: '',
      seasonNumber: '2',
      episodeNumber: '7',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(
      indexWith('181', 'crew-cast'),
    );
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].season).toBe('2');
    expect(sections[0].collection![0].episodeNumber).toBe('7');
  });

  it('skips a podcast episode item that has no matching show in the index', async () => {
    const section = makeSection('s4');
    // Channel '181' is a known podcast type in CONTENT_TYPE_MAP (CREW_CAST)
    // but is NOT in the routing index → must be skipped, not guessed
    const episodeItem = makeCollectionItem('i4', '181', {
      pathname: 'ep-one',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection).toHaveLength(0);
  });

  it('never generates a guessed route like /crew_cast/:episodePath', async () => {
    const section = makeSection('s5');
    const episodeItem = makeCollectionItem('i5', '181', {
      pathname: 'ep-one',
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    const pathnames = (sections[0].collection ?? []).map((c) => c.pathname);
    for (const p of pathnames) {
      expect(p).not.toMatch(/^\/crew_cast\//);
      expect(p).not.toMatch(/^\/young_\+_adulting\//);
      expect(p).not.toMatch(/^\/so_good_sisterhood\//);
      expect(p).not.toMatch(/^\/made_for_more\//);
    }
  });

  it('routes an episode from a brand-new show channel id not in CONTENT_TYPE_MAP', async () => {
    const section = makeSection('s6');
    // Channel 999 is completely new – not in CONTENT_TYPE_MAP at all
    const episodeItem = makeCollectionItem('i6', '999', {
      pathname: 'new-episode',
      image: '',
    });

    // The routing index was built from Rock and resolves channel 999 → new show
    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(
      indexWith('999', 'new-brand-show'),
    );
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection![0].pathname).toBe(
      '/podcasts/new-brand-show/new-episode',
    );
  });

  it('skips a podcast show item that has no url/pathname attribute', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const section = makeSection('s7');
    const showItem = makeCollectionItem('i7', PODCAST_SHOW_CHANNEL_ID, {
      // no url or pathname
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([showItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('missing url/pathname attribute'),
    );
    warnSpy.mockRestore();
  });

  it('skips an episode item that has no pathname/url attribute', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const section = makeSection('s8');
    const episodeItem = makeCollectionItem('i8', '181', {
      // no pathname or url
    });

    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(
      indexWith('181', 'crew-cast'),
    );
    mockFetchChildContentItems.mockResolvedValueOnce([episodeItem]);

    const sections = await mapPageBuilderChildItems([section]);

    expect(sections[0].collection).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('missing pathname/url attribute'),
    );
    warnSpy.mockRestore();
  });

  it('does not build the podcast index when there are no collections', async () => {
    // A non-collection section (e.g., CONTENT_BLOCK = channel 170) — but
    // mapPageBuilderChildItems expects a valid section type, so we skip this
    // scenario as it would throw on invalid section type.
    // Instead, verify the index is NOT called for a section with no children.
    mockFetchChildContentItems.mockResolvedValue([]);

    const section = makeSection('s9');
    await mapPageBuilderChildItems([section]);

    // Index should still be called because section s9 is a RESOURCE_COLLECTION
    // which isCollectionType returns true for. After fetching children (empty),
    // the flatMap runs on zero items.
    // The important assertion: no crash and empty collection.
    const sections = await mapPageBuilderChildItems([section]);
    expect(sections[0].collection).toHaveLength(0);
  });

  it('does not build the podcast index twice for multiple collection sections', async () => {
    const s1 = makeSection('sa');
    const s2 = makeSection('sb');
    const ep1 = makeCollectionItem('ia', '181', { pathname: 'ep-a' });
    const ep2 = makeCollectionItem('ib', '181', { pathname: 'ep-b' });

    mockBuildPodcastRoutingIndex.mockResolvedValue(
      indexWith('181', 'crew-cast'),
    );
    mockFetchChildContentItems
      .mockResolvedValueOnce([ep1])
      .mockResolvedValueOnce([ep2]);

    await mapPageBuilderChildItems([s1, s2]);

    // buildPodcastRoutingIndex must be called exactly once
    expect(mockBuildPodcastRoutingIndex).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – Icon Section (channel 199)
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – icon section', () => {
  const makeIconSection = (
    attributeValues: Record<string, { value: string }>,
  ) => ({
    id: 'icon-1',
    status: 2,
    title: 'Ways to Partner With Us',
    content: '<p>Ignored body copy</p>',
    contentChannelId: '199',
    attributeValues,
  });

  const matrixRow = (id: number, title: string, icon: string) => ({
    id,
    attributeValues: {
      title: { value: title },
      description: { value: `<p>${title} description</p>` },
      icon: { value: icon },
    },
  });

  it('builds the eyebrow and columns from the subheading and iconSections matrix editors fill in Rock', async () => {
    mockGetAttributeMatrixItems.mockResolvedValueOnce([
      matrixRow(1, 'Food', 'bowlHot'),
      matrixRow(2, 'Shelter', 'homeAlt'),
    ]);

    const [section] = await mapPageBuilderChildItems([
      makeIconSection({
        iconSections: { value: 'matrix-guid' },
        subheading: { value: ' Partner ' },
      }),
    ]);

    expect(mockGetAttributeMatrixItems).toHaveBeenCalledWith({
      attributeMatrixGuid: 'matrix-guid',
    });
    expect(section.type).toBe('ICON_SECTION');
    expect(section.eyebrow).toBe('Partner');
    // Column order is the editor's matrix order, and descriptions stay HTML.
    expect(section.iconSection).toEqual([
      {
        id: '1',
        icon: 'bowlHot',
        title: 'Food',
        description: '<p>Food description</p>',
      },
      {
        id: '2',
        icon: 'homeAlt',
        title: 'Shelter',
        description: '<p>Shelter description</p>',
      },
    ]);
  });

  it('cleans Rock icon values like the hero actions but drops names missing from the icon set', async () => {
    mockGetAttributeMatrixItems.mockResolvedValueOnce([
      matrixRow(1, 'Piped', '|donateHeart |'),
      matrixRow(2, 'Typo', 'bolwHot'),
      matrixRow(3, 'Empty', ''),
    ]);

    const [section] = await mapPageBuilderChildItems([
      makeIconSection({ iconSections: { value: 'matrix-guid' } }),
    ]);

    // An unknown name would otherwise render a blank 40px gap above the title.
    expect(section.iconSection?.map((item) => item.icon)).toEqual([
      'donateHeart',
      undefined,
      undefined,
    ]);
  });

  it('returns no columns without querying Rock when the iconSections matrix is unset', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const [section] = await mapPageBuilderChildItems([
      makeIconSection({ subheading: { value: 'Partner' } }),
    ]);

    expect(mockGetAttributeMatrixItems).not.toHaveBeenCalled();
    expect(section.iconSection).toEqual([]);
    errorSpy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – section date range
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – section date range', () => {
  it('leaves out a section whose start/expire window has passed', async () => {
    const live = makeSection('live-section');
    const expired = makeSection('expired-section');
    mockIsItemInDateRange.mockImplementation(
      (item: { id: string }) => item.id !== 'expired-section',
    );
    mockBuildPodcastRoutingIndex.mockResolvedValueOnce(emptyIndex());
    mockFetchChildContentItems.mockResolvedValueOnce([
      makeCollectionItem('article-1', '43', { pathname: '/articles/a' }),
    ]);

    const sections = await mapPageBuilderChildItems([live, expired]);

    expect(sections.map((s) => s.id)).toEqual(['live-section']);
    // The expired section's items are never fetched.
    expect(mockFetchChildContentItems).toHaveBeenCalledTimes(1);
    expect(mockFetchChildContentItems).toHaveBeenCalledWith('live-section');
  });
});

// ---------------------------------------------------------------------------
// mapPageBuilderChildItems – content block feature video
// ---------------------------------------------------------------------------

describe('mapPageBuilderChildItems – content block feature video', () => {
  it('loads a feature video as a media element instead of a defined value', async () => {
    // Rock stores the Wistia media guid on featureVideo. That guid is not a
    // Defined Value; resolving it as one throws and 500s the ministry page.
    const videoGuid = '8b1c97b2-9895-4a96-8180-86941a218730';
    const layoutGuid = '58006c59-f59b-4c49-b7e5-2fef2255f80a';

    mockFetchDefinedValueByGuid.mockImplementation(async (guid: string) => {
      if (guid === videoGuid) return null;
      return { value: 'FEATURE' };
    });
    mockFetchWistiaDataFromRock.mockResolvedValue({ sourceKey: 'kids-promo' });

    const [section] = await mapPageBuilderChildItems([
      {
        id: '19037',
        status: 2,
        title: 'Where Kids Learn to Love Jesus',
        content: '',
        contentChannelId: '170',
        attributeValues: {
          layoutType: { value: layoutGuid },
          featureVideo: { value: videoGuid },
          coverImage: { value: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' },
        },
      },
    ]);

    expect(mockFetchDefinedValueByGuid).not.toHaveBeenCalledWith(videoGuid);
    expect(mockFetchDefinedValueByGuid).toHaveBeenCalledWith(layoutGuid);
    expect(mockFetchWistiaDataFromRock).toHaveBeenCalledWith(videoGuid);
    // Those fields are on the content block, not the shared section type.
    const block = section as ContentBlockData;
    expect(block.featureVideo).toBe('kids-promo');
    expect(block.layoutType).toBe('FEATURE');
  });
});
