import { describe, expect, it } from 'vitest';

import {
  groupFinderUrlStateToParams,
  parseGroupFinderUrlState,
} from '../../group-finder-url-state';
import { buildGroupFinderV2HardParams } from '../hard-search-params';

const at = { lat: 26.8, lng: -80.1 };

describe('buildGroupFinderV2HardParams', () => {
  it('limits to 10 mi by default once a starting point is set', () => {
    expect(buildGroupFinderV2HardParams(at, undefined)).toEqual({
      filters: undefined,
      aroundLatLng: '26.8, -80.1',
      aroundRadius: 16093,
    });
  });

  it('uses the picked radius in metres, and no limit for 50+ mi', () => {
    expect(
      buildGroupFinderV2HardParams({ ...at, radius: 25 }, undefined)
        .aroundRadius,
    ).toBe(40234);
    expect(
      buildGroupFinderV2HardParams({ ...at, radius: 50 }, undefined)
        .aroundRadius,
    ).toBe('all');
  });

  it('has no distance limit without a starting point', () => {
    expect(buildGroupFinderV2HardParams({ radius: 5 }, undefined)).toEqual({
      filters: undefined,
      aroundLatLng: undefined,
      aroundRadius: 'all',
    });
  });

  it('Online only hides in-person groups and turns the radius off', () => {
    expect(
      buildGroupFinderV2HardParams(
        { ...at, radius: 5, onlineOnly: true },
        undefined,
      ),
    ).toEqual({
      filters: '(meetingType:"Virtual" OR meetingType:"Online")',
      aroundLatLng: undefined,
      aroundRadius: 'all',
    });
  });

  it('campus only needs a picked campus and combines with age', () => {
    const picked = { refinementList: { campusName: ['Jupiter'] } };
    expect(buildGroupFinderV2HardParams(picked, undefined).filters).toBe(
      undefined,
    );
    expect(
      buildGroupFinderV2HardParams(
        { ...picked, campusOnly: true },
        'minMaxAge:"18 to 39" OR minMaxAge:"18 to 99"',
      ).filters,
    ).toBe(
      '(minMaxAge:"18 to 39" OR minMaxAge:"18 to 99") AND campusName:"Jupiter"',
    );
    expect(
      buildGroupFinderV2HardParams({ campusOnly: true }, undefined).filters,
    ).toBe(undefined);
  });
});

describe('group finder URL state for distance and campus', () => {
  it('round-trips place, radius, online only and campus only', () => {
    const params = new URLSearchParams(
      'lat=26.8&lng=-80.1&place=Jupiter%2C+FL&radius=25&onlineOnly=1&campusOnly=1&campusName=Jupiter',
    );
    const state = parseGroupFinderUrlState(params);
    expect(state).toMatchObject({
      place: 'Jupiter, FL',
      radius: 25,
      onlineOnly: true,
      campusOnly: true,
    });
    expect(
      parseGroupFinderUrlState(groupFinderUrlStateToParams(state)),
    ).toEqual(state);
  });

  it('ignores radii that are not stops and leaves the default out of the URL', () => {
    expect(
      parseGroupFinderUrlState(new URLSearchParams('radius=7')).radius,
    ).toBeUndefined();
    expect(groupFinderUrlStateToParams({ radius: 10 }).has('radius')).toBe(
      false,
    );
  });

  it('drops campus only once the campus is removed', () => {
    expect(groupFinderUrlStateToParams({ campusOnly: true }).toString()).toBe(
      '',
    );
  });

  it('drops the place label when there is no starting point', () => {
    expect(
      groupFinderUrlStateToParams({ place: 'Jupiter, FL' }).has('place'),
    ).toBe(false);
  });
});
