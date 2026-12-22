import { describe, expect, it } from 'vitest';

import {
  groupFinderUrlStateToParams,
  parseGroupFinderUrlState,
  type GroupFinderUrlState,
} from '../../group-finder-url-state';
import { getAppliedFilterChips } from '../group-filter-options';
import { GROUP_FINDER_COPY } from '../group-finder-copy';

const fromUrl = (search: string) =>
  parseGroupFinderUrlState(new URLSearchParams(search));

/** Applies a chip's removal the way the panel does, then re-reads the URL. */
function removeChip(state: GroupFinderUrlState, label: string) {
  const chip = getAppliedFilterChips(state).find((c) => c.label === label);
  if (!chip) throw new Error(`no chip ${label}`);
  return groupFinderUrlStateToParams({ ...state, ...chip.remove }).toString();
}

describe('getAppliedFilterChips', () => {
  it('labels each applied filter as the panel shows it, and leaves out the search query', () => {
    const state = fromUrl(
      'q=advent&groupFor=Women&peopleWhoAre=Parents&language=Spanish&adultsOnly=False&meetingDay=Tuesday&meetingFrequency=Bi-Weekly&topics=Bible+Study&age=34',
    );
    expect(getAppliedFilterChips(state).map((c) => c.label)).toEqual([
      'Women',
      'Parent',
      'Español',
      'Kids welcome',
      'Tuesday',
      'Twice a month',
      'Bible Study',
      'Age 34',
    ]);
  });

  it('shows the distance with its place, and "Any distance" at 50+ mi', () => {
    expect(
      getAppliedFilterChips(
        fromUrl('lat=26.8&lng=-80.1&place=Jupiter&radius=25'),
      )[0].label,
    ).toBe('Within 25 mi of Jupiter');
    expect(
      getAppliedFilterChips(fromUrl('lat=26.8&lng=-80.1&place=Jupiter'))[0]
        .label,
    ).toBe('Within 10 mi of Jupiter');
    expect(
      getAppliedFilterChips(
        fromUrl('lat=26.8&lng=-80.1&place=Jupiter&radius=50'),
      )[0].label,
    ).toBe('Any distance from Jupiter');
  });

  it('counts Online only instead of the distance, since it turns the distance off', () => {
    const chips = getAppliedFilterChips(
      fromUrl('lat=26.8&lng=-80.1&place=Jupiter&onlineOnly=1'),
    );
    expect(chips.map((c) => c.label)).toEqual(['Online only']);
    expect(
      groupFinderUrlStateToParams({
        ...fromUrl('lat=26.8&lng=-80.1&place=Jupiter&onlineOnly=1'),
        ...chips[0].remove,
      }).toString(),
    ).toBe('lat=26.8&lng=-80.1&place=Jupiter');
  });

  it('removes one value and keeps the rest of the URL', () => {
    const state = fromUrl(
      'q=advent&topics=Bible+Study&topics=Prayer&groupFor=Men&radius=25',
    );
    expect(removeChip(state, 'Prayer')).toBe(
      'q=advent&groupFor=Men&topics=Bible+Study&radius=25',
    );
  });

  it('lists a facet the panel has no buttons for, so an old finder link can be cleared', () => {
    const state = fromUrl('meetingType=Virtual&groupFor=Men');
    expect(getAppliedFilterChips(state).map((c) => c.label)).toEqual([
      'Men',
      'Virtual',
    ]);
    expect(removeChip(state, 'Virtual')).toBe('groupFor=Men');
  });

  it('removing the campus also drops "Only groups from this campus"', () => {
    const state = fromUrl('campusName=Stuart&campusOnly=1&topics=Prayer');
    expect(getAppliedFilterChips(state).map((c) => c.label)).toEqual([
      'Only Stuart Campus',
      'Prayer',
    ]);
    expect(removeChip(state, 'Only Stuart Campus')).toBe('topics=Prayer');
  });

  // Austin's Figma note: campus labels say "Campus", like the cards (CFDP-4647).
  it.each([
    ['Palm Beach Gardens', 'Palm Beach Gardens Campus'],
    ['Online (CF Everywhere)', 'CF Online'],
    [
      'Christ Fellowship Español Royal Palm Beach',
      'Español Royal Palm Beach Campus',
    ],
  ])('labels the %s campus chip "%s"', (campusName, label) => {
    const state = fromUrl(`campusName=${encodeURIComponent(campusName)}`);
    expect(getAppliedFilterChips(state).map((c) => c.label)).toEqual([label]);
  });

  it('lists time of day after how often, in Spanish too, and a shared link keeps it', () => {
    const search =
      'meetingFrequency=Weekly&meetingTimeOfDay=Evening&meetingTimeOfDay=Morning&topics=Prayer';
    const state = fromUrl(search);
    expect(getAppliedFilterChips(state).map((c) => c.label)).toEqual([
      'Weekly',
      'Evening',
      'Morning',
      'Prayer',
    ]);
    expect(
      getAppliedFilterChips(state, GROUP_FINDER_COPY.es).map((c) => c.label),
    ).toEqual(['Semanal', 'Noche', 'Mañana', 'Oración']);
    expect(groupFinderUrlStateToParams(state).toString()).toBe(
      'topics=Prayer&meetingFrequency=Weekly&meetingTimeOfDay=Evening&meetingTimeOfDay=Morning',
    );
    expect(removeChip(state, 'Evening')).toBe(
      'topics=Prayer&meetingFrequency=Weekly&meetingTimeOfDay=Morning',
    );
  });

  it('removing the distance clears the starting point and radius together', () => {
    const state = fromUrl(
      'lat=26.8&lng=-80.1&place=Jupiter&radius=25&groupFor=Men',
    );
    expect(removeChip(state, 'Within 25 mi of Jupiter')).toBe('groupFor=Men');
  });

  it('labels Rock list values, with the Spanish label from Rock in Spanish', () => {
    const lists = {
      peopleWhoAre: [{ value: 'Widowed', label: 'Widow', labelEs: 'Viudos' }],
      topicBands: [
        {
          title: 'Life & support',
          options: [{ value: 'Grief', label: 'Grief' }],
        },
      ],
    };
    const state = fromUrl('peopleWhoAre=Widowed&topics=Grief&topics=Prayer');
    expect(
      getAppliedFilterChips(state, GROUP_FINDER_COPY.en, lists).map(
        (c) => c.label,
      ),
    ).toEqual(['Widow', 'Grief', 'Prayer']);
    expect(
      getAppliedFilterChips(state, GROUP_FINDER_COPY.es, lists).map(
        (c) => c.label,
      ),
    ).toEqual(['Viudos', 'Grief', 'Oración']);
  });
});
