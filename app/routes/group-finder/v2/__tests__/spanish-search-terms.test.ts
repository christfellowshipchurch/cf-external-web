import { describe, expect, it, vi } from 'vitest';

import { getGroupSearchCorrection } from '../group-search-correction';
import {
  toSpanishTermSearch,
  withSpanishSearchTerms,
} from '../spanish-search-terms';

describe('toSpanishTermSearch', () => {
  it('searches a lone Spanish term and its English tag, either matching', () => {
    expect(toSpanishTermSearch('oración')).toEqual({
      query: 'oración Prayer',
      optionalWords: ['oración', 'Prayer'],
    });
  });

  it('matches a term of several words only as a whole phrase', () => {
    // Split into single optional words, "New" alone would match.
    expect(toSpanishTermSearch('nuevos creyentes')).toEqual({
      query: '"nuevos creyentes" "New Believers"',
      advancedSyntax: true,
      optionalWords: ['nuevos creyentes', 'New Believers'],
    });
    // One Spanish word, two English ones.
    expect(toSpanishTermSearch('biblia')).toEqual({
      query: '"biblia" "Bible Study"',
      advancedSyntax: true,
      optionalWords: ['biblia', 'Bible Study'],
    });
  });

  it('ignores accents, case and extra spaces', () => {
    expect(toSpanishTermSearch('  ESTUDIO   biblico ')).toEqual({
      query: '"ESTUDIO biblico" "Bible Study"',
      advancedSyntax: true,
      optionalWords: ['ESTUDIO biblico', 'Bible Study'],
    });
  });

  it('turns each term of a longer search into its tag, so every part still counts', () => {
    expect(toSpanishTermSearch('oracion mujeres')).toEqual({
      query: 'Prayer Women',
    });
    expect(toSpanishTermSearch('estudio bíblico en Jupiter')).toEqual({
      query: 'Bible Study en Jupiter',
    });
  });

  it('covers common forms beyond the filter labels', () => {
    expect(toSpanishTermSearch('mujer')?.query).toBe('mujer Women');
    expect(toSpanishTermSearch('mamás')?.query).toBe('mamás Moms');
  });

  it('leaves English, names and unmapped words alone', () => {
    expect(toSpanishTermSearch('Prayer')).toBeNull();
    expect(toSpanishTermSearch('Carlos Pino')).toBeNull();
    // "Todos" (Anyone) is in many Spanish titles and says nothing about a group.
    expect(toSpanishTermSearch('todos')).toBeNull();
    expect(toSpanishTermSearch('')).toBeNull();
  });
});

describe('withSpanishSearchTerms', () => {
  const INDEX = 'dev_webv3_groups';

  it('runs the English search but reports the query as typed', async () => {
    const search = vi.fn(
      async (
        requests: {
          indexName: string;
          params: { query?: string; hitsPerPage?: number };
        }[],
      ) => ({
        results: requests.map(({ params }) => ({
          query: params.query,
          hits: [],
        })),
      }),
    );
    const client = withSpanishSearchTerms({ search, transporter: {} });

    const response = await client.search([
      { indexName: INDEX, params: { query: 'oracion', hitsPerPage: 12 } },
      { indexName: INDEX, params: { hitsPerPage: 0 } },
    ]);

    expect(search.mock.calls[0][0][0].params).toMatchObject({
      query: 'oracion Prayer',
      optionalWords: ['oracion', 'Prayer'],
    });
    expect(search.mock.calls[0][0][1].params).toEqual({ hitsPerPage: 0 });
    expect(response.results[0].query).toBe('oracion');
  });

  it('gives no typo line for a mapped word', () => {
    // A group tagged Prayer, highlighted on the English tag it matched.
    const hits = [
      {
        _rankingInfo: { nbTypos: 1 },
        _highlightResult: {
          topics: [{ value: '<mark>Prayer</mark>', matchLevel: 'full' }],
        },
      },
    ];
    expect(getGroupSearchCorrection('oracion', hits)).toBeNull();
  });
});
