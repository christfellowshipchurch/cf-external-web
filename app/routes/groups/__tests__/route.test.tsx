import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loaderData = vi.hoisted(() => ({ showGroupsLaunchNotify: false }));

vi.mock('react-router', async () => {
  const actual =
    await vi.importActual<typeof import('react-router')>('react-router');
  return {
    ...actual,
    useLoaderData: () => loaderData,
    // The Remind me sheet and its campus list load through fetchers.
    useFetcher: () => ({ state: 'idle', load: vi.fn(), submit: vi.fn() }),
  };
});
vi.mock('../loader', () => ({ loader: vi.fn() }));
vi.mock('../meta', () => ({ meta: vi.fn() }));
// The real Remind me sheet; its fetchers are stubbed above.
vi.mock('~/lib/gtm', () => ({ pushFormEvent: vi.fn() }));

import AboutGroupsRoute from '../route';

function renderPage() {
  render(
    <MemoryRouter>
      <AboutGroupsRoute />
    </MemoryRouter>,
  );
}

describe('About groups page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('offers both options from the hero menu and hands focus back on close', async () => {
    loaderData.showGroupsLaunchNotify = true;
    const user = userEvent.setup();
    renderPage();

    const toggle = screen.getByRole('button', {
      name: 'Not sure where to start?',
    });
    const menu = document.getElementById(
      toggle.getAttribute('aria-controls')!,
    )!;
    expect(menu).not.toBeVisible();

    await user.click(toggle);
    expect(menu).toBeVisible();
    expect(
      [...menu.querySelectorAll('a, button')].map(
        (option) => option.textContent,
      ),
    ).toEqual([
      'Talk to our teamA real person will help you find a fit.',
      'Remind me when groups openSpring groups open in January.',
    ]);
    // Talk to our team is its own page now (CFDP-4633).
    expect(
      within(menu).getByRole('link', { name: /Talk to our team/ }),
    ).toHaveAttribute('href', '/groups/talk-to-our-team');
    expect(screen.queryByText(/group guide/i)).not.toBeInTheDocument();

    const remindMe = within(menu).getByRole('button', { name: /Remind me/ });
    await user.click(remindMe);
    expect(
      within(screen.getByRole('dialog')).getByRole('heading', {
        name: 'Get a heads-up',
      }),
    ).toBeInTheDocument();
    expect(menu).toBeVisible();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menu).toBeVisible();
    expect(remindMe).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(menu).not.toBeVisible();
    expect(toggle).toHaveFocus();
  });

  it('drops every Remind me option when no launch is announced', () => {
    loaderData.showGroupsLaunchNotify = false;
    renderPage();

    expect(
      screen.queryByRole('button', { name: /Remind me/, hidden: true }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Spring groups open in January'),
    ).not.toBeInTheDocument();
    for (const link of screen.getAllByRole('link', {
      name: /Talk to our team/,
      hidden: true,
    })) {
      expect(link).toHaveAttribute('href', '/groups/talk-to-our-team');
    }
  });

  it('links to the finders and the register page', () => {
    renderPage();

    expect(screen.getByRole('link', { name: /Browse groups/ })).toHaveAttribute(
      'href',
      '/group-finder',
    );
    expect(
      screen.getByRole('link', { name: /Browse classes/ }),
    ).toHaveAttribute('href', '/class-finder');
    expect(
      screen.getByRole('link', { name: /Register a group/ }),
    ).toHaveAttribute(
      'href',
      '/volunteer/church/cdae1da5-cd92-4d77-bb19-55cdb6ebad27',
    );
  });
});
