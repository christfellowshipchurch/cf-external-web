import { useLoaderData, type ShouldRevalidateFunction } from 'react-router';

import { GroupFinderPage } from './group-finder';
import type { LoaderReturnType } from './loader';
import { GroupFinderV2Page } from './v2/group-finder-v2';

export { action } from './action';
export { loader } from './loader';
export { meta } from './meta';

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) => {
  // Group finder is hybrid for now: loader seeds first paint, then same-page
  // filter/query/page URL changes are handled by client-side InstantSearch.
  if (
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }

  return defaultShouldRevalidate;
};

// Groups Finder 2.0 flag (GROUP_FINDER_V2): the current page stays the default.
export default function GroupFinderRoute() {
  const { groupFinderV2 } = useLoaderData<LoaderReturnType>();
  return groupFinderV2 ? <GroupFinderV2Page /> : <GroupFinderPage />;
}
