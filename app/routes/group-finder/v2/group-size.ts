import { GROUP_FINDER_V2_HITS_PER_PAGE } from '../components/build-group-finder-algolia-search';

/**
 * Group size as Spec 4's ranges (CFDP-4608). The server turns a member count
 * into one of these, so the exact number never reaches the browser.
 */
export type GroupSize = 'new' | 'under-8' | '8-12' | '13-20' | '20-plus';

/** Most ids per `/api/group-sizes` read: one "Show more groups" page. */
export const GROUP_SIZE_BATCH = GROUP_FINDER_V2_HITS_PER_PAGE;

/** Active, non-archived members -> range. 0–5 is a new group. */
export function groupSizeFromCount(count: number): GroupSize {
  if (count <= 5) return 'new';
  if (count <= 7) return 'under-8';
  if (count <= 12) return '8-12';
  if (count <= 20) return '13-20';
  return '20-plus';
}

/** The New group badge text; it replaces the range. */
export const NEW_GROUP_LABEL = 'New group · just getting started';

const RANGE_LABELS: Record<Exclude<GroupSize, 'new'>, string> = {
  'under-8': 'Under 8 members',
  '8-12': '8–12 members',
  '13-20': '13–20 members',
  '20-plus': '20+ members',
};

/** "8–12 members", or null for a new group (show the badge instead). */
export function groupSizeRangeLabel(size: GroupSize): string | null {
  return size === 'new' ? null : RANGE_LABELS[size];
}

export function isGroupSize(value: unknown): value is GroupSize {
  return (
    value === 'new' || (typeof value === 'string' && value in RANGE_LABELS)
  );
}
