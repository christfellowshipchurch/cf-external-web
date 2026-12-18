import { describe, expect, it } from 'vitest';

import { getGroupCardTags } from '../group-card-tags';
import { GROUP_FINDER_COPY } from '../group-finder-copy';

const es = GROUP_FINDER_COPY.es;

const hit = (
  overrides: Partial<Parameters<typeof getGroupCardTags>[0]> = {},
) => ({
  groupFor: '' as const,
  language: '' as const,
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

    it('follows the practice tags from Rock over the code list', () => {
      const fromRock = ['Sports'];
      expect(
        getGroupCardTags(
          hit({ topics: ['Prayer'] }),
          filters,
          undefined,
          fromRock,
        ),
      ).toEqual([
        { label: 'Bible Study', state: 'missing' },
        { label: 'Prayer', state: 'plain' },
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

  it('shows ✕ for a missing audience on a group with another or no audience', () => {
    expect(
      getGroupCardTags(hit({ topics: ['Prayer'] }), { groupFor: ['Couples'] }),
    ).toEqual([
      { label: 'Couples', state: 'missing' },
      { label: 'Prayer', state: 'plain' },
    ]);
    expect(
      getGroupCardTags(hit({ groupFor: 'Women', topics: ['Prayer'] }), {
        groupFor: ['Couples'],
      }),
    ).toEqual([
      { label: 'Couples', state: 'missing' },
      { label: 'Women', state: 'plain' },
      { label: 'Prayer', state: 'plain' },
    ]);
  });

  it('never shows ✕ for an audience on an Anyone group, and shows Anyone plain', () => {
    expect(
      getGroupCardTags(hit({ groupFor: 'Anyone', topics: ['Sports'] }), {
        groupFor: ['Men', 'Couples'],
      }),
    ).toEqual([
      { label: 'Anyone', state: 'plain' },
      { label: 'Sports', state: 'plain' },
    ]);
  });

  it('never shows ✕ Anyone on a group for one audience', () => {
    expect(
      getGroupCardTags(hit({ groupFor: 'Women' }), { groupFor: ['Anyone'] }),
    ).toEqual([{ label: 'Women', state: 'plain' }]);
  });

  describe('life stages', () => {
    const filters = { peopleWhoAre: ['Married'] };

    it('shows ✕ when the group lists other life stages', () => {
      expect(
        getGroupCardTags(hit({ peopleWhoAre: ['Single', 'Engaged'] }), filters),
      ).toEqual([
        { label: 'Married', state: 'missing' },
        { label: 'Single', state: 'plain' },
        { label: 'Engaged', state: 'plain' },
      ]);
    });

    it('never shows ✕ when the group lists none, since everyone is welcome', () => {
      expect(getGroupCardTags(hit({ topics: ['Sports'] }), filters)).toEqual([
        { label: 'Sports', state: 'plain' },
      ]);
    });
  });

  describe('language', () => {
    it('shows ✕ Español on an English group', () => {
      expect(
        getGroupCardTags(hit({ language: 'English', topics: ['Prayer'] }), {
          language: ['Spanish'],
        }),
      ).toEqual([
        { label: 'Español', state: 'missing' },
        { label: 'Prayer', state: 'plain' },
      ]);
    });

    it('shows the picked language as a match, and never shows it unpicked', () => {
      expect(
        getGroupCardTags(hit({ language: 'Spanish' }), {
          language: ['English', 'Spanish'],
        }),
      ).toEqual([{ label: 'Español', state: 'match' }]);
      expect(getGroupCardTags(hit({ language: 'English' }))).toEqual([]);
    });

    it('never shows ✕ when the group has no language set', () => {
      expect(getGroupCardTags(hit(), { language: ['English'] })).toEqual([]);
    });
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

  it('only shows "Anyone" when an audience is filtered for', () => {
    expect(getGroupCardTags(hit({ groupFor: 'Anyone' }))).toEqual([]);
    expect(
      getGroupCardTags(hit({ groupFor: 'Anyone' }), { groupFor: ['Anyone'] }),
    ).toEqual([{ label: 'Anyone', state: 'match' }]);
  });

  describe('in the Spanish finder', () => {
    it('leads a Spanish group with “En español” and labels tags in Spanish', () => {
      expect(
        getGroupCardTags(
          hit({
            groupFor: 'Women',
            language: 'Spanish',
            topics: ['Bible Study', 'Prayer'],
          }),
          {},
          es,
        ),
      ).toEqual([
        { label: 'En español', state: 'plain' },
        { label: 'Mujeres', state: 'plain' },
        { label: 'Estudio bíblico', state: 'plain' },
      ]);
    });

    it('keeps “En español” first when every other tag matches a pick', () => {
      expect(
        getGroupCardTags(
          hit({
            groupFor: 'Women',
            language: 'Spanish',
            topics: ['Bible Study', 'Prayer'],
          }),
          { groupFor: ['Women'], topics: ['Bible Study', 'Prayer'] },
          es,
        ),
      ).toEqual([
        { label: 'En español', state: 'plain' },
        { label: 'Mujeres', state: 'match' },
        { label: 'Estudio bíblico', state: 'match' },
        { label: 'Oración', state: 'match' },
      ]);
    });

    it('gives an English group no language tag', () => {
      expect(
        getGroupCardTags(
          hit({ groupFor: 'Women', language: 'English', topics: ['Prayer'] }),
          {},
          es,
        ),
      ).toEqual([
        { label: 'Mujeres', state: 'plain' },
        { label: 'Oración', state: 'plain' },
      ]);
    });

    it('shows one language tag, as a match, when Spanish is filtered', () => {
      expect(
        getGroupCardTags(
          hit({ groupFor: 'Men', language: 'Spanish' }),
          { language: ['Spanish'] },
          es,
        ),
      ).toEqual([
        { label: 'En español', state: 'match' },
        { label: 'Hombres', state: 'plain' },
      ]);
    });

    it('marks an English group missing (✕) when Spanish is filtered', () => {
      expect(
        getGroupCardTags(
          hit({ language: 'English', topics: ['Prayer'] }),
          { language: ['Spanish'] },
          es,
        ),
      ).toEqual([
        { label: 'En español', state: 'missing' },
        { label: 'Oración', state: 'plain' },
      ]);
    });
  });
});
