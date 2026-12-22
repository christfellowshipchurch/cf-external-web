import { beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen, userEvent } from '~/test-utils/render';
import type { AppliedFilterChip } from '../../group-filter-options';
import { GroupFinderFiltersBar } from '../group-finder-filters-bar.component';

vi.mock('~/hooks/use-sticky-top-below-navbar', () => ({
  useStickyTopBelowNavbarClass: () => 'top-0',
}));

const women = { key: 'groupFor:Women', label: 'Women' } as AppliedFilterChip;
const tuesday = {
  key: 'meetingDay:Tuesday',
  label: 'Tuesday',
} as AppliedFilterChip;

function renderBar(chips: AppliedFilterChip[], query?: string) {
  const handlers = {
    onRemoveChip: vi.fn(),
    onClearAll: vi.fn(),
    onOpenFilters: vi.fn(),
  };
  render(<GroupFinderFiltersBar query={query} chips={chips} {...handlers} />);
  return handlers;
}

describe('GroupFinderFiltersBar (CFDP-4686)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('is one Filters bar with the hint, and no search field, when nothing is applied', async () => {
    const { onOpenFilters } = renderBar([]);

    expect(
      screen.getByText('Day, place, people, interests'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Clear all')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /search/i })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(onOpenFilters).toHaveBeenCalledOnce();
  });

  it('becomes a box with the count, Clear all and one removable chip per filter', async () => {
    const { onRemoveChip, onClearAll } = renderBar([women, tuesday]);

    expect(
      screen.getByRole('button', { name: 'Filters, 2 applied' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Day, place, people, interests'),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Remove Women' }));
    expect(onRemoveChip).toHaveBeenCalledWith(women);

    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onClearAll).toHaveBeenCalledOnce();
  });
});
