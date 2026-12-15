import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MemoryRouter } from 'react-router';

import { render, screen, userEvent, within } from '~/test-utils/render';

import { GroupRemindMeSheet } from '../group-remind-me-sheet.component';

const fetcher = vi.hoisted(() => ({
  state: 'idle',
  // Also stands in for the start-time load, so Remind me is enabled.
  data: { formStartedAt: 1 } as unknown,
  load: vi.fn(),
  submit: vi.fn(),
}));

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useFetcher: () => fetcher,
}));
vi.mock('~/lib/gtm', () => ({ pushFormEvent: vi.fn() }));

const CAMPUS = { guid: 'gardens-guid', name: 'Palm Beach Gardens' };

// A new element each time, so a rerender reads the fetcher again.
const sheet = () => (
  <MemoryRouter>
    <GroupRemindMeSheet presetCampus={CAMPUS}>
      <button type='button'>Remind me</button>
    </GroupRemindMeSheet>
  </MemoryRouter>
);

const renderSheet = () => render(sheet());

async function openAndFillNames() {
  const user = userEvent.setup();
  const view = renderSheet();
  await user.click(screen.getByRole('button', { name: 'Remind me' }));
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText('First name'), 'Jane');
  await user.type(within(dialog).getByLabelText('Last name'), 'Doe');
  return { user, dialog, view };
}

describe('GroupRemindMeSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetcher.data = { formStartedAt: 1 };
  });

  it('rejects a short phone number before sending', async () => {
    const { user, dialog } = await openAndFillNames();

    await user.type(within(dialog).getByLabelText('Mobile number'), '561555');
    await user.click(within(dialog).getByRole('button', { name: 'Remind me' }));

    expect(
      within(dialog).getByText(
        'That number looks too short. Check it and try again.',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Mobile number')).toHaveFocus();
    expect(fetcher.submit).not.toHaveBeenCalled();
  });

  it('needs the SMS agreement for Text me, and sends it once ticked', async () => {
    const { user, dialog } = await openAndFillNames();

    await user.type(
      within(dialog).getByLabelText('Mobile number'),
      '5615550142',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Remind me' }));
    expect(
      within(dialog).getByText(
        'Please agree to get text messages, or choose Email me.',
      ),
    ).toBeInTheDocument();
    expect(fetcher.submit).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('checkbox', { name: /receive text messages/ }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Remind me' }));

    const [sent] = fetcher.submit.mock.calls[0] as [FormData];
    expect(sent.get('smsConsent')).toBe('yes');
    expect(sent.get('phoneNumber')).toBe('5615550142');
  });

  it('sends only the email after switching to Email me, then confirms', async () => {
    const { user, dialog, view } = await openAndFillNames();

    await user.type(within(dialog).getByLabelText('Mobile number'), '56155');
    await user.click(within(dialog).getByRole('radio', { name: 'Email me' }));
    expect(within(dialog).queryByLabelText('Mobile number')).toBeNull();
    await user.type(within(dialog).getByLabelText('Email'), 'jane@example.com');
    await user.click(within(dialog).getByRole('button', { name: 'Remind me' }));

    expect(fetcher.submit).toHaveBeenCalledOnce();
    const [sent] = fetcher.submit.mock.calls[0] as [FormData];
    expect(sent.get('contactPreference')).toBe('Email');
    expect(sent.get('email')).toBe('jane@example.com');
    expect(sent.has('phoneNumber')).toBe(false);
    expect(sent.has('smsConsent')).toBe(false);
    // The preset campus is picked, as a Guid.
    expect(sent.get('campus')).toBe('gardens-guid');

    fetcher.data = { success: true };
    view.rerender(sheet());

    expect(
      screen.getByRole('heading', { name: 'You’re on the list.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'We’ll email jane@example.com when spring groups open in January.',
      ),
    ).toBeInTheDocument();

    // Reopening starts a fresh form, with no error left over from the last send.
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Remind me' }));
    expect(
      within(screen.getByRole('dialog')).getByLabelText('First name'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
