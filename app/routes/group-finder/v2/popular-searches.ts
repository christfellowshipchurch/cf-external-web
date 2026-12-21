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

// Count-only: these words pick which chip a search counts toward. They are not in the
// approved synonyms and don't change search results. See docs/architecture/group-search-synonyms.md.
const COUNT_ONLY_WORDS: Record<string, readonly string[]> = {
  Men: ['man', 'mens'],
  Women: ['woman', 'womens'],
  'Activity/Hobby': [
    // The tag is "Activity/Hobby", so each half needs its own entry.
    'activity',
    'activities',
    'hobby',
    'hobbies',
    'actividad',
    'actividades',
    'pasatiempo',
    'pasatiempos',
    // Yarn and sewing
    'knitting',
    'knit',
    'crochet',
    'sewing',
    'quilting',
    'tejer',
    'tejido',
    'tricot',
    'costura',
    'coser',
    // Crafts and art
    'crafts',
    'crafting',
    'arts and crafts',
    'art',
    'painting',
    'drawing',
    'scrapbooking',
    'pottery',
    'manualidades',
    'arte',
    'pintura',
    'dibujo',
    'cerámica',
    // Games
    'games',
    'game night',
    'board games',
    'card games',
    'mahjong',
    'mah jongg',
    'mah-jongg',
    'puzzles',
    'gaming',
    'video games',
    'chess',
    'juegos',
    'noche de juegos',
    'juegos de mesa',
    'ajedrez',
    // Food
    'cooking',
    'baking',
    'cocina',
    'cocinar',
    'repostería',
    // Making and fixing
    'woodworking',
    'cars',
    'car club',
    'motorcycles',
    'carpintería',
    'carros',
    'autos',
    'motos',
    // Creative
    'photography',
    'writing',
    'poetry',
    'music',
    'guitar',
    'worship music',
    'dancing',
    'dance',
    'fotografía',
    'escritura',
    'poesía',
    'música',
    'guitarra',
    'baile',
    'bailar',
    // Outdoors that isn't a sport
    'gardening',
    'fishing',
    'camping',
    'jardinería',
    'pesca',
    'acampar',
  ],
  // Rock tags most of these groups Activity/Hobby too; searches count toward Sports.
  Sports: [
    'kayaking',
    'kayak',
    'surfing',
    'surf',
    'scuba',
    'scuba diving',
    'diving',
    'snorkeling',
    'snorkel',
    'waterski',
    'water ski',
    'waterskiing',
    'cycling',
    'biking',
    'bike',
    'golf',
    'golfing',
    'pickleball',
    'hockey',
    'shooting',
    'sport shooting',
    'hiking',
    'hike',
    'walking',
    'walk',
    'buceo',
    'esnórquel',
    'esquí acuático',
    'ciclismo',
    'bicicleta',
    'tiro deportivo',
    'senderismo',
    'caminata',
    'caminar',
  ],
};

/** Keyed without accents or apostrophes, so "men’s" and "mens" both match. */
const COUNT_ONLY_TERMS: ReadonlyMap<string, string> = new Map(
  Object.entries(COUNT_ONLY_WORDS).flatMap(([term, words]) =>
    words.map((word) => [stripApostrophes(normalize(word)), term] as const),
  ),
);

function stripApostrophes(text: string): string {
  return text.replace(/['’]/g, '');
}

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
    COUNT_ONLY_TERMS.get(stripApostrophes(key)) ??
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
