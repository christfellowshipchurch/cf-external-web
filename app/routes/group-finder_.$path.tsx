import { GroupSinglePage } from './group-single/group-single-page';
import type { LoaderReturnType } from './group-single/loader';
import { GroupSingleV2Page } from './group-single/v2/group-single-v2-page';

export { action } from './group-single/action';
export { loader } from './group-single/loader';
export { meta } from './group-single/meta';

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
