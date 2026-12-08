import { describe, expect, it } from 'vitest';

import { getGroupCardTags } from '../group-card-tags';

const hit = (
  overrides: Partial<Parameters<typeof getGroupCardTags>[0]> = {},
) => ({
  groupFor: '' as const,
  peopleWhoAre: [],
  topics: [],
  ...overrides,
});

describe('getGroupCardTags', () => {
  it('shows every tag plain, up to three, when nothing is filtered', () => {
    expect(
      getGroupCardTags(
        hit({
          groupFor: 'Men',
          peopleWhoAre: ['Married'],
          topics: ['Prayer', 'Sports'],
        }),
      ),
    ).toEqual([
      { label: 'Men', state: 'plain' },
      { label: 'Married', state: 'plain' },
      { label: 'Prayer', state: 'plain' },
    ]);
  });

  describe('filtering Bible Study + Sports', () => {
    const filters = { topics: ['Bible Study', 'Sports'] };

    it('shows two matches for a group with both', () => {
      expect(
        getGroupCardTags(
          hit({ groupFor: 'Men', topics: ['Sports', 'Bible Study'] }),
          filters,
        ),
      ).toEqual([
        { label: 'Sports', state: 'match' },
        { label: 'Bible Study', state: 'match' },
        { label: 'Men', state: 'plain' },
      ]);
    });

    it('shows ✕ Sports for a group without Sports', () => {
      expect(
        getGroupCardTags(
          hit({ peopleWhoAre: ['Professionals'], topics: ['Bible Study'] }),
          filters,
        ),
      ).toEqual([
        { label: 'Bible Study', state: 'match' },
        { label: 'Sports', state: 'missing' },
        { label: 'Professionals', state: 'plain' },
      ]);
    });

    it('never shows ✕ for a missing practice tag like Bible Study', () => {
      expect(
        getGroupCardTags(hit({ topics: ['Sports', 'Friendship'] }), filters),
      ).toEqual([
        { label: 'Sports', state: 'match' },
        { label: 'Friendship', state: 'plain' },
      ]);
    });
  });

  it('orders matches, then missing, then plain, and caps at three', () => {
    expect(
      getGroupCardTags(hit({ topics: ['Finances', 'Marriage', 'Parenting'] }), {
        topics: ['Parenting', 'Book Club'],
      }),
    ).toEqual([
      { label: 'Parenting', state: 'match' },
      { label: 'Book Club', state: 'missing' },
      { label: 'Finances', state: 'plain' },
    ]);
  });

  it('shows every match when more than three match', () => {
    const filters = {
      groupFor: ['Women'],
      peopleWhoAre: ['Married'],
      topics: ['Marriage', 'Finances'],
    };
    expect(
      getGroupCardTags(
        hit({
          groupFor: 'Women',
          peopleWhoAre: ['Married'],
          topics: ['Marriage', 'Finances', 'Prayer'],
        }),
        filters,
      ).map((tag) => tag.state),
    ).toEqual(['match', 'match', 'match', 'match']);
  });

  it('treats audience and life stage as distinguishing', () => {
    expect(
      getGroupCardTags(hit({ topics: ['Prayer'] }), {
        groupFor: ['Couples'],
        peopleWhoAre: ['Parents'],
      }),
    ).toEqual([
      { label: 'Couples', state: 'missing' },
      { label: 'Parents', state: 'missing' },
      { label: 'Prayer', state: 'plain' },
    ]);
  });

  it('never marks another audience missing once the group matches one', () => {
    expect(
      getGroupCardTags(hit({ groupFor: 'Men', topics: ['Sports'] }), {
        groupFor: ['Men', 'Women'],
      }),
    ).toEqual([
      { label: 'Men', state: 'match' },
      { label: 'Sports', state: 'plain' },
    ]);
  });

  it('only shows "Anyone" when it is filtered for', () => {
    expect(getGroupCardTags(hit({ groupFor: 'Anyone' }))).toEqual([]);
    expect(
      getGroupCardTags(hit({ groupFor: 'Anyone' }), { groupFor: ['Anyone'] }),
    ).toEqual([{ label: 'Anyone', state: 'match' }]);
  });
});
