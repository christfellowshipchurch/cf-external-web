import { redirect, type LoaderFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { isGroupsRemindMeFormOn } from '~/lib/.server/group-finder-settings';

export type LoaderReturnType = {
  /** The Remind Me Form switch in Rock's Group Finder Settings (`isGroupsRemindMeFormOn`). */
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
  // show while the groups team has the Remind Me Form on in Rock.
  return {
    showGroupsLaunchNotify: await isGroupsRemindMeFormOn(),
  } satisfies LoaderReturnType;
};
