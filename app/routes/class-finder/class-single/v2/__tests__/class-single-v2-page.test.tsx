import { cleanup } from '@testing-library/react';
import { act } from 'react';
import {
  type ActionFunctionArgs,
  createRoutesStub,
  useLocation,
} from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  next: '2027-01-05T18:30',
  range: 'Jan 5 – Dec 28',
  campus: 'Jupiter',
  isOnline: false,
  geo: { lat: 26.93, lng: -80.12 },
  language: 'English',
  groupId: 1,
  registrationUrl: '',
  ...overrides,
});
const STUART = { lat: 27.07, lng: -80.26 };
const sessions = [
  session('1'),
  session('2'),
  session('3', { campus: 'Stuart', geo: STUART }),
  session('4', { campus: 'Stuart', geo: STUART, language: 'Español' }),
  session('5', { campus: 'Online', isOnline: true, geo: null }),
];

const campuses = [
  { name: 'Jupiter', geo: { lat: 26.93, lng: -80.12 } },
  { name: 'Stuart', geo: STUART },
  { name: 'Okeechobee', geo: { lat: 27.24, lng: -80.83 } },
];

let routerLocation: ReturnType<typeof useLocation>;
/** While true, loading the page's data again fails. */
let isOffline = false;

async function renderPage(
  overrides: Record<string, unknown> = {},
  state?: unknown,
  search = '',
  action?: (args: ActionFunctionArgs) => unknown,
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
    campuses,
    onDemandSummary: '',
    isInterestEnabled: false,
    classDefinedValueGuid: '',
    groupFinderV2: true,
    formStartedAt: 1767000000000,
    ...overrides,
  } as unknown as LoaderReturnType;
  const Stub = createRoutesStub([
    {
      path: '/class-finder/:path',
      Component: () => {
        routerLocation = useLocation();
        return <ClassSingleV2Page />;
      },
      loader: () => {
        if (isOffline) throw new TypeError('Failed to fetch');
        return loaderData;
      },
      action,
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

/** Reports where the session box is, as the browser does on scroll. */
let moveBox: (entry: object) => void = () => {};
beforeEach(() => {
  isOffline = false;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: object[]) => void) {
        moveBox = (entry) => act(() => callback([entry]));
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const headings = () =>
  screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const sessionList = () =>
  within(document.getElementById('sessions') as HTMLElement);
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
  const signUps = () =>
    sessionList().queryAllByRole('button', { name: /^Sign up/ });

  it('shows four sessions, then the rest', async () => {
    await renderPage({ sessions });

    expect(headings()).toContain('Choose a session');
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

    expect(headings()).toContain('Choose a date');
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
});

describe('session box', () => {
  const box = (name: string) => within(screen.getByRole('region', { name }));
  const changeCampus = (campus: string) =>
    userEvent.selectOptions(screen.getByLabelText('Change campus'), campus);
  const savedCampus = () =>
    /class_campus=([^;]*)/.exec(document.cookie)?.[1] ?? '';

  beforeEach(() => {
    document.cookie = 'class_campus=; Max-Age=0; Path=/';
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('asks for a campus, then shows its next session and remembers it', async () => {
    await renderPage({ sessions });
    await userEvent.selectOptions(
      box('Where would you like to take it?').getByLabelText('Choose a campus'),
      'Stuart',
    );

    const next = box('Tue, Jan 5 · 6:30 PM');
    expect(next.getByText('Next session at your campus')).toBeInTheDocument();
    expect(next.getByRole('button', { name: /^Sign up/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Change campus')).toHaveFocus();
    expect(sessionList().getByLabelText('Campus')).toHaveValue('Stuart');
    expect(savedCampus()).toBe('Stuart');
  });

  it('starts on the campus in the link, until another is picked', async () => {
    const state = { fromClassFinder: '/class-finder?campus=Okeechobee' };
    await renderPage(
      { sessions, savedCampus: 'Stuart' },
      state,
      '?campus=Okeechobee',
    );

    const other = box('Other ways to take it');
    // Stuart is closer to Okeechobee than Jupiter is.
    expect(other.getByText('Nearest: Stuart, Tue, Jan 5')).toBeInTheDocument();
    expect(other.getByText('Online: Tue, Jan 5 · 6:30 PM')).toBeInTheDocument();
    expect(sessionList().getByLabelText('Campus')).toHaveValue('');

    await changeCampus('Jupiter');
    expect(box('Tue, Jan 5 · 6:30 PM')).toBeTruthy();
    expect(savedCampus()).toBe('Jupiter');
    // Or a reload would go back to the link's campus. Back needs the state.
    expect(routerLocation).toMatchObject({ search: '', state });
  });

  it('shows the soonest session at the campus, unknown dates last', async () => {
    await renderPage({
      sessions: [
        session('1', { next: null }),
        session('2', { next: '2027-02-09T18:30' }),
        session('3', { next: '2027-01-14T09:00' }),
      ],
      savedCampus: 'Jupiter',
    });

    expect(box('Thu, Jan 14 · 9:00 AM')).toBeTruthy();
  });

  it('measures the nearest campus from a shared location', async () => {
    await renderPage(
      { sessions, savedCampus: 'Okeechobee' },
      { location: { lat: 26.9, lng: -80.1 } },
    );

    expect(
      await screen.findByText('Nearest: Jupiter, Tue, Jan 5'),
    ).toBeInTheDocument();
  });

  it('ignores a slow location once the visitor has moved on', async () => {
    let answer = () => {};
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (onSuccess: (p: object) => void) => {
          answer = () =>
            onSuccess({ coords: { latitude: 26.93, longitude: -80.12 } });
        },
      },
    });
    await renderPage({ sessions });
    await userEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );
    await userEvent.click(screen.getByRole('link', { name: 'Online' }));
    act(() => answer());

    expect(sessionList().getByText('1 session')).toBeInTheDocument();
    expect(savedCampus()).toBe('');
  });

  it('falls back to the campuses the class meets at', async () => {
    await renderPage({ sessions, campuses: [], savedCampus: 'Okeechobee' });

    const options = within(screen.getByLabelText('Choose a campus'));
    expect(
      options.getAllByRole('option').map(({ textContent }) => textContent),
    ).toEqual(['Choose a campus', 'Jupiter', 'Stuart']);
  });

  it('says nothing about an on demand class without a link', async () => {
    await renderPage({
      classFacts: {
        availability: 'on-demand',
        formats: [],
        languages: [],
        campusCount: 0,
      },
    });

    expect(screen.queryByText('No current sessions available')).toBeNull();
  });

  it('offers "I am interested in" only when Rock has it on', async () => {
    const elsewhere = { sessions, savedCampus: 'Okeechobee' };
    await renderPage(elsewhere);
    expect(screen.queryByText(/^I am interested/)).toBeNull();

    cleanup();
    await renderPage({ ...elsewhere, isInterestEnabled: true });
    expect(
      screen.getByRole('button', { name: 'I am interested in Okeechobee' }),
    ).toBeInTheDocument();
  });

  it('shows the dates when the next one is not known', async () => {
    await renderPage({
      sessions: [session('1', { next: null })],
      savedCampus: 'Jupiter',
    });

    expect(
      box('Jan 5 – Dec 28').getByText('Tuesday at 6:30 PM ET · English'),
    ).toBeInTheDocument();
  });

  it('keeps the picker when the visitor denies their location', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (_: unknown, onError: (e: unknown) => void) =>
          onError({ code: 1, PERMISSION_DENIED: 1 }),
      },
    });
    await renderPage({ sessions });
    await userEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/access was denied/);
    expect(screen.getByLabelText('Choose a campus')).toBeEnabled();
  });

  it('shows every session from "See all"', async () => {
    await renderPage({ sessions, savedCampus: 'Jupiter' });
    expect(sessionList().getByText('3 sessions')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('link', { name: 'See all 5 sessions' }),
    );
    expect(sessionList().getByText('5 sessions')).toBeInTheDocument();
    expect(document.getElementById('sessions')).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('jumps to the online sessions', async () => {
    await renderPage({ sessions, isWorkshop: true });
    expect(screen.getByRole('link', { name: 'See all 5 dates' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Online' }));
    expect(sessionList().getByText('1 session')).toBeInTheDocument();
  });

  it('opens the on demand link for a class that is only on demand', async () => {
    await renderPage({
      classFacts: null,
      onDemandUrl: 'https://example.com/on-demand',
      onDemandSummary: 'At your own pace.',
    });

    const onDemand = box('Start anytime');
    expect(onDemand.getByText('At your own pace.')).toBeInTheDocument();
    expect(onDemand.getByRole('link', { name: 'Register' })).toHaveAttribute(
      'href',
      'https://example.com/on-demand',
    );
    expect(screen.queryByRole('link', { name: 'Start Class' })).toBeNull();
  });

  it('offers interest, or other classes, when nothing is scheduled', async () => {
    await renderPage({ classFacts: null, isInterestEnabled: true });
    expect(
      box('Want to take this class?').getByRole('button', {
        name: 'I am interested',
      }),
    ).toBeInTheDocument();

    cleanup();
    await renderPage({ classFacts: null });
    expect(
      box('Looking for something else?').getByRole('link', {
        name: 'See other classes',
      }),
    ).toHaveAttribute('href', '/class-finder');
  });
});

describe('phone sign-up bar', () => {
  const bar = () => screen.queryByTestId('sign-up-bar');

  it('shows the same session only once the box has scrolled up', async () => {
    await renderPage({ sessions, savedCampus: 'Jupiter' });
    expect(bar()).toHaveTextContent('Tue, Jan 5 · 6:30 PM');
    moveBox({ isIntersecting: true, boundingClientRect: { top: 900 } });
    expect(bar()).toHaveAttribute('inert');
    moveBox({ isIntersecting: false, boundingClientRect: { top: -300 } });
    expect(bar()).not.toHaveAttribute('inert');
  });

  it('is not there without a session at the campus', async () => {
    await renderPage({ sessions, savedCampus: 'Okeechobee' });
    expect(bar()).toBeNull();
  });
});

describe('sign-up form', () => {
  const FROM = '/class-finder?topic=Finances';
  const typed = {
    'First name': 'Jordan',
    'Last name': 'Rivera',
    Email: 'jordan@example.com',
    'Mobile phone': '(561) 555-0123',
  };
  /** What each submission sent, in order. */
  let sent: Record<string, unknown>[];
  let answer: () => unknown;

  beforeEach(() => {
    sent = [];
    answer = () => ({ success: true });
    window.dataLayer = [];
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.dataLayer = [];
  });

  const openForm = async (overrides: Partial<ClassSession> = {}) => {
    await renderPage(
      { sessions: [session('1', { groupId: 42, ...overrides })] },
      { fromClassFinder: FROM },
      '',
      async ({ request }) => {
        sent.push(Object.fromEntries(await request.formData()));
        return answer();
      },
    );
    await userEvent.click(screen.getByRole('button', { name: /^Sign up/ }));
    return within(screen.getByRole('dialog'));
  };
  const fillIn = async (form: ReturnType<typeof within>) => {
    for (const [label, value] of Object.entries(typed)) {
      await userEvent.type(form.getByLabelText(label), value);
    }
  };

  it('shows what to fix and sends nothing', async () => {
    const form = await openForm();
    const submit = form.getByRole('button', { name: 'Sign up' });

    await userEvent.click(submit);
    expect(form.getByLabelText('First name')).toHaveFocus();
    const messageOf = (label: string) => {
      const input = form.getByLabelText(label);
      return document.getElementById(
        input.getAttribute('aria-describedby') ?? '',
      )?.textContent;
    };
    expect(Object.keys(typed).map(messageOf)).toEqual([
      'Add your first name.',
      'Add your last name.',
      'Add an email like name@email.com.',
      'Enter a 10-digit number.',
    ]);

    await fillIn(form);
    expect(Object.keys(typed).map(messageOf)).toEqual(Array(4).fill(undefined));

    await userEvent.clear(form.getByLabelText('Mobile phone'));
    await userEvent.type(form.getByLabelText('Mobile phone'), '123');
    await userEvent.click(submit);
    expect(messageOf('Mobile phone')).toBe('Enter a 10-digit number.');
    expect(sent).toEqual([]);
  });

  it('signs up once for the chosen session, then confirms it', async () => {
    let finish = () => {};
    answer = () =>
      new Promise((resolve) => {
        finish = () => resolve({ success: true });
      });
    const form = await openForm();
    expect(
      form.getByRole('heading', { name: 'Sign up for My God, My Money' }),
    ).toBeInTheDocument();
    expect(form.getByText('Tue, Jan 5 · 6:30 PM')).toBeInTheDocument();
    await fillIn(form);
    await userEvent.dblClick(form.getByRole('button', { name: 'Sign up' }));
    // Closing mid-send would lose the confirmation.
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    finish();

    expect(
      await screen.findByRole('heading', { name: 'You’re signed up!' }),
    ).toHaveFocus();
    expect(sent).toEqual([
      expect.objectContaining({
        groupId: '42',
        campus: 'Jupiter',
        firstName: 'Jordan',
        lastName: 'Rivera',
        email: 'jordan@example.com',
        phoneNumber: '(561) 555-0123',
        // Without it the server takes the visitor for a bot.
        formStartedAt: '1767000000000',
      }),
    ]);
    expect(screen.getByText(/^See you Tue, Jan 5 for/)).toBeInTheDocument();
    expect(screen.getByText('6:30 PM · Jupiter')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to Classes and Workshops' }),
    ).toHaveAttribute('href', FROM);
    // The exact events, so nothing the person typed can slip in.
    const event = {
      form_id: 'group_signup',
      form_name: 'Group/Class Signup',
    };
    expect(window.dataLayer).toEqual([
      { event: 'form_start', ...event },
      { event: 'form_complete', ...event },
    ]);
  });

  it('keeps what was typed when the sign-up fails, and can try again', async () => {
    answer = () => ({ error: 'Rock is down' });
    const form = await openForm();
    await fillIn(form);
    await userEvent.click(form.getByRole('button', { name: 'Sign up' }));

    expect(await form.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
    for (const [label, value] of Object.entries(typed)) {
      expect(form.getByLabelText(label)).toHaveValue(value);
    }

    answer = () => ({ success: true });
    await userEvent.click(form.getByRole('button', { name: 'Sign up' }));
    expect(
      await screen.findByRole('heading', { name: 'You’re signed up!' }),
    ).toBeInTheDocument();
    expect(sent).toHaveLength(2);
  });

  it('survives a connection that drops while signing up', async () => {
    answer = () => {
      isOffline = true;
      return { error: 'Request failed' };
    };
    const form = await openForm();
    await fillIn(form);
    await userEvent.click(form.getByRole('button', { name: 'Sign up' }));

    expect(await form.findByRole('alert')).toBeInTheDocument();
    expect(form.getByLabelText('Email')).toHaveValue(typed.Email);

    answer = () => ({ success: true });
    await userEvent.click(form.getByRole('button', { name: 'Sign up' }));
    expect(
      await screen.findByRole('heading', { name: 'You’re signed up!' }),
    ).toBeInTheDocument();
  });

  it("names no day when we can't tell when the class meets next", async () => {
    const form = await openForm({ next: null, range: 'Jan 7 – Jun 17' });
    expect(form.getByText('Jan 7 – Jun 17')).toBeInTheDocument();
    await fillIn(form);
    await userEvent.click(form.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText(/^See you at/)).toHaveTextContent(
      'See you at My God, My Money.',
    );
    expect(screen.getByText('Jupiter')).toBeInTheDocument();
  });
});
