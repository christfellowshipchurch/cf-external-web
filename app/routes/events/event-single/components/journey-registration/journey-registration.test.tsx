import { fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  JOURNEY_SESSION_NUMBERS,
  journeySessionLabel,
  type JourneySessionNumber,
  type JourneySessionOption,
  type JourneySessionSelection,
} from '~/lib/journey-sessions';
import { PlanYourJourneyStep } from './plan-your-journey-step.component';
import { JourneyConfirmation } from './journey-confirmation.component';
import { JourneyRegistration } from './journey-registration.component';
import { YourInformationStep } from './your-information-step.component';
import { translateSignUpError } from './journey-copy';
import { ANCHOR_SCROLL_OFFSET } from '~/components/navbar/scroll-offset.constants';
import {
  NavbarVisibilityProvider,
  useNavbarVisibility,
} from '~/providers/navbar-visibility-context';

// JourneyRegistration reads the site banner state from the navbar provider.
const SiteBannerOn = () => {
  const { setIsSiteBannerVisible } = useNavbarVisibility();
  useEffect(() => setIsSiteBannerVisible(true), [setIsSiteBannerVisible]);
  return null;
};
const JourneyRegistrationWithNav = ({
  banner = false,
}: {
  banner?: boolean;
}) => (
  <NavbarVisibilityProvider>
    {banner && <SiteBannerOn />}
    <JourneyRegistration />
  </NavbarVisibilityProvider>
);

const campuses = [
  {
    id: 2,
    name: 'Palm Beach Gardens',
    street1: '5343 Northlake Blvd',
    city: 'Palm Beach Gardens',
    mapLink: 'https://maps.example/pbg',
    url: 'palm-beach-gardens',
  },
  {
    id: 14,
    name: 'Jupiter',
    street1: '1200 W Indiantown Rd',
    city: 'Jupiter',
    mapLink: 'https://maps.example/jupiter',
    url: 'jupiter',
  },
];

const opt = (
  sessionNumber: JourneySessionNumber,
  startsAt: string,
  extra: Partial<JourneySessionOption> = {},
): JourneySessionOption => ({
  sessionNumber,
  startsAt,
  groupGuid: `g-${sessionNumber}-${startsAt}`,
  campusId: 2,
  isFull: false,
  isPast: false,
  offersChildcare: false,
  ...extra,
});

const options = [
  opt(1, '2026-09-27T09:00', { isPast: true }),
  opt(1, '2026-10-04T09:00'),
  opt(1, '2026-10-04T11:00'),
  opt(2, '2026-10-11T09:00', { isFull: true }),
  opt(2, '2026-10-11T11:00'),
  opt(3, '2026-10-18T09:00'),
  opt(3, '2026-10-25T09:00', { campusId: 14 }),
  // December-style group: Sessions 2 and 3 back to back on one day.
  opt(2, '2026-12-13T09:45', { groupGuid: 'dec' }),
  opt(3, '2026-12-13T10:45', { groupGuid: 'dec' }),
  // Another group's Session 3 on that day: a coincidence, not back to back.
  opt(3, '2026-12-13T18:00', { groupGuid: 'other' }),
];

const Harness = ({
  registered = {},
  isSpanish = false,
}: {
  registered?: JourneySessionSelection;
  isSpanish?: boolean;
}) => {
  const [selection, setSelection] = useState<JourneySessionSelection>({});
  return (
    <PlanYourJourneyStep
      campuses={campuses}
      options={options}
      preferredCampusId={2}
      selection={selection}
      registered={registered}
      isSpanish={isSpanish}
      onChangePreferredCampus={vi.fn()}
      onSelect={(n, option) =>
        setSelection((prev) => ({ ...prev, [n]: option }))
      }
      onSelectEarliest={vi.fn()}
      onBack={vi.fn()}
      onContinue={vi.fn()}
    />
  );
};

const column = (n: number) =>
  screen
    .getByRole('heading', { name: new RegExp(`^Session ${n}`) })
    .closest('div')!.parentElement!;

const pickFirstOpen = (n: number) => {
  const radio = within(column(n))
    .getAllByRole('radio')
    .find((el) => !(el as HTMLInputElement).disabled)!;
  fireEvent.click(radio);
};

const continueButton = () =>
  screen.getByRole('button', { name: 'Continue to Your Information' });

describe('PlanYourJourneyStep', () => {
  it('labels Session 3 as the Dream Team Kickoff', () => {
    render(<Harness />);
    expect(
      screen.getByRole('heading', { name: 'Session 3/Dream Team Kickoff' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Session 1' }),
    ).toBeInTheDocument();
  });

  it('blocks Continue until at least one session is chosen', () => {
    render(<Harness />);
    expect(continueButton()).toBeDisabled();
    expect(screen.getByText('No sessions selected')).toBeInTheDocument();
  });

  // The ticket: any one of the three, in any combination, is enough to move on.
  it.each([[[1]], [[2]], [[3]], [[1, 2]], [[1, 3]], [[2, 3]], [[1, 2, 3]]])(
    'allows Continue with sessions %j',
    (sessions) => {
      render(<Harness />);
      sessions.forEach(pickFirstOpen);
      expect(continueButton()).toBeEnabled();
      expect(
        screen.getByText(`${sessions.length} of 3 sessions selected`),
      ).toBeInTheDocument();
    },
  );

  it('shows full times as unselectable', () => {
    render(<Harness />);
    const fullRadio = within(column(2)).getAllByRole('radio')[0];
    expect(fullRadio).toBeDisabled();
    expect(within(column(2)).getByText('Full')).toBeInTheDocument();
  });

  it('labels dates and times from the ET wall clock', () => {
    render(<Harness />);
    expect(
      within(column(1)).getByText('Sunday, October 4'),
    ).toBeInTheDocument();
    expect(within(column(1)).getByText('11:00 AM')).toBeInTheDocument();
  });

  // Campus is chosen once at the top; cards only show that campus's times and
  // offer no way to switch, so the user goes back to campus selection instead.
  it('shows only the selected campus with no per-session campus switch', () => {
    render(<Harness />);
    expect(screen.getByText('Selected campus:')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(column(3)).queryByText('Sunday, October 25')).toBeNull();
  });

  // Past dates stay listed so a group's sessions line up by month, but can't be booked.
  it('lists past dates as unselectable', () => {
    render(<Harness />);
    expect(
      within(column(1)).getByText('Sunday, September 27'),
    ).toBeInTheDocument();
    expect(within(column(1)).getByText('Passed')).toBeInTheDocument();
    expect(within(column(1)).getAllByRole('radio')[0]).toBeDisabled();
  });

  // Tells people a December class runs two sessions in one visit, without
  // flagging times from different groups that happen to share a date.
  it('badges sessions that share a day within the same group only', () => {
    render(<Harness />);
    const session2Dec = within(column(2))
      .getByText('9:45 AM')
      .closest('label')!;
    const session3Dec = within(column(3))
      .getByText('10:45 AM')
      .closest('label')!;
    const otherGroup = within(column(3)).getByText('6:00 PM').closest('label')!;

    expect(
      within(session2Dec).getByText('Same day as Session 3/Dream Team Kickoff'),
    ).toBeInTheDocument();
    expect(
      within(session3Dec).getByText('Same day as Session 2'),
    ).toBeInTheDocument();
    expect(within(otherGroup).queryByText(/Same day/)).toBeNull();
  });

  // A one-day Journey reads as one "Same Day" class, not a badge per other session.
  it('shows a single Same Day badge when all three sessions share a day', () => {
    const oneDay = [
      opt(1, '2026-11-14T09:00', { groupGuid: 'one-day' }),
      opt(2, '2026-11-14T10:00', { groupGuid: 'one-day' }),
      opt(3, '2026-11-14T11:00', { groupGuid: 'one-day' }),
    ];
    render(
      <PlanYourJourneyStep
        campuses={campuses}
        options={oneDay}
        preferredCampusId={2}
        selection={{}}
        registered={{}}
        isSpanish={false}
        onChangePreferredCampus={vi.fn()}
        onSelect={vi.fn()}
        onSelectEarliest={vi.fn()}
        onBack={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    JOURNEY_SESSION_NUMBERS.forEach((n) => {
      expect(within(column(n)).getAllByText(/Same day/i)).toHaveLength(1);
      expect(within(column(n)).getByText('Same Day')).toBeInTheDocument();
    });
  });

  it('can clear a selection back to not scheduled', () => {
    render(<Harness />);
    pickFirstOpen(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(continueButton()).toBeDisabled();
  });

  it('locks sessions already registered in this visit', () => {
    render(<Harness registered={{ 1: options[1] }} />);
    expect(within(column(1)).queryAllByRole('radio')).toHaveLength(0);
    expect(
      within(column(1)).getByText(/You.re registered for this session/),
    ).toBeInTheDocument();
  });
});

describe('JourneyRegistration loading', () => {
  it('shows the campus card skeleton instead of a loading sentence', () => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <JourneyRegistrationWithNav /> },
        {
          path: '/api/journey-sessions',
          loader: () => new Promise(() => {}),
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    expect(screen.getByTestId('journey-campus-skeleton')).toBeInTheDocument();
    expect(
      screen.queryByText('Loading Journey sessions...'),
    ).not.toBeInTheDocument();
  });
});

describe('JourneyRegistration changing campus', () => {
  const renderFlow = async () => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <JourneyRegistrationWithNav /> },
        {
          path: '/api/journey-sessions',
          loader: () => ({ campuses, options }),
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
    fireEvent.click(
      await screen.findByRole('button', { name: /Palm Beach Gardens/ }),
    );
    pickFirstOpen(1);
    expect(screen.queryByText('No sessions selected')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
  };

  // One campus per registration, so picks from the old campus can't carry over to a new one.
  it('clears selected sessions when a different campus is chosen', async () => {
    await renderFlow();
    fireEvent.click(screen.getByRole('button', { name: /Jupiter/ }));
    expect(screen.getByText('No sessions selected')).toBeInTheDocument();
  });

  it('keeps selected sessions when the same campus is chosen again', async () => {
    await renderFlow();
    fireEvent.click(screen.getByRole('button', { name: /Palm Beach Gardens/ }));
    expect(screen.queryByText('No sessions selected')).not.toBeInTheDocument();
  });
});

// A campus picked low in the list used to leave the person part-way down step 2.
describe('JourneyRegistration scroll on step change', () => {
  const renderInSection = async (stepTop: number, banner = false) => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <section id='register'>
              <JourneyRegistrationWithNav banner={banner} />
            </section>
          ),
        },
        {
          path: '/api/journey-sessions',
          loader: () => ({ campuses, options }),
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
    const campusButton = await screen.findByRole('button', { name: /Jupiter/ });
    vi.spyOn(
      document.getElementById('journey-registration-step')!,
      'getBoundingClientRect',
    ).mockReturnValue({ top: stepTop } as ReturnType<
      Element['getBoundingClientRect']
    >);
    scrollTo.mockClear();
    fireEvent.click(campusButton);
    return scrollTo;
  };

  afterEach(() => vi.restoreAllMocks());

  it('scrolls back to the top of the step when the person is below it', async () => {
    const scrollTo = await renderInSection(-800);
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    // Lands on the step itself (its Back link), not the section heading,
    // with the navbar offset plus 32px of room above it.
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({
      top: -800 - (ANCHOR_SCROLL_OFFSET + 32),
      behavior: 'smooth',
    });
  });

  it('leaves 64px of room when the site banner is showing', async () => {
    const scrollTo = await renderInSection(-800, true);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({
      top: -800 - (ANCHOR_SCROLL_OFFSET + 64),
      behavior: 'smooth',
    });
  });

  it('leaves the page alone when the step top is already in view', async () => {
    const scrollTo = await renderInSection(400);
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('JourneyRegistration campus links', () => {
  const renderAt = (url: string) => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <JourneyRegistrationWithNav /> },
        {
          path: '/api/journey-sessions',
          loader: () => ({ campuses, options }),
        },
      ],
      { initialEntries: [url] },
    );
    render(<RouterProvider router={router} />);
  };

  // Connections staff send these links so people skip choosing a campus.
  it('skips straight to sessions for the linked campus', async () => {
    renderAt('/?campus=palm-beach-gardens');
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Choose Your Preferred Campus' }),
    ).not.toBeInTheDocument();
  });

  // Staff copy the address bar after picking a campus, so it must be a working link.
  it('puts the chosen campus and #register in the address bar', async () => {
    window.history.replaceState(null, '', '/events/journey?utm_source=email');
    renderAt('/');
    fireEvent.click(
      await screen.findByRole('button', { name: /Palm Beach Gardens/ }),
    );
    expect(window.location.search).toBe(
      '?utm_source=email&campus=palm-beach-gardens',
    );
    expect(window.location.hash).toBe('#register');

    // Back on the campus picker, the link must no longer point at a campus.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(window.location.search).toBe('?utm_source=email');
    expect(window.location.hash).toBe('#register');
  });

  it('switches the page to Spanish for a Spanish campus', async () => {
    const router = createMemoryRouter(
      [
        { path: '/', element: <JourneyRegistrationWithNav /> },
        {
          path: '/api/journey-sessions',
          loader: () => ({
            campuses: [
              {
                ...campuses[0],
                id: 33,
                name: 'Christ Fellowship Español Royal Palm Beach',
                url: 'cf-espanol-royal-palm-beach',
              },
            ],
            options: [opt(1, '2026-10-04T09:00', { campusId: 33 })],
          }),
        },
      ],
      { initialEntries: ['/?campus=cf-espanol-royal-palm-beach'] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByText('Paso 2 de 3')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Inscríbete en Journey' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Planifica tu Journey' }),
    ).toBeInTheDocument();
  });

  it('falls back to the campus picker for an unknown campus', async () => {
    renderAt('/?campus=not-a-campus');
    expect(
      await screen.findByRole('heading', {
        name: 'Choose Your Preferred Campus',
      }),
    ).toBeInTheDocument();
  });
});

// CFE campuses: once a Spanish campus is chosen, the whole sign-up reads in Spanish.
describe('PlanYourJourneyStep in Spanish', () => {
  it('shows the Comms translations and Spanish dates', () => {
    render(<Harness isSpanish />);

    expect(
      screen.getByRole('heading', { name: 'Planifica tu Journey' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Campus seleccionado:')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Seleccionar la clase disponible más próxima',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sesión 1' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Descubre la historia detrás de Christ Fellowship y qué significa conocer a Dios personalmente.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('domingo, 4 de octubre')).toBeInTheDocument();
    expect(screen.queryByText(/Session|Not scheduled|Select/)).toBeNull();

    const radio = within(
      screen.getByRole('heading', { name: 'Sesión 1' }).closest('div')!
        .parentElement!,
    )
      .getAllByRole('radio')
      .find((el) => !(el as HTMLInputElement).disabled)!;
    fireEvent.click(radio);

    expect(
      screen.getByText('1 de 3 sesiones seleccionadas'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Puedes seleccionar las otras sesiones más adelante.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quitar Selección' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Continúa con Tu Información' }),
    ).toBeEnabled();
  });
});

describe('JourneyConfirmation', () => {
  it('lists each registered session date and time under one campus', () => {
    render(
      <JourneyConfirmation
        campuses={campuses}
        registered={{
          1: options[2],
          3: opt(3, '2026-10-25T09:00'),
        }}
        isSpanish={false}
        onScheduleAnother={vi.fn()}
        onRegisterSomeoneElse={vi.fn()}
      />,
    );

    expect(screen.getByText('Sunday, October 4')).toBeInTheDocument();
    expect(screen.getByText('11:00 AM ET')).toBeInTheDocument();
    expect(screen.getByText('Sunday, October 25')).toBeInTheDocument();
    expect(
      screen.getByText(/You.ve scheduled 2 of 3 Journey sessions/),
    ).toBeInTheDocument();
    // A person registers at one campus, so campus and directions show once for the card,
    // and directions use the campus mapLink from Rock, matching the location pages.
    expect(screen.getAllByText('Palm Beach Gardens')).toHaveLength(1);
    expect(
      screen
        .getAllByRole('link', { name: /Get Directions/ })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['https://maps.example/pbg']);
  });

  it('reads in Spanish for a Spanish campus', () => {
    render(
      <JourneyConfirmation
        campuses={campuses}
        registered={{ 1: options[2] }}
        isSpanish
        onScheduleAnother={vi.fn()}
        onRegisterSomeoneElse={vi.fn()}
      />,
    );

    expect(screen.getByText('domingo, 4 de octubre')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Programar Otra Sesión' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Registered|Session|Get Directions/)).toBeNull();
  });

  it('hides "Schedule Another Session" once all three are booked', () => {
    render(
      <JourneyConfirmation
        campuses={campuses}
        registered={{ 1: options[1], 2: options[4], 3: options[5] }}
        isSpanish={false}
        onScheduleAnother={vi.fn()}
        onRegisterSomeoneElse={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Schedule Another Session' }),
    ).not.toBeInTheDocument();
  });
});

describe('YourInformationStep in Spanish', () => {
  const renderStep = (signUpError?: string) => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <YourInformationStep
              campuses={campuses}
              selection={{ 2: options[4] }}
              registered={{ 1: options[1] }}
              isSpanish
              onBack={vi.fn()}
              onSuccess={vi.fn()}
            />
          ),
        },
        {
          path: '/api/journey-sign-up',
          action: () => ({ error: signUpError }),
        },
      ],
      { initialEntries: ['/'] },
    );
    return render(<RouterProvider router={router} />);
  };

  it('shows the step and the sessions sidebar in Spanish', () => {
    renderStep();

    expect(
      screen.getByRole('heading', { name: 'Tu Información' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Completar Inscripción' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Tus Sesiones' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Editar Sesiones' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sesión 1 · Confirmada')).toBeInTheDocument();
    expect(screen.getByText(/dom, 11 oct/)).toBeInTheDocument();
    expect(screen.getByText('Sin programar')).toBeInTheDocument();
    expect(
      screen.getByText(
        '2 de 3 sesiones programadas. Puedes seleccionar las otras sesiones más adelante.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Session|Your |Not scheduled|Complete/),
    ).toBeNull();
  });

  // The action answers in English; a Spanish page must not show that.
  it('shows sign-up errors in Spanish', async () => {
    const { container } = renderStep(
      'Session 2 is full. Please choose another time.',
    );
    fireEvent.submit(container.querySelector('form')!);

    expect(
      await screen.findByText(
        'La Sesión 2 está llena. Por favor, elige otro horario.',
      ),
    ).toBeInTheDocument();
  });
});

describe('translateSignUpError', () => {
  it('keeps English as-is and translates known messages to Spanish', () => {
    expect(
      translateSignUpError(
        'Session 3/Dream Team Kickoff is full. Please choose another time.',
        false,
      ),
    ).toBe('Session 3/Dream Team Kickoff is full. Please choose another time.');
    expect(
      translateSignUpError(
        'Session 3/Dream Team Kickoff is no longer available. Please choose another time.',
        true,
      ),
    ).toBe(
      'La Sesión 3/Dream Team Kickoff ya no está disponible. Por favor, elige otro horario.',
    );
    expect(
      translateSignUpError(
        'Session 2 is full. Please choose another time.',
        true,
      ),
    ).toBe('La Sesión 2 está llena. Por favor, elige otro horario.');
    expect(
      translateSignUpError(
        'Please choose all sessions at the same campus.',
        true,
      ),
    ).toBe('Por favor, elige todas las sesiones en el mismo campus.');
  });

  // Built from the helper the action uses, so a label change can't silently
  // drop Spanish visitors onto the generic error.
  it('translates session errors for every label journeySessionLabel builds', () => {
    for (const n of JOURNEY_SESSION_NUMBERS) {
      expect(
        translateSignUpError(
          `${journeySessionLabel(n)} is full. Please choose another time.`,
          true,
        ),
      ).toBe(
        `La ${journeySessionLabel(n, true)} está llena. Por favor, elige otro horario.`,
      );
    }
    expect(
      translateSignUpError(
        'Session 9 is full. Please choose another time.',
        true,
      ),
    ).toBe('Algo salió mal. Por favor, inténtalo de nuevo.');
  });

  // A message the action adds later must not reach a Spanish page in English.
  it('falls back to a generic Spanish error for unknown messages', () => {
    expect(translateSignUpError('Something new broke.', true)).toBe(
      'Algo salió mal. Por favor, inténtalo de nuevo.',
    );
  });
});

describe('YourInformationStep childcare', () => {
  const renderStep = (selection: JourneySessionSelection) => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <YourInformationStep
              campuses={campuses}
              selection={selection}
              registered={{}}
              isSpanish={false}
              onBack={vi.fn()}
              onSuccess={vi.fn()}
            />
          ),
        },
      ],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
  };

  it('does not ask about childcare when no chosen session offers it', () => {
    renderStep({ 1: options[1] });
    expect(
      screen.queryByText('Will you need childcare?'),
    ).not.toBeInTheDocument();
  });

  // Rock reads childcare need from which counts arrive, so the counts only
  // exist in the form after the person says yes.
  it('asks about childcare and only shows the counts after "Yes"', () => {
    renderStep({ 2: opt(2, '2026-10-11T18:00', { offersChildcare: true }) });

    expect(screen.getByText('Will you need childcare?')).toBeInTheDocument();
    expect(screen.queryByLabelText('2 years')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Yes'));
    expect(screen.getByLabelText('2 years')).toHaveValue('0');

    fireEvent.click(screen.getByLabelText('No'));
    expect(screen.queryByLabelText('2 years')).not.toBeInTheDocument();
  });
});

describe('YourInformationStep going back to edit sessions', () => {
  const renderStep = (
    props: Partial<React.ComponentProps<typeof YourInformationStep>>,
  ) => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <YourInformationStep
              campuses={campuses}
              selection={{
                2: opt(2, '2026-10-11T18:00', { offersChildcare: true }),
              }}
              registered={{}}
              isSpanish={false}
              onBack={vi.fn()}
              onSuccess={vi.fn()}
              {...props}
            />
          ),
        },
      ],
      { initialEntries: ['/'] },
    );
    return render(<RouterProvider router={router} />);
  };

  // The step unmounts while the person edits sessions, so anything not handed
  // back to the parent is lost and they'd have to type it all again.
  it('restores everything entered after "Edit Sessions" and returning', () => {
    const onBack = vi.fn();
    const { unmount } = renderStep({ onBack });

    fireEvent.change(screen.getByLabelText('First Name'), {
      target: { value: 'Ada' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.click(screen.getByLabelText('Yes'));
    fireEvent.change(screen.getByLabelText('2 years'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Sessions' }));
    unmount();

    renderStep({ defaults: onBack.mock.calls[0][0] });

    expect(screen.getByLabelText('First Name')).toHaveValue('Ada');
    expect(screen.getByLabelText('Email Address')).toHaveValue(
      'ada@example.com',
    );
    expect(screen.getByLabelText('Yes')).toBeChecked();
    expect(screen.getByLabelText('2 years')).toHaveValue('2');
  });
});
