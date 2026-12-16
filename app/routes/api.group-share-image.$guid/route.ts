import type { LoaderFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { DEFAULT_META_IMAGE } from '~/lib/meta-utils';
import { fetchGroupDetailFromRock } from '~/routes/group-single/group-detail-rock.server';

/**
 * Share preview image for a group link (CFDP-4636, Groups Finder 2.0): a
 * 1200×630 PNG with the group's name, day, area, campus and leader photos, in
 * a finder card color picked by its id. Anything that stops the card sends the
 * site's default preview image instead.
 */
export async function loader({ params, request }: LoaderFunctionArgs) {
  if (!isGroupFinderV2Enabled()) {
    return new Response('Not found', { status: 404 });
  }
  const fallback = Response.redirect(
    new URL(DEFAULT_META_IMAGE, request.url).toString(),
    302,
  );

  const detail = await fetchGroupDetailFromRock(params.guid ?? '');
  if (!detail?.group) return fallback;

  try {
    // Loaded here so its ~4 MB of inlined wasm and fonts stays out of every
    // other page's cold start.
    const { renderShareCard } = await import('./share-card.server');
    const { png, complete } = await renderShareCard(detail.group);
    // A day, like the area map; five minutes when a photo failed to load.
    const cache = `public, max-age=${complete ? 86400 : 300}`;
    return new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': cache,
        'CDN-Cache-Control': cache,
      },
    });
  } catch (error) {
    console.error(
      '[group-share-image] render failed',
      error instanceof Error ? error.message : 'unknown',
    );
    return fallback;
  }
}
