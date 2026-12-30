import type { ClassHitType } from '../types';

/**
 * What the finder and the class page need to know about a class, worked out
 * from its session records in the classes index (CFDP-4693).
 *
 * All dates and times are Eastern wall-clock values. Days are held as UTC
 * midnights, so the zone of the server or browser never shifts one.
 */

const EASTERN_TIME_ZONE = 'America/New_York';
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
/**
 * How far ahead a yearless date range can start. Any further, and it's more
 * likely one that just ended than next year's.
 */
const MAX_DAYS_AHEAD = 90;

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export type ClassFormat = 'In person' | 'Online' | 'On demand';
export type ClassLanguage = 'English' | 'Español';

/** The next time one session record meets. */
export type ClassMeeting = {
  session: ClassHitType;
  /**
   * Eastern date, `YYYY-MM-DD`. Null when the session is still running but the
   * index doesn't say which weeks it meets.
   */
  date: string | null;
  /** The session's first and last day, `YYYY-MM-DD`. */
  startDate: string;
  endDate: string;
  /** Eastern start time, `HH:mm` on a 24-hour clock. Null when the index has none. */
  time: string | null;
};

export type ClassFacts = {
  pathName: string;
  /** One entry per session that isn't over, soonest first, unknown dates last. */
  meetings: ClassMeeting[];
  /** `on-demand` means on demand only; `none` means nothing is scheduled. */
  availability: 'scheduled' | 'on-demand' | 'none';
  isWorkshop: boolean;
  /** How many times the class meets, start to finish. Null when unknown. */
  sessionCount: number | null;
  formats: ClassFormat[];
  languages: ClassLanguage[];
  /** Campuses it meets at in person. Online doesn't count. */
  campusCount: number;
};

/** When a session starts, ends and repeats. Days are UTC midnights. */
export type SessionRun = {
  start: number;
  end: number;
  time: string | null;
  weekday: number;
  repeats: 'once' | 'weekly' | 'other';
  /** Weeks between meetings, counted from `start`. Null when we can't tell. */
  weeksApart: 1 | 2 | null;
};

const weekdayOf = (day: number) => new Date(day).getUTCDay();
const toIsoDate = (day: number) => new Date(day).toISOString().slice(0, 10);

const easternFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: EASTERN_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function toEastern(instant: Date): { day: number; time: string } {
  const parts = Object.fromEntries(
    easternFormatter
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  return {
    day: Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
    ),
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Reads `2027-01-05T18:30:00`. No offset means Eastern time, as Rock stores it. */
function parseDatedValue(
  value: string | null | undefined,
): { day: number; time: string | null } | null {
  const match = value
    ?.trim()
    .match(
      /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2})[\d:.]*(Z|[+-]\d{2}:?\d{2})?)?$/i,
    );
  if (!match) return null;

  const [full, date, time, offset] = match;
  const day = Date.parse(date);
  if (Number.isNaN(day)) return null;
  if (!offset) return { day, time: time ?? null };
  const instant = new Date(full);
  return Number.isNaN(instant.getTime()) ? null : toEastern(instant);
}

/** Reads the index's yearless dates, like "January 6". */
function parseMonthDay(
  value: string | null | undefined,
): { month: number; date: number } | null {
  const match = value?.trim().match(/^([a-z]+) (\d{1,2})$/i);
  const month = MONTHS.indexOf(match?.[1].toLowerCase() ?? '');
  return match && month >= 0 ? { month, date: Number(match[2]) } : null;
}

/** Reads "Tuesday at 6:30 PM" and "Once Sunday at 1:00 PM". */
function parseSchedule(schedule: string | null | undefined) {
  const text = schedule?.trim().toLowerCase() ?? '';
  const weekday = WEEKDAYS.findIndex((name) => text.includes(name));
  const clock = text.match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
  const hour = clock
    ? (Number(clock[1]) % 12) + (clock[3] === 'pm' ? 12 : 0)
    : 0;
  return {
    weekday: weekday >= 0 ? weekday : null,
    time: clock ? `${String(hour).padStart(2, '0')}:${clock[2]}` : null,
    repeats: /^once\b/.test(text)
      ? ('once' as const)
      : /^[a-z]+day at /.test(text)
        ? ('weekly' as const)
        : ('other' as const),
  };
}

/**
 * Works out which year a yearless date range belongs to.
 *
 * Of the ranges under way or starting soon, the one with both dates on the
 * class's weekday wins ("Tuesday", January 5 to December 28 is 2027), then the
 * one under way. An upcoming range doesn't count when a past year fits the
 * weekday, because then the class is over.
 */
function resolveYearlessRange(
  hit: ClassHitType,
  weekday: number | null,
  today: number,
): { start: number; end: number } | null {
  const from = parseMonthDay(hit.startDate);
  const to = parseMonthDay(hit.endDate);
  if (!from || !to) return null;

  const thisYear = new Date(today).getUTCFullYear();
  const ranges = [thisYear - 1, thisYear, thisYear + 1].map((year) => {
    const start = Date.UTC(year, from.month, from.date);
    const end = Date.UTC(year, to.month, to.date);
    return {
      start,
      end: end < start ? Date.UTC(year + 1, to.month, to.date) : end,
    };
  });

  const isCurrentOrSoon = ({ start, end }: { start: number; end: number }) =>
    end >= today && start <= today + MAX_DAYS_AHEAD * DAY_MS;
  // January 1 to December 31 is a stand-in for "all year", so the weekdays it
  // happens to fall on say nothing about the year.
  const isOnWeekday = ({ start, end }: { start: number; end: number }) =>
    !isWholeYear(hit) &&
    weekdayOf(start) === weekday &&
    weekdayOf(end) === weekday;

  const candidates = ranges.filter(isCurrentOrSoon);
  const best =
    candidates.find(isOnWeekday) ??
    candidates.find(({ start }) => start <= today);
  if (best) return best;

  const isOver = ranges.some(
    (range) => range.end < today && isOnWeekday(range),
  );
  return isOver ? null : (candidates[0] ?? null);
}

function getSessionRun(hit: ClassHitType, today: number): SessionRun | null {
  const schedule = parseSchedule(hit.schedule);
  const datedStart =
    parseDatedValue(hit.startDateTime) ?? parseDatedValue(hit.startDate);
  const datedEnd =
    parseDatedValue(hit.endDateTime) ?? parseDatedValue(hit.endDate);

  const range =
    datedStart && datedEnd
      ? { start: datedStart.day, end: datedEnd.day }
      : resolveYearlessRange(hit, schedule.weekday, today);
  if (!range) return null;

  const weekday = schedule.weekday ?? weekdayOf(range.start);
  const isWeekly = hit.frequency
    ? hit.frequency === 'Weekly'
    : schedule.repeats === 'weekly';
  // Rock's dates are typed in by hand. A start on the class's weekday is the
  // first meeting; on another day, either of the next two weeks could be. An end
  // on the weekday, but an odd number of weeks later, contradicts the start.
  const isEveryOtherWeek =
    hit.frequency === 'Bi-Weekly' &&
    datedStart !== null &&
    weekdayOf(range.start) === weekday &&
    (weekdayOf(range.end) !== weekday ||
      (range.end - range.start) % (2 * WEEK_MS) === 0);

  return {
    ...range,
    time: datedStart?.time ?? schedule.time,
    weekday,
    // `Once` with a later end date is a class whose dates were picked by hand in
    // Rock: it has no repeat rule, but meets more than once.
    repeats: range.start === range.end ? 'once' : isWeekly ? 'weekly' : 'other',
    weeksApart: isWeekly ? 1 : isEveryOtherWeek ? 2 : null,
  };
}

/** The first `weekday` on or after `day`. */
const firstWeekdayFrom = (day: number, weekday: number) =>
  day + ((weekday - weekdayOf(day) + 7) % 7) * DAY_MS;

/** Null when the session is over. */
function getNextMeeting(
  session: ClassHitType,
  run: SessionRun,
  now: { day: number; time: string },
): ClassMeeting | null {
  const hasStarted = (day: number) =>
    day < now.day ||
    (day === now.day && run.time !== null && run.time <= now.time);
  const meetingOn = (day: number | null): ClassMeeting => ({
    session,
    date: day === null ? null : toIsoDate(day),
    startDate: toIsoDate(run.start),
    endDate: toIsoDate(run.end),
    time: run.time,
  });

  if (run.repeats === 'once') {
    return hasStarted(run.start) ? null : meetingOn(run.start);
  }

  if (run.weeksApart) {
    const step = run.weeksApart * WEEK_MS;
    const first = firstWeekdayFrom(run.start, run.weekday);
    let day = first + Math.ceil(Math.max(0, now.day - first) / step) * step;
    if (hasStarted(day)) day += step;
    return day > run.end ? null : meetingOn(day);
  }

  // Monthly and so on: `Monthly` is often the 1st and 3rd week, so only a first
  // meeting that is still to come is certain.
  if (hasStarted(run.end)) return null;
  const isFirstAhead =
    weekdayOf(run.start) === run.weekday && !hasStarted(run.start);
  return meetingOn(isFirstAhead ? run.start : null);
}

export function countMeetings(run: SessionRun): number | null {
  if (run.repeats === 'once') return 1;
  if (run.repeats === 'other') return null;
  const first = firstWeekdayFrom(run.start, run.weekday);
  return Math.max(0, Math.floor((run.end - first) / WEEK_MS) + 1);
}

function isWholeYear(hit: ClassHitType): boolean {
  const from = parseMonthDay(hit.startDate);
  const to = parseMonthDay(hit.endDate);
  return (
    from?.month === 0 && from.date === 1 && to?.month === 11 && to.date === 31
  );
}

/**
 * On demand classes are indexed as a placeholder session, "Monday at 12:00 AM"
 * from January 1 to December 31. It is never a real Monday class.
 */
export function isOnDemandSession(hit: ClassHitType): boolean {
  return (
    hit.isOnDemand ??
    (parseSchedule(hit.schedule).time === '00:00' && isWholeYear(hit))
  );
}

const normalize = (value: string | null | undefined) =>
  value?.trim().toLowerCase() ?? '';

export const isOnlineSession = (hit: ClassHitType) =>
  hit.format === 'Virtual' || normalize(hit.campus).includes('online');

/** Sorts by date and time. Unknown dates come last, by when the session starts. */
export const meetingTimeKey = ({ date, startDate, time }: ClassMeeting) =>
  `${date ?? `9999-12-31 ${startDate}`}T${time ?? '00:00'}`;

const meetingSortKey = (meeting: ClassMeeting) =>
  `${meetingTimeKey(meeting)} ${meeting.session.objectID}`;

function buildClassFacts(
  pathName: string,
  hits: ClassHitType[],
  now: { day: number; time: string },
): ClassFacts {
  const onDemand = hits.filter(isOnDemandSession);
  const scheduled = hits
    .filter((hit) => !isOnDemandSession(hit))
    .flatMap((hit) => {
      const run = getSessionRun(hit, now.day);
      const meeting = run && getNextMeeting(hit, run, now);
      return run && meeting ? [{ run, meeting }] : [];
    })
    .sort((a, b) =>
      meetingSortKey(a.meeting) < meetingSortKey(b.meeting) ? -1 : 1,
    );

  const meetings = scheduled.map(({ meeting }) => meeting);
  const sessions = meetings.map(({ session }) => session);
  const inPerson = sessions.filter((session) => !isOnlineSession(session));
  const languages = new Set(
    [...sessions, ...onDemand].map(({ language }) => normalize(language)),
  );

  const formats: ClassFormat[] = [];
  if (inPerson.length > 0) formats.push('In person');
  if (inPerson.length < sessions.length) formats.push('Online');
  if (onDemand.length > 0) formats.push('On demand');

  return {
    pathName,
    meetings,
    availability:
      meetings.length > 0
        ? 'scheduled'
        : onDemand.length > 0
          ? 'on-demand'
          : 'none',
    // The tag decides, not the count: some classes also meet only once or twice.
    isWorkshop: hits.some((hit) => hit.isWorkshop === true),
    sessionCount:
      hits.find((hit) => hit.sessionCount)?.sessionCount ??
      (scheduled[0] ? countMeetings(scheduled[0].run) : null),
    formats,
    languages: [
      ...(languages.has('english') ? (['English'] as const) : []),
      ...(languages.has('spanish') || languages.has('español')
        ? (['Español'] as const)
        : []),
    ],
    campusCount: new Set(
      inPerson.map(({ campus }) => normalize(campus)).filter(Boolean),
    ).size,
  };
}

/**
 * Groups session records by class and works out the facts for each, in the
 * order the classes first appear. Records without a `pathName` are skipped,
 * because they have no class page.
 */
export function getClassFacts(
  hits: ClassHitType[],
  now: Date = new Date(),
): ClassFacts[] {
  const byClass = new Map<string, ClassHitType[]>();
  for (const hit of hits) {
    const key = normalize(hit.pathName);
    if (!key) continue;
    byClass.set(key, [...(byClass.get(key) ?? []), hit]);
  }

  const easternNow = toEastern(now);
  return [...byClass.values()].map((classHits) =>
    buildClassFacts(classHits[0].pathName.trim(), classHits, easternNow),
  );
}

/**
 * The sessions of a class that aren't over, by start date. The same ones as in
 * `meetings`, so the session list agrees with the cards and the summary box.
 */
export function getOpenSessions(
  hits: ClassHitType[],
  now: Date = new Date(),
): { session: ClassHitType; run: SessionRun }[] {
  const easternNow = toEastern(now);
  return hits
    .flatMap((session) => {
      if (isOnDemandSession(session)) return [];
      const run = getSessionRun(session, easternNow.day);
      return run && getNextMeeting(session, run, easternNow)
        ? [{ session, run }]
        : [];
    })
    .sort(
      (a, b) =>
        a.run.start - b.run.start ||
        (a.run.time ?? '').localeCompare(b.run.time ?? '') ||
        a.session.objectID.localeCompare(b.session.objectID),
    );
}

/** Whole days from today to `date` (`YYYY-MM-DD`), both in Eastern time. */
export const getDaysUntil = (date: string, now: Date): number =>
  Math.round((Date.parse(date) - toEastern(now).day) / DAY_MS);

/** The next meeting, overall or at one campus. Null when there isn't one. */
export function getNextClassMeeting(
  { meetings }: Pick<ClassFacts, 'meetings'>,
  campus?: string,
): ClassMeeting | null {
  if (!campus) return meetings[0] ?? null;
  return (
    meetings.find(
      ({ session }) => normalize(session.campus) === normalize(campus),
    ) ?? null
  );
}
