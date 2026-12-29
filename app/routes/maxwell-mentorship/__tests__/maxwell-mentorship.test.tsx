import { beforeEach, describe, expect, it } from 'vitest';

import {
  shouldHideFooter,
  shouldHideNavbar,
} from '~/components/navbar/navbar-routes';
import {
  CONSENT_POLICY_VERSION,
  CookieConsentProvider,
} from '~/providers/cookie-consent-provider';
import { renderWithRouter, screen, userEvent } from '~/test-utils/render';

import { REGISTRATION_URL } from '../maxwell-mentorship.data';
import { meta } from '../meta';
import MaxwellMentorshipPage from '../route';

const renderPage = () =>
  renderWithRouter(
    <CookieConsentProvider>
      <MaxwellMentorshipPage />
    </CookieConsentProvider>,
  );

describe('maxwell-mentorship', () => {
  beforeEach(() => localStorage.clear());

  it('stays out of search engines', () => {
    const robots = (meta({} as never) ?? []).find(
      (entry) => 'name' in entry && entry.name === 'robots',
    );

    expect(robots).toMatchObject({ content: 'noindex, nofollow' });
  });

  it.each([
    '/maxwell-mentorship',
    '/maxwell-mentorship/',
    '/Maxwell-Mentorship',
  ])('replaces the site navbar and footer on %s', (pathname) => {
    expect(shouldHideNavbar(pathname)).toBe(true);
    expect(shouldHideFooter(pathname)).toBe(true);
  });

  it.each(['/', '/maxwell-mentorship-2028'])(
    'keeps the site navbar and footer on %s',
    (pathname) => {
      expect(shouldHideNavbar(pathname)).toBe(false);
      expect(shouldHideFooter(pathname)).toBe(false);
    },
  );

  it('says Roundtable proceeds support next-generation leadership, including CFSEU', () => {
    const { container } = renderPage();
    const impact = screen
      .getByRole('heading', { name: 'Your participation makes an impact' })
      .closest('section');

    expect(impact).toHaveTextContent('100%');
    expect(impact).toHaveTextContent(
      'of the proceeds from The Maxwell Mentorship Roundtable go toward raising up the next generation of leaders to impact our world for Jesus. These funds will support a range of education and next-generation leadership initiatives, including Christ Fellowship Southeastern University.',
    );
    expect(container).not.toHaveTextContent(
      'of the funds for the mentoring will go toward supporting Christ Fellowship Southeastern University',
    );
  });

  it('sends the header and hero buttons to the fee section, whose button opens registration', () => {
    const { container } = renderPage();
    const hrefs = screen
      .getAllByRole('link', { name: 'Register Now' })
      .map((link) => link.getAttribute('href'));

    expect(hrefs).toEqual(['#register', '#register', REGISTRATION_URL]);
    expect(container.querySelector('#register')).toHaveTextContent(
      'Registration fee: $10,000',
    );
  });

  it('lets a visitor reopen the cookie banner after choosing', async () => {
    localStorage.setItem('cookieConsent', 'false');
    localStorage.setItem('cookieConsentVersion', CONSENT_POLICY_VERSION);
    renderPage();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Cookie Settings' }),
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' }),
    ).toHaveAttribute('href', '/privacy-policy');
  });
});
