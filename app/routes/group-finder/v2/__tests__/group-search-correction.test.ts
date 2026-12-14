import { describe, expect, it } from 'vitest';

import { getGroupSearchCorrection } from '../group-search-correction';

// Hits as InstantSearch hands them out: escaped, matches wrapped in <mark>.
const hit = (nbTypos: number, values: string[]) => ({
  _rankingInfo: { nbTypos },
  _highlightResult: {
    title: { value: values[0] ?? '', matchLevel: 'full' },
    topics: values
      .slice(1)
      .map((value) => ({ value, matchLevel: 'full' as const })),
    leaders: [
      { firstName: { value: '<mark>Ignored</mark>', matchLevel: 'none' } },
    ],
  },
});

describe('getGroupSearchCorrection', () => {
  it('names the word a misspelled search matched', () => {
    expect(
      getGroupSearchCorrection('sprots', [
        hit(1, ["Chris' Hockey Group", '<mark>Sports</mark>']),
        hit(1, ['Pickleball', 'Young Adults', '<mark>Sports</mark>']),
      ]),
    ).toBe('Sports');
  });

  it('shows no line when the top group matched as typed', () => {
    // "walk" also brings back "Talking" groups after the Walk ones.
    expect(
      getGroupSearchCorrection('walk', [
        hit(0, ['<mark>Walk</mark>ing with Jesus']),
        hit(2, ['Keep <mark>Talk</mark>ing']),
      ]),
    ).toBeNull();
  });

  it('shows no line for a search with typos when no highlight explains them', () => {
    expect(
      getGroupSearchCorrection('bible', [hit(1, ['<mark>Bible</mark> Study'])]),
    ).toBeNull();
  });

  it('prefers the closest word, then the one highlighted most often', () => {
    // "Bibl" (in bíblico) and "Bible" are both one typo from "bibel".
    expect(
      getGroupSearchCorrection('bibel', [
        hit(1, ['Estudio <mark>bíbl</mark>ico']),
        hit(1, ['<mark>Bible</mark> Study', '<mark>Bible</mark>']),
        hit(1, ['<mark>Bible</mark> Basics']),
      ]),
    ).toBe('Bible');
  });

  it('completes a misspelled last word that matched as a prefix', () => {
    expect(
      getGroupSearchCorrection('parenitn', [
        hit(1, ['Co-ed <mark>Parentin</mark>g Group']),
      ]),
    ).toBe('Parenting');
  });

  it('corrects only the misspelled words of a longer search', () => {
    expect(
      getGroupSearchCorrection('young adlts', [
        hit(1, ['<mark>Young</mark> <mark>Adults</mark> - Jupiter']),
      ]),
    ).toBe('young Adults');
  });

  it('shows no line without a search or without groups', () => {
    expect(
      getGroupSearchCorrection('  ', [hit(1, ['<mark>Sports</mark>'])]),
    ).toBeNull();
    expect(getGroupSearchCorrection('sprots', [])).toBeNull();
  });
});
