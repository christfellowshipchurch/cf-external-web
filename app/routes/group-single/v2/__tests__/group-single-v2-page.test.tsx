import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithRouter, screen } from '~/test-utils/render';
import type { GroupType } from '~/routes/group-finder/types';

vi.mock('../../partials/related-groups.partial', () => ({
  RelatedGroupsPartial: () => null,
}));
vi.mock('~/components/modals/group-connect/group-connect-modal', () => ({
  GroupConnectModal: ({ buttonText }: { buttonText: string }) => (
    <button type='button'>{buttonText}</button>
  ),
}));
vi.mock('~/hooks/use-sticky-top-below-navbar', () => ({
  useStickyTopBelowNavbarOffsetPx: () => 0,
}));

import { GroupSingleV2Content } from '../group-single-v2-page';

function createGroup(overrides: Partial<GroupType> = {}): GroupType {
  return {
    objectID: '1',
    groupGuid: 'GUID-1',
    groupId: 1,
    title: 'Nina & Jo’s Book Club',
    summary: 'We read one chapter a week.',
    campusName: 'Port St. Lucie',
    coverImage: { sources: [{ uri: '/cover.jpg' }] },
    meetingLocationType: 'Home',
    meetingLocation: 'Stuart, FL 34994',
    meetingDay: 'Tuesday',
    meetingTime: '6:00PM EST',
    meetingType: 'In Person',
    meetingFrequency: 'Weekly',
    adultsOnly: 'False',
    childCareDescription: 'A play corner on site',
    leaders: [
      { id: 1, firstName: 'Nina', lastName: 'Alvarez', photo: null },
      { id: 2, firstName: 'Jo', lastName: 'Bennett', photo: null },
    ],
    groupFor: 'Women',
    language: 'English',
    topics: ['Book Club'],
    minMaxAge: '25 to 60',
    _geoloc: { lat: 27.1975, lng: -80.2528 },
    ...overrides,
  };
}

describe('GroupSingleV2Content', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the area, never the street address, and the distance from the search start', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({ meetingLocation: 'Stuart, FL 34994' })}
        nextMeetingDate='2026-12-08'
      />,
      // Palm Beach Gardens to Stuart is about 25 miles.
      { route: '/group-finder/GUID-1?from=lat%3D26.8234%26lng%3D-80.1387' },
    );

    expect(screen.getAllByText('Near Stuart').length).toBeGreaterThan(0);
    expect(screen.queryByText(/34994/)).not.toBeInTheDocument();
    expect(screen.getByText(/^2\d mi away$/)).toBeInTheDocument();
    expect(screen.getByText('Tuesday, Dec 8 · 6 PM')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Meets at a home. Nina & Jo share the address once you connect.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the online variant with no area or distance', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({ meetingType: 'Online', campusName: 'Online' })}
        nextMeetingDate={null}
      />,
      { route: '/group-finder/GUID-1?from=lat%3D26.8234%26lng%3D-80.1387' },
    );

    expect(screen.getByText('Meets by video call')).toBeInTheDocument();
    expect(screen.queryByText(/Near Stuart/)).not.toBeInTheDocument();
    expect(screen.queryByText(/mi away/)).not.toBeInTheDocument();
    expect(
      screen.getByText('Nina & Jo share the video link once you connect.'),
    ).toBeInTheDocument();
  });

  it('hides sections whose optional fields are empty', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({
          summary: '',
          leaders: null,
          topics: [],
          groupFor: '',
          minMaxAge: '',
          language: '',
          meetingDay: '',
          meetingTime: '',
          meetingLocation: '',
          meetingLocationType: '',
          campusName: '',
        })}
        nextMeetingDate={null}
      />,
    );

    expect(screen.queryByText(/Meet your leader/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Led by/)).not.toBeInTheDocument();
    expect(screen.queryByText('Where you’ll meet')).not.toBeInTheDocument();
    expect(screen.queryByText('When')).not.toBeInTheDocument();
    expect(screen.queryByText('Who')).not.toBeInTheDocument();
    expect(screen.queryByText('Language')).not.toBeInTheDocument();
    expect(screen.queryByText('Next meeting')).not.toBeInTheDocument();
    // Kids always has an answer (adultsOnly defaults to False).
    expect(screen.getByText('Kids')).toBeInTheDocument();
  });

  describe('area map (CFDP-4624)', () => {
    const circle = () =>
      document.querySelector('[data-testid=group-area-circle]');
    const mapImg = () =>
      document.querySelector('img[src^="/api/group-area-map"]');

    it('draws a home as a circle, never a pin', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate={null}
          areaMap={{
            src: '/api/group-area-map?center=27.2,-80.25&sig=x',
            areaRadius: 118,
          }}
        />,
      );
      expect(mapImg()).toBeInTheDocument();
      expect(circle()).toHaveAttribute('r', '118');
      expect(document.querySelector('[data-testid=group-area-pin]')).toBeNull();
    });

    it('shows a pin and no circle for a church', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup({ meetingLocationType: 'Church' })}
          nextMeetingDate={null}
          areaMap={{
            src: '/api/group-area-map?center=27.1975,-80.2528&sig=x',
            areaRadius: null,
          }}
        />,
      );
      expect(circle()).toBeNull();
      expect(
        document.querySelector('[data-testid=group-area-pin]'),
      ).toBeInTheDocument();
    });

    it('shows no map for an online group', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup({ meetingType: 'Online' })}
          nextMeetingDate={null}
          areaMap={{
            src: '/api/group-area-map?center=27.2,-80.25&sig=x',
            areaRadius: 118,
          }}
        />,
      );
      expect(mapImg()).toBeNull();
    });
  });
});
