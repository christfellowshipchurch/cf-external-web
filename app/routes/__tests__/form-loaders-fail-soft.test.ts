import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/.server/rock-campuses', () => ({
  fetchCampuses: vi.fn(),
}));
vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValues: vi.fn(),
}));

import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { loader as baptismSignUpLoader } from '../baptism-sign-up/loader';
import { loader as classInterestLoader } from '../class-interest/loader';
import { loader as connectCardLoader } from '../connect-card/loader';
import { loader as contactUsLoader } from '../contact-us/loader';
import { loader as dreamTeamKickoffLoader } from '../dream-team-kickoff/loader';
import { loader as groupFinderNotifyLoader } from '../group-finder-notify/loader';
import { loader as newsletterSubscriptionLoader } from '../newsletter-subscription/loader';
import { loader as prayerRequestLoader } from '../prayer-request/loader';
import { loader as shareMySkillsLoader } from '../share-my-skills/loader';

const mockFetchCampuses = vi.mocked(fetchCampuses);
const mockFetchDefinedValues = vi.mocked(fetchDefinedValues);

// Form modals load these with fetcher.load; a thrown error from one in the
// footer replaces the whole page, so a Rock failure must leave the form empty.
const campusFormLoaders = {
  'baptism-sign-up': baptismSignUpLoader,
  'class-interest': classInterestLoader,
  'connect-card': connectCardLoader,
  'contact-us': contactUsLoader,
  'dream-team-kickoff': dreamTeamKickoffLoader,
  'group-finder-notify': groupFinderNotifyLoader,
  'newsletter-subscription': newsletterSubscriptionLoader,
  'prayer-request': prayerRequestLoader,
  'share-my-skills': shareMySkillsLoader,
};

const callLoader = (loader: (typeof campusFormLoaders)['contact-us']) =>
  loader({
    request: new Request('http://localhost/form'),
    params: {},
    context: {},
  } as Parameters<typeof loader>[0]) as Promise<Record<string, unknown>>;

describe('form loaders when Rock fails', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchCampuses.mockRejectedValue(
      new Error('Rock v2 POST v2/models/campuses/search failed: 500'),
    );
    mockFetchDefinedValues.mockRejectedValue(
      new Error('Rock v2 POST v2/models/definedvalues/search failed: 500'),
    );
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it.each(Object.entries(campusFormLoaders))(
    '%s returns no campuses instead of throwing',
    async (_name, loader) => {
      const data = await callLoader(loader);

      expect(data.campuses).toEqual([]);
      expect(errorSpy).toHaveBeenCalled();
    },
  );

  it('connect-card also returns no all-that-applies options', async () => {
    const data = await callLoader(connectCardLoader);

    expect(data.allThatApplies).toEqual([]);
  });

  it('contact-us still returns its bot-check start time', async () => {
    const data = await callLoader(contactUsLoader);

    expect(typeof data.formStartedAt).toBe('number');
  });

  it('returns the campuses when Rock answers', async () => {
    const campuses = [{ guid: 'g', name: 'Palm Beach Gardens' }];
    mockFetchCampuses.mockResolvedValue(campuses);

    const data = await callLoader(prayerRequestLoader);

    expect(data.campuses).toEqual(campuses);
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
