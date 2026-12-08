import { redirect, type LoaderFunctionArgs } from 'react-router';

import { fetchContentItems } from '~/lib/.server/rock-content-items';
import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { ContentItemIds } from '~/lib/rock-config';

export type LoaderReturnType = {
  /** True when Rock ContentChannelItem 21402 is within its active date window and approved. */
  showGroupsLaunchNotify: boolean;
};

/**
 * About groups page (CFDP-4607), part of Groups Finder 2.0. With
 * `GROUP_FINDER_V2` off, `/groups` keeps sending people to the finder, as
 * the old host redirect did. It's a 302 so browsers don't cache it past launch.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (!isGroupFinderV2Enabled()) {
    throw redirect(`/group-finder${new URL(request.url).search}`, 302);
  }

  // Same switch as the finder's "Get Notified": the Remind me options only
  // show while the next groups launch is announced in Rock.
  let showGroupsLaunchNotify = false;
  try {
    const notifyItem = await fetchContentItems({
      endpoint: 'ContentChannelItems',
      queryParams: {
        $filter: `Id eq ${ContentItemIds.groupsLaunchNotify}`,
      },
      filterByDateRange: true,
      filterByStatusApproved: true,
    });
    showGroupsLaunchNotify = Boolean(notifyItem && !Array.isArray(notifyItem));
  } catch (error) {
    console.error('[groups] groups launch notify fetch failed', error);
  }

  return { showGroupsLaunchNotify } satisfies LoaderReturnType;
};
