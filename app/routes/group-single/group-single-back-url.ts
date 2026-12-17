import { useSearchParams } from 'react-router';

import type { GroupFinderLang } from '../group-finder/v2/group-finder-copy';

const GROUP_SEARCH_PATH = '/group-finder';

/**
 * Back-link target for the Group Single page.
 *
 * Group Search cards forward their active filters as a `from` query param (the
 * Group Search URL's query string — see `GroupHit`). Restoring it here returns
 * the user to the same filtered results they came from.
 *
 * - Stateless: reads from the URL, so it survives refreshes and shared links.
 * - Direct-link arrivals (no `from`) fall back to the bare search page.
 * - Always targets the search page (never history `-1`), keeping the
 *   Single↔Single navigation loop resolved.
 * - Groups Finder 2.0 passes the page's language (CFDP-4667), so switching
 *   English · Español here also switches the finder you go back to.
 */
export function useGroupSearchBackUrl(lang?: GroupFinderLang): string {
  const [searchParams] = useSearchParams();
  const from = searchParams.get('from')?.trim() ?? '';
  if (!lang) return from ? `${GROUP_SEARCH_PATH}?${from}` : GROUP_SEARCH_PATH;

  const params = new URLSearchParams(from);
  if (lang === 'es') params.set('lang', 'es');
  else params.delete('lang');
  const search = params.toString();
  return search ? `${GROUP_SEARCH_PATH}?${search}` : GROUP_SEARCH_PATH;
}
