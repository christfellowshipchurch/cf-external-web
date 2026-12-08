import { useLoaderData } from 'react-router';

import type { LoaderReturnType } from './loader';
import { GroupsOrClasses } from './partials/groups-or-classes.partial';
import { AboutGroupsHero } from './partials/hero.partial';
import { LeadAGroup } from './partials/lead-a-group.partial';
import { NeedAHand } from './partials/need-a-hand.partial';
import { WhatToExpect } from './partials/what-to-expect.partial';

export { loader } from './loader';
export { meta } from './meta';

/** About groups page (CFDP-4607). The loader redirects to the finder while GROUP_FINDER_V2 is off. */
export default function AboutGroupsRoute() {
  const { showGroupsLaunchNotify } = useLoaderData<LoaderReturnType>();

  return (
    <>
      <AboutGroupsHero showRemindMe={showGroupsLaunchNotify} />
      <WhatToExpect />
      <NeedAHand showRemindMe={showGroupsLaunchNotify} />
      <GroupsOrClasses />
      <LeadAGroup />
    </>
  );
}
