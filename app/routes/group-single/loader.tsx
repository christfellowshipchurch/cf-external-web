import { LoaderFunctionArgs, redirect } from 'react-router';
import { AuthenticationError } from '~/lib/.server/error-types';
import { getServerAlgoliaIndexes } from '~/lib/.server/algolia-indexes.server';
import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { getGroupAreaMap } from '~/lib/.server/group-area-map';
import type { GroupAreaMap } from './v2/group-detail-v2';
import type { GroupSize } from '../group-finder/v2/group-size';
import { readRememberedGroupFinderLang } from '../group-finder/v2/remembered-lang';
import { GroupType } from '../group-finder/types';
import type { AlgoliaIndexMap } from '~/lib/algolia-indexes';
import {
  fetchGroupDetailFromRock,
  isRockGroupGuid,
  normalizeGroupGuid,
} from './group-detail-rock.server';

export type LoaderReturnType = {
  ALGOLIA_APP_ID: string;
  ALGOLIA_SEARCH_API_KEY: string;
  algoliaIndexes: AlgoliaIndexMap;
  groupGuid: string;
  group: GroupType | null;
  /**
   * Rock `IsPublic`. False for Private groups loaded via a shared direct link.
   * Related-groups search still uses Algolia, which never indexes Private groups.
   */
  isPublic: boolean;
  /** Next date the group meets, `YYYY-MM-DD` (Eastern), or null. */
  nextMeetingDate: string | null;
  /** The schedule ends on `nextMeetingDate`. */
  isLastMeeting: boolean;
  /** Member range (2.0 only); null when the flag is off or the read failed. */
  groupSize: GroupSize | null;
  /** Groups Finder 2.0 flag (`GROUP_FINDER_V2`). */
  groupFinderV2: boolean;
  /** "Where you'll meet" map (2.0 only); null for online groups or no coordinates. */
  areaMap: GroupAreaMap | null;
  /** Server time the page loaded, for the I'm interested form's bot check. */
  formStartedAt: number;
  /** Absolute URL of the group's share preview image (2.0 only), or null. */
  shareImage: string | null;
};

export { normalizeGroupGuid };

export async function loader({ params, request, url }: LoaderFunctionArgs) {
  const groupGuid = params.path || '';

  if (!groupGuid) {
    throw new Error('Group not found');
  }

  const appId = process.env.ALGOLIA_APP_ID;
  const searchApiKey = process.env.ALGOLIA_SEARCH_API_KEY;
  const algoliaIndexes = getServerAlgoliaIndexes();

  if (!appId || !searchApiKey) {
    throw new AuthenticationError('Algolia credentials not found');
  }

  const normalizedGuid = isRockGroupGuid(groupGuid)
    ? normalizeGroupGuid(groupGuid)
    : groupGuid;
  const groupFinderV2 = isGroupFinderV2Enabled();

  // A remembered Español choice opens the page in Spanish, as on the finder
  // (CFDP-4659, CFDP-4667). An explicit `lang` wins, so shared links keep theirs.
  // `url`, not `request.url`: it has React Router's `.data` and `_routes` removed.
  if (
    groupFinderV2 &&
    !url.searchParams.has('lang') &&
    readRememberedGroupFinderLang(request.headers.get('Cookie')) === 'es'
  ) {
    const search = new URLSearchParams(url.search);
    search.set('lang', 'es');
    throw redirect(
      `/group-finder/${encodeURIComponent(groupGuid)}?${search}`,
      302,
    );
  }
  const detail = isRockGroupGuid(groupGuid)
    ? await fetchGroupDetailFromRock(normalizedGuid, {
        groupSize: groupFinderV2,
      })
    : null;

  const group = detail?.group ?? null;

  return Response.json({
    ALGOLIA_APP_ID: appId,
    ALGOLIA_SEARCH_API_KEY: searchApiKey,
    algoliaIndexes,
    groupGuid: normalizedGuid,
    group,
    isPublic: detail?.isPublic ?? true,
    nextMeetingDate: detail?.nextMeetingDate ?? null,
    isLastMeeting: detail?.isLastMeeting ?? false,
    groupSize: detail?.groupSize ?? null,
    groupFinderV2,
    areaMap: groupFinderV2 && group ? getGroupAreaMap(group) : null,
    formStartedAt: Date.now(),
    // From the request, so a preview deploy points at its own image route.
    shareImage:
      groupFinderV2 && group
        ? new URL(
            `/api/group-share-image/${normalizedGuid}`,
            request.url,
          ).toString()
        : null,
  } satisfies LoaderReturnType);
}
