import { describe, expect, it } from 'vitest';

import { getGroupSearchMatch } from '../group-search-match';

const none = { value: '', matchLevel: 'none' as const };
const full = { value: '', matchLevel: 'full' as const };
const partial = { value: '', matchLevel: 'partial' as const };

describe('getGroupSearchMatch', () => {
  it('ranks a leader match above a topic match', () => {
    expect(
      getGroupSearchMatch({
        leaders: [{ id: 1, firstName: 'Marcus', lastName: 'Reyes' }],
        topics: ['Finances'],
        _highlightResult: {
          leaders: [{ firstName: none, lastName: full }],
          topics: [full],
        },
      }),
    ).toEqual({ kind: 'leader', note: 'Led by Marcus Reyes' });
  });

  it('ignores a leader who matches only one word of a longer search', () => {
    // "Young Adults" against a leader named Kevin Young.
    expect(
      getGroupSearchMatch({
        leaders: [{ id: 1, firstName: 'Kevin', lastName: 'Young' }],
        topics: [],
        _highlightResult: { leaders: [{ firstName: none, lastName: partial }] },
      }),
    ).toBeNull();
  });

  it('names a leader when a full-name search matches both parts', () => {
    expect(
      getGroupSearchMatch({
        leaders: [{ id: 1, firstName: 'Marcus', lastName: 'Reyes' }],
        topics: [],
        _highlightResult: {
          leaders: [{ firstName: partial, lastName: partial }],
        },
      }),
    ).toEqual({ kind: 'leader', note: 'Led by Marcus Reyes' });
  });

  it('reads topic highlights by their place in the raw topics array', () => {
    // A blank topic still has a highlight entry, so it must not shift the rest.
    expect(
      getGroupSearchMatch({
        leaders: null,
        topics: ['', 'Prayer', 'Finances'],
        _highlightResult: { topics: [none, none, full] },
      }),
    ).toEqual({ kind: 'topic', note: 'Topic: Finances', topics: ['Finances'] });
  });

  it('ignores a topic that matches only part of a longer search', () => {
    // "Bible Basics" matches the title; the Bible Study topic is only partial.
    expect(
      getGroupSearchMatch({
        leaders: null,
        topics: ['Bible Study'],
        _highlightResult: { topics: [partial] },
      }),
    ).toBeNull();
  });

  it('keeps a comma-joined topic whole, as the card shows it', () => {
    expect(
      getGroupSearchMatch({
        leaders: null,
        topics: ['Prayer, Finances'],
        _highlightResult: { topics: [full] },
      }),
    ).toEqual({
      kind: 'topic',
      note: 'Topic: Prayer, Finances',
      topics: ['Prayer, Finances'],
    });
  });

  it('matches people-who-are and audience tags, but never Anyone', () => {
    expect(
      getGroupSearchMatch({
        leaders: null,
        topics: ['Prayer'],
        peopleWhoAre: ['Single', 'Young Adults'],
        groupFor: 'Women',
        _highlightResult: {
          topics: [none],
          peopleWhoAre: [none, full],
          groupFor: full,
        },
      }),
    ).toEqual({
      kind: 'topic',
      note: 'Topic: Young Adults, Women',
      topics: ['Young Adults', 'Women'],
    });
    expect(
      getGroupSearchMatch({
        leaders: null,
        topics: [],
        groupFor: 'Anyone',
        _highlightResult: { groupFor: full },
      }),
    ).toBeNull();
  });

  it('returns null without highlights or with no leader or topic match', () => {
    expect(
      getGroupSearchMatch({ leaders: null, topics: ['Prayer'] }),
    ).toBeNull();
    expect(
      getGroupSearchMatch({
        leaders: [{ id: 1, firstName: 'Ana', lastName: 'Diaz' }],
        topics: ['Prayer'],
        _highlightResult: {
          leaders: [{ firstName: none, lastName: none }],
          topics: [none],
        },
      }),
    ).toBeNull();
  });
});
