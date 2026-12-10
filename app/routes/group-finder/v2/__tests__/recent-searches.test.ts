import { beforeEach, describe, expect, it } from 'vitest';

import {
  addRecentGroupSearch,
  readRecentGroupSearches,
  RECENT_GROUP_SEARCHES_KEY,
  removeRecentGroupSearch,
} from '../recent-searches';

describe('recent group searches', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the last four, newest first, without case-insensitive repeats', () => {
    for (const query of ['prayer', 'marcus', 'hiking', 'men', 'Prayer ']) {
      addRecentGroupSearch(query);
    }

    expect(readRecentGroupSearches()).toEqual([
      'Prayer',
      'men',
      'hiking',
      'marcus',
    ]);
  });

  it('removes one search', () => {
    addRecentGroupSearch('marcus');
    addRecentGroupSearch('hiking');

    expect(removeRecentGroupSearch('marcus')).toEqual(['hiking']);
    expect(readRecentGroupSearches()).toEqual(['hiking']);
  });

  it('reads bad stored data as empty', () => {
    localStorage.setItem(RECENT_GROUP_SEARCHES_KEY, '{not json');
    expect(readRecentGroupSearches()).toEqual([]);
    localStorage.setItem(RECENT_GROUP_SEARCHES_KEY, '[1, "ok", "", "OK"]');
    expect(readRecentGroupSearches()).toEqual(['ok']);
  });
});
