import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/lib/.server/algolia-request-audit.server', () => ({
  createAuditedServerAlgoliaClient: vi.fn(),
}));
vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValues: vi.fn(),
}));
vi.mock('../class-finder-server-state.server', () => ({
  getClassFinderServerState: vi.fn(),
}));

import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { getClassFinderServerState } from '../class-finder-server-state.server';
import { loader } from '../loader';

const load = async () => {
  const response = await loader({
    request: new Request('https://example.com/class-finder'),
    params: {},
    context: {},
  } as never);
  return response.json();
};

describe('class finder loader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('ALGOLIA_APP_ID', 'app');
    vi.stubEnv('ALGOLIA_SEARCH_API_KEY', 'key');
    vi.mocked(getClassFinderServerState).mockResolvedValue({
      initialResults: {},
    });
    vi.mocked(fetchDefinedValues).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([
    ['true', true],
    ['false', false],
  ])(
    'returns groupFinderV2 for GROUP_FINDER_V2=%s',
    async (value, expected) => {
      vi.stubEnv('GROUP_FINDER_V2', value);
      expect((await load()).groupFinderV2).toBe(expected);
    },
  );

  it.each([
    ['true', ['parenting-workshop', 'alpha']],
    ['false', ['alpha']],
  ])(
    'shows workshops only with 2.0 on (GROUP_FINDER_V2=%s)',
    async (value, expected) => {
      vi.stubEnv('GROUP_FINDER_V2', value);
      const rockClass = (url: string, isWorkshop: string) => ({
        value: url,
        attributeValues: {
          url: { value: url },
          image: { value: 'abc-guid' },
          interestedToggle: { value: 'True' },
          isWorkshop: { value: isWorkshop },
        },
      });
      vi.mocked(fetchDefinedValues).mockResolvedValue([
        rockClass('parenting-workshop', 'True'),
        rockClass('alpha', 'False'),
      ]);

      const { interestOnlyHits } = await load();

      expect(
        interestOnlyHits.map(({ pathName }: { pathName: string }) => pathName),
      ).toEqual(expected);
    },
  );

  it('still returns the flag when Algolia and Rock are down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    vi.mocked(getClassFinderServerState).mockRejectedValue(new Error('down'));
    vi.mocked(fetchDefinedValues).mockRejectedValue(new Error('down'));

    expect(await load()).toMatchObject({
      groupFinderV2: true,
      serverState: { initialResults: {} },
      interestOnlyHits: [],
    });
  });
});
