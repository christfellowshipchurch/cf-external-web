import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/.server/rock-content-items', () => ({
  fetchContentItems: vi.fn(),
}));

import { fetchContentItems } from '~/lib/.server/rock-content-items';
import { loader } from '../loader';

const mockFetchContentItems = fetchContentItems as ReturnType<typeof vi.fn>;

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
    expect(mockFetchContentItems).not.toHaveBeenCalled();
  });

  it('shows Remind me while the groups launch item is active in Rock', async () => {
    process.env.GROUP_FINDER_V2 = 'true';
    mockFetchContentItems.mockResolvedValue({ id: 21402 });

    await expect(load()).resolves.toEqual({ showGroupsLaunchNotify: true });
    expect(mockFetchContentItems).toHaveBeenCalledWith(
      expect.objectContaining({
        queryParams: { $filter: 'Id eq 21402' },
        filterByDateRange: true,
        filterByStatusApproved: true,
      }),
    );
  });

  it('hides Remind me when the launch item is inactive or Rock fails', async () => {
    process.env.GROUP_FINDER_V2 = 'true';
    mockFetchContentItems.mockResolvedValueOnce([]);
    await expect(load()).resolves.toEqual({ showGroupsLaunchNotify: false });

    mockFetchContentItems.mockRejectedValueOnce(new Error('Rock down'));
    await expect(load()).resolves.toEqual({ showGroupsLaunchNotify: false });
  });
});
