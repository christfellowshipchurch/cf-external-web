import { createHmac, timingSafeEqual } from 'node:crypto';

import type { GroupType } from '~/routes/group-finder/types';
import {
  AREA_MAP_HEIGHT,
  AREA_MAP_WIDTH,
  isOnlineGroup,
  type GroupAreaMap,
} from '~/routes/group-single/v2/group-detail-v2';

/**
 * Radius of the dashed circle around a home (CFDP-4662). Keep it well over
 * ~750 m, the most CFDP-4620's rounding can move a home, so the home is always
 * inside. The map zooms to fit it, so this is the only value to change.
 */
const AREA_RADIUS_METERS = 2500;
/**
 * Largest circle in image pixels, just inside the image's top and bottom, so
 * the zoom holds across Florida (up to about 33° N).
 */
const MAX_AREA_RADIUS_PX = AREA_MAP_HEIGHT / 2 - 4;
/** Churches and public places get a pin at street level. */
const PIN_ZOOM = 14;

/** Web Mercator metres per image pixel at a latitude and zoom. */
const metersPerPixel = (lat: number, zoom: number) =>
  (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

/** The closest zoom that still shows the whole circle. */
const zoomFor = (lat: number) =>
  Math.floor(
    Math.log2(
      (metersPerPixel(lat, 0) * MAX_AREA_RADIUS_PX) / AREA_RADIUS_METERS,
    ),
  );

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
const ZOOM_RE = /^\d{1,2}$/;

/**
 * Signs with a key derived from `ROCK_TOKEN`, which never leaves the server.
 * (The Google key can't sign: the old `/maps-embed` route redirects to a URL
 * that contains it.) The zoom is in the URL and signed, so a new radius gets
 * new URLs instead of a day of cached images at the old zoom.
 */
function sign(center: string, zoom: string): string | null {
  const secret = process.env.ROCK_TOKEN;
  if (!secret) return null;
  return createHmac('sha256', `group-area-map:${secret}`)
    .update(`${center}|${zoom}`)
    .digest('base64url');
}

const hasPublicAddress = (type: GroupType['meetingLocationType']) =>
  type === 'Church' || type === 'Public Place';

/**
 * The "Where you'll meet" map for a group from the detail loader, or null for
 * online groups and groups without coordinates. It uses only `group._geoloc`
 * and rounds anything that may be a home to 2 decimals, as the loader already
 * does. The image URL points at our own route with that point, the zoom and a
 * signature, so the Google key stays on the server and the route maps no
 * other places.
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
  const zoom = exact ? PIN_ZOOM : zoomFor(lat);
  const sig = sign(center, String(zoom));
  if (!sig) return null;

  return {
    src: `/api/group-area-map?${new URLSearchParams({ center, zoom: String(zoom), sig })}`,
    areaRadius: exact
      ? null
      : Math.ceil((AREA_RADIUS_METERS / metersPerPixel(lat, zoom)) * 10) / 10,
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
  const zoom = query.get('zoom');
  const given = query.get('sig');
  // Exactly one of each: extra or repeated params would only bust the cache
  // and cost a Google request each.
  if ([...query.keys()].sort().join() !== 'center,sig,zoom') return null;
  if (!key || !center || !zoom || !given) return null;
  if (!CENTER_RE.test(center) || !ZOOM_RE.test(zoom)) return null;

  const expected = Buffer.from(sign(center, zoom) ?? '');
  const sig = Buffer.from(given);
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) {
    return null;
  }

  const params = new URLSearchParams({
    center,
    zoom,
    size: `${AREA_MAP_WIDTH}x${AREA_MAP_HEIGHT}`,
    scale: '2',
  });
  for (const style of MAP_STYLES) params.append('style', style);
  params.set('key', key);
  return `https://maps.googleapis.com/maps/api/staticmap?${params}`;
}
