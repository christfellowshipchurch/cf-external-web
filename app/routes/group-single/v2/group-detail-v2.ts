import { RockCampuses } from '~/lib/rock-config';
import {
  formatDistanceMiles,
  formatGroupCardSchedule,
} from '~/routes/group-finder/v2/components/group-hit-v2.component';
import {
  type GroupLeaderHit,
  type GroupType,
  splitGroupTopics,
} from '~/routes/group-finder/types';

export { formatDistanceMiles, formatGroupCardSchedule };

/** Area map image size in CSS pixels (Google serves it at 2x). */
export const AREA_MAP_WIDTH = 640;
export const AREA_MAP_HEIGHT = 320;

/** The "Where you'll meet" map, built by the detail loader. */
export type GroupAreaMap = {
  /** Our image route for the point the page already has. */
  src: string;
  /** Dashed area radius in image pixels; null shows a pin (church or public place). */
  areaRadius: number | null;
};

export function isOnlineGroup(hit: Pick<GroupType, 'meetingType'>): boolean {
  const type = hit.meetingType?.trim().toLowerCase();
  return type === 'online' || type === 'virtual';
}

/** "Nina", "Nina & Jo", "Nina, Jo & Sam". */
export function formatLeaderNames(leaders: GroupLeaderHit[] | null): string {
  const names = (leaders ?? [])
    .map((leader) => leader.firstName?.trim())
    .filter(Boolean);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Card-style tags: audience (unless "Anyone"), people who are, then topics. */
export function getGroupDetailTags(
  hit: Pick<GroupType, 'groupFor' | 'peopleWhoAre' | 'topics'>,
): string[] {
  const groupFor = hit.groupFor?.trim();
  return [
    ...new Set([
      ...(groupFor && groupFor !== 'Anyone' ? [groupFor] : []),
      ...splitGroupTopics(hit.peopleWhoAre),
      ...splitGroupTopics(hit.topics),
    ]),
  ];
}

/**
 * The area a group meets in, never an address: "Near Stuart" from the meeting
 * city, or the campus for groups that meet at church. Null when unknown or online.
 */
export function getGroupAreaLabel(
  hit: Pick<
    GroupType,
    'meetingType' | 'meetingLocation' | 'meetingLocationType' | 'campusName'
  >,
): string | null {
  if (isOnlineGroup(hit)) return null;
  const city = (hit.meetingLocation ?? '').split(',')[0]?.trim();
  if (city) return `Near ${city}`;
  const campus = hit.campusName?.trim();
  if (hit.meetingLocationType === 'Church' && campus) return `At ${campus}`;
  return null;
}

/** How the address (or video link) reaches people, by where the group meets. */
export function getGroupPrivacyNote(
  hit: Pick<GroupType, 'meetingType' | 'meetingLocationType' | 'leaders'>,
): string {
  const leaders = formatLeaderNames(hit.leaders);
  const who = leaders || 'The leaders';
  const verb = (hit.leaders?.length ?? 0) === 1 ? 'shares' : 'share';
  if (isOnlineGroup(hit)) {
    return `${who} ${verb} the video link once you connect.`;
  }
  const where =
    hit.meetingLocationType === 'Home'
      ? 'Meets at a home. '
      : hit.meetingLocationType === 'Public Place'
        ? 'Meets at a public place. '
        : '';
  return `${where}${who} ${verb} the address once you connect.`;
}

/** Straight-line distance in meters between two points. */
export function distanceMeters(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

/**
 * "2.4 mi away" from the search's starting point (the `lat`/`lng` in the
 * card's `from` param) to the group. Null without a starting point, for online
 * groups, or when the group has no coordinates.
 */
export function getGroupDistanceLabel(
  hit: Pick<GroupType, 'meetingType' | '_geoloc'>,
  from: string | null | undefined,
): string | null {
  if (!from || isOnlineGroup(hit)) return null;
  const params = new URLSearchParams(from);
  const lat = Number.parseFloat(params.get('lat') ?? '');
  const lng = Number.parseFloat(params.get('lng') ?? '');
  const geo = hit._geoloc;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    typeof geo?.lat !== 'number' ||
    typeof geo?.lng !== 'number'
  ) {
    return null;
  }
  return formatDistanceMiles(
    distanceMeters({ lat, lng }, { lat: geo.lat, lng: geo.lng }),
  );
}

const FREQUENCY_LABELS: Record<string, string> = {
  Weekly: 'every week',
  'Bi-Weekly': 'every other week',
  Monthly: 'once a month',
  Daily: 'every day',
  Once: 'one time',
};

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** "6 PM" from Rock's "6:00PM EST" (reuses the card's time rules). */
export function formatMeetingTime(meetingTime: string | null | undefined) {
  return formatGroupCardSchedule('', meetingTime);
}

export type GlanceTile = {
  key: 'when' | 'who' | 'kids' | 'language';
  label: string;
  title: string;
  detail: string;
};

/** At a glance tiles; a tile with nothing to say is left out. */
export function getGlanceTiles(hit: GroupType): GlanceTile[] {
  const tiles: GlanceTile[] = [];

  const day = hit.meetingDay?.trim() ?? '';
  const dayTitle = WEEKDAYS.includes(day)
    ? `${day}s`
    : day && day !== 'Not Specified'
      ? day
      : '';
  const time = formatMeetingTime(hit.meetingTime);
  const frequency = FREQUENCY_LABELS[hit.meetingFrequency] ?? '';
  if (dayTitle || time) {
    tiles.push({
      key: 'when',
      label: 'When',
      title: dayTitle || time,
      detail: [dayTitle ? time : '', frequency].filter(Boolean).join(' · '),
    });
  }

  const groupFor = hit.groupFor?.trim();
  const ages = formatAgeRange(hit.minMaxAge);
  const peopleWhoAre = splitGroupTopics(hit.peopleWhoAre);
  if (groupFor || ages || peopleWhoAre.length) {
    tiles.push({
      key: 'who',
      label: 'Who',
      title: !groupFor || groupFor === 'Anyone' ? 'Everyone' : groupFor,
      detail: [ages, ...peopleWhoAre].filter(Boolean).join(' · '),
    });
  }

  tiles.push({
    key: 'kids',
    label: 'Kids',
    title: hit.adultsOnly === 'True' ? 'Adults only' : 'Welcome',
    detail: hit.childCareDescription?.trim() ?? '',
  });

  const language = hit.language?.trim();
  if (language) {
    tiles.push({
      key: 'language',
      label: 'Language',
      title: language,
      detail: '',
    });
  }

  return tiles;
}

/** Rock's "25 to 60" / "25-60" -> "Ages 25–60"; free text passes through. */
export function formatAgeRange(raw: string | null | undefined): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  const match = value.match(/^(\d+)\s*(?:to|-|–)\s*(\d+)$/i);
  return match ? `Ages ${match[1]}–${match[2]}` : value;
}

/** "Tuesday, Dec 2" from `2026-12-02`; read as a calendar date, not a moment. */
export function formatMeetingDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Link to the campus page, when the campus name matches a known campus. */
export function getCampusPagePath(campusName: string): string | null {
  const name = campusName?.trim();
  const campus = RockCampuses.find((c) => c.name === name);
  return campus ? `/locations/${campus.pathname}` : null;
}

/** "Port St. Lucie" -> "Port St. Lucie Campus"; online and Español names stay as they are. */
export function formatCampusLabel(campusName: string): string {
  const name = campusName?.trim() ?? '';
  if (name === 'Online') return 'Christ Fellowship Online';
  if (!name || /campus|online|español/i.test(name)) return name;
  return `${name} Campus`;
}
