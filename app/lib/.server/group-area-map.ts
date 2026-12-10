import { createHmac, timingSafeEqual } from 'node:crypto';

import type { GroupType } from '~/routes/group-finder/types';
import {
  AREA_MAP_HEIGHT,
  AREA_MAP_WIDTH,
  isOnlineGroup,
  type GroupAreaMap,
} from '~/routes/group-single/v2/group-detail-v2';

/** Zoom 14 fits a 1 km radius in the image with the neighbourhood around it. */
const ZOOM = 14;
/** At least 1 km, so a home rounded by up to ~750 m (CFDP-4620) is still inside. */
const AREA_RADIUS_METERS = 1000;

/**
 * Hides street names, places and parcel lines, so the map never points to a
 * house or names the street it's on.
 */
const MAP_STYLES = [
  'feature:road|element:labels|visibility:off',
  'feature:poi|visibility:off',
  'feature:transit|visibility:off',
  'feature:administrative.land_parcel|visibility:off',
];

const CENTER_RE = /^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/;

/**
 * Signs with a key derived from `ROCK_TOKEN`, which never leaves the server.
 * (The Google key can't sign: the old `/maps-embed` route redirects to a URL
 * that contains it.)
 */
function sign(center: string): string | null {
  const secret = process.env.ROCK_TOKEN;
  if (!secret) return null;
  return createHmac('sha256', `group-area-map:${secret}`)
    .update(center)
    .digest('base64url');
}

const hasPublicAddress = (type: GroupType['meetingLocationType']) =>
  type === 'Church' || type === 'Public Place';

/**
 * The "Where you'll meet" map for a group from the detail loader, or null for
 * online groups and groups without coordinates. It uses only `group._geoloc`
 * and rounds anything that may be a home to 2 decimals, as the loader already
 * does. The image URL points at our own route with that point and a signature,
 * so the Google key stays on the server and the route maps no other places.
 */
export function getGroupAreaMap(
  group: Pick<GroupType, 'meetingType' | 'meetingLocationType' | '_geoloc'>,
): GroupAreaMap | null {
  const { lat: rawLat, lng: rawLng } = group._geoloc ?? {};
  if (typeof rawLat !== 'number' || typeof rawLng !== 'number') return null;
  if (isOnlineGroup(group) || !process.env.GOOGLE_MAPS_API_KEY?.trim()) {
    return null;
  }

  const exact = hasPublicAddress(group.meetingLocationType);
  const round = (n: number) => (exact ? n : Math.round(n * 100) / 100);
  const lat = round(rawLat);
  const center = `${lat},${round(rawLng)}`;
  const sig = sign(center);
  if (!sig) return null;

  const metersPerPixel =
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** ZOOM;
  return {
    src: `/api/group-area-map?${new URLSearchParams({ center, sig })}`,
    areaRadius: exact
      ? null
      : Math.ceil((AREA_RADIUS_METERS / metersPerPixel) * 10) / 10,
  };
}

/**
 * Google Static Maps URL for the query of a URL from `getGroupAreaMap`, or
 * null when it has other params or the center or signature doesn't check out.
 * Includes the key: server only.
 */
export function getGoogleStaticMapUrl(query: URLSearchParams): string | null {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const center = query.get('center');
  const given = query.get('sig');
  // Exactly one center and one sig: extra or repeated params would only bust
  // the cache and cost a Google request each.
  if ([...query.keys()].sort().join() !== 'center,sig') return null;
  if (!key || !center || !given || !CENTER_RE.test(center)) return null;

  const expected = Buffer.from(sign(center) ?? '');
  const sig = Buffer.from(given);
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) {
    return null;
  }

  const params = new URLSearchParams({
    center,
    zoom: String(ZOOM),
    size: `${AREA_MAP_WIDTH}x${AREA_MAP_HEIGHT}`,
    scale: '2',
  });
  for (const style of MAP_STYLES) params.append('style', style);
  params.set('key', key);
  return `https://maps.googleapis.com/maps/api/staticmap?${params}`;
}
