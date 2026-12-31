import {
  useLoaderData,
  type ClientActionFunctionArgs,
  type ShouldRevalidateFunction,
} from 'react-router';

import { ClassSinglePage } from './class-finder/class-single/class-single-page';
import type { LoaderReturnType } from './class-finder/class-single/loader';
import { ClassSingleV2Page } from './class-finder/class-single/v2/class-single-v2-page';

export { action } from './class-finder/class-single/action';
export { loader } from './class-finder/class-single/loader';
export { meta } from './class-finder/class-single/meta';

/**
 * A dropped connection or a server crash answers like any other failed sign-up,
 * so the form stays open with what was typed. Uncaught, it would replace the
 * page with the error page.
 */
export async function clientAction({ serverAction }: ClientActionFunctionArgs) {
  try {
    return await serverAction();
  } catch {
    return { error: 'Request failed' };
  }
}

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) => {
  // Even while a sign-up, which asks for no refresh, is still being sent.
  if (currentUrl.pathname !== nextUrl.pathname) return true;

  // Class single is hybrid for now: loader seeds the initial page, then
  // Filter Sessions query-string changes are handled by client-side Algolia.
  if (currentUrl.search !== nextUrl.search) {
    return false;
  }

  return defaultShouldRevalidate;
};

// Groups Finder 2.0 flag (GROUP_FINDER_V2): the current page stays the default.
export default function ClassSingleRoute() {
  const { groupFinderV2 } = useLoaderData<LoaderReturnType>();
  return groupFinderV2 ? <ClassSingleV2Page /> : <ClassSinglePage />;
}
