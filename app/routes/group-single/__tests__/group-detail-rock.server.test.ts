import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('~/lib/.server/fetch-rock-data', () => ({
  TTL: { NONE: 0, SHORT: 300 },
}));

vi.mock('~/lib/.server/rock-people-groups', () => ({
  fetchGroups: vi.fn(),
  fetchGroupMembers: vi.fn(),
  fetchSchedules: vi.fn(),
}));

vi.mock('~/lib/.server/fetch-rock-v2', () => ({
  fetchRockEntityByGuid: vi.fn(),
}));

vi.mock('~/lib/utils', () => ({
  createImageUrlFromGuid: (guid: string) =>
    guid ? `https://cdn.example.com/GetImage.ashx?guid=${guid}` : '',
}));

import { fetchRockEntityByGuid } from '~/lib/.server/fetch-rock-v2';
import {
  fetchGroupMembers,
  fetchGroups,
  fetchSchedules,
} from '~/lib/.server/rock-people-groups';
import {
  fetchGroupDetailFromRock,
  fetchGroupSizes,
  GROUP_FINDER_GROUP_TYPE_ID,
  isLastMeetingDate,
  nextMeetingDateFromIcal,
} from '../group-detail-rock.server';

const mockFetchGroups = fetchGroups as ReturnType<typeof vi.fn>;
const mockFetchGroupMembers = fetchGroupMembers as ReturnType<typeof vi.fn>;
const mockFetchSchedules = fetchSchedules as ReturnType<typeof vi.fn>;
const mockFetchLocation = fetchRockEntityByGuid as ReturnType<typeof vi.fn>;

const GROUP_GUID = '3c69d26a-b472-4bdc-b7ee-400001ae2c97';
const LOCATION_GUID = 'e124a730-9a81-458f-b9cb-d2b6f1860c4d';

const weeklyIcal = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART:20260830T100000
RRULE:FREQ=WEEKLY;BYDAY=SU
END:VEVENT
END:VCALENDAR`;

const biWeeklyIcal = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART:20260902T190000
RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=WE
END:VEVENT
END:VCALENDAR`;

const monthlyIcal = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART:20260512T180000
RRULE:FREQ=MONTHLY;BYDAY=2TU
END:VEVENT
END:VCALENDAR`;

function groupRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1796279,
    guid: GROUP_GUID,
    name: '20s & 30s Sit Together for Service',
    description: 'A welcoming way to find community.',
    isActive: true,
    isPublic: true,
    isArchived: false,
    isSecurityRole: false,
    groupTypeId: GROUP_FINDER_GROUP_TYPE_ID,
    scheduleId: 53242,
    campus: { name: 'Westlake' },
    attributeValues: {
      adultsOnly: { value: 'True', valueFormatted: 'Yes' },
      ageRange: { value: '18,39', valueFormatted: '18 to 39' },
      approvalStatus: {
        value: 'a884a960-4d2e-4882-afed-292c8430a14c',
        valueFormatted: 'Approved',
      },
      dayoftheWeek: { value: '0', valueFormatted: 'Sunday' },
      groupMeetingLocation: {
        value: LOCATION_GUID,
        valueFormatted: 'Westlake',
      },
      groupTopic: {
        value: 'topic-guid',
        valueFormatted: 'Activity/Hobby',
      },
      image: { value: 'da38bb01-d7c6-4cce-b47e-2514ed3a4e8c' },
      language: { value: 'English', valueFormatted: 'English' },
      meetingLocationType: {
        value: 'church-guid',
        valueFormatted: 'Church',
      },
      meetingType: { value: 'In Person', valueFormatted: 'In Person' },
      newPeopleWho: {
        value: 'young-adults-guid',
        valueFormatted: 'Young Adults',
      },
      peopleGroupType: {
        value: 'anyone-guid',
        valueFormatted: 'Anyone',
      },
      childcareDescription: { value: '', valueFormatted: '' },
      classType: { value: '', valueFormatted: '' },
    },
    ...overrides,
  };
}

function mockRock(options?: {
  group?: unknown;
  schedule?: unknown;
  location?: unknown;
  members?: unknown;
}) {
  mockFetchGroups.mockResolvedValue(options?.group ?? groupRow());
  mockFetchSchedules.mockResolvedValue(
    options?.schedule ?? { iCalendarContent: weeklyIcal },
  );
  mockFetchLocation.mockResolvedValue(
    options?.location ?? {
      city: 'Westlake',
      state: 'FL',
      postalCode: '33470-3299',
      latitude: 26.7714,
      longitude: -80.32743,
    },
  );
  mockFetchGroupMembers.mockResolvedValue(
    options?.members ?? [
      {
        groupMemberStatus: 1,
        groupRoleId: 50,
        groupRole: { isLeader: true, order: 0, name: 'Group Leader' },
        person: {
          id: 32071,
          nickName: 'Merian',
          firstName: 'Merian',
          lastName: 'Toribio',
          photoId: 2654178,
          photo: { guid: '44d71393-718d-44d7-bb93-ca78080952f1' },
        },
      },
      {
        groupMemberStatus: 1,
        groupRoleId: 44,
        groupRole: { isLeader: false, order: 3, name: 'Group Member' },
        person: {
          id: 1,
          nickName: 'Member',
          lastName: 'Only',
          photoId: 9,
        },
      },
    ],
  );
}

describe('fetchGroupDetailFromRock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CLOUDFRONT = 'https://cdn.example.com';
  });

  it('loads live Rock fields for a public group, including schedule and city', async () => {
    mockRock();

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail?.isPublic).toBe(true);
    expect(detail?.group).toMatchObject({
      groupGuid: GROUP_GUID.toUpperCase(),
      groupId: 1796279,
      title: '20s & 30s Sit Together for Service',
      summary: 'A welcoming way to find community.',
      campusName: 'Westlake',
      meetingDay: 'Sunday',
      meetingTime: '10:00AM EST',
      meetingFrequency: 'Weekly',
      meetingType: 'In Person',
      meetingLocationType: 'Church',
      meetingLocation: 'Westlake, FL 33470-3299',
      groupFor: 'Anyone',
      peopleWhoAre: ['Young Adults'],
      topics: ['Activity/Hobby'],
      minMaxAge: '18 to 39',
      adultsOnly: 'True',
      language: 'English',
    });
    expect(detail?.group.coverImage.sources[0].uri).toContain(
      'da38bb01-d7c6-4cce-b47e-2514ed3a4e8c',
    );
    expect(detail?.group._geoloc).toEqual({ lat: 26.7714, lng: -80.32743 });
    expect(mockFetchLocation).toHaveBeenCalledWith(
      expect.objectContaining({ v2Model: 'locations', guid: LOCATION_GUID }),
    );
    expect(detail?.group.leaders).toEqual([
      expect.objectContaining({
        firstName: 'Merian',
        lastName: 'Toribio',
        photo: {
          sources: [
            {
              uri: 'https://cdn.example.com/GetImage.ashx?guid=44d71393-718d-44d7-bb93-ca78080952f1&format=jpg',
            },
          ],
        },
      }),
    ]);
    const membersCall = mockFetchGroupMembers.mock.calls[0]?.[0];
    expect(membersCall?.queryParams?.$expand).toBe('Person/Photo,GroupRole');
    expect(membersCall?.queryParams?.$filter).toContain(
      "GroupMemberStatus eq 'Active'",
    );
    expect(membersCall?.queryParams?.$filter).toContain('GroupRoleId eq 50');
    expect(membersCall?.queryParams?.$filter).toContain('GroupRoleId eq 47');
    expect(membersCall?.queryParams?.$filter).not.toMatch(
      /GroupMemberStatus eq 1\b/,
    );
  });

  it.each([
    ['a home', { value: 'home-guid', valueFormatted: 'Home' }],
    ['an unset location type', { value: '', valueFormatted: '' }],
  ])(
    'rounds coordinates to about 1 km for %s, so they cannot point to a house',
    async (_label, meetingLocationType) => {
      const row = groupRow();
      mockRock({
        group: {
          ...row,
          attributeValues: { ...row.attributeValues, meetingLocationType },
        },
      });

      const detail = await fetchGroupDetailFromRock(GROUP_GUID);

      expect(detail?.group._geoloc).toEqual({ lat: 26.77, lng: -80.33 });
    },
  );

  it('does not require IsPublic, so a Private group still loads by guid', async () => {
    mockRock({
      group: groupRow({ isPublic: false, name: "*Larry Ganns' Group" }),
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail).not.toBeNull();
    expect(detail?.isPublic).toBe(false);
    expect(detail?.group.title).toBe("*Larry Ganns' Group");

    const groupCall = mockFetchGroups.mock.calls[0]?.[0];
    expect(groupCall?.queryParams?.$filter).toContain(
      `GroupTypeId eq ${GROUP_FINDER_GROUP_TYPE_ID}`,
    );
    expect(groupCall?.queryParams?.$filter).not.toMatch(/IsPublic/);
    expect(groupCall?.ttl).toBe(0);
  });

  it('loads a Private Unreviewed group by guid (leaders share these before public approval)', async () => {
    mockRock({
      group: groupRow({
        isPublic: false,
        name: "Daniel Wood's Test Group",
        attributeValues: {
          ...groupRow().attributeValues,
          approvalStatus: {
            value: '27337f98-e534-4b65-890f-048d32f02dce',
            valueFormatted: 'Unreviewed',
          },
        },
      }),
    });

    const detail = await fetchGroupDetailFromRock(
      '0bf3d4e7-c0b7-4bcc-8e11-1ef5fd63f6f1',
    );

    expect(detail).not.toBeNull();
    expect(detail?.isPublic).toBe(false);
    expect(detail?.group.title).toBe("Daniel Wood's Test Group");
  });

  it.each(['Pending', 'Denied'])(
    'returns null for a %s Public group so drafts and denied groups are not shareable',
    async (status) => {
      mockRock({
        group: groupRow({
          attributeValues: {
            ...groupRow().attributeValues,
            approvalStatus: { value: 'status-guid', valueFormatted: status },
          },
        }),
      });

      await expect(fetchGroupDetailFromRock(GROUP_GUID)).resolves.toBeNull();
    },
  );

  it('loads a Public Unreviewed group (Rock marks live finder groups Unreviewed)', async () => {
    mockRock({
      group: groupRow({
        attributeValues: {
          ...groupRow().attributeValues,
          approvalStatus: {
            value: '27337f98-e534-4b65-890f-048d32f02dce',
            valueFormatted: 'Unreviewed',
          },
        },
      }),
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail).not.toBeNull();
    expect(detail?.isPublic).toBe(true);
  });

  it('returns null when Rock is unreachable or the guid is not a group guid', async () => {
    mockFetchGroups.mockRejectedValue(new Error('network'));
    await expect(fetchGroupDetailFromRock(GROUP_GUID)).resolves.toBeNull();

    mockFetchGroups.mockClear();
    await expect(fetchGroupDetailFromRock('not-a-guid')).resolves.toBeNull();
    expect(mockFetchGroups).not.toHaveBeenCalled();
  });

  it('splits multi-value topic and people attributes the way the detail page displays them', async () => {
    const attrs = groupRow().attributeValues;
    mockRock({
      group: groupRow({
        attributeValues: {
          ...attrs,
          groupTopic: {
            value: 'a,b,c',
            valueFormatted: 'Parenting, Friendship, Activity/Hobby',
          },
          newPeopleWho: {
            value: 'x',
            valueFormatted: 'Single, Married, Parents',
          },
        },
      }),
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail?.group.topics).toEqual([
      'Parenting',
      'Friendship',
      'Activity/Hobby',
    ]);
    expect(detail?.group.peopleWhoAre).toEqual([
      'Single',
      'Married',
      'Parents',
    ]);
  });

  it('maps bi-weekly and monthly Rock schedules onto the Algolia frequency labels', async () => {
    mockRock({ schedule: { iCalendarContent: biWeeklyIcal } });
    const biWeekly = await fetchGroupDetailFromRock(GROUP_GUID);
    expect(biWeekly?.group.meetingFrequency).toBe('Bi-Weekly');
    expect(biWeekly?.group.meetingTime).toBe('7:00PM EST');

    mockRock({ schedule: { iCalendarContent: monthlyIcal } });
    const monthly = await fetchGroupDetailFromRock(GROUP_GUID);
    expect(monthly?.group.meetingFrequency).toBe('Monthly');
    expect(monthly?.group.meetingTime).toBe('6:00PM EST');
  });

  it('keeps only active leader-role members, ordered by role', async () => {
    mockRock({
      members: [
        {
          groupMemberStatus: 1,
          groupRoleId: 47,
          groupRole: { isLeader: true, order: 1, name: 'Group Co-Leader' },
          person: { id: 2, nickName: 'Yaidelisse', lastName: 'Mesa' },
        },
        {
          groupMemberStatus: 1,
          groupRoleId: 50,
          groupRole: { isLeader: true, order: 0, name: 'Group Leader' },
          person: { id: 1, nickName: 'Merian', lastName: 'Toribio' },
        },
        {
          groupMemberStatus: 0,
          groupRoleId: 50,
          groupRole: { isLeader: true, order: 0, name: 'Group Leader' },
          person: { id: 3, nickName: 'Inactive', lastName: 'Leader' },
        },
      ],
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail?.group.leaders?.map((leader) => leader.firstName)).toEqual([
      'Merian',
      'Yaidelisse',
    ]);
  });

  it('still emits leader photo URLs when CLOUDFRONT is unset, so the desktop bar can render avatars', async () => {
    delete process.env.CLOUDFRONT;
    mockRock({
      members: [
        {
          groupMemberStatus: 1,
          groupRoleId: 50,
          groupRole: { isLeader: true, order: 0, name: 'Group Leader' },
          person: {
            id: 1,
            nickName: 'Merian',
            lastName: 'Toribio',
            photoId: 2654178,
          },
        },
      ],
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail?.group.leaders?.[0]?.photo?.sources?.[0]?.uri).toBe(
      'https://cloudfront.christfellowship.church/GetImage.ashx?id=2654178',
    );
  });

  it('does not double GetImage.ashx when CLOUDFRONT already includes the handler', async () => {
    process.env.CLOUDFRONT =
      'https://cloudfront.christfellowship.church/GetImage.ashx';
    mockRock();

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);
    const leaderUri =
      detail?.group.leaders?.[0]?.photo?.sources?.[0]?.uri ?? '';
    const coverUri = detail?.group.coverImage.sources[0].uri ?? '';

    expect(leaderUri).toBe(
      'https://cloudfront.christfellowship.church/GetImage.ashx?guid=44d71393-718d-44d7-bb93-ca78080952f1&format=jpg',
    );
    expect(coverUri).toBe(
      'https://cloudfront.christfellowship.church/GetImage.ashx?guid=da38bb01-d7c6-4cce-b47e-2514ed3a4e8c',
    );
    expect(leaderUri).not.toContain('/GetImage.ashx/GetImage.ashx');
    expect(coverUri).not.toContain('/GetImage.ashx/GetImage.ashx');
  });

  it('hides Campus Hub Leader and Group Coach, even if Rock marks them as leaders', async () => {
    mockRock({
      members: [
        {
          groupMemberStatus: 1,
          groupRoleId: 48,
          groupRole: {
            isLeader: true,
            order: 4,
            name: 'Campus Hub Leader',
          },
          person: { id: 10, nickName: 'Staff', lastName: 'Manager' },
        },
        {
          groupMemberStatus: 1,
          groupRoleId: 49,
          groupRole: { isLeader: true, order: 3, name: 'Group Coach' },
          person: { id: 11, nickName: 'Campus', lastName: 'Coach' },
        },
        {
          groupMemberStatus: 1,
          groupRoleId: 50,
          groupRole: { isLeader: true, order: 0, name: 'Group Leader' },
          person: { id: 1, nickName: 'Merian', lastName: 'Toribio' },
        },
      ],
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID);

    expect(detail?.group.leaders?.map((leader) => leader.firstName)).toEqual([
      'Merian',
    ]);
  });
});

describe('group size (CFDP-4608)', () => {
  type Query = { queryParams: { $select?: string; $filter: string } };
  const isSizeRead = (q: Query) => q.queryParams.$select !== undefined;
  const memberRows = (groupId: number, n: number) =>
    Array.from({ length: n }, () => ({ groupId }));

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('turns active member counts into Spec 4 ranges, reading only group ids', async () => {
    mockFetchGroups.mockResolvedValue([
      { id: 3 },
      { id: 7 },
      { id: 10 },
      { id: 25 },
      // A group with no active members yet.
      { id: 50 },
    ]);
    mockFetchGroupMembers.mockResolvedValue([
      ...memberRows(3, 3),
      ...memberRows(7, 7),
      ...memberRows(10, 10),
      ...memberRows(25, 25),
    ]);

    // 99 isn't a live Group Finder group, so Rock's group read leaves it out.
    const sizes = await fetchGroupSizes([25, 3, 10, 7, 50, 99]);

    expect(sizes).toEqual({
      3: 'new',
      7: 'under-8',
      10: '8-12',
      25: '20-plus',
      50: 'new',
    });
    const members = mockFetchGroupMembers.mock.calls[0][0] as Query;
    expect(members.queryParams.$select).toBe('GroupId');
    expect(members.queryParams).not.toHaveProperty('$expand');
    expect(members.queryParams.$filter).toBe(
      "(GroupId eq 3 or GroupId eq 7 or GroupId eq 10 or GroupId eq 25 or GroupId eq 50 or GroupId eq 99) and GroupMemberStatus eq 'Active' and IsArchived eq false",
    );
    const groups = mockFetchGroups.mock.calls[0][0] as Query;
    expect(groups.queryParams.$filter).toContain(
      `GroupTypeId eq ${GROUP_FINDER_GROUP_TYPE_ID} and IsActive eq true and IsArchived eq false`,
    );
    expect(groups.queryParams.$filter).not.toContain('IsPublic');

    await fetchGroupSizes([3], { publicOnly: true });
    const publicOnly = mockFetchGroups.mock.calls[1][0] as Query;
    expect(publicOnly.queryParams.$filter).toContain('and IsPublic eq true');
  });

  it('gives the detail page its range only when asked', async () => {
    mockRock();
    mockFetchGroups.mockImplementation(async (q: Query) =>
      isSizeRead(q) ? [{ id: 1796279 }] : groupRow(),
    );
    mockFetchGroupMembers.mockImplementation(async (q: Query) =>
      isSizeRead(q) ? memberRows(1796279, 7) : [],
    );

    expect(
      (await fetchGroupDetailFromRock(GROUP_GUID, { groupSize: true }))
        ?.groupSize,
    ).toBe('under-8');

    vi.clearAllMocks();
    const without = await fetchGroupDetailFromRock(GROUP_GUID);
    expect(without?.groupSize).toBeNull();
    expect(mockFetchGroupMembers.mock.calls.some(([q]) => isSizeRead(q))).toBe(
      false,
    );
  });

  it('hides the range, and still loads the group, when the count read fails', async () => {
    mockRock();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchGroupMembers.mockImplementation(async (q: Query) => {
      if (isSizeRead(q)) throw new Error('Rock v2 POST failed: 500');
      return [];
    });

    const detail = await fetchGroupDetailFromRock(GROUP_GUID, {
      groupSize: true,
    });

    expect(detail?.group.title).toBe('20s & 30s Sit Together for Service');
    expect(detail?.groupSize).toBeNull();
  });
});

describe('isLastMeetingDate', () => {
  const weekly = (end: string, start = 'DTSTART:20261201T180000') =>
    [start, `RRULE:FREQ=WEEKLY;BYDAY=TU${end}`].join('\r\n');

  it.each([
    ['UNTIL', ';UNTIL=20261215T235959'],
    ['COUNT', ';COUNT=3'],
  ])('is true only on the final date of a series ended by %s', (_, end) => {
    expect(isLastMeetingDate(weekly(end), '2026-12-08')).toBe(false);
    expect(isLastMeetingDate(weekly(end), '2026-12-15')).toBe(true);
  });

  it('is false for a series with no end, in winter and summer time', () => {
    expect(isLastMeetingDate(weekly(''), '2026-12-15')).toBe(false);
    expect(isLastMeetingDate(weekly(''), '2027-07-13')).toBe(false);
  });
});

describe('nextMeetingDateFromIcal', () => {
  // Tuesday, Dec 8 2026 at 10 AM Eastern.
  const TUESDAY_10AM = new Date('2026-12-08T15:00:00Z');
  const ical = (lines: string[]) =>
    ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n');

  it('returns today when a weekly meeting starts later today', () => {
    const schedule = ical([
      'DTSTART:20260901T180000',
      'RRULE:FREQ=WEEKLY;BYDAY=TU',
    ]);
    expect(nextMeetingDateFromIcal(schedule, TUESDAY_10AM)).toBe('2026-12-08');
  });

  it('uses the Eastern date and time, not UTC', () => {
    // 10:30 PM Eastern on Dec 8 is already Dec 9 in UTC; the 11 PM meeting is still ahead.
    const schedule = ical([
      'DTSTART:20260901T230000',
      'RRULE:FREQ=WEEKLY;BYDAY=TU',
    ]);
    expect(
      nextMeetingDateFromIcal(schedule, new Date('2026-12-09T03:30:00Z')),
    ).toBe('2026-12-08');
    // 7:30 PM Eastern: the 6 PM meeting has passed, so next week.
    expect(
      nextMeetingDateFromIcal(
        ical(['DTSTART:20260901T180000', 'RRULE:FREQ=WEEKLY;BYDAY=TU']),
        new Date('2026-12-09T00:30:00Z'),
      ),
    ).toBe('2026-12-15');
  });

  it('skips the off weeks of a bi-weekly schedule and excluded dates', () => {
    expect(
      nextMeetingDateFromIcal(
        ical([
          'DTSTART:20261201T180000',
          'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU',
        ]),
        TUESDAY_10AM,
      ),
    ).toBe('2026-12-15');
    expect(
      nextMeetingDateFromIcal(
        ical([
          'DTSTART:20260901T180000',
          'RRULE:FREQ=WEEKLY;BYDAY=TU',
          'EXDATE:20261208T180000',
        ]),
        TUESDAY_10AM,
      ),
    ).toBe('2026-12-15');
  });

  it('reads EXDATE values folded onto a continuation line', () => {
    const schedule = [
      'DTSTART:20260901T180000',
      'RRULE:FREQ=WEEKLY;BYDAY=TU',
      'EXDATE:20261013T180000,20261020T180000,20261027T180000,20261103T1800',
      ' 00,20261208T180000',
    ].join('\r\n');
    expect(nextMeetingDateFromIcal(schedule, TUESDAY_10AM)).toBe('2026-12-15');
  });

  it('drops an RDATE that is also excluded', () => {
    const schedule = ical([
      'DTSTART:20260901T180000',
      'RRULE:FREQ=WEEKLY;BYDAY=TU',
      'RDATE:20261210T180000',
      'EXDATE:20261208T180000,20261210T180000',
    ]);
    expect(nextMeetingDateFromIcal(schedule, TUESDAY_10AM)).toBe('2026-12-15');
  });

  it('finds the nth and last weekday of a monthly schedule', () => {
    expect(
      nextMeetingDateFromIcal(
        ical(['DTSTART:20261001T190000', 'RRULE:FREQ=MONTHLY;BYDAY=1TH']),
        TUESDAY_10AM,
      ),
    ).toBe('2027-01-07');
    expect(
      nextMeetingDateFromIcal(
        ical(['DTSTART:20261026T190000', 'RRULE:FREQ=MONTHLY;BYDAY=-1MO']),
        TUESDAY_10AM,
      ),
    ).toBe('2026-12-28');
  });

  it('is null once a schedule has ended, and handles one-time meetings', () => {
    expect(
      nextMeetingDateFromIcal(
        ical([
          'DTSTART:20260901T180000',
          'RRULE:FREQ=WEEKLY;UNTIL=20261130T235959',
        ]),
        TUESDAY_10AM,
      ),
    ).toBeNull();
    expect(
      nextMeetingDateFromIcal(ical(['DTSTART:20261220T090000']), TUESDAY_10AM),
    ).toBe('2026-12-20');
    expect(
      nextMeetingDateFromIcal(ical(['DTSTART:20261201T090000']), TUESDAY_10AM),
    ).toBeNull();
  });
});
