/** Browser storage key for the Groups Finder 2.0 recent searches. */
export const RECENT_GROUP_SEARCHES_KEY = 'groupFinderRecentSearches';

const MAX_RECENT_SEARCHES = 4;

/**
 * Recent searches, newest first. Browser-only: call from an effect or a
 * handler, never during render. Bad or blocked storage reads as empty.
 */
export function readRecentGroupSearches(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_GROUP_SEARCHES_KEY) ?? '[]',
    );
    return Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
          .filter(
            (item, i, all) =>
              all.findIndex((x) => x.toLowerCase() === item.toLowerCase()) ===
              i,
          )
          .slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

function writeRecentGroupSearches(searches: string[]): string[] {
  try {
    window.localStorage.setItem(
      RECENT_GROUP_SEARCHES_KEY,
      JSON.stringify(searches),
    );
  } catch {
    // Private mode or a full quota: the list just isn't kept.
  }
  return searches;
}

/** Puts a search first, drops an older copy of it (any case), keeps the last four. */
export function addRecentGroupSearch(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return readRecentGroupSearches();
  const key = trimmed.toLowerCase();
  return writeRecentGroupSearches(
    [
      trimmed,
      ...readRecentGroupSearches().filter((item) => item.toLowerCase() !== key),
    ].slice(0, MAX_RECENT_SEARCHES),
  );
}

export function removeRecentGroupSearch(query: string): string[] {
  return writeRecentGroupSearches(
    readRecentGroupSearches().filter((item) => item !== query),
  );
}
