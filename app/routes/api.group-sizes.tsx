import type { LoaderFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { GROUP_SIZE_BATCH } from '~/routes/group-finder/v2/group-size';
import { fetchGroupSizes } from '~/routes/group-single/group-detail-rock.server';

/**
 * Member ranges for the group cards on screen (CFDP-4608):
 * `?ids=12,34` -> `{ sizes: { "12": "8-12" } }`. Ranges only, never a count or
 * a name. Ids that aren't live, public Group Finder groups are left out.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  if (!isGroupFinderV2Enabled()) {
    return new Response('Not found', { status: 404 });
  }

  const raw = new URL(request.url).searchParams.get('ids') ?? '';
  const parts = raw.split(',').filter(Boolean);
  if (
    !parts.length ||
    parts.length > GROUP_SIZE_BATCH ||
    !parts.every((part) => /^[1-9]\d{0,9}$/.test(part))
  ) {
    return Response.json({ error: 'Invalid ids' }, { status: 400 });
  }

  try {
    // Cards only show public groups; a Private group is shared by GUID only.
    const sizes = await fetchGroupSizes(parts.map(Number), {
      publicOnly: true,
    });
    return Response.json(
      { sizes },
      {
        headers: {
          // Five minutes, like the Rock cache behind it.
          'Cache-Control': 'public, max-age=300',
          'CDN-Cache-Control': 'public, max-age=300',
        },
      },
    );
  } catch {
    console.error('[group-sizes] Rock read failed', parts.length);
    return Response.json({ error: 'Group sizes unavailable' }, { status: 502 });
  }
}
