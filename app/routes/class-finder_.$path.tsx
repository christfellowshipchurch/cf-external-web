import { useLoaderData, type ShouldRevalidateFunction } from 'react-router';

import { ClassSinglePage } from './class-finder/class-single/class-single-page';
import type { LoaderReturnType } from './class-finder/class-single/loader';
import { ClassSingleV2Page } from './class-finder/class-single/v2/class-single-v2-page';

export { action } from './class-finder/class-single/action';
export { loader } from './class-finder/class-single/loader';
export { meta } from './class-finder/class-single/meta';

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) => {
  // Class single is hybrid for now: loader seeds the initial page, then
  // Filter Sessions query-string changes are handled by client-side Algolia.
  if (
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }

  return defaultShouldRevalidate;
};

// Groups Finder 2.0 flag (GROUP_FINDER_V2): the current page stays the default.
export default function ClassSingleRoute() {
  const { groupFinderV2 } = useLoaderData<LoaderReturnType>();
  return groupFinderV2 ? <ClassSingleV2Page /> : <ClassSinglePage />;
}
