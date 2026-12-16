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
const groups = (): Group[] => [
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
  const raw = filter.slice('language:'.length);
  const negate = raw.startsWith('-');
  return (group.language === (negate ? raw.slice(1) : raw)) !== negate;
};

/**
 * Fake Algolia: AND of facet filters, then `offset`/`length` or
 * `page`/`hitsPerPage`, with `language` facet counts.
 */
function createClient(index: Group[] = groups()) {
  const search = vi.fn(async (requests: Request[]) => ({
    results: requests.map(({ params }) => {
      const filters = (params.facetFilters as unknown[] | undefined) ?? [];
      const found = index.filter((group) =>
        filters.every((filter) => matches(group, filter)),
      );
      const offset =
        (params.offset as number | undefined) ??
        ((params.page as number) ?? 0) * ((params.hitsPerPage as number) ?? 20);
      const length =
        (params.length as number | undefined) ??
        (params.hitsPerPage as number) ??
        20;
      const language: Record<string, number> = {};
      for (const { language: value } of found) {
        if (value) language[value] = (language[value] ?? 0) + 1;
      }
      return {
        nbHits: found.length,
        hits: found.slice(offset, offset + length),
        facets: { language },
      };
    }),
  }));
  return { search, transporter: {}, index };
}

const ids = (hits: unknown) => (hits as Group[]).map((group) => group.objectID);

const request = (page: number, params: Params = {}) => [
  { indexName: INDEX, params: { hitsPerPage: 2, page, query: '', ...params } },
];

describe('withSpanishGroupsFirst', () => {
  it('lists every Spanish group before the rest, one round trip a page', async () => {
    const client = createClient();
    const wrapped = withSpanishGroupsFirst(client);

    const pages = [];
    for (const page of [0, 1, 2, 3]) {
      pages.push((await wrapped.search(request(page))).results[0]);
    }

    expect(pages.flatMap((result) => ids(result.hits))).toEqual([
      'es-1',
      'es-2',
      'es-3',
      'en-1',
      'en-2',
      'none-1',
      'en-3',
    ]);
    // Each page is two queries, Spanish and the rest, in one request.
    expect(client.search).toHaveBeenCalledTimes(4);
    for (const [sent] of client.search.mock.calls) expect(sent).toHaveLength(2);
    expect(pages[0]).toMatchObject({
      nbHits: 7,
      nbPages: 4,
      page: 0,
      hitsPerPage: 2,
      spanishNbHits: 3,
      // The halves' facet counts add up to the whole index.
      facets: { language: { English: 3, Spanish: 3 } },
    });
  });

  it('fetches the rest again when the Spanish count changed since the last page', async () => {
    const client = createClient();
    const wrapped = withSpanishGroupsFirst(client);
    await wrapped.search(request(0));
    // A new Spanish group lands between \u201cShow more\u201d presses.
    client.index.splice(0, 0, { objectID: 'es-0', language: 'Spanish' });

    const result = (await wrapped.search(request(2))).results[0];

    // 4 Spanish groups fill pages 0 and 1, so page 2 starts the rest.
    expect(ids(result.hits)).toEqual(['en-1', 'en-2']);
    expect(client.search).toHaveBeenCalledTimes(3);
  });

  it('needs no count when a later page is the first request, as after SSR', async () => {
    for (const [page, expected] of [
      [1, ['es-3', 'en-1']],
      [2, ['en-2', 'none-1']],
      [3, ['en-3']],
      [4, []],
    ] as const) {
      const client = createClient();

      const result = (
        await withSpanishGroupsFirst(client).search(request(page))
      ).results[0];

      expect(ids(result.hits)).toEqual(expected);
      expect(client.search).toHaveBeenCalledTimes(1);
    }
  });

  it('remembers counts per search, so other filters don\u2019t reuse them', async () => {
    const client = createClient();
    const wrapped = withSpanishGroupsFirst(client);
    await wrapped.search(request(0, { query: 'a' }));

    await wrapped.search(request(1, { query: 'b' }));

    // Unknown count for “b”: the rest come from the start, in the same request.
    expect(client.search).toHaveBeenCalledTimes(2);
    expect(client.search.mock.calls[1][0][1].params).toMatchObject({
      offset: 0,
      length: 4,
    });
  });

  it('keeps the request\u2019s own facet filters on both halves', async () => {
    const client = createClient();
    await withSpanishGroupsFirst(client).search(
      request(0, { facetFilters: [['groupFor:Men']] }),
    );

    const sent = client.search.mock.calls[0][0];
    expect(sent.map(({ params }) => params.facetFilters)).toEqual([
      [['groupFor:Men'], 'language:Spanish'],
      [['groupFor:Men'], 'language:-Spanish'],
    ]);
    // One search, counted once in Algolia analytics.
    expect(sent.map(({ params }) => params.analytics)).toEqual([
      undefined,
      false,
    ]);
  });

  it('leaves count-only requests alone', async () => {
    const client = createClient();
    const requests = [{ indexName: INDEX, params: { hitsPerPage: 0 } }];

    await withSpanishGroupsFirst(client).search(requests);

    expect(client.search).toHaveBeenCalledWith(requests);
  });
});
