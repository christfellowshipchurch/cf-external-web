import { describe, expect, it } from 'vitest';

import { groupSizeFromCount, groupSizeRangeLabel } from '../group-size';

describe('group size ranges (Spec 4)', () => {
  it.each([
    [0, 'new', null],
    [5, 'new', null],
    [6, 'under-8', 'Under 8 members'],
    [7, 'under-8', 'Under 8 members'],
    [8, '8-12', '8–12 members'],
    [12, '8-12', '8–12 members'],
    [13, '13-20', '13–20 members'],
    [20, '13-20', '13–20 members'],
    [21, '20-plus', '20+ members'],
    [140, '20-plus', '20+ members'],
  ] as const)('%i active members -> %s', (count, size, label) => {
    expect(groupSizeFromCount(count)).toBe(size);
    expect(groupSizeRangeLabel(groupSizeFromCount(count))).toBe(label);
  });
});
