import { describe, expect, it, vi } from 'vitest';

import { withSpanishGroupsFirst } from '../spanish-first-search-client';

type Params = Record<string, unknown>;
type Request = { indexName: string; params: Params };
type Group = { objectID: string; language: string };

const INDEX = 'dev_webv3_groups';

/**
 * Index order (nearest first). Spanish groups are 2nd, 5th and 6th, so with
 * pages of 2 the second page holds the last Spanish group and the first
 * English one.
 */
const GROUPS: Group[] = [
  { objectID: 'en-1', language: 'English' },
  { objectID: 'es-1', language: 'Spanish' },
  { objectID: 'en-2', language: 'English' },
  { objectID: 'none-1', language: '' },
  { objectID: 'es-2', language: 'Spanish' },
  { objectID: 'es-3', language: 'Spanish' },
  { objectID: 'en-3', language: 'English' },
];

/** Only language filters narrow this fake index; every group passes the rest. */
const matches = (group: Group, filter: unknown) => {
  if (typeof filter !== 'string' || !filter.startsWith('language:')) {
    return true;
  }
  const [attribute, raw] = filter.split(':') as ['language', string];
  const negate = raw.startsWith('-');
  const value = negate ? raw.slice(1) : raw;
  return (group[attribute] === value) !== negate;
};

/** Fake Algolia: AND of facet filters, then `offset`/`length` or `page`/`hitsPerPage`. */
function createClient() {
  const search = vi.fn(async (requests: Request[]) => ({
    results: requests.map(({ params }) => {
      const filters = (params.facetFilters as unknown[] | undefined) ?? [];
      const found = GROUPS.filter((group) =>
        filters.every((filter) => matches(group, filter)),
      );
      const offset =
        (params.offset as number | undefined) ??
        ((params.page as number) ?? 0) * ((params.hitsPerPage as number) ?? 20);
      const length =
        (params.length as number | undefined) ??
        (params.hitsPerPage as number) ??
        20;
      return {
        nbHits: found.length,
        hits: found.slice(offset, offset + length),
        facets: params.facets === undefined ? { language: {} } : undefined,
      };
    }),
  }));
  return { search, transporter: {} };
}

const ids = (hits: unknown) => (hits as Group[]).map((group) => group.objectID);

async function page(page: number, hitsPerPage = 2) {
  const client = createClient();
  const response = await withSpanishGroupsFirst(client).search([
    { indexName: INDEX, params: { hitsPerPage, page, query: '' } },
  ]);
  return { client, result: response.results[0] };
}

describe('withSpanishGroupsFirst', () => {
  it('lists every Spanish group before the rest, each in index order', async () => {
    const pages = await Promise.all([0, 1, 2, 3].map((p) => page(p)));

    expect(pages.flatMap(({ result }) => ids(result.hits))).toEqual([
      'es-1',
      'es-2',
      'es-3',
      'en-1',
      'en-2',
      'none-1',
      'en-3',
    ]);
    expect(pages[0].result).toMatchObject({
      nbHits: 7,
      nbPages: 4,
      page: 0,
      hitsPerPage: 2,
      spanishNbHits: 3,
      // Facets come from the unsplit query, so they cover every group.
      facets: { language: {} },
    });
  });

  it('fills a page that starts in the Spanish groups with the first other groups', async () => {
    const { client, result } = await page(1);

    expect(ids(result.hits)).toEqual(['es-3', 'en-1']);
    expect(result).toMatchObject({ page: 1 });
    // Later pages ask for the rest once the Spanish count is known.
    expect(client.search).toHaveBeenCalledTimes(2);
  });

  it('skips the Spanish groups the earlier pages showed', async () => {
    const { result } = await page(2);

    expect(ids(result.hits)).toEqual(['en-2', 'none-1']);
  });

  it('keeps the request’s own facet filters on both halves', async () => {
    const client = createClient();
    await withSpanishGroupsFirst(client).search([
      {
        indexName: INDEX,
        params: { hitsPerPage: 2, page: 0, facetFilters: [['groupFor:Men']] },
      },
    ]);

    const sent = client.search.mock.calls[0][0];
    expect(sent.map((request) => request.params.facetFilters)).toEqual([
      [['groupFor:Men']],
      [['groupFor:Men'], 'language:Spanish'],
      [['groupFor:Men'], 'language:-Spanish'],
    ]);
  });

  it('leaves count-only requests alone', async () => {
    const client = createClient();
    const requests = [{ indexName: INDEX, params: { hitsPerPage: 0 } }];

    await withSpanishGroupsFirst(client).search(requests);

    expect(client.search).toHaveBeenCalledWith(requests);
  });
});
