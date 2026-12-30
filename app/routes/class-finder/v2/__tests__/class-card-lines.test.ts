import { describe, expect, it } from 'vitest';

import type { ClassHitType } from '../../types';
import {
  getDateLine,
  getPlaceLine,
  getWorkshopLabel,
} from '../class-card-lines';
import type { ClassFilters } from '../class-finder-v2-url-state';
import { getMatchingClasses } from '../matching-classes';

/** Wednesday, December 23, 2026, 10 PM Eastern: already the 24th in UTC. */
const NOW = new Date('2026-12-24T03:00:00Z');

let nextId = 0;
const once = (startDateTime: string, fields: Partial<ClassHitType> = {}) => {
  nextId += 1;
  return {
    objectID: String(nextId),
    pathName: 'freedom',
    title: 'Freedom',
    classType: 'Freedom',
    campus: 'Jupiter',
    topic: 'Spiritual Growth',
    language: 'English',
    format: 'In Person',
    schedule: '',
    frequency: 'Once',
    startDateTime,
    endDateTime: startDateTime,
    coverImage: { sources: [{ uri: 'https://example.com/a.jpg' }] },
    ...fields,
  } as ClassHitType;
};
const online = { campus: 'Online (CF Everywhere)', format: 'Virtual' } as const;

const cardFor = (sessions: ClassHitType[], filters: ClassFilters = {}) => {
  const cards = getMatchingClasses({
    sessions,
    interestOnlyHits: [],
    rockCoverImagesByPath: {},
    filters,
    now: NOW,
  });
  expect(cards).toHaveLength(1);
  return cards[0];
};

describe('date line', () => {
  it.each([
    ['2026-12-28T18:30:00', 'This week · Mon 6:30 PM', true],
    ['2026-12-29T18:30:00', 'Tue, Dec 29 · 6:30 PM', false],
    ['2027-01-23T09:00:00', 'Sat, Jan 23 · 9:00 AM', false],
  ])('for a session on %s is "%s"', (start, text, isThisWeek) => {
    expect(getDateLine(cardFor([once(start)]), NOW)).toEqual({
      text,
      isThisWeek,
    });
  });

  it("gives a running class's dates when its next one isn't known", () => {
    const monthly = once('2026-11-05T10:00:00', {
      frequency: 'Monthly',
      endDateTime: '2027-02-18T10:00:00',
    });
    const card = cardFor([monthly]);
    expect(getDateLine(card, NOW).text).toBe('Nov 5 – Feb 18');
    expect(getPlaceLine(card)).toBe('Jupiter');
  });

  it('covers on demand and nothing scheduled', () => {
    const onDemand = once('2026-01-01T00:00:00', {
      ...online,
      isOnDemand: true,
    });
    const ended = once('2026-12-05T10:00:00');

    expect(getDateLine(cardFor([onDemand]), NOW).text).toBe('Start anytime');
    expect(getPlaceLine(cardFor([onDemand]))).toBe('On demand');
    expect(getDateLine(cardFor([ended]), NOW).text).toBe('No current sessions');
    expect(getPlaceLine(cardFor([ended]))).toBeNull();
  });
});

describe('place line', () => {
  const sessions = [
    once('2027-01-05T18:30:00', { campus: 'Stuart' }),
    once('2027-01-06T18:30:00', { campus: 'Stuart' }),
    once('2027-01-07T18:30:00', { campus: 'Jupiter' }),
    once('2027-01-08T18:30:00', { campus: 'Trinity', language: 'Spanish' }),
    once('2027-01-09T18:30:00', online),
    once('2026-12-01T18:30:00', { campus: 'Westlake' }),
  ];
  const place = (filters: ClassFilters, miles: number | null = null) =>
    getPlaceLine(cardFor(sessions, filters), {
      campuses: filters.campus,
      miles,
    });

  it.each<[string, ClassFilters, number | null, string]>([
    ['other campuses, once each', {}, null, 'Stuart + 2 more'],
    ['the picked campus', { campus: ['Jupiter'] }, null, 'Jupiter'],
    ['miles', { campus: ['Jupiter'] }, 2.4, 'Jupiter · 2.4 mi'],
    [
      'a campus whose sessions are over',
      { campus: ['Westlake'] },
      9,
      'Not at Westlake · Stuart',
    ],
    [
      'Online next to a campus',
      { campus: ['Westlake'], format: ['Online'] },
      null,
      'Online',
    ],
    ['the picked language', { language: ['Spanish'] }, null, 'Trinity'],
    ['the picked format', { format: ['Online'] }, null, 'Online'],
  ])('shows %s', (_case, filters, miles, expected) => {
    expect(place(filters, miles)).toBe(expected);
  });
});

it('names the length of a workshop, but not of a class', () => {
  const label = (fields: Partial<ClassHitType>) =>
    getWorkshopLabel(cardFor([once('2027-01-05T18:30:00', fields)]).facts);

  expect(label({ isWorkshop: true, sessionCount: 1 })).toBe('1-day workshop');
  expect(label({ isWorkshop: true, sessionCount: 2 })).toBe(
    '2-session workshop',
  );
  expect(label({ sessionCount: 1 })).toBeNull();
});
