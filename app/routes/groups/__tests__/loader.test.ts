import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const isGroupsRemindMeFormOn = vi.hoisted(() => vi.fn());
vi.mock('~/lib/.server/group-finder-settings', () => ({
  isGroupsRemindMeFormOn,
}));

import { loader } from '../loader';

const load = (path = '/groups') =>
  loader({
    request: new Request(`http://localhost${path}`),
    params: {},
    context: {},
  } as unknown as Parameters<typeof loader>[0]);

const KEYS = ['GROUP_FINDER_V2', 'VERCEL_ENV', 'SHOW_UNAPPROVED_CONTENT'];

describe('/groups loader', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const key of KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('sends people to the finder with a temporary redirect while GROUP_FINDER_V2 is off', async () => {
    process.env.GROUP_FINDER_V2 = 'false';

    const thrown = await load('/groups?utm_source=email').catch(
      (error: unknown) => error,
    );

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(302);
    expect((thrown as Response).headers.get('Location')).toBe(
      '/group-finder?utm_source=email',
    );
    expect(isGroupsRemindMeFormOn).not.toHaveBeenCalled();
  });

  it('shows Remind me while the groups team has it on in Rock', async () => {
    process.env.GROUP_FINDER_V2 = 'true';
    isGroupsRemindMeFormOn.mockResolvedValueOnce(true);
    await expect(load()).resolves.toEqual({ showGroupsLaunchNotify: true });

    isGroupsRemindMeFormOn.mockResolvedValueOnce(false);
    await expect(load()).resolves.toEqual({ showGroupsLaunchNotify: false });
  });
});
