import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/gtm', () => ({ pushFormEvent: vi.fn() }));

import TalkToOurTeamRoute from '../route';

const STUART_GUID = '22222222-2222-4222-8222-222222222222';

function renderPage(searchChips: string[]) {
  const posted: Record<string, unknown>[] = [];
  const Stub = createRoutesStub([
    {
      path: '/group-finder-notify',
      loader: () => ({
        campuses: [
          {
            id: 1,
            guid: '11111111-1111-4111-8111-111111111111',
            name: 'Port St. Lucie',
          },
          { id: 2, guid: STUART_GUID, name: 'Stuart' },
        ],
      }),
    },
    {
      path: '/groups/talk-to-our-team',
      Component: TalkToOurTeamRoute,
      HydrateFallback: () => null,
      loader: () => ({
        formStartedAt: 123,
        searchChips,
        backHref: '/class-finder?q=bible',
        backLabel: 'Back to classes',
      }),
      action: async ({ request }) => {
        posted.push(Object.fromEntries(await request.formData()));
        return { success: true };
      },
    },
  ]);
  render(<Stub initialEntries={['/groups/talk-to-our-team']} />);
  return posted;
}

describe('Talk to our team page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  it('checks the form on Send, sends the kept chips, and shows the sent page', async () => {
    const user = userEvent.setup();
    const posted = renderPage([
      'Within 10 mi of Palm Beach Gardens',
      'Bible Study',
      'Sports',
    ]);

    await user.type(
      await screen.findByLabelText('Email or phone'),
      'jordan@email',
    );
    await user.click(
      screen.getByRole('button', { name: /Send to our groups team/ }),
    );
    expect(screen.getByText('Fix 4 things before sending')).toBeInTheDocument();
    expect(screen.getByLabelText('First name')).toHaveFocus();
    expect(
      screen.getByText('Add the rest of your email, like name@email.com.'),
    ).toBeInTheDocument();
    expect(posted).toHaveLength(0);

    await user.type(screen.getByLabelText('First name'), 'Jordan');
    await user.type(screen.getByLabelText('Last name'), 'Lee');
    await user.type(screen.getByLabelText('Email or phone'), '.com');
    await user.selectOptions(
      screen.getByLabelText('Your campus'),
      await screen.findByRole('option', { name: 'Stuart Campus' }),
    );
    await user.type(
      screen.getByLabelText(/What are you hoping for\?/),
      'Something on Tuesdays',
    );
    // A Send before hydration must POST, never put the fields in the URL.
    expect(
      screen
        .getByRole('button', { name: /Send to our groups team/ })
        .closest('form'),
    ).toHaveAttribute('method', 'post');
    await user.click(
      screen.getByRole('button', { name: 'Remove Bible Study' }),
    );
    expect(screen.getByRole('button', { name: 'Remove Sports' })).toHaveFocus();
    expect(screen.queryByText(/before sending/)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Send to our groups team/ }),
    );

    const heading = await screen.findByRole('heading', {
      name: 'Thanks, we got it.',
    });
    expect(heading).toHaveFocus();
    expect(screen.getByText(/reach out to jordan@email\.com/)).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Back to classes/ }),
    ).toHaveAttribute('href', '/class-finder?q=bible');
    expect(screen.queryByText(/group guide/i)).not.toBeInTheDocument();
    expect(posted).toEqual([
      expect.objectContaining({
        firstName: 'Jordan',
        lastName: 'Lee',
        contact: 'jordan@email.com',
        campus: STUART_GUID,
        hopingFor: 'Something on Tuesdays',
        searchContext: 'Within 10 mi of Palm Beach Gardens · Sports',
        formStartedAt: '123',
        website: '',
      }),
    ]);
  });

  it('sends no searchContext once every chip is removed', async () => {
    const user = userEvent.setup();
    const posted = renderPage(['Sports']);

    await user.type(await screen.findByLabelText('First name'), 'Jordan');
    await user.type(screen.getByLabelText('Last name'), 'Lee');
    await user.type(screen.getByLabelText('Email or phone'), '5615550142');
    await user.selectOptions(
      screen.getByLabelText('Your campus'),
      await screen.findByRole('option', { name: 'Stuart Campus' }),
    );
    await user.type(screen.getByLabelText(/What are you hoping for\?/), 'Hi');
    await user.click(screen.getByRole('button', { name: 'Remove Sports' }));
    expect(screen.getByLabelText(/What are you hoping for\?/)).toHaveFocus();
    expect(
      screen.queryByText('We’ll include what you searched for'),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Send to our groups team/ }),
    );

    expect(
      await screen.findByText(/reach out to \(561\) 555-0142/),
    ).toBeVisible();
    expect(posted[0]).not.toHaveProperty('searchContext');
  });
});
