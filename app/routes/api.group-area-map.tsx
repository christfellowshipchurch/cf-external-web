import type { LoaderFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { getGoogleStaticMapUrl } from '~/lib/.server/group-area-map';

/**
 * Area map image for the group detail page (CFDP-4624). Serves Google's static
 * map for a point the detail loader signed, so the key never reaches the
 * browser and Google sees only the point the page already has.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const mapUrl = isGroupFinderV2Enabled()
    ? getGoogleStaticMapUrl(new URL(request.url).searchParams)
    : null;
  if (!mapUrl) return new Response('Not found', { status: 404 });

  let res: Response;
  try {
    res = await fetch(mapUrl);
  } catch {
    console.error('[group-area-map] Google Static Maps request failed');
    return new Response('Map unavailable', { status: 502 });
  }
  if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) {
    console.error('[group-area-map] Google Static Maps failed', res.status);
    return new Response('Map unavailable', { status: 502 });
  }

  return new Response(res.body, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/png',
      // One day, as Google sends; the CDN header lets Vercel's edge cache it too.
      'Cache-Control': 'public, max-age=86400',
      'CDN-Cache-Control': 'public, max-age=86400',
    },
  });
}
