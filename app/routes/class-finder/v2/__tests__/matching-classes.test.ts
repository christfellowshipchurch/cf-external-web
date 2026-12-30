import { describe, expect, it } from 'vitest';

import type { ClassHitType } from '../../types';
import type { ClassFilters } from '../class-finder-v2-url-state';
import { getMatchingClasses } from '../matching-classes';

const session = (pathName: string, fields: Partial<ClassHitType>) =>
  ({
    objectID: `${pathName}-${JSON.stringify(fields)}`,
    pathName,
    title: pathName,
    classType: pathName,
    campus: 'Jupiter',
    topic: 'Care & Recovery',
    language: 'English',
    format: 'In Person',
    schedule: 'Tuesday at 6:30 PM',
    startDate: 'January 6',
    endDate: 'December 29',
    coverImage: { sources: [{ uri: 'https://example.com/a.jpg' }] },
    ...fields,
  }) as ClassHitType;

const online = { campus: 'Online (CF Everywhere)', format: 'Virtual' } as const;

const SESSIONS = [
  session('recovery', {}),
  // Tagged with the wrong topic, as one session is in the index today.
  session('recovery', {
    campus: 'Westlake',
    language: 'Spanish',
    topic: 'Spanish' as ClassHitType['topic'],
  }),
  session('Leaders', {
    campus: 'Stuart',
    topic: 'Relationships',
    isWorkshop: true,
  }),
  session('bible', { ...online, topic: 'Spiritual Growth' }),
  // On demand classes are indexed as Virtual, all year, at midnight.
  session('peace', {
    ...online,
    topic: 'Finances',
    schedule: 'Monday at 12:00 AM',
    startDate: 'January 1',
    endDate: 'December 31',
  }),
];

const noSessions = { campus: '', schedule: '', startDate: null, endDate: null };

const interestOnly = [
  session('parenting', {
    topic: 'Relationships',
    isInterestOnly: true,
    ...noSessions,
    isWorkshop: true,
  }),
  session('alpha', {
    topic: 'Spiritual Growth',
    isInterestOnly: true,
    ...noSessions,
  }),
];

/** Tuesday, December 22, 2026, noon Eastern. */
const NOW = new Date('2026-12-22T17:00:00Z');

const list = (filters: ClassFilters, query?: string) =>
  getMatchingClasses({
    sessions: SESSIONS,
    interestOnlyHits: interestOnly,
    rockCoverImagesByPath: {},
    query,
    filters,
    now: NOW,
  });

/** The classes that count as results. */
const find = (filters: ClassFilters, query?: string) =>
  list(filters, query)
    .filter(({ isMatch }) => isMatch)
    .map(({ hit }) => hit.pathName);

describe('getMatchingClasses', () => {
  it.each<[string, ClassFilters, string[]]>([
    ['a campus alone', { campus: ['Jupiter'] }, ['recovery']],
    [
      'a campus or online',
      { campus: ['Jupiter'], format: ['Online'] },
      ['recovery', 'bible'],
    ],
    [
      'a campus or on demand',
      { campus: ['Stuart'], format: ['On Demand'] },
      ['Leaders', 'peace'],
    ],
    ['online without on demand', { format: ['Online'] }, ['bible']],
    [
      'a campus and "In Person" from an old link',
      { campus: ['Jupiter'], format: ['In Person'] },
      ['recovery'],
    ],
    [
      'campus and language in the same session',
      { campus: ['Jupiter'], language: ['Spanish'] },
      [],
    ],
    [
      'the topic of the class, not of one session',
      { topic: ['Care & Recovery'], language: ['Spanish'] },
      ['recovery'],
    ],
    [
      'workshops, with or without sessions',
      { time: ['workshop'] },
      ['Leaders', 'parenting'],
    ],
    [
      'everything that is not a workshop',
      { time: ['class'] },
      ['bible', 'recovery', 'peace', 'alpha'],
    ],
    [
      'workshops on a topic',
      { time: ['workshop'], topic: ['Relationships'] },
      ['Leaders', 'parenting'],
    ],
  ])('finds %s', (_case, filters, expected) => {
    expect(find(filters)).toEqual(expected);
  });

  it('leaves out classes with no sessions while searching', () => {
    expect(find({ time: ['workshop'] }, 'lead')).toEqual(['Leaders']);
  });

  it('lists classes elsewhere after those at the campus, uncounted', () => {
    expect(
      list({ campus: ['Westlake'] }).map(({ hit, isMatch }) => [
        hit.pathName,
        isMatch,
      ]),
    ).toEqual([
      ['recovery', true],
      ['Leaders', false],
      ['bible', false],
      ['peace', false],
      ['alpha', false],
      ['parenting', false],
    ]);
  });

  it('lists only matches once a format is picked with the campus', () => {
    expect(
      list({ campus: ['Westlake'], format: ['Online'] }).map(
        ({ hit }) => hit.pathName,
      ),
    ).toEqual(['recovery', 'bible']);
  });

  it('puts a late December session before an early January one', () => {
    const once = (pathName: string, startDateTime: string) =>
      session(pathName, {
        frequency: 'Once',
        startDateTime,
        endDateTime: startDateTime,
      });
    const cards = getMatchingClasses({
      sessions: [
        once('january', '2027-01-02T10:00:00'),
        once('late-december', '2026-12-30T19:00:00'),
      ],
      interestOnlyHits: [],
      rockCoverImagesByPath: {},
      filters: {},
      now: NOW,
    });
    expect(cards.map(({ hit }) => hit.pathName)).toEqual([
      'late-december',
      'january',
    ]);
  });

  it('finds a running class with no known next date, after those with one', () => {
    const running = session('monthly', {
      campus: 'Stuart',
      frequency: 'Monthly',
      startDateTime: '2026-11-03T18:30:00',
      endDateTime: '2027-02-16T18:30:00',
    });
    const search = (filters: ClassFilters) =>
      getMatchingClasses({
        sessions: [...SESSIONS, running],
        interestOnlyHits: interestOnly,
        rockCoverImagesByPath: {},
        filters,
        now: NOW,
      })
        .filter(({ isMatch }) => isMatch)
        .map(({ hit }) => hit.pathName);

    expect(search({})).toEqual([
      'Leaders',
      'bible',
      'recovery',
      'monthly',
      'peace',
      'alpha',
      'parenting',
    ]);
    expect(search({ campus: ['Stuart'], language: ['English'] })).toEqual([
      'Leaders',
      'monthly',
    ]);
  });
});
