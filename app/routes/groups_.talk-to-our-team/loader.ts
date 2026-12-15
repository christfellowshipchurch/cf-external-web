import { redirect, type LoaderFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { parseGroupFinderUrlState } from '~/routes/group-finder/group-finder-url-state';
import { getAppliedFilterChips } from '~/routes/group-finder/v2/group-filter-options';

export type LoaderReturnType = {
  formStartedAt: number;
  /** Labels of the finder search the person came from, such as "Bible Study". */
  searchChips: string[];
  /** The finder search they came from, else the About groups page. */
  backHref: string;
};

/**
 * The finder URL in `?from=`, when it is one. Only `/group-finder` paths
 * count, so the Back link can't be pointed at another site.
 */
function finderUrlFrom(request: Request): URL | null {
  const from = new URL(request.url).searchParams.get('from');
  if (!from?.startsWith('/group-finder')) return null;
  const url = new URL(from, 'http://localhost');
  return url.pathname === '/group-finder' ? url : null;
}

/**
 * Talk to our team page (CFDP-4633), part of Groups Finder 2.0. With
 * `GROUP_FINDER_V2` off it sends people to the finder, where the help links
 * still open the Help Me Find a Group modal.
 */
export const loader = ({ request }: LoaderFunctionArgs) => {
  if (!isGroupFinderV2Enabled()) {
    throw redirect('/group-finder', 302);
  }

  const finderUrl = finderUrlFrom(request);
  const searchChips: string[] = [];
  if (finderUrl) {
    const state = parseGroupFinderUrlState(finderUrl.searchParams);
    const query = state.query?.trim();
    if (query) searchChips.push(`“${query}”`);
    for (const chip of getAppliedFilterChips(state)) {
      searchChips.push(chip.label);
    }
  }

  return {
    formStartedAt: Date.now(),
    searchChips,
    backHref: finderUrl
      ? `${finderUrl.pathname}${finderUrl.search}`
      : '/groups',
  } satisfies LoaderReturnType;
};
