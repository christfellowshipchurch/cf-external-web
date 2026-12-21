import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const recordPopularSearch = vi.hoisted(() => vi.fn());
vi.mock('~/routes/group-finder/popular-searches.server', () => ({
  recordPopularSearch,
}));

import { action } from '~/routes/api.group-search-count';

const post = (body: string, method = 'POST') =>
  action({
    request: new Request('http://localhost/api/group-search-count', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body,
    }),
    params: {},
    context: {},
  } as Parameters<typeof action>[0]);

describe('group search count route (CFDP-4670)', () => {
  const savedFlag = process.env.GROUP_FINDER_V2;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROUP_FINDER_V2 = 'true';
    recordPopularSearch.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (savedFlag === undefined) delete process.env.GROUP_FINDER_V2;
    else process.env.GROUP_FINDER_V2 = savedFlag;
  });

  it('counts a known word under its tag', async () => {
    const response = await post(JSON.stringify({ term: 'guys' }));
    expect(response.status).toBe(204);
    expect(recordPopularSearch).toHaveBeenCalledWith('Men');
  });

  it('rejects free text without storing it', async () => {
    const response = await post(JSON.stringify({ term: 'marcus smith' }));
    expect(response.status).toBe(400);
    expect(recordPopularSearch).not.toHaveBeenCalled();
  });

  it('rejects a body that is not JSON or has no term', async () => {
    expect((await post('nope')).status).toBe(400);
    expect((await post(JSON.stringify({ term: 7 }))).status).toBe(400);
    expect((await post('null')).status).toBe(400);
    expect(recordPopularSearch).not.toHaveBeenCalled();
  });

  it('only takes POST', async () => {
    expect((await post(JSON.stringify({ term: 'Men' }), 'PUT')).status).toBe(
      405,
    );
  });

  it('is not found with GROUP_FINDER_V2 off', async () => {
    process.env.GROUP_FINDER_V2 = 'false';
    const response = await post(JSON.stringify({ term: 'Men' }));
    expect(response.status).toBe(404);
    expect(recordPopularSearch).not.toHaveBeenCalled();
  });
});
