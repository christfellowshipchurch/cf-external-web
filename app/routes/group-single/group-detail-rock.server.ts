import { fetchRockEntityByGuid } from '~/lib/.server/fetch-rock-v2';
import {
  fetchGroupMembers as fetchRockGroupMembers,
  fetchGroups,
  fetchSchedules,
} from '~/lib/.server/rock-people-groups';
import camelCase from 'lodash/camelCase';

import { TTL } from '~/lib/.server/fetch-rock-data';
import { escapeOData } from '~/lib/.server/rock-utils';
import type {
  GroupLeaderHit,
  GroupMeetingDay,
  GroupMeetingFrequency,
  GroupMeetingLocationType,
  GroupMeetingType,
  GroupType,
} from '~/routes/group-finder/types';
import {
  type GroupSize,
  groupSizeFromCount,
} from '~/routes/group-finder/v2/group-size';

/**
 * Rock "Groups - Adult" (the Group Finder type). Other group types — families,
 * serving teams, security roles — must not load on this public page even when
 * someone has a GUID.
 */
export const GROUP_FINDER_GROUP_TYPE_ID = 31;

/**
 * Public-facing leader roles for Group Finder (type 31): Group Leader (50) and
 * Group Co-Leader (47). GraphQL `people(role: LEADER)` is `IsLeader` minus
 * Group Coach (`GroupRoleId ne 49`). Campus Hub Leader (48) and Group Coach
 * (49) are staff who create/manage the group in Rock — not shown here.
 */
export const GROUP_FINDER_LEADER_ROLE_IDS = [50, 47] as const;

const GROUP_FINDER_STAFF_ROLE_IDS = new Set([48, 49]);

const PUBLIC_LEADER_ROLE_NAMES = new Set(['group leader', 'group co-leader']);

const ROCK_GUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AttrEntry = {
  value?: string;
  valueFormatted?: string;
};

type AttrBag = Record<string, AttrEntry | undefined>;

type RockCampus = { name?: string };

type RockGroup = {
  id?: number;
  guid?: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  isPublic?: boolean;
  isArchived?: boolean;
  isSecurityRole?: boolean;
  groupTypeId?: number;
  scheduleId?: number | null;
  campus?: RockCampus;
  attributeValues?: AttrBag;
};

type RockLocation = {
  city?: string;
  state?: string;
  postalCode?: string;
  latitude?: number | string;
  longitude?: number | string;
};

type RockSchedule = {
  iCalendarContent?: string;
};

type RockGroupRole = {
  isLeader?: boolean | string | number;
  order?: number;
  name?: string;
};

type RockPerson = {
  id?: number;
  nickName?: string;
  firstName?: string;
  lastName?: string;
  photoId?: number | string | null;
  photo?: { guid?: string } | null;
};

type RockGroupMember = {
  groupMemberStatus?: number | string;
  isArchived?: boolean;
  groupRoleId?: number | string;
  groupRole?: RockGroupRole;
  person?: RockPerson;
};

export type GroupDetailFromRock = {
  group: GroupType;
  /** Rock `IsPublic`. False means the group is unlisted (direct link only). */
  isPublic: boolean;
  /** Next date the schedule meets, `YYYY-MM-DD` (Eastern), or null. */
  nextMeetingDate: string | null;
  /** The schedule ends on `nextMeetingDate`. */
  isLastMeeting: boolean;
  /** Spec 4 member range; null when not asked for or the read failed. */
  groupSize: GroupSize | null;
};

export function isRockGroupGuid(value: string): boolean {
  return ROCK_GUID_RE.test(value.trim());
}

export function normalizeGroupGuid(value: string): string {
  return value.trim().toUpperCase();
}

function attrKeysRock(keys: string[]): string[] {
  const out: string[] = [];
  for (const key of keys) {
    out.push(key, camelCase(key), key.charAt(0).toLowerCase() + key.slice(1));
  }
  return [...new Set(out)];
}

function readAttrEntry(
  attrs: AttrBag | undefined,
  keys: string[],
): AttrEntry | undefined {
  if (!attrs) return undefined;
  for (const k of attrKeysRock(keys)) {
    const e = attrs[k];
    if (!e) continue;
    const hasValue = e.value != null && String(e.value).trim() !== '';
    const hasFormatted =
      e.valueFormatted != null && String(e.valueFormatted).trim() !== '';
    if (hasValue || hasFormatted) return e;
  }
  return undefined;
}

function readAttr(
  attrs: AttrBag | undefined,
  keys: string[],
): string | undefined {
  const e = readAttrEntry(attrs, keys);
  const v = e?.value;
  if (v != null && String(v).trim() !== '') return String(v).trim();
  return undefined;
}

function readAttrFormatted(
  attrs: AttrBag | undefined,
  keys: string[],
): string | undefined {
  const e = readAttrEntry(attrs, keys);
  const f = e?.valueFormatted;
  if (f != null && String(f).trim() !== '') return String(f).trim();
  const v = e?.value;
  if (v != null && String(v).trim() !== '') return String(v).trim();
  return undefined;
}

function unwrapOne<T>(raw: unknown): T | null {
  if (raw == null) return null;
  if (Array.isArray(raw)) {
    const first = raw[0];
    return first && typeof first === 'object' ? (first as T) : null;
  }
  return typeof raw === 'object' ? (raw as T) : null;
}

function asList<T>(raw: unknown): T[] {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw as T[];
  return [raw as T];
}

function splitFormattedList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function isActiveMemberStatus(status: number | string | undefined): boolean {
  return status === 1 || status === 'Active';
}

function formatCityStateZip(location: RockLocation): string {
  const city = (location.city ?? '').trim();
  const state = (location.state ?? '').trim();
  const zip = (location.postalCode ?? '').trim();
  if (!city) return '';
  if (!state) return city;
  return zip ? `${city}, ${state} ${zip}` : `${city}, ${state}`;
}

function toFiniteNumber(value: number | string | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Algolia stores `10:00AM EST`; the detail UI strips the zone and appends ET. */
function formatMeetingTimeFromIcal(iCal: string): string {
  const match = iCal.match(/DTSTART[^:]*:(\d{8})T(\d{6})/i);
  if (!match) return '';
  const hours = Number(match[2].slice(0, 2));
  const minutes = match[2].slice(2, 4);
  if (!Number.isFinite(hours)) return '';
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes}${ampm} EST`;
}

function meetingFrequencyFromIcal(iCal: string): GroupMeetingFrequency | '' {
  const rrule = iCal.match(/RRULE:([^\r\n]+)/i)?.[1] ?? '';
  if (!rrule) return 'Once';

  const freq = rrule.match(/FREQ=([A-Z]+)/i)?.[1]?.toUpperCase() ?? '';
  const interval = Number(rrule.match(/INTERVAL=(\d+)/i)?.[1] ?? '1');

  if (freq === 'DAILY') return 'Daily';
  if (freq === 'MONTHLY') return 'Monthly';
  if (freq === 'WEEKLY' && interval === 2) return 'Bi-Weekly';
  if (freq === 'WEEKLY') return 'Weekly';
  return 'Once';
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ICAL_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** How far ahead to look for the next meeting. */
const NEXT_MEETING_HORIZON_DAYS = 400;

/** `20261202` or `20261202T180000` -> that calendar date as a UTC-midnight timestamp. */
function icalDate(value: string): number | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Dates listed on every `RDATE` or `EXDATE` line. */
function icalDateList(iCal: string, property: 'RDATE' | 'EXDATE'): number[] {
  const lines = iCal.match(new RegExp(`^${property}[^:]*:.+$`, 'gim')) ?? [];
  return lines
    .flatMap((line) => line.slice(line.indexOf(':') + 1).split(','))
    .map((value) => icalDate(value.trim()))
    .filter((value): value is number => value != null);
}

/** Today's date and time on the church's clock (Rock schedules are Eastern). */
function easternNow(now: Date): { day: number; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return {
    day: Date.UTC(
      Number(part('year')),
      Number(part('month')) - 1,
      Number(part('day')),
    ),
    time: `${part('hour')}${part('minute')}${part('second')}`,
  };
}

/**
 * Next date a Rock schedule meets, as `YYYY-MM-DD` (Eastern), or null when the
 * schedule has ended or has no date in the next ~13 months. Reads DTSTART,
 * RDATE, EXDATE and an RRULE of DAILY, WEEKLY or MONTHLY with INTERVAL, BYDAY,
 * BYMONTHDAY, UNTIL and COUNT. Today counts until the start time has passed.
 * EXDATE removes dates from both the rule and RDATE.
 * Not supported: BYSETPOS, negative BYMONTHDAY, and BYDAY on a DAILY rule.
 */
export function nextMeetingDateFromIcal(
  rawICal: string,
  now: Date = new Date(),
): string | null {
  // RFC 5545 folds long lines; a continuation line starts with a space or tab.
  const iCal = rawICal.replace(/\r?\n[ \t]/g, '');
  const dtstart = iCal.match(/DTSTART[^:]*:(\d{8})(?:T(\d{6}))?/i);
  const startDay = dtstart ? icalDate(dtstart[1]) : null;
  if (startDay == null) return null;
  const startTime = dtstart?.[2] ?? '000000';

  const today = easternNow(now);
  const firstDay = today.time < startTime ? today.day : today.day + DAY_MS;
  const lastDay = firstDay + NEXT_MEETING_HORIZON_DAYS * DAY_MS;

  const rrule = iCal.match(/^RRULE:(.+)$/im)?.[1] ?? '';
  const rule = (key: string) =>
    rrule.match(new RegExp(`(?:^|;)${key}=([^;]+)`, 'i'))?.[1]?.trim() ?? '';
  const freq = rule('FREQ').toUpperCase();
  const interval = Math.max(1, Number(rule('INTERVAL')) || 1);
  const until = icalDate(rule('UNTIL'));
  const count = Number(rule('COUNT')) || null;
  const byDay = rule('BYDAY')
    .split(',')
    .map((value) =>
      value
        .trim()
        .toUpperCase()
        .match(/^([+-]?\d+)?([A-Z]{2})$/),
    )
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({
      nth: m[1] ? Number(m[1]) : null,
      weekday: ICAL_WEEKDAYS.indexOf(m[2]),
    }));
  const byMonthDay = rule('BYMONTHDAY')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const exdates = new Set(icalDateList(iCal, 'EXDATE'));

  const start = new Date(startDay);
  // Weeks start on Monday (iCal WKST default).
  const weekStart = (day: number) =>
    day - ((new Date(day).getUTCDay() + 6) % 7) * DAY_MS;

  const inRule = (day: number): boolean => {
    const date = new Date(day);
    const weekday = date.getUTCDay();
    if (freq === 'DAILY') {
      return Math.round((day - startDay) / DAY_MS) % interval === 0;
    }
    if (freq === 'WEEKLY') {
      const weekdays = byDay.length
        ? byDay.map((d) => d.weekday)
        : [start.getUTCDay()];
      const weeks = Math.round(
        (weekStart(day) - weekStart(startDay)) / (7 * DAY_MS),
      );
      return weekdays.includes(weekday) && weeks % interval === 0;
    }
    if (freq === 'MONTHLY') {
      const months =
        (date.getUTCFullYear() - start.getUTCFullYear()) * 12 +
        date.getUTCMonth() -
        start.getUTCMonth();
      if (months % interval !== 0) return false;
      const dayOfMonth = date.getUTCDate();
      if (byMonthDay.length) return byMonthDay.includes(dayOfMonth);
      if (byDay.length) {
        const daysInMonth = new Date(
          Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
        ).getUTCDate();
        const nthFromStart = Math.ceil(dayOfMonth / 7);
        const nthFromEnd = -Math.ceil((daysInMonth - dayOfMonth + 1) / 7);
        return byDay.some(
          (d) =>
            d.weekday === weekday &&
            (d.nth == null || d.nth === nthFromStart || d.nth === nthFromEnd),
        );
      }
      return dayOfMonth === start.getUTCDate();
    }
    return false;
  };

  let next: number | null = null;
  if (freq) {
    // COUNT is counted from DTSTART, so walk from there; otherwise from today.
    let seen = 0;
    for (
      let day = count ? startDay : Math.max(startDay, firstDay);
      day <= lastDay && (until == null || day <= until);
      day += DAY_MS
    ) {
      if (!inRule(day)) continue;
      seen += 1;
      if (count && seen > count) break;
      if (day >= firstDay && !exdates.has(day)) {
        next = day;
        break;
      }
    }
  } else if (startDay >= firstDay && !exdates.has(startDay)) {
    next = startDay;
  }

  for (const day of icalDateList(iCal, 'RDATE')) {
    if (
      day >= firstDay &&
      day <= lastDay &&
      !exdates.has(day) &&
      (next == null || day < next)
    ) {
      next = day;
    }
  }

  return next == null ? null : new Date(next).toISOString().slice(0, 10);
}

/** True when the schedule has no date after `date` (`YYYY-MM-DD`). */
export function isLastMeetingDate(iCal: string, date: string): boolean {
  // Late that evening on the church's clock, so that day's meeting is over.
  return (
    nextMeetingDateFromIcal(iCal, new Date(`${date}T23:59:59-05:00`)) == null
  );
}

function parseSchedule(schedule: RockSchedule | null): {
  meetingFrequency: GroupMeetingFrequency | '';
  meetingTime: string;
  nextMeetingDate: string | null;
  isLastMeeting: boolean;
} {
  const iCal = schedule?.iCalendarContent ?? '';
  if (!iCal.trim()) {
    return {
      meetingFrequency: '',
      meetingTime: '',
      nextMeetingDate: null,
      isLastMeeting: false,
    };
  }
  const nextMeetingDate = nextMeetingDateFromIcal(iCal);
  return {
    meetingFrequency: meetingFrequencyFromIcal(iCal),
    meetingTime: formatMeetingTimeFromIcal(iCal),
    nextMeetingDate,
    isLastMeeting:
      nextMeetingDate != null && isLastMeetingDate(iCal, nextMeetingDate),
  };
}

// Rock marks live finder groups Unreviewed, so only an explicit Pending or
// Denied status hides a public group, matching what the finder lists.
const BLOCKED_APPROVAL_STATUSES = new Set(['pending', 'denied']);

function isApprovedForPublicDetail(attrs: AttrBag | undefined): boolean {
  const formatted = readAttrFormatted(attrs, ['ApprovalStatus']);
  if (!formatted) return true;
  return !BLOCKED_APPROVAL_STATUSES.has(formatted.trim().toLowerCase());
}

function coverImageFromGuid(guid: string | undefined): GroupType['coverImage'] {
  const uri =
    guid && ROCK_GUID_RE.test(guid)
      ? `${cloudFrontOrigin()}/GetImage.ashx?guid=${guid}`
      : '';
  return { sources: [{ uri: uri || '' }] };
}

const ROCK_IMAGE_ORIGIN = 'https://cloudfront.christfellowship.church';

/**
 * CLOUDFRONT is sometimes the host and sometimes already `.../GetImage.ashx`.
 * Strip the handler so callers can append it once.
 */
function cloudFrontOrigin(): string {
  return (process.env.CLOUDFRONT?.trim() || ROCK_IMAGE_ORIGIN)
    .replace(/\/$/, '')
    .replace(/\/GetImage\.ashx$/i, '');
}

function rockGetImageUrl(opts: { guid: string } | { id: number }): string {
  const origin = cloudFrontOrigin();
  if ('guid' in opts) {
    // Algolia group-finder photos include format=jpg (legacy Images.js).
    return `${origin}/GetImage.ashx?guid=${opts.guid}&format=jpg`;
  }
  return `${origin}/GetImage.ashx?id=${opts.id}`;
}

/**
 * The desktop group bar only renders avatars when `photo.sources[0].uri` is
 * set. Prefer the BinaryFile guid (Algolia shape); fall back to PhotoId.
 */
function leaderPhoto(person: RockPerson): GroupLeaderHit['photo'] {
  const guid = person.photo?.guid?.trim();
  if (guid && ROCK_GUID_RE.test(guid)) {
    return { sources: [{ uri: rockGetImageUrl({ guid }) }] };
  }
  const photoId = toFiniteNumber(person.photoId ?? undefined);
  if (photoId != null && photoId > 0) {
    return { sources: [{ uri: rockGetImageUrl({ id: photoId }) }] };
  }
  return undefined;
}

async function fetchSchedule(
  scheduleId: number | null | undefined,
): Promise<RockSchedule | null> {
  if (scheduleId == null || !Number.isFinite(scheduleId) || scheduleId <= 0) {
    return null;
  }
  try {
    const raw = await fetchSchedules({
      endpoint: 'Schedules',
      queryParams: {
        $filter: `Id eq ${scheduleId}`,
        $top: '1',
      },
      ttl: TTL.NONE,
    });
    return unwrapOne<RockSchedule>(raw);
  } catch {
    return null;
  }
}

async function fetchMeetingLocation(locationGuid: string | undefined): Promise<{
  meetingLocation: string;
  geoloc: GroupType['_geoloc'];
}> {
  if (!locationGuid || !ROCK_GUID_RE.test(locationGuid)) {
    return { meetingLocation: '', geoloc: null };
  }
  try {
    // Latitude/Longitude are computed, so v2 reads the whole record by Guid.
    const location = await fetchRockEntityByGuid<RockLocation>({
      v2Model: 'locations',
      guid: locationGuid,
      ttl: TTL.NONE,
    });
    if (!location) return { meetingLocation: '', geoloc: null };

    const lat = toFiniteNumber(location.latitude);
    const lng = toFiniteNumber(location.longitude);
    return {
      meetingLocation: formatCityStateZip(location),
      geoloc: lat != null && lng != null ? { lat, lng } : null,
    };
  } catch {
    return { meetingLocation: '', geoloc: null };
  }
}

function groupMembersFilter(groupId: number, leaderRolesOnly: boolean): string {
  // GroupMemberStatus is an Edm.String enum. `eq 1` 400s and drops leaders.
  const active = `GroupId eq ${groupId} and GroupMemberStatus eq 'Active'`;
  if (!leaderRolesOnly) return active;
  const roles = GROUP_FINDER_LEADER_ROLE_IDS.map(
    (id) => `GroupRoleId eq ${id}`,
  ).join(' or ');
  return `${active} and (${roles})`;
}

/**
 * Spec 4 range for each Group Finder group in `groupIds` (CFDP-4608), from two
 * cached reads that run together: the ids that are live Group Finder groups,
 * and one row per active, non-archived member holding only its `GroupId`, so
 * no names leave Rock. Leaders count toward the total for now (open question
 * for the groups team). Other ids are left out. Throws when Rock fails.
 */
export async function fetchGroupSizes(
  groupIds: number[],
  /** Leave out Private groups, for callers that don't hold the group's GUID. */
  { publicOnly = false }: { publicOnly?: boolean } = {},
): Promise<Record<number, GroupSize>> {
  const ids = [...new Set(groupIds)]
    .filter((id) => Number.isInteger(id) && id > 0)
    .sort((a, b) => a - b);
  if (!ids.length) return {};
  const anyId = (field: string) =>
    `(${ids.map((id) => `${field} eq ${id}`).join(' or ')})`;

  const [groups, members] = await Promise.all([
    fetchGroups({
      endpoint: 'Groups',
      queryParams: {
        $filter: `${anyId('Id')} and GroupTypeId eq ${GROUP_FINDER_GROUP_TYPE_ID} and IsActive eq true and IsArchived eq false${publicOnly ? ' and IsPublic eq true' : ''}`,
        $select: 'Id',
      },
      ttl: TTL.SHORT,
    }),
    fetchRockGroupMembers({
      endpoint: 'GroupMembers',
      queryParams: {
        $filter: `${anyId('GroupId')} and GroupMemberStatus eq 'Active' and IsArchived eq false`,
        $select: 'GroupId',
      },
      ttl: TTL.SHORT,
    }),
  ]);

  const counts = new Map<number, number>();
  for (const group of asList<{ id?: number | string }>(groups)) {
    const id = toFiniteNumber(group.id);
    if (id != null && ids.includes(id)) counts.set(id, 0);
  }
  for (const member of asList<{ groupId?: number | string }>(members)) {
    const id = toFiniteNumber(member.groupId);
    if (id != null && counts.has(id)) counts.set(id, counts.get(id)! + 1);
  }
  return Object.fromEntries(
    [...counts].map(([id, count]) => [id, groupSizeFromCount(count)]),
  );
}

async function fetchGroupMembers(
  groupId: number,
  expandPhoto: boolean,
  leaderRolesOnly: boolean,
): Promise<RockGroupMember[]> {
  const raw = await fetchRockGroupMembers({
    endpoint: 'GroupMembers',
    queryParams: {
      $filter: groupMembersFilter(groupId, leaderRolesOnly),
      $expand: expandPhoto ? 'Person/Photo,GroupRole' : 'Person,GroupRole',
    },
    ttl: TTL.NONE,
  });
  return asList<RockGroupMember>(raw);
}

/**
 * Public Group Detail avatars are Group Leader / Co-Leader only. `IsLeader` is
 * too broad: Coach and Campus Hub Leader manage the group in Rock.
 */
function isPublicFacingLeader(member: RockGroupMember): boolean {
  const roleId = toFiniteNumber(member.groupRoleId);
  if (roleId != null && GROUP_FINDER_STAFF_ROLE_IDS.has(roleId)) return false;
  if (
    roleId != null &&
    (GROUP_FINDER_LEADER_ROLE_IDS as readonly number[]).includes(roleId)
  ) {
    return true;
  }
  const name = (member.groupRole?.name ?? '').trim().toLowerCase();
  return PUBLIC_LEADER_ROLE_NAMES.has(name);
}

async function fetchLeaders(groupId: number): Promise<GroupLeaderHit[]> {
  try {
    let members: RockGroupMember[];
    try {
      members = await fetchGroupMembers(groupId, true, true);
    } catch {
      try {
        members = await fetchGroupMembers(groupId, false, true);
      } catch {
        members = await fetchGroupMembers(groupId, true, false);
      }
    }
    const leaders = members
      .filter(
        (member) =>
          isPublicFacingLeader(member) &&
          member.isArchived !== true &&
          isActiveMemberStatus(member.groupMemberStatus),
      )
      .sort((a, b) => (a.groupRole?.order ?? 99) - (b.groupRole?.order ?? 99));

    const result: GroupLeaderHit[] = [];
    for (const member of leaders) {
      const person = member.person;
      if (!person) continue;
      const firstName = (person.nickName || person.firstName || '').trim();
      const lastName = (person.lastName || '').trim();
      if (!firstName && !lastName) continue;
      result.push({
        id: person.id ?? firstName,
        firstName,
        lastName,
        photo: leaderPhoto(person),
      });
    }
    return result;
  } catch {
    return [];
  }
}

function mapGroup(
  row: RockGroup,
  extras: {
    meetingFrequency: GroupMeetingFrequency | '';
    meetingTime: string;
    meetingLocation: string;
    geoloc: GroupType['_geoloc'];
    leaders: GroupLeaderHit[];
  },
): GroupType {
  const attrs = row.attributeValues;
  const groupGuid = normalizeGroupGuid(String(row.guid ?? ''));
  const groupId = row.id;
  const meetingLocationType = (readAttrFormatted(attrs, [
    'MeetingLocationType',
  ]) ?? '') as GroupMeetingLocationType | '';
  const meetingDay = (readAttrFormatted(attrs, [
    'DayoftheWeek',
    'DayOfTheWeek',
  ]) ?? '') as GroupMeetingDay | '';
  const meetingType = (readAttr(attrs, ['MeetingType']) ||
    readAttrFormatted(attrs, ['MeetingType']) ||
    '') as GroupMeetingType;
  const adultsOnlyRaw = (
    readAttr(attrs, ['AdultsOnly']) ?? 'False'
  ).toLowerCase();
  const adultsOnly: GroupType['adultsOnly'] =
    adultsOnlyRaw === 'true' || adultsOnlyRaw === '1' ? 'True' : 'False';

  const peopleWhoAre = splitFormattedList(
    readAttrFormatted(attrs, ['NewPeopleWho']),
  );
  const topics = splitFormattedList(readAttrFormatted(attrs, ['GroupTopic']));

  return {
    objectID: groupId != null ? String(groupId) : groupGuid,
    groupGuid,
    groupId,
    title: (typeof row.name === 'string' ? row.name.trim() : '') || 'Group',
    summary:
      (typeof row.description === 'string' ? row.description.trim() : '') || '',
    campusName:
      (typeof row.campus?.name === 'string' ? row.campus.name.trim() : '') ||
      '',
    classType: readAttrFormatted(attrs, ['ClassType']) ?? '',
    coverImage: coverImageFromGuid(readAttr(attrs, ['Image'])),
    meetingLocationType,
    meetingLocation: extras.meetingLocation,
    meetingDay,
    meetingTime: extras.meetingTime,
    meetingType,
    meetingFrequency: extras.meetingFrequency as GroupMeetingFrequency,
    adultsOnly,
    childCareDescription:
      readAttrFormatted(attrs, ['ChildcareDescription']) ?? '',
    leaders: extras.leaders.length > 0 ? extras.leaders : null,
    groupFor: (readAttrFormatted(attrs, ['PeopleGroupType']) ??
      '') as GroupType['groupFor'],
    peopleWhoAre:
      peopleWhoAre.length > 0
        ? (peopleWhoAre as GroupType['peopleWhoAre'])
        : undefined,
    language: (readAttr(attrs, ['Language']) ||
      readAttrFormatted(attrs, ['Language']) ||
      '') as GroupType['language'],
    topics,
    minMaxAge: readAttrFormatted(attrs, ['AgeRange']) ?? '',
    _geoloc: hasPublicAddress(meetingLocationType)
      ? extras.geoloc
      : coarsenGeoloc(extras.geoloc),
  };
}

/** Churches and public places have public addresses; anything else may be a home. */
function hasPublicAddress(type: GroupMeetingLocationType | ''): boolean {
  return type === 'Church' || type === 'Public Place';
}

/**
 * Two decimals (about 1 km) is enough for "2.4 mi away" but can't point to a
 * house, so a possible home's exact coordinates never reach the browser.
 */
function coarsenGeoloc(geoloc: GroupType['_geoloc']): GroupType['_geoloc'] {
  if (typeof geoloc?.lat !== 'number' || typeof geoloc.lng !== 'number') {
    return geoloc;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return { lat: round(geoloc.lat), lng: round(geoloc.lng) };
}

/**
 * Live Group Finder detail from Rock by GUID. Public and Private groups both
 * load when the GUID is known; Private groups stay out of Algolia / search.
 */
export async function fetchGroupDetailFromRock(
  groupGuid: string,
  /** `groupSize`: also read the member range (Groups Finder 2.0 only). */
  options: { groupSize?: boolean } = {},
): Promise<GroupDetailFromRock | null> {
  const trimmed = groupGuid.trim();
  if (!trimmed || !isRockGroupGuid(trimmed)) return null;

  const guid = escapeOData(trimmed);
  let raw: unknown;
  try {
    raw = await fetchGroups({
      endpoint: 'Groups',
      queryParams: {
        $filter: `Guid eq guid'${guid}' and GroupTypeId eq ${GROUP_FINDER_GROUP_TYPE_ID} and IsActive eq true and IsArchived eq false and IsSecurityRole eq false`,
        $top: '1',
        $expand: 'Campus,GroupType',
        loadAttributes: 'expanded',
      },
      ttl: TTL.NONE,
    });
  } catch {
    return null;
  }

  const row = unwrapOne<RockGroup>(raw);
  if (!row || typeof row !== 'object') return null;
  if (row.isActive === false || row.isArchived === true) return null;
  // Public groups that are Pending or Denied must stay unlisted. Private groups
  // are shared by GUID whatever their approval status.
  const isPublic = row.isPublic !== false;
  if (isPublic && !isApprovedForPublicDetail(row.attributeValues)) return null;

  const locationGuid = readAttr(row.attributeValues, ['GroupMeetingLocation']);
  const groupId = row.id;
  const [schedule, location, leaders, groupSize] = await Promise.all([
    fetchSchedule(row.scheduleId),
    fetchMeetingLocation(locationGuid),
    groupId != null ? fetchLeaders(groupId) : Promise.resolve([]),
    // A failed read hides the range rather than fail the page.
    options.groupSize && groupId != null
      ? fetchGroupSizes([groupId])
          .then((sizes) => sizes[groupId] ?? null)
          .catch(() => {
            console.error('[group-detail] Group size read failed', groupId);
            return null;
          })
      : null,
  ]);
  const { meetingFrequency, meetingTime, nextMeetingDate, isLastMeeting } =
    parseSchedule(schedule);

  return {
    group: mapGroup(row, {
      meetingFrequency,
      meetingTime,
      meetingLocation: location.meetingLocation,
      geoloc: location.geoloc,
      leaders,
    }),
    isPublic,
    nextMeetingDate,
    isLastMeeting,
    groupSize,
  };
}
