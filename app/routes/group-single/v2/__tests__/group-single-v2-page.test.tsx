import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRoutesStub, Link, useParams } from 'react-router';

import {
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from '~/test-utils/render';
import type { GroupType } from '~/routes/group-finder/types';
import {
  GROUP_FINDER_COPY,
  GroupFinderCopyContext,
} from '~/routes/group-finder/v2/group-finder-copy';

vi.mock('../../partials/related-groups.partial', () => ({
  RelatedGroupsPartial: () => null,
}));
vi.mock('~/hooks/use-sticky-top-below-navbar', () => ({
  useStickyTopBelowNavbarOffsetPx: () => 0,
}));

import {
  GroupSingleV2Content,
  GroupSingleV2Page,
} from '../group-single-v2-page';
import type { LoaderReturnType } from '../../loader';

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

const campusesRoute = {
  path: '/group-finder-notify',
  loader: () => ({
    campuses: [
      { id: 1, guid: 'g-1', name: 'Port St. Lucie' },
      { id: 2, guid: 'g-2', name: 'Stuart' },
    ],
  }),
};

/** The I'm interested form uses a fetcher, which needs a data router. */
function renderWithRouter(
  ui: React.ReactElement,
  { route = '/group-finder/GUID-1' } = {},
) {
  const Stub = createRoutesStub([
    campusesRoute,
    { path: '*', Component: () => ui },
  ]);
  return render(<Stub initialEntries={[route]} />);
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
        formStartedAt={0}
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
    expect(screen.getByText('Part of the community at')).toBeInTheDocument();
    expect(
      screen.getByText('Where this group worships and serves together'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Meets by video call')).not.toBeInTheDocument();
  });

  it('spells Port St. Lucie one way, however the address has it', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({ meetingLocation: 'Port Saint Lucie, FL 34953' })}
        nextMeetingDate='2026-12-08'
        formStartedAt={0}
      />,
    );

    expect(screen.getAllByText('Near Port St. Lucie').length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText(/Port Saint Lucie/)).not.toBeInTheDocument();
  });

  it('shows the online variant with no area or distance', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({ meetingType: 'Online', campusName: 'Online' })}
        nextMeetingDate={null}
        formStartedAt={0}
      />,
      { route: '/group-finder/GUID-1?from=lat%3D26.8234%26lng%3D-80.1387' },
    );

    expect(screen.getByText('Meets by video call')).toBeInTheDocument();
    expect(
      screen.getByText('Join from anywhere. Camera on or off, your call.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No drive needed')).toBeInTheDocument();
    expect(
      screen.getByText('Our online church community, for people anywhere'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Where you’ll meet')).not.toBeInTheDocument();
    expect(screen.queryByText(/Near Stuart/)).not.toBeInTheDocument();
    expect(screen.queryByText(/mi away/)).not.toBeInTheDocument();
    expect(
      screen.getByText('Nina & Jo share the video link once you connect.'),
    ).toBeInTheDocument();
  });

  it('describes a physical campus even when its group meets online', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({ meetingType: 'Online', campusName: 'Jupiter' })}
        nextMeetingDate={null}
        formStartedAt={0}
      />,
    );

    expect(
      screen.getByText('Where this group worships and serves together'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Our online church community, for people anywhere'),
    ).not.toBeInTheDocument();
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
        formStartedAt={0}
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

  it('prefills the campus only when the finder search filtered by one (CFDP-4691)', async () => {
    const user = userEvent.setup();
    // Filtered by Jupiter, which Rock's campus list lacks; the group is Port St. Lucie.
    const { unmount } = renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup()}
        nextMeetingDate={null}
        formStartedAt={123}
      />,
      { route: '/group-finder/GUID-1?from=campusName%3DJupiter' },
    );
    await user.click(
      screen.getAllByRole('button', { name: 'I’m interested' })[0],
    );
    expect(screen.getByLabelText('Your home campus')).toHaveValue('Jupiter');
    expect(
      screen.getByRole('option', { name: 'Jupiter Campus · Indiantown Rd' }),
    ).toBeInTheDocument();
    unmount();

    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup()}
        nextMeetingDate={null}
        formStartedAt={123}
      />,
      { route: '/group-finder/GUID-1?from=q%3Dbook' },
    );
    await user.click(
      screen.getAllByRole('button', { name: 'I’m interested' })[0],
    );
    const campus = screen.getByLabelText('Your home campus');
    // Wait for Rock's campus list before reading the options.
    await screen.findByRole('option', { name: 'Stuart Campus' });
    expect(campus).toHaveValue('');
    expect(campus).toHaveAccessibleDescription(
      'The Christ Fellowship campus you usually attend.',
    );
    expect(
      within(campus)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([
      'Choose your campus',
      'Port St. Lucie Campus',
      'Stuart Campus',
      'I don’t have one yet',
    ]);
  });

  it('checks the I’m interested form on Send, then live, and shows the sent page', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const posted: Record<string, unknown>[] = [];
    const Stub = createRoutesStub([
      campusesRoute,
      {
        path: '/group-finder/:path',
        Component: () => (
          <GroupSingleV2Content
            hit={createGroup()}
            nextMeetingDate={null}
            formStartedAt={123}
          />
        ),
        action: async ({ request }) => {
          posted.push(Object.fromEntries(await request.formData()));
          return { success: true };
        },
      },
    ]);
    render(<Stub initialEntries={['/group-finder/GUID-1']} />);

    await user.click(
      screen.getAllByRole('button', { name: 'I’m interested' })[0],
    );
    expect(
      screen.getByRole('heading', {
        name: 'Let Nina & Jo know you’re interested',
      }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Phone'), '561 555 01');
    await user.type(
      screen.getByRole('textbox', { name: 'Email' }),
      'jordan@email',
    );
    // No errors before the first Send.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send to Nina & Jo' }));
    expect(screen.getByText('Fix 5 things before sending')).toBeInTheDocument();
    expect(screen.getByLabelText('First name')).toHaveFocus();
    expect(document.activeElement).toHaveAccessibleDescription(
      'Please enter your first name.',
    );
    expect(
      screen.getByText('That number looks too short. Check it and try again.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Phone')).toHaveValue('561 555 01');
    expect(posted).toHaveLength(0);

    // After Send, each field rechecks as it changes.
    await user.type(screen.getByLabelText('First name'), 'Jordan');
    expect(screen.getByText('Fix 4 things before sending')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Last name'), 'Lee');
    await user.type(screen.getByLabelText('Phone'), '42');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), '.com');

    // The campus starts empty without a campus filter (CFDP-4691); a campus
    // other than the group's gets a heads-up. Options read "… Campus" but
    // send Rock the bare name.
    expect(screen.getByLabelText('Your home campus')).toHaveValue('');
    expect(screen.getByText('Fix 1 thing before sending')).toBeInTheDocument();
    expect(screen.queryByText(/This group is part of/)).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText('Your home campus'),
      await screen.findByRole('option', { name: 'Stuart Campus' }),
    );
    expect(
      screen.getByText(
        'This group is part of Port St. Lucie Campus. You can still join it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/before sending/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send to Nina & Jo' }));

    const sentHeading = await screen.findByRole('heading', {
      name: 'You’re all set!',
    });
    expect(sentHeading).toHaveFocus();
    // "Haven't heard back?" opens Talk to our team (CFDP-4633).
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      '/groups/talk-to-our-team',
    );
    expect(posted).toEqual([
      expect.objectContaining({
        groupId: '1',
        firstName: 'Jordan',
        lastName: 'Lee',
        phoneNumber: '561 555 0142',
        email: 'jordan@email.com',
        campus: 'Stuart',
        formStartedAt: '123',
        website: '',
        // Text is the default, and a blank note is left out (CFDP-4630).
        contactPreference: 'Text',
      }),
    ]);
    expect(posted[0]).not.toHaveProperty('interestNote');
    expect(
      screen.getByText(
        'Nina & Jo will text you at (561) 555-0142, usually within a few days. We’ve emailed you a confirmation.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Show up Tuesday at 6 PM. We’ll save you a seat.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'I’m interested' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('sends the Email choice and the note, and says leaders will email (CFDP-4630)', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const posted: Record<string, unknown>[] = [];
    const Stub = createRoutesStub([
      campusesRoute,
      {
        path: '/group-finder/:path',
        Component: () => (
          <GroupSingleV2Content
            hit={createGroup()}
            nextMeetingDate={null}
            formStartedAt={123}
          />
        ),
        action: async ({ request }) => {
          posted.push(Object.fromEntries(await request.formData()));
          return { success: true };
        },
      },
    ]);
    render(<Stub initialEntries={['/group-finder/GUID-1']} />);

    await user.click(
      screen.getAllByRole('button', { name: 'I’m interested' })[0],
    );
    await user.type(screen.getByLabelText('First name'), 'Jordan');
    await user.type(screen.getByLabelText('Last name'), 'Lee');
    await user.type(screen.getByLabelText('Phone'), '5615550142');
    await user.type(
      screen.getByRole('textbox', { name: 'Email' }),
      'jordan@email.com',
    );
    await user.selectOptions(
      screen.getByLabelText('Your home campus'),
      await screen.findByRole('option', { name: 'Stuart Campus' }),
    );
    expect(screen.getByRole('radio', { name: 'Call or text' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    await user.type(
      screen.getByLabelText(/Anything you’d like them to know\?/),
      '  Is childcare available?  ',
    );
    await user.click(screen.getByRole('button', { name: 'Send to Nina & Jo' }));

    await screen.findByRole('heading', { name: 'You’re all set!' });
    expect(posted).toEqual([
      expect.objectContaining({
        contactPreference: 'Email',
        interestNote: 'Is childcare available?',
      }),
    ]);
    expect(
      screen.getByText(
        'Nina & Jo will email you at jordan@email.com, usually within a few days. We’ve emailed you a confirmation.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the sent page only for the group that was sent', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    // Related-group links reuse the same route component, as on the site.
    function Detail() {
      const { path } = useParams();
      return (
        <>
          <Link to='/group-finder/GUID-2'>Other group</Link>
          <GroupSingleV2Content
            hit={
              path === 'GUID-2'
                ? createGroup({ groupId: 2, title: 'Other Group' })
                : createGroup()
            }
            nextMeetingDate={null}
            formStartedAt={123}
          />
        </>
      );
    }
    const Stub = createRoutesStub([
      campusesRoute,
      {
        path: '/group-finder/:path',
        Component: Detail,
        action: () => ({ success: true }),
      },
    ]);
    render(<Stub initialEntries={['/group-finder/GUID-1']} />);

    await user.click(
      screen.getAllByRole('button', { name: 'I’m interested' })[0],
    );
    await user.type(screen.getByLabelText('First name'), 'Jordan');
    await user.type(screen.getByLabelText('Last name'), 'Lee');
    await user.type(screen.getByLabelText('Phone'), '5615550142');
    await user.type(
      screen.getByRole('textbox', { name: 'Email' }),
      'jordan@email.com',
    );
    await user.selectOptions(
      screen.getByLabelText('Your home campus'),
      await screen.findByRole('option', { name: 'Stuart Campus' }),
    );
    await user.click(screen.getByRole('button', { name: 'Send to Nina & Jo' }));
    await screen.findByRole('heading', { name: 'You’re all set!' });

    await user.click(screen.getByRole('link', { name: 'Other group' }));

    expect(
      await screen.findByRole('heading', { name: 'Other Group' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'You’re all set!' }),
    ).not.toBeInTheDocument();
  });

  describe('the group page against the design (CFDP-4690)', () => {
    const renderGroup = (
      overrides: Partial<GroupType> = {},
      nextMeetingDate: string | null = '2026-12-08',
    ) =>
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup(overrides)}
          nextMeetingDate={nextMeetingDate}
          formStartedAt={0}
        />,
      );

    it.each([
      ['Weekly', 'Then every Tuesday'],
      ['Bi-Weekly', 'Then every other Tuesday'],
      ['Monthly', 'Then once a month'],
    ] as const)('says how a %s group repeats', (meetingFrequency, line) => {
      renderGroup({ meetingFrequency });
      expect(screen.getByText(line)).toBeInTheDocument();
    });

    it('names the day of the next meeting, even when the group’s day field is out of date', () => {
      renderGroup({ meetingDay: 'Tuesday' }, '2026-12-10');
      expect(screen.getByText('Thursday, Dec 10 · 6 PM')).toBeInTheDocument();
      expect(screen.getByText('Then every Thursday')).toBeInTheDocument();
    });

    it('does not promise more meetings after the last one', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate='2026-12-08'
          isLastMeeting
          formStartedAt={0}
        />,
      );
      expect(screen.getByText('Tuesday, Dec 8 · 6 PM')).toBeInTheDocument();
      expect(screen.queryByText(/^Then /)).not.toBeInTheDocument();
    });

    it('does not say "Then" for a one-time group, or with no next date', () => {
      renderGroup({
        meetingFrequency: 'Once' as GroupType['meetingFrequency'],
      });
      renderGroup({}, null);
      expect(screen.queryByText(/^Then /)).not.toBeInTheDocument();
    });

    it('says "Anyone", like the filter, for a group open to all', () => {
      renderGroup({ groupFor: 'Anyone' as GroupType['groupFor'] });
      expect(screen.getByText('Anyone')).toBeInTheDocument();
      expect(screen.queryByText('Everyone')).not.toBeInTheDocument();
    });

    it('shows initials for a leader with no photo, beside one who has a photo', () => {
      renderGroup({
        leaders: [
          { id: 1, firstName: 'Nina', lastName: 'Alvarez', photo: null },
          {
            id: 2,
            firstName: 'Jo',
            lastName: 'Bennett',
            photo: { sources: [{ uri: '/jo.jpg' }] },
          },
        ] as GroupType['leaders'],
      });
      // Under the title and in Meet your leaders.
      expect(screen.getAllByText('NA')).toHaveLength(2);
      expect(screen.queryByText('JB')).not.toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Jo' })).toBeInTheDocument();
    });
  });

  describe('share (CFDP-4606)', () => {
    const matchMedia = window.matchMedia;
    afterEach(() => {
      window.matchMedia = matchMedia;
      Reflect.deleteProperty(navigator, 'share');
    });
    // Arrived from a search, so the URL carries the sharer's filters.
    const route = '/group-finder/GUID-1?from=lat%3D26.8234%26lng%3D-80.1387';
    const bareUrl = `${window.location.origin}/group-finder/GUID-1`;

    it('copies the bare detail link on desktop, even where navigator.share exists', async () => {
      const user = userEvent.setup();
      const nativeShare = vi.fn();
      Object.defineProperty(navigator, 'share', {
        value: nativeShare,
        configurable: true,
      });
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
        { route },
      );

      await user.click(screen.getAllByRole('button', { name: 'Share' })[0]);

      expect(nativeShare).not.toHaveBeenCalled();
      expect(await navigator.clipboard.readText()).toBe(bareUrl);
      expect(screen.getByRole('status')).toHaveTextContent('Link copied');
    });

    it('copies from "Share this group" in the meeting card too', async () => {
      const user = userEvent.setup();
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
        { route },
      );

      await user.click(
        screen.getByRole('button', { name: 'Share this group' }),
      );

      expect(await navigator.clipboard.readText()).toBe(bareUrl);
      expect(screen.getByRole('status')).toHaveTextContent('Link copied');
    });

    describe('when the browser blocks the clipboard', () => {
      const prompt = vi.fn();
      const clickShare = async (oldCopyWorks: boolean) => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
          new window.DOMException('', 'NotAllowedError'),
        );
        document.execCommand = vi.fn(() => oldCopyWorks);
        vi.stubGlobal('prompt', prompt);
        renderWithRouter(
          <GroupSingleV2Content
            hit={createGroup()}
            nextMeetingDate={null}
            formStartedAt={0}
          />,
          { route },
        );
        await user.click(screen.getAllByRole('button', { name: 'Share' })[0]);
      };
      afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        Reflect.deleteProperty(document, 'execCommand');
      });

      it('copies the older way and still says so', async () => {
        await clickShare(true);
        expect(document.execCommand).toHaveBeenCalledWith('copy');
        expect(screen.getByRole('status')).toHaveTextContent('Link copied');
        expect(prompt).not.toHaveBeenCalled();
      });

      it('shows the link to copy by hand when nothing can copy it', async () => {
        await clickShare(false);
        expect(prompt).toHaveBeenCalledWith('Copy this link', bareUrl);
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      });
    });

    it('opens the native share sheet with the bare detail link on a phone', async () => {
      const user = userEvent.setup();
      const nativeShare = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'share', {
        value: nativeShare,
        configurable: true,
      });
      window.matchMedia = vi.fn((query: string) => ({
        matches: query === '(pointer: coarse)',
      })) as unknown as typeof window.matchMedia;
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
        { route },
      );

      await user.click(screen.getAllByRole('button', { name: 'Share' })[0]);

      expect(nativeShare).toHaveBeenCalledWith({
        title: 'Nina & Jo’s Book Club',
        url: bareUrl,
      });
      expect(await navigator.clipboard.readText()).toBe('');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('does nothing more when the person closes the share sheet', async () => {
      const user = userEvent.setup();
      Object.defineProperty(navigator, 'share', {
        value: vi
          .fn()
          .mockRejectedValue(new window.DOMException('', 'AbortError')),
        configurable: true,
      });
      window.matchMedia = vi.fn(() => ({
        matches: true,
      })) as unknown as typeof window.matchMedia;
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
        { route },
      );

      await user.click(screen.getAllByRole('button', { name: 'Share' })[0]);

      expect(await navigator.clipboard.readText()).toBe('');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('says "Campus" on every campus label, including a church meeting place (CFDP-4608)', () => {
    renderWithRouter(
      <GroupSingleV2Content
        hit={createGroup({
          campusName: 'Christ Fellowship Español Palm Beach Gardens',
          meetingLocationType: 'Church',
          meetingLocation: '',
        })}
        nextMeetingDate={null}
        formStartedAt={0}
      />,
    );

    expect(
      screen.getAllByText('Christ Fellowship Español Palm Beach Gardens Campus')
        .length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getAllByText(
        'At Christ Fellowship Español Palm Beach Gardens Campus',
      ).length,
    ).toBeGreaterThan(0);
  });

  describe('member range (CFDP-4608)', () => {
    const renderSized = (groupSize: '8-12' | 'new' | null) =>
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup()}
          nextMeetingDate='2026-12-08'
          groupSize={groupSize}
          formStartedAt={0}
        />,
      );

    it('shows the range in the quick facts, the meeting card and the sticky bar', async () => {
      renderSized('8-12');

      expect(screen.getAllByText('8–12 members')).toHaveLength(2);
      expect(screen.getByText('Women · ages 25–60')).toBeInTheDocument();
      expect(
        await screen.findByText('8–12 members · Stuart'),
      ).toBeInTheDocument();
      expect(screen.queryByText(/New group|one of the first/)).toBeNull();
    });

    it('shows a new group the badge and callout instead of a range', async () => {
      renderSized('new');

      expect(
        screen.getByText('New group · just getting started'),
      ).toBeInTheDocument();
      expect(screen.getByText('You’d be one of the first')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Next meeting Tuesday, Dec 8. Get in at the start, when everyone’s new.',
        ),
      ).toBeInTheDocument();
      expect(await screen.findByText('New group · Stuart')).toBeInTheDocument();
      expect(screen.getByText('New group')).toBeInTheDocument();
      expect(screen.getByText('Women · ages 25–60')).toBeInTheDocument();
      expect(screen.queryByText(/members/)).toBeNull();
    });

    it('hides the range when there is none (the read failed)', async () => {
      renderSized(null);

      expect(await screen.findByText('Stuart')).toBeInTheDocument();
      expect(screen.queryByText(/members|New group/)).toBeNull();
    });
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
          formStartedAt={0}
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
          formStartedAt={0}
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
          formStartedAt={0}
          areaMap={{
            src: '/api/group-area-map?center=27.2,-80.25&sig=x',
            areaRadius: 118,
          }}
        />,
      );
      expect(mapImg()).toBeNull();
    });
  });

  describe('in person with no meeting location (CFDP-4671)', () => {
    const noLocation = createGroup({
      _geoloc: null,
      meetingLocation: '',
      meetingLocationType: '',
      campusName: '',
    });

    it('says the leaders share where they meet, with no map, area or distance', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={noLocation}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
        { route: '/group-finder/GUID-1?from=lat%3D26.8234%26lng%3D-80.1387' },
      );

      expect(screen.getByText('Meets in person')).toBeInTheDocument();
      expect(
        screen.getByText('Nina & Jo share where they meet once you connect.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Where you’ll meet')).not.toBeInTheDocument();
      expect(screen.queryByText(/mi away|from you/)).not.toBeInTheDocument();
    });

    it('treats blank coordinates as no location and keeps the campus band', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup({
            _geoloc: { lat: '', lng: '' },
            meetingLocation: '',
            leaders: [{ id: 1, firstName: 'Kara', lastName: '', photo: null }],
          })}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
      );

      expect(
        screen.getByText('Kara shares where they meet once you connect.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Part of the community at')).toBeInTheDocument();
    });

    it('reads in Spanish with the Spanish copy', () => {
      renderWithRouter(
        <GroupFinderCopyContext.Provider value={GROUP_FINDER_COPY.es}>
          <GroupSingleV2Content
            hit={noLocation}
            nextMeetingDate={null}
            formStartedAt={0}
          />
        </GroupFinderCopyContext.Provider>,
      );

      expect(screen.getByText('Se reúne en persona')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Nina & Jo comparten dónde se reúnen cuando te conectes.',
        ),
      ).toBeInTheDocument();
    });

    it('falls back to "The leaders" when the group lists none', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={{ ...noLocation, leaders: null }}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
      );

      expect(
        screen.getByText('The leaders share where they meet once you connect.'),
      ).toBeInTheDocument();
    });

    it('keeps the area and privacy note when only the coordinates are missing', () => {
      renderWithRouter(
        <GroupSingleV2Content
          hit={createGroup({ _geoloc: null })}
          nextMeetingDate={null}
          formStartedAt={0}
        />,
      );

      expect(screen.getByText('Where you’ll meet')).toBeInTheDocument();
      expect(
        screen.getByText(
          'Meets at a home. Nina & Jo share the address once you connect.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText('Meets in person')).not.toBeInTheDocument();
    });
  });

  describe('English · Español (CFDP-4667)', () => {
    const from = 'lat%3D26.8234%26lng%3D-80.1387%26q%3Dbook';

    function renderPage(
      route: string,
      group: GroupType | null = createGroup(),
    ) {
      const loaderData = {
        group,
        nextMeetingDate: '2026-12-08',
        groupSize: '8-12',
        areaMap: null,
        formStartedAt: 0,
      } as unknown as LoaderReturnType;
      return renderWithRouter(<GroupSingleV2Page loaderData={loaderData} />, {
        route,
      });
    }

    afterEach(() => {
      document.cookie = 'group_finder_lang=; Max-Age=0; Path=/';
    });

    it('reads in Spanish with ?lang=es, and leaves the group’s own text from Rock as is', () => {
      renderPage(`/group-finder/GUID-1?from=${from}&lang=es`);

      expect(screen.getByText('De un vistazo')).toBeInTheDocument();
      expect(screen.getByText('Tu primera vez')).toBeInTheDocument();
      expect(screen.getByText('Preguntas')).toBeInTheDocument();
      expect(
        screen.getByText('¿Qué son los grupos pequeños?'),
      ).toBeInTheDocument();
      expect(screen.getByText('Conoce a tus líderes')).toBeInTheDocument();
      expect(screen.getAllByText('Cerca de Stuart').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Martes a las 6 PM').length).toBeGreaterThan(
        0,
      );
      expect(screen.getByText('martes, 8 de dic · 6 PM')).toBeInTheDocument();
      expect(screen.getByText('Luego, todos los martes')).toBeInTheDocument();
      expect(screen.getByText('Mujeres · edades 25–60')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Compartir este grupo' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Se reúne en una casa. Nina & Jo comparten la dirección cuando te conectes.',
        ),
      ).toBeInTheDocument();
      // Facet values get their Spanish labels; the leader's own text doesn't.
      expect(screen.getAllByText('Mujeres').length).toBeGreaterThan(0);
      expect(screen.getByText('Club de lectura')).toBeInTheDocument();
      expect(screen.getByText('A play corner on site')).toBeInTheDocument();
      expect(screen.getByText('Nina & Jo’s Book Club')).toBeInTheDocument();
      expect(
        screen.getByText('We read one chapter a week.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('At a glance')).not.toBeInTheDocument();
      expect(
        screen.getAllByRole('button', { name: 'Me interesa' }).length,
      ).toBeGreaterThan(0);
      expect(
        screen.getAllByRole('button', { name: 'Compartir' }).length,
      ).toBeGreaterThan(0);
    });

    it('marks the switch with the translate icon, since the globe means online (CFDP-4686)', () => {
      renderPage(`/group-finder/GUID-1?from=${from}`);

      // The phone EN | ES pill has no icon; the desktop row has one.
      const icons = screen
        .getAllByRole('navigation', { name: 'Language' })
        .flatMap((nav) => [...nav.querySelectorAll('svg')]);
      expect(icons.map((icon) => icon.id)).toEqual(['icon-translate']);
    });

    it('keeps lang=es and the search on the way back to the finder', () => {
      renderPage(`/group-finder/GUID-1?from=${from}&lang=es`);

      for (const back of screen.getAllByRole('link', {
        name: 'Volver a los resultados',
      })) {
        const url = new URL(back.getAttribute('href')!, 'http://x');
        expect(url.pathname).toBe('/group-finder');
        expect(url.searchParams.get('lang')).toBe('es');
        expect(url.searchParams.get('q')).toBe('book');
        expect(url.searchParams.get('lat')).toBe('26.8234');
      }
    });

    it('switches to English on the same group, keeping the search, and remembers it', async () => {
      const user = userEvent.setup();
      renderPage(`/group-finder/GUID-1?from=${from}&lang=es`);

      const [english] = screen.getAllByRole('link', { name: 'English' });
      const href = new URL(english.getAttribute('href')!, 'http://x');
      expect(href.pathname).toBe('/group-finder/GUID-1');
      expect(href.searchParams.get('lang')).toBeNull();
      expect(href.searchParams.get('from')).toBe(decodeURIComponent(from));

      await user.click(english);

      expect(await screen.findByText('At a glance')).toBeInTheDocument();
      expect(screen.getByText('Nina & Jo’s Book Club')).toBeInTheDocument();
      expect(document.cookie).toContain('group_finder_lang=en');
      const [back] = screen.getAllByRole('link', { name: 'Back to results' });
      expect(back.getAttribute('href')).not.toContain('lang=');
    });

    it('shares a Spanish link from the Spanish page, without the search', async () => {
      const user = userEvent.setup();
      renderPage(`/group-finder/GUID-1?from=${from}&lang=es`);

      await user.click(screen.getAllByRole('button', { name: 'Compartir' })[0]);

      expect(await navigator.clipboard.readText()).toBe(
        `${window.location.origin}/group-finder/GUID-1?lang=es`,
      );
      expect(screen.getByRole('status')).toHaveTextContent('Enlace copiado');
    });

    it('drops a stale lang=es from the search when the page is in English', () => {
      renderPage(
        `/group-finder/GUID-1?from=${encodeURIComponent('q=book&lang=es')}`,
      );

      const [back] = screen.getAllByRole('link', { name: 'Back to results' });
      expect(back).toHaveAttribute('href', '/group-finder?q=book');
    });

    it('shows Group Not Found in Spanish, linking to the Spanish finder', () => {
      renderPage('/group-finder/missing?lang=es', null);

      expect(screen.getByText('No encontramos el grupo')).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Ver todos los grupos' }),
      ).toHaveAttribute('href', '/group-finder?lang=es');
    });
  });

  describe('I’m interested in Spanish (CFDP-4660)', () => {
    const labels = {
      en: {
        open: 'I’m interested',
        firstName: 'First name',
        lastName: 'Last name',
        phone: 'Phone',
        email: 'Email',
        campus: 'Your home campus',
        emailMe: 'Email',
        note: /Anything you’d like them to know\?/,
        send: 'Send to Nina & Jo',
        sent: 'You’re all set!',
      },
      es: {
        open: 'Me interesa',
        firstName: 'Nombre',
        lastName: 'Apellido',
        phone: 'Teléfono',
        email: 'Correo electrónico',
        campus: 'Tu campus',
        emailMe: 'Correo',
        note: /¿Algo que quieras que sepan\?/,
        send: 'Enviar a Nina & Jo',
        sent: '¡Listo!',
      },
    };

    /** Fills and sends the form the same way in either language. */
    async function sendInterest(lang: 'en' | 'es') {
      const user = userEvent.setup();
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const posts: { url: string; body: Record<string, unknown> }[] = [];
      const loaderData = {
        group: createGroup(),
        nextMeetingDate: null,
        groupSize: null,
        areaMap: null,
        formStartedAt: 123,
      } as unknown as LoaderReturnType;
      const Stub = createRoutesStub([
        campusesRoute,
        {
          path: '/group-finder/:path',
          Component: () => <GroupSingleV2Page loaderData={loaderData} />,
          action: async ({ request }) => {
            posts.push({
              url: request.url,
              body: Object.fromEntries(await request.formData()),
            });
            return { success: true };
          },
        },
      ]);
      const { unmount } = render(
        <Stub
          initialEntries={[
            `/group-finder/GUID-1?from=q%3Dbook${lang === 'es' ? '&lang=es' : ''}`,
          ]}
        />,
      );
      const l = labels[lang];

      await user.click(screen.getAllByRole('button', { name: l.open })[0]);
      await user.type(screen.getByLabelText(l.firstName), 'Jordan');
      await user.type(screen.getByLabelText(l.lastName), 'Lee');
      await user.type(screen.getByLabelText(l.phone), '561 555 0142');
      await user.type(
        screen.getByRole('textbox', { name: l.email }),
        'jordan@email.com',
      );
      await user.selectOptions(
        screen.getByLabelText(l.campus),
        await screen.findByRole('option', { name: 'Stuart Campus' }),
      );
      await user.click(screen.getByRole('radio', { name: l.emailMe }));
      await user.type(screen.getByLabelText(l.note), 'Is childcare available?');
      await user.click(screen.getByRole('button', { name: l.send }));
      await screen.findByRole('heading', { name: l.sent });
      unmount();
      return posts;
    }

    it('sends Rock exactly what the English form sends', async () => {
      const english = await sendInterest('en');
      const spanish = await sendInterest('es');

      expect(english).toHaveLength(1);
      expect(spanish).toEqual(english);
      // Same fields and values; lang never reaches the action.
      expect(spanish[0].body).toEqual({
        groupId: '1',
        firstName: 'Jordan',
        lastName: 'Lee',
        phoneNumber: '561 555 0142',
        email: 'jordan@email.com',
        campus: 'Stuart',
        contactPreference: 'Email',
        interestNote: 'Is childcare available?',
        formStartedAt: '123',
        website: '',
      });
      expect(new URL(spanish[0].url).search).toBe('');
    });

    it('speaks to one leader when only one has a first name', async () => {
      const user = userEvent.setup();
      renderWithRouter(
        <GroupSingleV2Page
          loaderData={
            {
              group: createGroup({
                leaders: [
                  {
                    id: 1,
                    firstName: 'Nina',
                    lastName: 'Alvarez',
                    photo: null,
                  },
                  { id: 2, firstName: '', lastName: 'Bennett', photo: null },
                ],
              }),
              nextMeetingDate: null,
              groupSize: null,
              areaMap: null,
              formStartedAt: 0,
            } as unknown as LoaderReturnType
          }
        />,
        { route: '/group-finder/GUID-1?lang=es' },
      );

      await user.click(
        screen.getAllByRole('button', { name: 'Me interesa' })[0],
      );

      expect(
        screen.getByRole('heading', { name: 'Avísale a Nina que te interesa' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Se comunicará contigo para saludarte, responder tus preguntas y contarte dónde se reúnen.',
        ),
      ).toBeInTheDocument();
    });

    it('reads right in Spanish for an online group with no leaders, sent by email', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const loaderData = {
        group: createGroup({
          leaders: null,
          meetingType: 'Online',
          meetingDay: 'Saturday',
          meetingTime: '10:00AM EST',
        }),
        nextMeetingDate: null,
        groupSize: null,
        areaMap: null,
        formStartedAt: 123,
      } as unknown as LoaderReturnType;
      const Stub = createRoutesStub([
        campusesRoute,
        {
          path: '/group-finder/:path',
          Component: () => <GroupSingleV2Page loaderData={loaderData} />,
          action: () => ({ success: true }),
        },
      ]);
      render(<Stub initialEntries={['/group-finder/GUID-1?lang=es']} />);

      await user.click(
        screen.getAllByRole('button', { name: 'Me interesa' })[0],
      );
      expect(
        screen.getByRole('heading', {
          name: 'Avísales a los líderes que te interesa',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Se comunicarán contigo para saludarte, responder tus preguntas y contarte cómo unirte.',
        ),
      ).toBeInTheDocument();
      await user.type(screen.getByLabelText('Nombre'), 'Jordan');
      await user.type(screen.getByLabelText('Apellido'), 'Lee');
      await user.type(screen.getByLabelText('Teléfono'), '5615550142');
      await user.type(
        screen.getByLabelText('Correo electrónico'),
        'jordan@email.com',
      );
      await user.selectOptions(
        screen.getByLabelText('Tu campus'),
        await screen.findByRole('option', { name: 'Stuart Campus' }),
      );
      await user.click(screen.getByRole('radio', { name: 'Correo' }));
      await user.click(screen.getByRole('button', { name: 'Enviar' }));

      await screen.findByRole('heading', { name: '¡Listo!' });
      expect(
        screen.getByText(
          'Los líderes de tu grupo te escribirán por correo a jordan@email.com, por lo general en unos días. Te enviamos un correo de confirmación.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Cuando te conectes, te compartirán el enlace de la videollamada.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Te esperamos el sábado a las 10 AM. Te guardamos un lugar.',
        ),
      ).toBeInTheDocument();
    });

    it('shows the form, its errors and the sent page in Spanish', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const loaderData = {
        group: createGroup(),
        nextMeetingDate: null,
        groupSize: null,
        areaMap: null,
        formStartedAt: 123,
      } as unknown as LoaderReturnType;
      const Stub = createRoutesStub([
        campusesRoute,
        {
          path: '/group-finder/:path',
          Component: () => <GroupSingleV2Page loaderData={loaderData} />,
          action: () => ({ success: true }),
        },
      ]);
      render(<Stub initialEntries={['/group-finder/GUID-1?lang=es']} />);

      await user.click(
        screen.getAllByRole('button', { name: 'Me interesa' })[0],
      );
      expect(
        screen.getByRole('heading', {
          name: 'Avísales a Nina & Jo que te interesa',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('group', {
          name: '¿Cómo prefieres que te contacten?',
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('radio', { name: 'Llamada o mensaje' }),
      ).toBeChecked();

      await user.type(screen.getByLabelText('Teléfono'), '561 555 01');
      await user.click(
        screen.getByRole('button', { name: 'Enviar a Nina & Jo' }),
      );
      expect(
        screen.getByText('Corrige 5 datos antes de enviar'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Nombre')).toHaveFocus();
      expect(document.activeElement).toHaveAccessibleDescription(
        'Escribe tu nombre.',
      );
      expect(
        screen.getByText(
          'Ese número parece muy corto. Revísalo e inténtalo de nuevo.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Escribe tu correo electrónico.'),
      ).toBeInTheDocument();

      await user.type(screen.getByLabelText('Nombre'), 'Jordan');
      await user.type(screen.getByLabelText('Apellido'), 'Lee');
      await user.type(screen.getByLabelText('Teléfono'), '42');
      await user.type(
        screen.getByLabelText('Correo electrónico'),
        'jordan@email.com',
      );
      await user.selectOptions(
        screen.getByLabelText('Tu campus'),
        await screen.findByRole('option', { name: 'Stuart Campus' }),
      );
      await user.click(
        screen.getByRole('button', { name: 'Enviar a Nina & Jo' }),
      );

      expect(
        await screen.findByRole('heading', { name: '¡Listo!' }),
      ).toHaveFocus();
      expect(
        screen.getByText(
          'Nina & Jo te escribirán por mensaje al (561) 555-0142, por lo general en unos días. Te enviamos un correo de confirmación.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Te esperamos el martes a las 6 PM. Te guardamos un lugar.',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /Volver a los grupos/ }),
      ).toHaveAttribute('href', '/group-finder?lang=es');
    });
  });
});
