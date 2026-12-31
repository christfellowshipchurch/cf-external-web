import { describe, expect, it } from 'vitest';

import type { ClassHitType } from '../../../types';
import {
  NO_SESSION_FILTERS,
  filterSessions,
  getClassSessions,
  getSessionCampuses,
  getStartingFilters,
} from '../class-sessions';

/** Tuesday, December 29, 2026, noon Eastern. */
const NOW = new Date('2026-12-29T17:00:00Z');

let nextId = 0;
const makeHit = (overrides: Partial<ClassHitType> = {}) => {
  nextId += 1;
  return {
    objectID: String(nextId),
    pathName: 'celebrate-recovery',
    campus: 'Jupiter',
    groupId: 1,
    _geoloc: { lat: 26.9, lng: -80.1 },
    startDate: 'January 5',
    endDate: 'December 28',
    schedule: 'Tuesday at 6:30 PM',
    language: 'English',
    format: 'In Person',
    ...overrides,
  } as ClassHitType;
};
const online = (overrides: Partial<ClassHitType> = {}) =>
  makeHit({
    campus: 'Online (CF Everywhere)',
    format: 'Virtual',
    ...overrides,
  });
const dated = (start: string, end: string, rest: Partial<ClassHitType> = {}) =>
  makeHit({ startDateTime: start, endDateTime: end, ...rest });

const linesFor = (hit: ClassHitType, isWorkshop = false, now = NOW) =>
  getClassSessions([hit], isWorkshop, now).map(({ when, dates }) => [
    when,
    dates,
  ])[0];

describe('session lines', () => {
  it('shows a weekly class', () => {
    expect(linesFor(makeHit())).toEqual([
      'Tuesday at 6:30 PM ET',
      'January 5 - December 28',
    ]);
  });

  it('shows a one-time session as a normal date and time', () => {
    expect(
      linesFor(
        makeHit({
          schedule: 'Once Sunday at 1:00 PM',
          startDate: 'January 3',
          endDate: 'January 3',
        }),
      ),
    ).toEqual(['Sunday at 1:00 PM ET', 'January 3']);
  });

  it('doesn\'t say "Once" for a class whose dates were picked by hand', () => {
    const hit = dated('2027-01-07T10:00:00', '2027-06-17T10:00:00', {
      frequency: 'Once',
      schedule: 'Once Thursday at 10:00 AM',
    });
    expect(linesFor(hit)).toEqual([
      'Thursday at 10:00 AM ET',
      'January 7 - June 17',
    ]);
  });

  it.each([
    ['2027-01-24T13:00:00', '2027-01-31T13:00:00', 'January 24 & 31'],
    ['2027-01-31T13:00:00', '2027-02-07T13:00:00', 'January 31 & February 7'],
  ])('names both days of a workshop from %s', (start, end, days) => {
    const hit = dated(start, end, { schedule: 'Sunday at 1:00 PM' });
    expect(linesFor(hit, true)?.[1]).toBe(`${days} · 2 Sundays`);
    // Only workshops: a class with two meetings keeps the plain range.
    expect(linesFor(hit)?.[1]).not.toContain('Sundays');
  });
});

describe('which sessions are listed', () => {
  it.each(['Bi-Weekly', 'Monthly'] as const)(
    'keeps a %s session after its first meeting, until it ends',
    (frequency) => {
      const hit = dated('2027-01-06T19:00:00', '2027-03-17T19:00:00', {
        frequency,
        schedule: 'Every other Wednesday at 7:00 PM',
      });
      const on = (iso: string) => linesFor(hit, false, new Date(iso));

      expect(on('2027-02-10T17:00:00Z')).toEqual([
        'Every other Wednesday at 7:00 PM ET',
        'January 6 - March 17',
      ]);
      // Before and after 7 PM Eastern on the last day.
      expect(on('2027-03-17T22:30:00Z')).toBeDefined();
      expect(on('2027-03-17T23:30:00Z')).toBeUndefined();
    },
  );

  it('knows the next meeting, or the range when the index does not say', () => {
    const monthly = dated('2026-12-02T19:00:00', '2027-06-16T19:00:00', {
      schedule: 'First Wednesday at 7:00 PM',
      frequency: 'Monthly',
    });
    const underWay = dated('2026-12-01T18:30:00', '2027-02-23T18:30:00', {
      frequency: 'Weekly',
    });

    // Tuesday's class at 6:30 PM is still to come at noon.
    expect(getClassSessions([underWay], false, NOW)[0].next).toBe(
      '2026-12-29T18:30',
    );
    expect(getClassSessions([monthly], false, NOW)[0]).toMatchObject({
      next: null,
      range: 'Dec 2 – Jun 16',
    });
  });

  it('leaves out sessions that are over and the on demand placeholder', () => {
    expect(
      getClassSessions(
        [
          dated('2026-12-05T10:00:00', '2026-12-05T10:00:00'),
          online({
            schedule: 'Monday at 12:00 AM',
            startDate: 'January 1',
            endDate: 'December 31',
          }),
        ],
        false,
        NOW,
      ),
    ).toEqual([]);
  });

  it('is in date order across New Year', () => {
    const once = (schedule: string) => ({
      frequency: 'Once' as const,
      schedule,
    });
    const sessions = getClassSessions(
      [
        dated(
          '2027-01-02T10:00:00',
          '2027-01-02T10:00:00',
          once('Once Saturday at 10:00 AM'),
        ),
        dated(
          '2026-12-30T19:00:00',
          '2026-12-30T19:00:00',
          once('Once Wednesday at 7:00 PM'),
        ),
        dated(
          '2027-01-02T09:00:00',
          '2027-01-02T09:00:00',
          once('Once Saturday at 9:00 AM'),
        ),
      ],
      false,
      NOW,
    );
    expect(sessions.map(({ when, dates }) => `${dates}, ${when}`)).toEqual([
      'December 30, Wednesday at 7:00 PM ET',
      'January 2, Saturday at 9:00 AM ET',
      'January 2, Saturday at 10:00 AM ET',
    ]);
  });
});

describe('filters', () => {
  const sessions = getClassSessions(
    [
      makeHit({ objectID: 'jupiter' }),
      makeHit({ objectID: 'stuart', campus: 'Stuart', language: 'Spanish' }),
      online({ objectID: 'online' }),
    ],
    false,
    NOW,
  );
  const idsFor = (filters: Partial<typeof NO_SESSION_FILTERS>) =>
    filterSessions(sessions, { ...NO_SESSION_FILTERS, ...filters }).map(
      ({ id }) => id,
    );
  const start = (link?: Record<string, string[]>, savedCampus?: string) =>
    getStartingFilters(sessions, link, savedCampus);

  it('keeps online sessions with a campus, unless "In person" is on', () => {
    expect(idsFor({ campus: 'Jupiter' })).toEqual(['jupiter', 'online']);
    expect(idsFor({ campus: 'Jupiter', format: 'in-person' })).toEqual([
      'jupiter',
    ]);
    expect(idsFor({ campus: 'Jupiter', format: 'online' })).toEqual(['online']);
    expect(idsFor({ language: 'Español' })).toEqual(['stuart']);
  });

  it('offers only campuses with an in-person session', () => {
    expect(getSessionCampuses(sessions)).toEqual(['Jupiter', 'Stuart']);
  });

  it("starts on the visitor's campus only when the class meets there", () => {
    expect(start({}, 'Stuart').campus).toBe('Stuart');
    expect(start({}, 'Okeechobee')).toEqual(NO_SESSION_FILTERS);
    expect(start()).toEqual(NO_SESSION_FILTERS);
  });

  it("follows a link to today's page over the saved campus", () => {
    expect(
      start({ campus: ['Stuart'], language: ['Spanish'] }, 'Jupiter'),
    ).toEqual({ campus: 'Stuart', format: 'all', language: 'Español' });
    expect(start({ format: ['Virtual'] }, 'Jupiter')).toEqual({
      ...NO_SESSION_FILTERS,
      format: 'online',
    });
    expect(start({ campus: ['Online (CF Everywhere)'] }).format).toBe('online');
  });

  it.each([
    ['matches nothing', { campus: ['Jupiter'], language: ['Spanish'] }],
    ['has values we no longer have', { campus: ['Nope'], format: ['Nope'] }],
    ['has a format named like a built-in', { format: ['constructor'] }],
    ['picks several campuses', { campus: ['Jupiter', 'Stuart'] }],
  ])('shows every session when a link %s', (_, link) => {
    expect(start(link, 'Stuart')).toEqual(NO_SESSION_FILTERS);
  });
});
