import { describe, expect, it } from 'vitest';

import type { ClassFacts } from '../../../v2/class-facts';
import { getClassSummary } from '../class-summary';

const facts = (overrides: Partial<ClassFacts>): ClassFacts => ({
  pathName: 'some-class',
  meetings: [],
  availability: 'scheduled',
  isWorkshop: false,
  sessionCount: null,
  formats: ['In person'],
  languages: ['English'],
  campusCount: 1,
  ...overrides,
});

const summaryOf = (
  classFacts: ClassFacts | null | undefined,
  { topic = 'Finances', isWorkshop = false, hasOnDemandLink = false } = {},
) =>
  Object.fromEntries(
    getClassSummary({
      topic,
      isWorkshop,
      facts: classFacts,
      hasOnDemandLink,
    }).map(({ label, value }) => [label, value]),
  );

describe('getClassSummary', () => {
  it.each([
    ['5 campuses', { campusCount: 5 }],
    ['1 campus', { campusCount: 1 }],
    [
      '2 campuses + online',
      { campusCount: 2, formats: ['In person', 'Online'] },
    ],
    [
      '2 campuses + online',
      { campusCount: 2, formats: ['In person', 'On demand'] },
    ],
    ['Online', { campusCount: 0, formats: ['Online'] }],
    ['Online, on demand', { campusCount: 0, formats: ['On demand'] }],
    ['To be announced', { campusCount: 0, formats: [] }],
  ] satisfies [string, Partial<ClassFacts>][])(
    'reads "%s" for %o',
    (locations, overrides) => {
      expect(summaryOf(facts(overrides)).Locations).toBe(locations);
    },
  );

  it('joins formats and languages, and tags a workshop', () => {
    expect(
      summaryOf(
        facts({
          formats: ['In person', 'Online'],
          languages: ['English', 'Español'],
        }),
        { isWorkshop: true },
      ),
    ).toMatchObject({
      Topic: 'Finances · Workshop',
      Format: 'In person, online',
      Language: 'English & Español',
    });
  });

  it('leaves out what a class with no sessions does not have', () => {
    expect(summaryOf(null)).toEqual({
      Topic: 'Finances',
      Locations: 'To be announced',
    });
  });

  it('counts an on demand link in Rock when the index has no sessions', () => {
    expect(summaryOf(null, { hasOnDemandLink: true })).toEqual({
      Topic: 'Finances',
      Format: 'On demand',
      Locations: 'Online, on demand',
    });
  });

  it('does not call locations unannounced when the index could not be read', () => {
    expect(summaryOf(undefined)).toEqual({ Topic: 'Finances' });
    expect(summaryOf(undefined, { topic: '' })).toEqual({});
  });
});
