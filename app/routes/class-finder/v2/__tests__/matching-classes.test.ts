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

const interestOnly = [
  session('parenting', {
    topic: 'Relationships',
    isInterestOnly: true,
    isWorkshop: true,
  }),
  session('alpha', { topic: 'Spiritual Growth', isInterestOnly: true }),
];

const find = (filters: ClassFilters, query?: string) =>
  getMatchingClasses({
    sessions: SESSIONS,
    interestOnlyHits: interestOnly,
    rockCoverImagesByPath: {},
    query,
    filters,
  }).map(({ pathName }) => pathName);

describe('getMatchingClasses', () => {
  it.each<[string, ClassFilters, string[]]>([
    ['a campus alone', { campus: ['Jupiter'] }, ['recovery']],
    [
      'a campus or online',
      { campus: ['Jupiter'], format: ['Virtual'] },
      ['recovery', 'bible'],
    ],
    [
      'a campus or on demand',
      { campus: ['Stuart'], format: ['On Demand'] },
      ['Leaders', 'peace'],
    ],
    ['online without on demand', { format: ['Virtual'] }, ['bible']],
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
      ['parenting', 'Leaders'],
    ],
    [
      'everything that is not a workshop',
      { time: ['class'] },
      ['alpha', 'recovery', 'bible', 'peace'],
    ],
    [
      'workshops on a topic',
      { time: ['workshop'], topic: ['Relationships'] },
      ['parenting', 'Leaders'],
    ],
  ])('finds %s', (_case, filters, expected) => {
    expect(find(filters)).toEqual(expected);
  });

  it('leaves out classes with no sessions while searching', () => {
    expect(find({ time: ['workshop'] }, 'lead')).toEqual(['Leaders']);
  });
});
