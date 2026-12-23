import { describe, expect, it } from 'vitest';

import { getClassFilterChips } from '../class-filter-chips';

describe('getClassFilterChips', () => {
  it('names index values the way the site does, in panel order', () => {
    const chips = getClassFilterChips({
      format: ['In Person', 'Virtual'],
      language: ['Spanish'],
      topic: ['Finances'],
      campus: [
        'Okeechobee',
        'Christ Fellowship Español Royal Palm Beach',
        'Online (CF Everywhere)',
      ],
    });

    expect(chips.map(({ label }) => label)).toEqual([
      'Okeechobee',
      'Español Royal Palm Beach',
      'CF Online',
      'In person',
      'Online',
      'Finances',
      'Español',
    ]);
  });
});
