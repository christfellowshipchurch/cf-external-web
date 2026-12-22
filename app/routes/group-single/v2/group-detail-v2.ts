import { RockCampuses } from '~/lib/rock-config';
import {
  formatDistanceMiles,
  formatGroupCardSchedule,
  roundMiles,
} from '~/routes/group-finder/v2/components/group-hit-v2.component';
import {
  formatCampusLabel,
  isOnlineCampus,
} from '~/routes/group-finder/v2/group-campuses';
import {
  GROUP_FINDER_COPY,
  type GroupFinderCopy,
} from '~/routes/group-finder/v2/group-finder-copy';
import { formatMeetingCity } from '~/routes/group-finder/v2/meeting-city';
import {
  type GroupLeaderHit,
  type GroupType,
  splitGroupTopics,
} from '~/routes/group-finder/types';

export {
  formatCampusLabel,
  formatDistanceMiles,
  formatGroupCardSchedule,
  isOnlineCampus,
};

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

type GroupAreaHit = Pick<
  GroupType,
  'meetingType' | 'meetingLocation' | 'meetingLocationType' | 'campusName'
>;

/**
 * The area a group meets in, never an address: the meeting city, or the
 * campus for groups that meet at church. Null when unknown or online.
 */
export function getGroupArea(
  hit: GroupAreaHit,
): { kind: 'near' | 'at'; place: string } | null {
  if (isOnlineGroup(hit)) return null;
  const city = formatMeetingCity(hit.meetingLocation);
  if (city) return { kind: 'near', place: city };
  const campus = hit.campusName?.trim();
  if (hit.meetingLocationType === 'Church' && campus) {
    return { kind: 'at', place: formatCampusLabel(campus) };
  }
  return null;
}

/** "Near Stuart" or "At Stuart Campus"; null when unknown or online. */
export function getGroupAreaLabel(
  hit: GroupAreaHit,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string | null {
  const area = getGroupArea(hit);
  if (!area) return null;
  return area.kind === 'near'
    ? copy.detail.near(area.place)
    : copy.detail.atCampus(area.place);
}

/** How the address (or video link) reaches people, by where the group meets. */
export function getGroupPrivacyNote(
  hit: Pick<GroupType, 'meetingType' | 'meetingLocationType' | 'leaders'>,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  return copy.detail.privacyNote(
    formatLeaderNames(hit.leaders),
    hit.leaders?.length ?? 0,
    isOnlineGroup(hit)
      ? 'online'
      : hit.meetingLocationType === 'Home'
        ? 'home'
        : hit.meetingLocationType === 'Public Place'
          ? 'public'
          : 'other',
  );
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
 * Miles (rounded like the cards) from the search's starting point (the
 * `lat`/`lng` in the card's `from` param) to the group. Null without a
 * starting point, for online groups, or when the group has no coordinates.
 */
export function getGroupDistanceMiles(
  hit: Pick<GroupType, 'meetingType' | '_geoloc'>,
  from: string | null | undefined,
): number | null {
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
  return roundMiles(
    distanceMeters({ lat, lng }, { lat: geo.lat, lng: geo.lng }),
  );
}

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
export function getGlanceTiles(
  hit: GroupType,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): GlanceTile[] {
  const tiles: GlanceTile[] = [];
  const glance = copy.detail.glance;

  const day = hit.meetingDay?.trim() ?? '';
  const dayTitle = WEEKDAYS.includes(day)
    ? copy.card.days(day)
    : day && day !== 'Not Specified'
      ? day
      : '';
  const time = formatMeetingTime(hit.meetingTime);
  const frequency = glance.frequency[hit.meetingFrequency] ?? '';
  if (dayTitle || time) {
    tiles.push({
      key: 'when',
      label: glance.when,
      title: dayTitle || time,
      detail: [dayTitle ? time : '', frequency].filter(Boolean).join(' · '),
    });
  }

  const groupFor = hit.groupFor?.trim();
  const ages = formatAgeRange(hit.minMaxAge, copy);
  const peopleWhoAre = splitGroupTopics(hit.peopleWhoAre);
  if (groupFor || ages || peopleWhoAre.length) {
    tiles.push({
      key: 'who',
      label: glance.who,
      title: copy.valueLabel(groupFor || 'Anyone'),
      detail: [ages, ...peopleWhoAre.map(copy.valueLabel)]
        .filter(Boolean)
        .join(' · '),
    });
  }

  // The child care description is the leader's own text, so it stays as is.
  tiles.push({
    key: 'kids',
    label: glance.kids,
    title: hit.adultsOnly === 'True' ? glance.adultsOnly : glance.kidsWelcome,
    detail: hit.childCareDescription?.trim() ?? '',
  });

  const language = hit.language?.trim();
  if (language) {
    tiles.push({
      key: 'language',
      label: glance.language,
      title: copy.valueLabel(language),
      detail: '',
    });
  }

  return tiles;
}

/** Rock's "25 to 60" / "25-60" -> "Ages 25–60"; free text passes through. */
export function formatAgeRange(
  raw: string | null | undefined,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  const match = value.match(/^(\d+)\s*(?:to|-|–)\s*(\d+)$/i);
  return match ? copy.detail.glance.ages(match[1], match[2]) : value;
}

/** "Women · ages 25–60", for the Next meeting card's member row. */
export function getAudienceLine(
  hit: Pick<GroupType, 'groupFor' | 'minMaxAge'>,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  const ages = formatAgeRange(hit.minMaxAge, copy);
  return [
    copy.valueLabel(hit.groupFor?.trim() || 'Anyone'),
    ages.charAt(0).toLowerCase() + ages.slice(1),
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * "Then every Tuesday", for under the next meeting's date. The weekday comes
 * from that date, since the group's own day field can disagree with its schedule.
 */
export function formatRepeats(
  nextMeetingDate: string,
  frequency: GroupType['meetingFrequency'],
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  const day = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(nextMeetingDate));
  return copy.detail.repeats(day, frequency);
}

/** "NA" from Nina Alvarez, for a leader with no photo. */
export function getLeaderInitials(
  leader: Pick<GroupLeaderHit, 'firstName' | 'lastName'>,
): string {
  return [leader.firstName, leader.lastName]
    .map((name) => [...(name?.trim() ?? '')][0] ?? '')
    .join('')
    .toUpperCase();
}

/** "Tuesday, Dec 2" from `2026-12-02`; read as a calendar date, not a moment. */
export function formatMeetingDate(
  isoDate: string,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(copy.detail.dateLocale, {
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
