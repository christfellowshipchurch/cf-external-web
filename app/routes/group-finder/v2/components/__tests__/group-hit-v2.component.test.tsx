import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GroupType } from '../../../types';
import {
  GROUP_FINDER_COPY,
  GroupFinderCopyContext,
} from '../../group-finder-copy';
import {
  formatDistanceMiles,
  formatGroupCardSchedule,
  GroupHitV2,
  groupCardThemesFor,
} from '../group-hit-v2.component';
import { formatCampusLabel } from '../../group-campuses';

function createGroupHit(overrides: Partial<GroupType> = {}): GroupType {
  return {
    objectID: 'group-1',
    groupGuid: 'group-guid-1',
    groupId: 1,
    title: 'Test Group',
    summary: 'A test group',
    campusName: 'Palm Beach Gardens',
    coverImage: { sources: [{ uri: '/test-group-image.jpg' }] },
    meetingLocationType: 'Home',
    meetingLocation: 'A home',
    meetingDay: 'Monday',
    meetingTime: '7:00 PM',
    meetingType: 'In Person',
    meetingFrequency: 'Weekly',
    adultsOnly: 'True',
    leaders: null,
    groupFor: 'Anyone',
    language: '',
    topics: ['Bible Study'],
    minMaxAge: '18 to 99',
    _geoloc: { lat: 26.839, lng: -80.101 },
    _rankingInfo: { geoDistance: 1609.344 },
    ...overrides,
  };
}

function renderGroupHit(hit: GroupType) {
  return render(
    <MemoryRouter>
      <GroupHitV2 hit={hit} isGeoSearch />
    </MemoryRouter>,
  );
}

describe('GroupHitV2', () => {
  // Rock covers are often multi-megabyte originals shown at about 130px.
  it('asks Rock for a small cover photo, not the original', () => {
    const { container } = renderGroupHit(
      createGroupHit({
        coverImage: {
          sources: [
            {
              uri: 'https://cloudfront.christfellowship.church/GetImage.ashx?guid=abc',
            },
          ],
        },
      }),
    );

    const cover = container.querySelector('img[src*="guid=abc"]');
    expect(cover?.getAttribute('src')).toContain('maxwidth=400');
    expect(cover?.getAttribute('src')).toContain('maxheight=400');
    expect(cover?.getAttribute('src')).toContain('format=jpg');
  });

  it('falls back to the group/campus city when Algolia returns blank geolocation values', () => {
    renderGroupHit(
      createGroupHit({
        meetingLocation: 'Jupiter, FL 33458',
        _geoloc: { lat: '', lng: '' },
        _rankingInfo: { geoDistance: 5000 * 1609.344 },
      }),
    );

    expect(screen.getByText('Jupiter')).toBeInTheDocument();
    expect(screen.queryByText(/mi away/i)).not.toBeInTheDocument();
  });

  it('shows the city and distance for numeric geolocation values', () => {
    renderGroupHit(createGroupHit({ meetingLocation: 'Jupiter, FL 33458' }));

    expect(screen.getByText('Jupiter · 1 mi away')).toBeInTheDocument();
  });

  it('spells Port St. Lucie one way, however the address has it', () => {
    renderGroupHit(
      createGroupHit({ meetingLocation: 'PORT SAINT LUCIE, FL 34953' }),
    );

    expect(screen.getByText('Port St. Lucie · 1 mi away')).toBeInTheDocument();
  });

  // An online group has no physical location, so it never shows a city or a
  // distance, even when a geo search computed one from its campus.
  it('shows "Online · meets by video" for a virtual group during a geo search', () => {
    renderGroupHit(
      createGroupHit({
        meetingType: 'Virtual',
        meetingLocation: 'Jupiter, FL 33458',
      }),
    );

    expect(screen.getByText('Online · meets by video')).toBeInTheDocument();
    expect(screen.queryByText(/Jupiter/)).not.toBeInTheDocument();
  });

  // Filters rank instead of hide in 2.0, so an in-person group can show up
  // with "Online" picked; it must still read as in person.
  it('keeps an in-person group in person whatever the filters', () => {
    renderGroupHit(
      createGroupHit({
        meetingType: 'In Person',
        meetingLocation: 'Jupiter, FL 33458',
        _geoloc: null,
      }),
    );

    expect(screen.getByText('Jupiter')).toBeInTheDocument();
    expect(
      screen.queryByText('Online · meets by video'),
    ).not.toBeInTheDocument();
  });

  // Spec 5: the campus is the community the group belongs to, shown in its own
  // pill, separate from where the group meets.
  it('shows the campus in its own pill, apart from the meeting city', () => {
    renderGroupHit(
      createGroupHit({
        campusName: 'Palm Beach Gardens',
        meetingLocation: 'Jupiter, FL 33458',
        _geoloc: null,
      }),
    );

    expect(screen.getByText('Jupiter')).toBeInTheDocument();
    expect(screen.getByText('Palm Beach Gardens Campus')).toBeInTheDocument();
  });

  it.each([
    [
      'Christ Fellowship Español Royal Palm Beach',
      'Español Royal Palm Beach Campus',
    ],
    [
      'Christ Fellowship Español Palm Beach Gardens',
      'Español Palm Beach Gardens Campus',
    ],
    ['Online (CF Everywhere)', 'CF Online'],
    ['Christ Fellowship Online', 'CF Online'],
  ])('labels the %s campus "%s"', (campusName, label) => {
    renderGroupHit(
      createGroupHit({ campusName, meetingLocation: 'Stuart, FL' }),
    );
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it.each([
    ['Jupiter', 'Jupiter'],
    ['Christ Fellowship Español Royal Palm Beach', 'Español Royal Palm Beach'],
  ])(
    'names the %s campus as "%s" on the location line without a city',
    (campusName, place) => {
      renderGroupHit(
        createGroupHit({ campusName, meetingLocation: '', _geoloc: null }),
      );
      expect(screen.getByText(place)).toBeInTheDocument();
    },
  );

  it('shows up to three leader photos, then nothing more', () => {
    renderGroupHit(
      createGroupHit({
        leaders: ['Ana', 'Ben', 'Cara', 'Dan'].map((firstName, i) => ({
          id: i + 1,
          firstName,
          lastName: 'Leader',
          photo: { sources: [{ uri: `/leader-${i}.jpg` }] },
        })),
      }),
    );

    expect(screen.getByAltText('Ana')).toBeInTheDocument();
    expect(screen.getByAltText('Ben')).toBeInTheDocument();
    expect(screen.getByAltText('Cara')).toBeInTheDocument();
    expect(screen.queryByAltText('Dan')).not.toBeInTheDocument();
  });

  it('fills the collage with the cover image when leaders have no photos', () => {
    const { container } = renderGroupHit(
      createGroupHit({
        leaders: [{ id: 1, firstName: 'Ana', lastName: 'Leader' }],
      }),
    );

    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('src', '/test-group-image.jpg');
  });

  it('shows at most three tags, leading with who the group is for', () => {
    renderGroupHit(
      createGroupHit({
        groupFor: 'Women',
        topics: ['Prayer', 'Bible Study', 'Finances'],
      }),
    );

    expect(screen.getByText('Women')).toBeInTheDocument();
    expect(screen.getByText('Prayer')).toBeInTheDocument();
    expect(screen.getByText('Bible Study')).toBeInTheDocument();
    expect(screen.queryByText('Finances')).not.toBeInTheDocument();
  });

  it('shows a repeated topic only once', () => {
    renderGroupHit(
      createGroupHit({
        groupFor: 'Women',
        topics: ['Women', 'Prayer', 'Prayer'],
      }),
    );

    expect(screen.getAllByText('Women')).toHaveLength(1);
    expect(screen.getAllByText('Prayer')).toHaveLength(1);
  });

  it('marks matched and missing tags from the picked filters', () => {
    render(
      <MemoryRouter>
        <GroupHitV2
          hit={createGroupHit({ topics: ['Bible Study', 'Prayer'] })}
          selectedTagFilters={{ topics: ['Bible Study', 'Sports'] }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Bible Study')).toHaveTextContent(
      'Matches your filter: Bible Study',
    );
    expect(screen.getByText('Sports')).toHaveTextContent(
      'Does not match your filter: Sports',
    );
    expect(screen.getByText('Prayer')).toHaveTextContent(/^Prayer$/);
  });

  it('shows the day and time as "Mondays at 7 PM"', () => {
    renderGroupHit(createGroupHit());

    expect(screen.getByText('Mondays at 7 PM')).toBeInTheDocument();
  });
});

describe('formatGroupCardSchedule', () => {
  it.each([
    ['Tuesday', '6:00 PM', 'Tuesdays at 6 PM'],
    ['Tuesday', '6:30pm EST', 'Tuesdays at 6:30 PM'],
    ['Saturday', '08:00', 'Saturdays at 8 AM'],
    ['Thursday', '19:15', 'Thursdays at 7:15 PM'],
    ['Thursday', '19:00 PM', 'Thursdays at 7 PM'],
    ['Friday', 'Est. 7pm', 'Fridays · Est. 7pm'],
    ['Daily', '7:00 AM', 'Daily at 7 AM'],
    ['Not Specified', '7:00 PM', '7 PM'],
    ['', '', ''],
    ['Sunday', 'After service', 'Sundays · After service'],
  ])('%s + %s -> %s', (day, time, expected) => {
    expect(formatGroupCardSchedule(day, time)).toBe(expected);
  });
});

describe('formatDistanceMiles', () => {
  it('keeps one decimal under 10 miles and rounds from 10 up', () => {
    expect(formatDistanceMiles(2.44 * 1609.344)).toBe('2.4 mi away');
    expect(formatDistanceMiles(12.6 * 1609.344)).toBe('13 mi away');
  });
});

describe('GroupHitV2 search match note', () => {
  const none = { value: '', matchLevel: 'none' as const };
  const full = { value: '', matchLevel: 'full' as const };

  it('says who leads the group when the search matched a leader', () => {
    renderGroupHit(
      createGroupHit({
        leaders: [
          { id: 1, firstName: 'Ana', lastName: 'Diaz' },
          { id: 2, firstName: 'Marcus', lastName: 'Reyes' },
        ],
        _highlightResult: {
          leaders: [
            { firstName: none, lastName: none },
            { firstName: full, lastName: none },
          ],
        },
      }),
    );

    expect(screen.getByText('Led by Marcus Reyes')).toBeInTheDocument();
  });

  it('turns a matched topic into a match tag', () => {
    renderGroupHit(
      createGroupHit({
        topics: ['Bible Study', 'Finances'],
        _highlightResult: { topics: [none, full] },
      }),
    );

    expect(screen.getByText('Topic: Finances')).toBeInTheDocument();
    // No filter was picked, so it reads as a search match.
    expect(
      screen.getByText(/Matches your search:/).parentElement,
    ).toHaveTextContent('Finances');
    expect(screen.queryByText(/Matches your filter:/)).not.toBeInTheDocument();
  });

  it('shows no note when nothing but the name matched', () => {
    renderGroupHit(
      createGroupHit({ _highlightResult: { topics: [none], leaders: null } }),
    );

    expect(screen.queryByText(/^Led by|^Topic:/)).not.toBeInTheDocument();
  });
});

describe('GroupHitV2 member range (CFDP-4608)', () => {
  const fetchMock = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    // Let reads queued by earlier tests' cards go out first.
    await new Promise((resolve) => setTimeout(resolve, 0));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // The hook caches by id for the whole page, so each test uses its own ids.
  it('reads every card on screen in one request and shows each range', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ sizes: { 101: '8-12', 102: 'new', 103: '20-plus' } }),
    );
    render(
      <MemoryRouter>
        {[103, 101, 102].map((groupId) => (
          <GroupHitV2
            key={groupId}
            hit={createGroupHit({
              objectID: String(groupId),
              groupId,
              title: `Group ${groupId}`,
            })}
          />
        ))}
      </MemoryRouter>,
    );

    const card = (title: string) =>
      screen.getByRole('heading', { name: title }).closest('a')!;
    await waitFor(() =>
      expect(card('Group 101')).toHaveTextContent('8–12 members'),
    );
    expect(card('Group 103')).toHaveTextContent('20+ members');
    expect(card('Group 102')).toHaveTextContent(
      'New group · just getting started',
    );
    expect(card('Group 102')).not.toHaveTextContent(/members/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/group-sizes?ids=101,102,103');
  });

  it("shows the index's range without asking Rock (CFDP-4663)", async () => {
    render(
      <MemoryRouter>
        <GroupHitV2
          hit={createGroupHit({
            groupId: 301,
            title: 'Group 301',
            memberSizeRange: '13-20',
          })}
        />
        <GroupHitV2
          hit={createGroupHit({
            objectID: '302',
            groupId: 302,
            title: 'Group 302',
            memberSizeRange: 'new',
          })}
        />
      </MemoryRouter>,
    );

    const card = (title: string) =>
      screen.getByRole('heading', { name: title }).closest('a')!;
    expect(card('Group 301')).toHaveTextContent('13–20 members');
    expect(card('Group 302')).toHaveTextContent(
      'New group · just getting started',
    );
    expect(screen.queryByTestId('group-size-loading')).toBeNull();
    // Reads go out on the next tick, so wait one before checking.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks Rock only for hits with no range or an unknown one', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ sizes: { 401: 'under-8', 403: '20-plus' } }),
    );
    const hits = [
      createGroupHit({ groupId: 401, title: 'Group 401' }),
      createGroupHit({
        groupId: 402,
        title: 'Group 402',
        memberSizeRange: '8-12',
      }),
      // Display text, as the index held before CFDP-4652's codes, isn't a range.
      createGroupHit({
        groupId: 403,
        title: 'Group 403',
        memberSizeRange: '21 or more',
      } as unknown as Partial<GroupType>),
    ];
    render(
      <MemoryRouter>
        {hits.map((hit) => (
          <GroupHitV2 key={hit.groupId} hit={hit} />
        ))}
      </MemoryRouter>,
    );

    const card = (title: string) =>
      screen.getByRole('heading', { name: title }).closest('a')!;
    expect(card('Group 402')).toHaveTextContent('8–12 members');
    await waitFor(() =>
      expect(card('Group 401')).toHaveTextContent('Under 8 members'),
    );
    expect(card('Group 403')).toHaveTextContent('20+ members');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/group-sizes?ids=401,403');
  });

  it('shows no range when the read fails', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 502 }));
    renderGroupHit(createGroupHit({ groupId: 201 }));

    expect(screen.getByTestId('group-size-loading')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId('group-size-loading')).toBeNull(),
    );
    expect(screen.queryByText(/members|New group/)).not.toBeInTheDocument();
  });
});

describe('formatCampusLabel', () => {
  it.each([
    ['Jupiter Campus', 'Jupiter Campus'],
    ['Christ Fellowship Online', 'Christ Fellowship Online'],
    ['online', 'Christ Fellowship Online'],
    // The groups index's name for the online campus.
    ['Online (CF Everywhere)', 'Christ Fellowship Online'],
    ['', ''],
  ])('labels %j as %j, never doubling "Campus"', (name, label) => {
    expect(formatCampusLabel(name)).toBe(label);
  });
});

describe('groupCardThemesFor', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `group-${i}`);
  const themes = groupCardThemesFor(ids);
  const runs = [0, 4, 8].map((start) => themes.slice(start, start + 4));

  it('uses all four themes in every run of four', () => {
    for (const run of runs) {
      expect([...run].sort()).toEqual(['dark', 'gray', 'light', 'sky']);
    }
  });

  it('never repeats the previous run order', () => {
    runs.slice(1).forEach((run, i) => expect(run).not.toEqual(runs[i]));
  });

  it('never gives neighbouring cards the same theme', () => {
    themes.slice(1).forEach((theme, i) => expect(theme).not.toBe(themes[i]));
  });

  it('is the same for the same groups, so SSR and hydration match', () => {
    expect(groupCardThemesFor(ids)).toEqual(themes);
  });

  it('returns one theme per card for a partial last run', () => {
    expect(groupCardThemesFor(ids.slice(0, 6))).toHaveLength(6);
  });
});

describe('GroupHitV2 link to the detail page (CFDP-4667)', () => {
  function cardHref(lang: 'en' | 'es') {
    render(
      <MemoryRouter>
        <GroupFinderCopyContext.Provider value={GROUP_FINDER_COPY[lang]}>
          <GroupHitV2
            hit={createGroupHit()}
            backUrl='/group-finder?q=bible&lang=es'
          />
        </GroupFinderCopyContext.Provider>
      </MemoryRouter>,
    );
    return new URL(screen.getByRole('link').getAttribute('href')!, 'http://x');
  }

  it('carries lang=es into the group from the Spanish finder', () => {
    const href = cardHref('es');
    expect(href.pathname).toBe('/group-finder/group-guid-1');
    expect(href.searchParams.get('lang')).toBe('es');
    expect(href.searchParams.get('from')).toBe('q=bible&lang=es');
  });

  it('keeps English from the English finder, so a remembered Español can’t override it', () => {
    expect(cardHref('en').searchParams.get('lang')).toBe('en');
  });
});
