import type { ShouldRevalidateFunction } from 'react-router';

import { GroupSinglePage } from './group-single/group-single-page';
import type { LoaderReturnType } from './group-single/loader';
import { GroupSingleV2Page } from './group-single/v2/group-single-v2-page';

export { action } from './group-single/action';
export { loader } from './group-single/loader';
export { meta } from './group-single/meta';

// The page reads its query (`from`, `lang`) in the browser, and the loader
// needs only the path, so switching English · Español doesn't refetch the group.
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }
  return defaultShouldRevalidate;
};

// Groups Finder 2.0 flag (GROUP_FINDER_V2): the current page stays the default.
export default function GroupSingleRoute({
  loaderData,
}: {
  loaderData: LoaderReturnType;
}) {
  return loaderData.groupFinderV2 ? (
    <GroupSingleV2Page loaderData={loaderData} />
  ) : (
    <GroupSinglePage loaderData={loaderData} />
  );
}
