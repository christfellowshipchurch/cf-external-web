import type { GroupType } from '../types';

/** Algolia allows at most two typos per word. */
const MAX_TYPOS = 2;

// InstantSearch escapes hits and marks matches with <mark>. The letters after
// a mark finish a prefix match ("<mark>Parentin</mark>g").
const MARK = /<mark>([^<]*)<\/mark>([\p{L}\p{N}]*)/gu;

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};
const decode = (value: string) =>
  value.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

const normalize = (word: string) =>
  word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Edit distance counting a swap of two neighbouring letters as one typo, as Algolia does. */
function typoDistance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) =>
      i === 0 ? j : j === 0 ? i : 0,
    ),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Every highlighted value in a hit, at any depth. */
function highlightedValues(highlight: unknown, out: string[] = []) {
  if (Array.isArray(highlight)) {
    highlight.forEach((item) => highlightedValues(item, out));
  } else if (highlight && typeof highlight === 'object') {
    const { value, matchLevel } = highlight as Record<string, unknown>;
    if (typeof value === 'string' && typeof matchLevel === 'string') {
      if (matchLevel !== 'none') out.push(value);
    } else {
      Object.values(highlight).forEach((item) => highlightedValues(item, out));
    }
  }
  return out;
}

type CorrectionHit = {
  _rankingInfo?: Pick<NonNullable<GroupType['_rankingInfo']>, 'nbTypos'>;
  _highlightResult?: unknown;
};

/**
 * The search Algolia's typo tolerance actually ran, when it differs from what
 * was typed ("bibel" → "Bible"), so the finder can say so (Rule 6). Null when
 * the search matched as typed.
 *
 * Typos rank first, so a top hit with typos means no group matched the words
 * as typed. Each misspelled word becomes the closest highlighted word in the
 * hits; ties go to the word highlighted most often.
 */
export function getGroupSearchCorrection(
  query: string | undefined,
  hits: CorrectionHit[],
): string | null {
  const words = query?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0 || !hits[0]?._rankingInfo?.nbTypos) return null;

  // Highlighted text by normalized form, with how often each full word shows.
  const marks = new Map<
    string,
    { count: number; words: Map<string, number> }
  >();
  for (const hit of hits) {
    for (const value of highlightedValues(hit._highlightResult)) {
      for (const [, marked, rest] of value.matchAll(MARK)) {
        const key = normalize(decode(marked));
        if (!key) continue;
        const entry = marks.get(key) ?? { count: 0, words: new Map() };
        const word = decode(marked + rest);
        entry.count++;
        entry.words.set(word, (entry.words.get(word) ?? 0) + 1);
        marks.set(key, entry);
      }
    }
  }

  const mostFrequent = (counts: Map<string, number>) =>
    [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];

  const corrected = words.map((word) => {
    const typed = normalize(word);
    let best: {
      distance: number;
      count: number;
      words: Map<string, number>;
    } | null = null;
    for (const [key, entry] of marks) {
      const distance = typoDistance(typed, key);
      if (
        distance <= MAX_TYPOS &&
        (!best ||
          distance < best.distance ||
          (distance === best.distance && entry.count > best.count))
      ) {
        best = { distance, ...entry };
      }
    }
    return best && best.distance > 0 ? mostFrequent(best.words) : word;
  });

  const correctedQuery = corrected.join(' ');
  return normalize(correctedQuery) === normalize(words.join(' '))
    ? null
    : correctedQuery;
}
