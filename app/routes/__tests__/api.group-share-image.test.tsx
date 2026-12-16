import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/routes/group-single/group-detail-rock.server', () => ({
  fetchGroupDetailFromRock: vi.fn(),
}));

import { fetchGroupDetailFromRock } from '~/routes/group-single/group-detail-rock.server';
import { loader } from '~/routes/api.group-share-image.$guid/route';
import {
  formatSpanishSchedule,
  shareCardArea,
} from '~/routes/api.group-share-image.$guid/share-card.server';
import type { GroupType } from '~/routes/group-finder/types';

const mockFetchGroup = fetchGroupDetailFromRock as ReturnType<typeof vi.fn>;
const GUID = '3C69D26A-B472-4BDC-B7EE-400001AE2C97';

const run = () =>
  loader({
    request: new Request(`http://localhost/api/group-share-image/${GUID}`),
    params: { guid: GUID },
    context: {},
  } as unknown as Parameters<typeof loader>[0]) as Promise<Response>;

describe('group share image route', () => {
  const saved = process.env.GROUP_FINDER_V2;
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROUP_FINDER_V2 = 'true';
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (saved === undefined) delete process.env.GROUP_FINDER_V2;
    else process.env.GROUP_FINDER_V2 = saved;
  });

  it('draws a 1200×630 PNG even when every Rock photo fails', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'));
    mockFetchGroup.mockResolvedValue({
      group: {
        groupGuid: GUID,
        title: '20s & 30s Sit Together for Service',
        meetingDay: 'Sunday',
        meetingTime: '10:00 AM',
        meetingType: 'In Person',
        meetingLocationType: 'Church',
        meetingLocation: '',
        campusName: 'Palm Beach Gardens',
        leaders: [
          { photo: { sources: [{ uri: 'http://x/GetImage.ashx?guid=a' }] } },
        ],
        coverImage: { sources: [{ uri: '' }] },
      },
    });

    const res = await run();
    const png = Buffer.from(await res.arrayBuffer());

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    // A missing photo is cached briefly, so the card redraws once Rock is back.
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /^https:\/\/x\/GetImage\.ashx\?guid=a&/,
    );
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  }, 30000);

  it('sends the default image when the group is not found', async () => {
    mockFetchGroup.mockResolvedValue(null);

    const res = await run();

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(
      'http://localhost/assets/images/metadata_image.jpg',
    );
  });

  it('is not found with GROUP_FINDER_V2 off', async () => {
    process.env.GROUP_FINDER_V2 = 'false';

    expect((await run()).status).toBe(404);
    expect(mockFetchGroup).not.toHaveBeenCalled();
  });

  describe('area line (CFDP-4620: never an address)', () => {
    const area = (group: Partial<GroupType>) =>
      shareCardArea({
        meetingType: 'In Person',
        meetingLocationType: 'Home',
        meetingLocation: '',
        campusName: 'Jupiter',
        ...group,
      } as GroupType);

    it('shows only the city of a home', () => {
      expect(area({ meetingLocation: 'Jupiter, FL 33458' })).toBe(
        'Near Jupiter',
      );
    });

    it('leaves out a church group without a city, since the pill names the campus', () => {
      expect(area({ meetingLocationType: 'Church' })).toBeNull();
    });

    it('says Online for an online group', () => {
      expect(
        area({ meetingType: 'Virtual', meetingLocation: 'Jupiter, FL' }),
      ).toBe('Online');
    });
  });

  describe('Spanish card', () => {
    it('writes the day and time in Spanish, with "a la" for 1 PM', () => {
      expect(formatSpanishSchedule('Thursday', '19:00')).toBe(
        'Jueves a las 7 PM',
      );
      expect(formatSpanishSchedule('Sunday', '1:00 PM')).toBe(
        'Domingos a la 1 PM',
      );
      expect(formatSpanishSchedule('Saturday', '11:00 AM')).toBe(
        'Sábados a las 11 AM',
      );
    });

    it('says "Cerca de" and "En línea" for Spanish groups', () => {
      const spanish = (group: Partial<GroupType>) =>
        shareCardArea({
          meetingType: 'In Person',
          meetingLocationType: 'Home',
          meetingLocation: '',
          campusName: 'Royal Palm Beach',
          language: 'Spanish',
          ...group,
        } as GroupType);

      expect(spanish({ meetingLocation: 'Royal Palm Beach, FL' })).toBe(
        'Cerca de Royal Palm Beach',
      );
      expect(spanish({ meetingType: 'Virtual' })).toBe('En línea');
    });
  });
});
