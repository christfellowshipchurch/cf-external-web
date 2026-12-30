import { describe, expect, it } from 'vitest';

import type { ClassHitType } from '../../types';
import {
  getClassFacts,
  getNextClassMeeting,
  getOpenSessions,
} from '../class-facts';

/** Tuesday, December 22, 2026, noon Eastern. */
const NOW = new Date('2026-12-22T17:00:00Z');

let nextId = 0;
/** Defaults copy a real Celebrate Recovery record from the classes index. */
function makeHit(overrides: Partial<ClassHitType> = {}): ClassHitType {
  nextId += 1;
  return {
    objectID: String(nextId),
    title: 'Celebrate Recovery - Port St. Lucie - Tuesdays, 6:30pm',
    classType: 'Celebrate Recovery',
    pathName: 'celebrate-recovery',
    campus: 'Port St. Lucie',
    groupId: 1,
    subtitle: '',
    summary: '',
    coverImage: { sources: [] },
    _geoloc: { lat: 0, lng: 0 },
    startDate: 'January 6',
    endDate: 'December 29',
    schedule: 'Tuesday at 6:30 PM',
    topic: 'Care & Recovery',
    language: 'English',
    format: 'In Person',
    ...overrides,
  };
}

const oneTime = (
  date: string,
  schedule: string,
  rest: Partial<ClassHitType> = {},
) => makeHit({ startDate: date, endDate: date, schedule, ...rest });

const onDemand = (rest: Partial<ClassHitType> = {}) =>
  makeHit({
    pathName: 'financial-peace-university',
    campus: 'Online (CF Everywhere)',
    startDate: 'January 1',
    endDate: 'December 31',
    schedule: 'Monday at 12:00 AM',
    format: 'Virtual',
    ...rest,
  });

const factsFor = (hits: ClassHitType[], now = NOW) => {
  const facts = getClassFacts(hits, now);
  expect(facts).toHaveLength(1);
  return facts[0];
};

const nextOf = (hit: ClassHitType, now = NOW) => {
  const next = getNextClassMeeting(factsFor([hit], now));
  return next && `${next.date} ${next.time}`;
};

describe('next meeting of a weekly class', () => {
  it('is the next meeting, not the start date, once the class is under way', () => {
    expect(nextOf(makeHit())).toBe('2026-12-22 18:30');
  });

  it("moves to next week once today's meeting has started", () => {
    // 6:30 PM Eastern on December 22.
    expect(nextOf(makeHit(), new Date('2026-12-22T23:30:00Z'))).toBe(
      '2026-12-29 18:30',
    );
  });

  it('is the first class weekday on or after a start date that falls on another day', () => {
    expect(
      nextOf(makeHit({ startDate: 'January 13', endDate: 'March 9' })),
    ).toBe('2027-01-19 18:30');
  });

  it('is null after the last meeting', () => {
    expect(nextOf(makeHit(), new Date('2026-12-30T17:00:00Z'))).toBeNull();
  });

  it('handles a range that runs across New Year', () => {
    const hit = makeHit({
      startDate: 'July 1',
      endDate: 'January 1',
      schedule: 'Thursday at 6:30 PM',
    });
    expect(nextOf(hit)).toBe('2026-12-24 18:30');
    // Over on January 1, so it must not come back as July 2027.
    expect(nextOf(hit, new Date('2027-01-02T17:00:00Z'))).toBeNull();
  });

  it("uses next year when only next year's dates fall on the class weekday", () => {
    // January 5 and December 28 are Tuesdays in 2027, not in 2026.
    expect(
      nextOf(makeHit({ startDate: 'January 5', endDate: 'December 28' })),
    ).toBe('2027-01-05 18:30');
  });

  it('reads January 1 to December 31 as the current year', () => {
    // Both dates are Fridays in 2027, which must not push it to next year.
    const hit = makeHit({
      startDate: 'January 1',
      endDate: 'December 31',
      schedule: 'Friday at 7:00 PM',
    });
    expect(nextOf(hit)).toBe('2026-12-25 19:00');
  });

  it.each([
    // On Tuesdays in 2028.
    ['January 4', 'March 1'],
    // On Tuesdays in 2026.
    ['January 6', 'March 3'],
  ])(
    'keeps a class that is under way when %s to %s fits its weekday in another year',
    (startDate, endDate) => {
      expect(
        nextOf(
          makeHit({ startDate, endDate }),
          new Date('2027-01-12T17:00:00Z'),
        ),
      ).toBe('2027-01-12 18:30');
    },
  );

  it("doesn't bring back a class that ended months ago", () => {
    expect(
      nextOf(makeHit({ startDate: 'September 3', endDate: 'October 8' })),
    ).toBeNull();
  });
});

describe('a class that meets every other week', () => {
  const everyOtherWednesday = (rest: Partial<ClassHitType> = {}) =>
    makeHit({
      schedule: 'Every other Wednesday at 7:00 PM',
      frequency: 'Bi-Weekly',
      startDateTime: '2027-01-06T19:00:00',
      endDateTime: '2027-03-17T19:00:00',
      ...rest,
    });

  it.each([
    ['before it starts', '2026-12-22T17:00:00Z', '2027-01-06 19:00'],
    ['until the meeting starts', '2027-01-06T23:59:00Z', '2027-01-06 19:00'],
    ['once it has started', '2027-01-07T00:00:00Z', '2027-01-20 19:00'],
    ['in an off week', '2027-01-13T17:00:00Z', '2027-01-20 19:00'],
    // Clocks change on March 14.
    ['after the clocks change', '2027-03-15T17:00:00Z', '2027-03-17 19:00'],
    ['after the last one', '2027-03-17T23:00:00Z', null],
  ])('%s', (_case, now, expected) => {
    expect(nextOf(everyOtherWednesday(), new Date(now))).toBe(expected);
  });

  it('is over after its last meeting, even if the end date is later', () => {
    const hit = everyOtherWednesday({ endDateTime: '2027-03-22T19:00:00' });
    const now = new Date('2027-03-18T17:00:00Z');
    expect(nextOf(hit, now)).toBeNull();
    // The class page's session list drops it too.
    expect(getOpenSessions([hit], now)).toEqual([]);
  });

  it.each<[string, Partial<ClassHitType>]>([
    [
      // January 6 or 13 could be the first meeting.
      'the start date is on another weekday',
      { startDateTime: '2027-01-04T19:00:00' },
    ],
    [
      // 11 weeks after the start, so one of the two is wrong.
      'the end date is in an off week',
      { endDateTime: '2027-03-24T19:00:00' },
    ],
    [
      'the start date has no year',
      {
        startDateTime: undefined,
        endDateTime: undefined,
        startDate: 'January 6',
        endDate: 'March 17',
      },
    ],
  ])('has no next date, but is still running, when %s', (_case, rest) => {
    const facts = factsFor(
      [everyOtherWednesday(rest)],
      new Date('2027-01-12T17:00:00Z'),
    );
    expect(facts.availability).toBe('scheduled');
    expect(facts.meetings[0].date).toBeNull();
  });
});

describe("a class whose weeks the index doesn't say", () => {
  it('puts a session that is running before one that starts later', () => {
    const monthly = (campus: string, start: string, end: string) =>
      makeHit({
        campus,
        frequency: 'Monthly',
        schedule: 'Monthly on Thursday',
        startDateTime: start,
        endDateTime: end,
      });
    const { meetings } = factsFor([
      // Starts on a Monday, so its first Thursday isn't certain.
      monthly('Stuart', '2027-03-01T10:00:00', '2027-06-17T10:00:00'),
      monthly('Jupiter', '2026-11-05T19:00:00', '2027-02-18T19:00:00'),
    ]);
    expect(meetings.map(({ session, date }) => [session.campus, date])).toEqual(
      [
        ['Jupiter', null],
        ['Stuart', null],
      ],
    );
  });

  // Real past classes: 1st and 3rd Thursdays. The second one's dates were
  // picked by hand in Rock, so it has no repeat rule and is indexed as `Once`.
  it.each<Partial<ClassHitType>>([
    { frequency: 'Monthly', schedule: 'Monthly on Thursday at 10:00 AM' },
    { frequency: 'Once', schedule: 'Once Thursday at 10:00 AM' },
  ])('keeps its details until it ends, without a guessed date: %o', (rest) => {
    const hit = makeHit({
      startDateTime: '2026-02-05T10:00:00',
      endDateTime: '2026-06-04T10:00:00',
      ...rest,
    });
    expect(nextOf(hit, new Date('2026-02-01T17:00:00Z'))).toBe(
      '2026-02-05 10:00',
    );
    expect(factsFor([hit], new Date('2026-06-04T13:59:00Z'))).toMatchObject({
      availability: 'scheduled',
      meetings: [
        { date: null, startDate: '2026-02-05', endDate: '2026-06-04' },
      ],
      formats: ['In person'],
      languages: ['English'],
      campusCount: 1,
      sessionCount: null,
    });
    expect(factsFor([hit], new Date('2026-06-04T14:00:00Z'))).toMatchObject({
      availability: 'none',
      meetings: [],
    });
  });
});

describe('next meeting of a one-time session', () => {
  it('reads "Once Sunday at 1:00 PM"', () => {
    expect(nextOf(oneTime('December 27', 'Once Sunday at 1:00 PM'))).toBe(
      '2026-12-27 13:00',
    );
  });

  it('is null once it has happened, rather than a year away', () => {
    expect(
      nextOf(
        oneTime('December 27', 'Once Sunday at 1:00 PM'),
        new Date('2026-12-28T17:00:00Z'),
      ),
    ).toBeNull();
  });
});

describe('ordering', () => {
  it('puts a December session before a January one', () => {
    const { meetings } = factsFor([
      oneTime('January 3', 'Once Sunday at 11:30 AM', {
        campus: 'Boynton Beach',
      }),
      oneTime('December 27', 'Once Sunday at 1:00 PM'),
    ]);
    expect(meetings.map(({ date }) => date)).toEqual([
      '2026-12-27',
      '2027-01-03',
    ]);
  });

  it('puts the earlier time first on the same day', () => {
    const { meetings } = factsFor([
      makeHit({ schedule: 'Tuesday at 6:30 PM' }),
      makeHit({ schedule: 'Tuesday at 2:00 PM' }),
    ]);
    expect(meetings.map(({ time }) => time)).toEqual(['14:00', '18:30']);
  });
});

describe('getNextClassMeeting at a campus', () => {
  const facts = getClassFacts(
    [
      oneTime('December 27', 'Once Sunday at 1:00 PM'),
      oneTime('January 3', 'Once Sunday at 11:30 AM', {
        campus: 'Boynton Beach',
      }),
    ],
    NOW,
  )[0];

  it('finds the next one there', () => {
    expect(getNextClassMeeting(facts, 'Boynton Beach')?.date).toBe(
      '2027-01-03',
    );
  });

  it('is null when the class does not meet there', () => {
    expect(getNextClassMeeting(facts, 'Jupiter')).toBeNull();
  });
});

describe('Eastern time', () => {
  it('still counts as Tuesday when UTC is already on Wednesday', () => {
    // 9:00 PM Eastern on Tuesday, December 22.
    const lateTuesday = new Date('2026-12-23T02:00:00Z');
    expect(
      nextOf(makeHit({ schedule: 'Tuesday at 9:30 PM' }), lateTuesday),
    ).toBe('2026-12-22 21:30');
  });
});

describe('availability', () => {
  it('treats the 12:00 AM all-year placeholder as on demand, never a Monday class', () => {
    expect(factsFor([onDemand(), onDemand()])).toMatchObject({
      availability: 'on-demand',
      meetings: [],
      formats: ['On demand'],
      languages: ['English'],
      campusCount: 0,
    });
  });

  it('is scheduled when a class has sessions as well as on demand', () => {
    const facts = factsFor([
      onDemand({ pathName: 'celebrate-recovery' }),
      makeHit(),
    ]);
    expect(facts.availability).toBe('scheduled');
    expect(facts.meetings).toHaveLength(1);
    expect(facts.formats).toEqual(['In person', 'On demand']);
  });

  it('is none when the class has no dates', () => {
    expect(
      factsFor([makeHit({ startDate: null, endDate: null, schedule: '' })]),
    ).toMatchObject({
      availability: 'none',
      meetings: [],
      formats: [],
      sessionCount: null,
    });
  });
});

describe('formats, languages and campuses', () => {
  it("accepts the index's values and counts each campus once", () => {
    expect(
      factsFor([
        makeHit(),
        makeHit({ schedule: 'Thursday at 6:30 PM' }),
        makeHit({
          campus: 'Christ Fellowship Español Royal Palm Beach',
          language: 'Spanish',
        }),
        makeHit({ campus: 'Online (CF Everywhere)', format: 'Virtual' }),
      ]),
    ).toMatchObject({
      formats: ['In person', 'Online'],
      languages: ['English', 'Español'],
      campusCount: 2,
    });
  });

  it('leaves out sessions that are over', () => {
    const facts = factsFor([
      makeHit(),
      makeHit({
        campus: 'Jupiter',
        startDate: 'September 3',
        endDate: 'October 8',
      }),
    ]);
    expect(facts.campusCount).toBe(1);
  });
});

describe('grouping', () => {
  it('makes one entry per class and skips records with no pathName', () => {
    const facts = getClassFacts(
      [
        makeHit(),
        onDemand(),
        makeHit({ pathName: 'Celebrate-Recovery' }),
        makeHit({ pathName: '' }),
      ],
      NOW,
    );
    expect(
      facts.map(({ pathName, meetings }) => [pathName, meetings.length]),
    ).toEqual([
      ['celebrate-recovery', 2],
      ['financial-peace-university', 0],
    ]);
  });
});

describe('workshops', () => {
  it('goes by the tag, not the number of sessions', () => {
    const session = oneTime('December 27', 'Once Sunday at 1:00 PM');
    expect(factsFor([session])).toMatchObject({
      isWorkshop: false,
      sessionCount: 1,
    });
    expect(factsFor([{ ...session, isWorkshop: true }]).isWorkshop).toBe(true);
  });

  it('counts the meetings between the dates', () => {
    const hit = makeHit({
      startDate: 'January 24',
      endDate: 'January 31',
      schedule: 'Sunday at 1:00 PM',
    });
    expect(factsFor([hit]).sessionCount).toBe(2);
  });

  it('prefers the session count in the index', () => {
    expect(factsFor([makeHit({ sessionCount: 3 })]).sessionCount).toBe(3);
  });
});

describe('new index fields (CFDP-4695)', () => {
  it('wins over the yearless dates and schedule text', () => {
    expect(
      nextOf(
        makeHit({
          startDateTime: '2027-02-02T19:00:00',
          endDateTime: '2027-03-30T19:00:00',
          frequency: 'Weekly',
        }),
      ),
    ).toBe('2027-02-02 19:00');
  });

  it('keeps the Eastern day when the value has a UTC offset', () => {
    expect(
      nextOf(
        makeHit({
          startDateTime: '2027-02-03T00:30:00Z',
          endDateTime: '2027-02-03T00:30:00Z',
          frequency: 'Once',
        }),
      ),
    ).toBe('2027-02-02 19:30');
  });

  it('falls back to the text dates when the value is not a real time', () => {
    const bad = '2027-02-03T99:00:00Z';
    expect(nextOf(makeHit({ startDateTime: bad, endDateTime: bad }))).toBe(
      '2026-12-22 18:30',
    );
  });

  it('trusts isOnDemand either way', () => {
    expect(factsFor([makeHit({ isOnDemand: true })]).availability).toBe(
      'on-demand',
    );
    expect(factsFor([onDemand({ isOnDemand: false })]).availability).toBe(
      'scheduled',
    );
  });
});
