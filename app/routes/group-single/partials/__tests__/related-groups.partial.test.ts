import { describe, expect, it } from 'vitest';
import {
  buildRelatedGroupsFilters,
  buildRelatedGroupsSearch,
} from '../related-groups.partial';

describe('buildRelatedGroupsFilters', () => {
  it('matches Watch Party groups only on the Watch Party topic', () => {
    expect(
      buildRelatedGroupsFilters(['Bible Study', 'Watch Party'], 'English'),
    ).toBe('topics:"Watch Party"');
    expect(buildRelatedGroupsFilters(['Watch Party'], 'Spanish')).toBe(
      'topics:"Watch Party"',
    );
  });

  it('matches other groups on first topic and language', () => {
    expect(
      buildRelatedGroupsFilters(['Bible Study', 'Prayer'], 'English'),
    ).toBe('topics:"Bible Study" AND language:"English"');
  });

  it('falls back to topic only, or no filter, when values are missing', () => {
    expect(buildRelatedGroupsFilters(['Prayer'], '')).toBe('topics:"Prayer"');
    expect(buildRelatedGroupsFilters([], '')).toBeUndefined();
  });
});

describe('buildRelatedGroupsSearch', () => {
  const group = {
    topics: ['Sports', 'Friendship'],
    language: 'English',
    groupFor: 'Men',
    campusName: 'Stuart',
  } as unknown as Parameters<typeof buildRelatedGroupsSearch>[0];

  it('matches any shared topic, audience or campus in the same language, ranked in that order', () => {
    expect(buildRelatedGroupsSearch(group)).toEqual({
      filters:
        '(topics:"Sports" OR topics:"Friendship" OR groupFor:"Men" OR campusName:"Stuart") AND language:"English" AND NOT groupFor:"Women"',
      optionalFilters: [
        'topics:Sports<score=3>',
        'topics:Friendship<score=3>',
        'groupFor:Men<score=2>',
        'campusName:Stuart<score=1>',
      ],
    });
  });

  it('does not count "Anyone" as a shared audience', () => {
    const { filters, optionalFilters } = buildRelatedGroupsSearch({
      ...group,
      groupFor: 'Anyone',
    });
    expect(filters).not.toContain('groupFor');
    expect(optionalFilters.join()).not.toContain('groupFor');
  });

  it('keeps Watch Party groups to other Watch Party groups', () => {
    expect(
      buildRelatedGroupsSearch({ ...group, topics: ['Watch Party'] }).filters,
    ).toBe('topics:"Watch Party" AND NOT groupFor:"Women"');
  });

  it("keeps men's and women's groups out of each other's suggestions", () => {
    const filtersFor = (groupFor: string) =>
      buildRelatedGroupsSearch({ ...group, groupFor } as typeof group).filters;
    expect(filtersFor('Men')).toContain('AND NOT groupFor:"Women"');
    expect(filtersFor('Women')).toContain('AND NOT groupFor:"Men"');
    expect(filtersFor('Couples')).not.toContain('NOT');
    expect(filtersFor('Anyone')).not.toContain('NOT');
  });

  it('filters on language alone, or nothing, when the group shares nothing', () => {
    const bare = { topics: [], groupFor: 'Anyone', campusName: '' } as const;
    expect(
      buildRelatedGroupsSearch({
        ...bare,
        language: 'Spanish',
      } as unknown as typeof group).filters,
    ).toBe('language:"Spanish"');
    expect(
      buildRelatedGroupsSearch({
        ...bare,
        language: '',
      } as unknown as typeof group),
    ).toEqual({ filters: undefined, optionalFilters: [] });
  });
});
