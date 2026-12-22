import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/routes/group-single/group-detail-rock.server', () => ({
  fetchGroupSizes: vi.fn(),
}));

import { loader } from '~/routes/api.group-sizes';
import { fetchGroupSizes } from '~/routes/group-single/group-detail-rock.server';

const mockFetchGroupSizes = fetchGroupSizes as ReturnType<typeof vi.fn>;

const run = (query: string) =>
  loader({
    request: new Request(`http://localhost/api/group-sizes${query}`),
    params: {},
    context: {},
  } as Parameters<typeof loader>[0]);

describe('group sizes route (CFDP-4608)', () => {
  const savedFlag = process.env.GROUP_FINDER_V2;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROUP_FINDER_V2 = 'true';
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    if (savedFlag === undefined) delete process.env.GROUP_FINDER_V2;
    else process.env.GROUP_FINDER_V2 = savedFlag;
  });

  it('returns ranges, not counts, for the ids asked for', async () => {
    mockFetchGroupSizes.mockResolvedValue({ 12: '8-12', 34: 'new' });

    const res = await run('?ids=12,34');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sizes: { 12: '8-12', 34: 'new' } });
    // Private groups stay hidden from anyone stepping through ids.
    expect(mockFetchGroupSizes).toHaveBeenCalledWith([12, 34], {
      publicOnly: true,
    });
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
  });

  it.each([
    ['no ids', ''],
    ['an OData clause', '?ids=1)%20or%20(GroupId%20gt%200'],
    ['a negative id', '?ids=-4'],
    [
      'more than one page of ids',
      `?ids=${Array.from({ length: 25 }, (_, i) => i + 1).join(',')}`,
    ],
  ])('rejects %s without reading Rock', async (_label, query) => {
    const res = await run(query);
    expect(res.status).toBe(400);
    expect(mockFetchGroupSizes).not.toHaveBeenCalled();
  });

  it('takes a full page of 24 cards in one read', async () => {
    mockFetchGroupSizes.mockResolvedValue({});
    const ids = Array.from({ length: 24 }, (_, i) => i + 1);
    const res = await run(`?ids=${ids.join(',')}`);
    expect(res.status).toBe(200);
    expect(mockFetchGroupSizes).toHaveBeenCalledWith(ids, { publicOnly: true });
  });

  it('answers 502 when Rock fails, so the cards hide the range', async () => {
    mockFetchGroupSizes.mockRejectedValue(
      new Error('Rock v2 POST failed: 500'),
    );
    const res = await run('?ids=12');
    expect(res.status).toBe(502);
  });

  it('is not found with the flag off', async () => {
    process.env.GROUP_FINDER_V2 = 'false';
    const res = await run('?ids=12');
    expect(res.status).toBe(404);
    expect(mockFetchGroupSizes).not.toHaveBeenCalled();
  });
});
