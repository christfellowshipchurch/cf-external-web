import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  GroupFinderHelpStrip,
  GroupFinderNoResults,
} from '../group-finder-no-results.component';

vi.mock('~/components/modals', () => ({
  HelpMeFindAGroupModal: ({ children }: { children: React.ReactNode }) => (
    <div data-testid='help-me-find-a-group-modal'>{children}</div>
  ),
}));

describe('GroupFinderNoResults', () => {
  it('names the search term when there is one', () => {
    render(<GroupFinderNoResults query=' hiking ' onAdjustFilters={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'No groups match “hiking”' }),
    ).toBeInTheDocument();
  });

  it('falls back to filter copy when only filters produced no hits', () => {
    render(<GroupFinderNoResults onAdjustFilters={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'No groups match your filters' }),
    ).toBeInTheDocument();
  });

  it('calls onAdjustFilters from the Adjust filters button', () => {
    const onAdjustFilters = vi.fn();
    render(<GroupFinderNoResults onAdjustFilters={onAdjustFilters} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adjust filters' }));

    expect(onAdjustFilters).toHaveBeenCalledTimes(1);
  });

  it('opens the Help Me Find a Group form from Talk to our team', () => {
    render(<GroupFinderNoResults onAdjustFilters={vi.fn()} />);

    const button = screen.getByRole('button', { name: /talk to our team/i });
    expect(
      button.closest('[data-testid="help-me-find-a-group-modal"]'),
    ).not.toBeNull();
  });
});

describe('GroupFinderHelpStrip', () => {
  it('offers Talk to our team through the Help Me Find a Group form', () => {
    render(<GroupFinderHelpStrip />);

    expect(screen.getByText('Not finding the right fit?')).toBeInTheDocument();
    expect(
      screen
        .getByRole('button', { name: /talk to our team/i })
        .closest('[data-testid="help-me-find-a-group-modal"]'),
    ).not.toBeNull();
  });
});
