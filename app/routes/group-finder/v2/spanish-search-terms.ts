import { GROUP_FINDER_COPY } from './group-finder-copy';
import {
  GROUP_FOR_OPTIONS,
  PEOPLE_WHO_ARE_OPTIONS,
  TOPIC_BANDS,
} from './group-filter-options';

/**
 * Spanish search words in the Spanish finder (CFDP-4661). Group tags in
 * Algolia are English, so "oración" alone finds only groups with the word in
 * their title. This maps Spanish filter labels (and a few common forms) to
 * the English tag. It lives in the site, not in Algolia synonyms, because the
 * Rock sync resets index settings (CFDP-4632).
 */

export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

/** Common forms beyond the filter labels, keyed by their normalized Spanish. */
const EXTRA_TERMS: Record<string, string> = {
  mujer: 'Women',
  hombre: 'Men',
  pareja: 'Couples',
  matrimonios: 'Marriage',
  biblia: 'Bible Study',
  'estudio de la biblia': 'Bible Study',
  jovenes: 'Young Adults',
  'jovenes adultos': 'Young Adults',
  mama: 'Moms',
  mamas: 'Moms',
  padres: 'Parents',
  finanza: 'Finances',
  deporte: 'Sports',
  lectura: 'Book Club',
};

/** Normalized Spanish word or phrase -> English tag value. */
const SPANISH_TERMS: ReadonlyMap<string, string> = (() => {
  const values = [
    // "Anyone" ("Todos") says nothing about a group, and "todos" is in many titles.
    ...GROUP_FOR_OPTIONS.map((o) => o.value).filter((v) => v !== 'Anyone'),
    ...PEOPLE_WHO_ARE_OPTIONS.map((o) => o.value),
    ...TOPIC_BANDS.flatMap((band) => band.options.map((o) => o.value)),
  ];
  const terms = new Map<string, string>();
  for (const value of values) {
    const spanish = normalize(GROUP_FINDER_COPY.es.tagLabel(value));
    if (spanish !== normalize(value)) terms.set(spanish, value);
  }
  for (const [spanish, value] of Object.entries(EXTRA_TERMS)) {
    terms.set(spanish, value);
  }
  return terms;
})();

/** The English tag for one whole Spanish term ("oración" -> "Prayer"). */
export const spanishTagFor = (text: string): string | undefined =>
  SPANISH_TERMS.get(normalize(text));

const LONGEST_TERM = Math.max(
  ...[...SPANISH_TERMS.keys()].map((term) => term.split(' ').length),
);

/**
 * The search to run for what was typed, or null to run it as typed.
 *
 * - A query that is one Spanish term searches both the term and its English
 *   tag, either one matching ("oración" -> groups tagged Prayer, and groups
 *   with "Oración" in their title). Groups with both rank first. A term of
 *   several words matches only as a whole phrase ("nuevos creyentes" or
 *   "New Believers", never "New" alone).
 * - In a longer query, each Spanish term becomes its English tag, so every
 *   part of the search still has to match ("oración mujeres" -> "Prayer Women").
 */
export function toSpanishTermSearch(query: string): {
  query: string;
  advancedSyntax?: boolean;
  optionalWords?: string[];
} | null {
  const typed = query.trim();
  if (!typed) return null;

  const whole = SPANISH_TERMS.get(normalize(typed));
  if (whole) {
    const spanish = typed.replace(/\s+/g, ' ');
    if (spanish.includes(' ') || whole.includes(' ')) {
      // Each side as an exact phrase, or optional words let one word match
      // alone ("New" for "nuevos creyentes"), even as Algolia word sets.
      return {
        query: `"${spanish}" "${whole}"`,
        advancedSyntax: true,
        optionalWords: [spanish, whole],
      };
    }
    // One word each: optional words keep typo tolerance ("oracion").
    return { query: `${spanish} ${whole}`, optionalWords: [spanish, whole] };
  }

  const words = typed.split(/\s+/);
  const out: string[] = [];
  let changed = false;
  for (let i = 0; i < words.length; ) {
    let length = Math.min(LONGEST_TERM, words.length - i);
    for (; length > 0; length--) {
      const tag = SPANISH_TERMS.get(
        normalize(words.slice(i, i + length).join(' ')),
      );
      if (tag) {
        out.push(tag);
        changed = true;
        break;
      }
    }
    if (length === 0) {
      out.push(words[i]);
      i += 1;
    } else {
      i += length;
    }
  }
  return changed ? { query: out.join(' ') } : null;
}

type SearchRequest = Record<string, unknown> & {
  params?: Record<string, unknown>;
};
type SearchResponse = {
  results: Record<string, unknown>[];
} & Record<string, unknown>;

/**
 * Runs Spanish searches with their English tags. Each result keeps the query
 * as typed, so the "Mostrando resultados para …" typo line (CFDP-4627)
 * compares what the person typed, never the English it ran as.
 */
export function withSpanishSearchTerms<
  T extends { search: (...args: never[]) => Promise<unknown> },
>(client: T): T {
  const search = client.search.bind(client) as unknown as (
    requests: SearchRequest[],
    ...rest: unknown[]
  ) => Promise<SearchResponse>;

  const termSearch = async (
    searchMethodParams: SearchRequest[] | { requests: SearchRequest[] },
    ...rest: unknown[]
  ): Promise<SearchResponse> => {
    const requests = Array.isArray(searchMethodParams)
      ? searchMethodParams
      : searchMethodParams.requests;
    const typed: (string | null)[] = [];
    const rewritten = requests.map((request) => {
      const nested = request.params && typeof request.params === 'object';
      const params = nested ? request.params! : request;
      const term =
        typeof params.query === 'string'
          ? toSpanishTermSearch(params.query)
          : null;
      typed.push(term ? (params.query as string) : null);
      if (!term) return request;
      return nested
        ? { ...request, params: { ...request.params, ...term } }
        : { ...request, ...term };
    });
    if (typed.every((query) => query === null)) {
      return search(requests, ...rest);
    }
    const response = await search(rewritten, ...rest);
    return {
      ...response,
      results: response.results.map((result, i) =>
        typed[i] === null ? result : { ...result, query: typed[i] },
      ),
    };
  };

  // A plain copy, as in `withSoftGroupFilters`: the client has getter-only fields.
  return { ...client, search: termSearch };
}
