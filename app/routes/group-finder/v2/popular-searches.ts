import synonyms from '../../../../docs/architecture/group-search-synonyms.json';
import {
  GROUP_FOR_OPTIONS,
  PEOPLE_WHO_ARE_OPTIONS,
  TOPIC_BANDS,
} from './group-filter-options';
import { normalize, spanishTagFor } from './spanish-search-terms';

/** Topic chips from the "Search focused" Figma; the fallback popular list. */
export const POPULAR_GROUP_SEARCHES = [
  'Bible Study',
  'Book Club',
  'Friendship',
  'Marriage',
  'Prayer',
  'Sports',
  'Young Adults',
  'Moms',
];

export const POPULAR_SEARCH_COUNT = POPULAR_GROUP_SEARCHES.length;

/** Resource route a typed search is counted through. */
export const POPULAR_SEARCH_COUNT_PATH = '/api/group-search-count';

/**
 * Terms that can be counted and shown as a chip: the fallback chips and the
 * filter tags, all in English so `tagLabel` translates them.
 */
const TERMS: ReadonlyMap<string, string> = new Map(
  [
    ...POPULAR_GROUP_SEARCHES,
    // "Anyone" says nothing about a group.
    ...GROUP_FOR_OPTIONS.map((o) => o.value).filter((v) => v !== 'Anyone'),
    ...PEOPLE_WHO_ARE_OPTIONS.map((o) => o.value),
    ...TOPIC_BANDS.flatMap((band) => band.options.map((o) => o.value)),
  ].map((term) => [normalize(term), term]),
);

/** Approved synonym words -> the tag they find ("guys" -> "Men"). */
const SYNONYM_TERMS: ReadonlyMap<string, string> = new Map(
  synonyms.flatMap((entry) => {
    const term = TERMS.get(normalize(entry.synonyms[0] ?? ''));
    return term ? [[normalize(entry.input), term] as const] : [];
  }),
);

/**
 * Words that only count toward a chip; search results are unchanged. Keyed
 * without accents or apostrophes, so "men’s" and "mens" both match.
 */
const COUNT_ONLY_TERMS: ReadonlyMap<string, string> = new Map([
  ['man', 'Men'],
  ['mens', 'Men'],
  ['woman', 'Women'],
  ['womens', 'Women'],
  // The tag is "Activity/Hobby", so each half needs its own entry.
  ['activity', 'Activity/Hobby'],
  ['activities', 'Activity/Hobby'],
  ['hobby', 'Activity/Hobby'],
  ['hobbies', 'Activity/Hobby'],
  ['actividad', 'Activity/Hobby'],
  ['actividades', 'Activity/Hobby'],
  ['pasatiempo', 'Activity/Hobby'],
  ['pasatiempos', 'Activity/Hobby'],
]);

/**
 * The term a search counts toward, or null when it isn't a known word. Only
 * known words are counted, so names and other free text are never stored and
 * no one can put their own words on the popular list.
 */
export function toPopularSearchTerm(typed: string): string | null {
  const key = normalize(typed);
  if (!key || key.length > 40) return null;

  const spanish = spanishTagFor(key);
  return (
    TERMS.get(key) ??
    SYNONYM_TERMS.get(key) ??
    COUNT_ONLY_TERMS.get(key.replace(/['’]/g, '')) ??
    (spanish ? (TERMS.get(normalize(spanish)) ?? null) : null)
  );
}

/** Counts a typed search toward the popular list. Fire and forget. */
export function countPopularSearch(typed: string): void {
  const term = toPopularSearchTerm(typed);
  if (!term) return;
  fetch(POPULAR_SEARCH_COUNT_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ term }),
    keepalive: true,
  }).catch(() => {});
}
