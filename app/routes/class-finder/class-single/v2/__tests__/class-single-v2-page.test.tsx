import { createRoutesStub } from 'react-router';
import { describe, expect, it } from 'vitest';

import { render, screen, userEvent, within } from '~/test-utils/render';

import type { LoaderReturnType } from '../../loader';
import type { ClassSession } from '../class-sessions';
import { ClassSingleV2Page } from '../class-single-v2-page';

const group = {
  objectID: 'g1',
  groupGuid: 'GUID-1',
  title: 'Vero My God My Money Group',
  groupFor: 'Anyone',
  meetingDay: 'Monday',
  meetingTime: '7:30PM EST',
  topics: ['Finances'],
  campusName: 'Vero Beach',
};

const session = (
  id: string,
  overrides: Partial<ClassSession> = {},
): ClassSession => ({
  id,
  when: 'Tuesday at 6:30 PM ET',
  dates: 'January 5 - December 28',
  campus: 'Jupiter',
  isOnline: false,
  geo: { lat: 26.93, lng: -80.12 },
  language: 'English',
  groupId: 1,
  registrationUrl: '',
  ...overrides,
});
const sessions = [
  session('1'),
  session('2'),
  session('3', { campus: 'Stuart' }),
  session('4', { campus: 'Stuart', language: 'Español' }),
  session('5', { campus: 'Online', isOnline: true, geo: null }),
];

async function renderPage(
  overrides: Record<string, unknown> = {},
  state?: unknown,
  search = '',
) {
  const loaderData = {
    classHit: { classType: 'My God, My Money' },
    groupHits: [],
    heroTitle: 'My God, My Money',
    heroSummary: '',
    heroCoverImageUri: '',
    classTrailer: '',
    discussionGuideUrl: '',
    onDemandUrl: '',
    isWorkshop: false,
    classTopic: '',
    classFacts: undefined,
    sessions: [],
    isInterestEnabled: false,
    classDefinedValueGuid: '',
    groupFinderV2: true,
    ...overrides,
  } as unknown as LoaderReturnType;
  const Stub = createRoutesStub([
    {
      path: '/class-finder/:path',
      Component: ClassSingleV2Page,
      loader: () => loaderData,
      HydrateFallback: () => null,
    },
  ]);
  render(
    <Stub
      initialEntries={[
        { pathname: '/class-finder/my-god-my-money', search, state },
      ]}
    />,
  );
  await screen.findByRole('heading', { level: loaderData.classHit ? 1 : 2 });
}

const headings = () =>
  screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const questions = () =>
  screen
    .getAllByRole('group')
    .map((el) => el.querySelector('summary')?.textContent);

describe('ClassSingleV2Page', () => {
  it('hides every section the class has nothing for', async () => {
    await renderPage();

    expect(headings()).toEqual(['Class FAQs']);
    expect(screen.queryByText('Class Trailer')).not.toBeInTheDocument();
    expect(screen.queryByText('Discussion Guide')).not.toBeInTheDocument();
    expect(screen.queryByText('Topic')).not.toBeInTheDocument();
  });

  it('shows the trailer, description and matching groups', async () => {
    await renderPage({
      heroSummary: 'Money can be stressful.',
      classTrailer: 'wistia-id',
      groupHits: [group, { ...group, objectID: 'g2', groupGuid: 'GUID-2' }],
    });

    expect(headings()).toEqual([
      'What to Expect',
      'Join a Group',
      'Class FAQs',
    ]);
    expect(
      screen.getByRole('button', { name: 'Class Trailer' }),
    ).toBeInTheDocument();
    const cards = screen.getAllByRole('link', { name: /View group/ });
    expect(cards.map((card) => card.getAttribute('href'))).toEqual([
      '/group-finder/GUID-1',
      '/group-finder/GUID-2',
    ]);
    expect(within(cards[0]).getByText('Mon 7:30 PM ET')).toBeInTheDocument();
  });

  it('labels a workshop and answers what one is first', async () => {
    await renderPage({ isWorkshop: true, classTopic: 'Finances' });

    expect(screen.getAllByText('Finances · Workshop')).toHaveLength(2);
    expect(questions()).toEqual([
      'What Is a Workshop?',
      'What Are Classes?',
      'Where Do Classes Meet?',
      'What Types of Classes Are Available?',
      'Is Childcare Provided?',
    ]);
  });

  it('goes back to the search the visitor came from, even after filtering sessions', async () => {
    const from = '/class-finder?campus=Jupiter&topic=Finances';
    await renderPage({ sessions }, { fromClassFinder: from });
    await userEvent.selectOptions(screen.getByLabelText('Campus'), 'Stuart');
    expect(screen.getByText('3 sessions')).toBeInTheDocument();

    for (const link of screen.getAllByRole('link', {
      name: 'Back to Classes and Workshops',
    })) {
      expect(link).toHaveAttribute('href', from);
    }
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      `/groups/talk-to-our-team?${new URLSearchParams({ from })}`,
    );
  });

  it('shows the not-found message for an unknown class', async () => {
    await renderPage({ classHit: null });

    expect(headings()).toEqual(['Class Not Found']);
  });
});

describe('session list', () => {
  const signUps = () => screen.queryAllByRole('button', { name: /^Sign up/ });

  it('shows four sessions, then the rest', async () => {
    await renderPage({ sessions });

    expect(headings()[0]).toBe('Choose a session');
    expect(screen.getByText('5 sessions')).toBeInTheDocument();
    expect(signUps()).toHaveLength(4);
    await userEvent.click(
      screen.getByRole('button', { name: 'Show 1 more session' }),
    );
    expect(signUps()).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
  });

  it('has no "Show more" for four sessions', async () => {
    await renderPage({ sessions: sessions.slice(1), isWorkshop: true });

    expect(headings()[0]).toBe('Choose a date');
    expect(signUps()).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
  });

  it('says so when the filters hide everything, and recovers', async () => {
    await renderPage({ sessions, savedCampus: 'Jupiter' });
    expect(screen.getByText('3 sessions')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Language'), 'Español');
    expect(screen.getByText('No sessions match')).toBeInTheDocument();
    expect(screen.getByText('0 sessions')).toBeInTheDocument();

    await userEvent.selectOptions(
      screen.getByLabelText('Campus'),
      'All campuses',
    );
    expect(screen.getByText('1 session')).toBeInTheDocument();
    expect(signUps()).toHaveLength(1);
  });

  it('starts on the filters of an old link', async () => {
    await renderPage(
      { sessions },
      undefined,
      '?campus=Stuart&format=In+Person',
    );

    expect(screen.getByLabelText('Campus')).toHaveValue('Stuart');
    expect(screen.getByText('2 sessions')).toBeInTheDocument();
  });

  it('shows miles once a location was shared in the finder', async () => {
    await renderPage(
      { sessions: [sessions[0], sessions[4]] },
      { location: { lat: 26.93, lng: -80.2 } },
    );

    expect(await screen.findByText('Jupiter · 4.9 mi')).toBeInTheDocument();
    expect(screen.queryByText(/Online · /)).toBeNull();
  });

  it("opens a session's own registration page", async () => {
    await renderPage({
      sessions: [session('1', { registrationUrl: 'https://example.com/r' })],
    });

    expect(screen.getByRole('link', { name: /^Sign up/ })).toHaveAttribute(
      'href',
      'https://example.com/r',
    );
  });

  it('keeps the interest banner and on demand card without sessions', async () => {
    await renderPage({
      classFacts: null,
      isInterestEnabled: true,
      onDemandUrl: 'https://example.com/on-demand',
    });

    expect(screen.queryByLabelText('Campus')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'I am interested' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start Class' })).toHaveAttribute(
      'href',
      'https://example.com/on-demand',
    );
  });
});
