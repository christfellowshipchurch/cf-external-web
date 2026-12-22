import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import {
  GroupFinderHelpStrip,
  GroupFinderNoResults,
} from '../group-finder-no-results.component';

// The finder search, as the Talk to our team page gets it in `from`.
const FINDER_URL = '/group-finder?q=hiking';
const TALK_HREF = '/groups/talk-to-our-team?from=%2Fgroup-finder%3Fq%3Dhiking';

const renderInFinder = (ui: ReactElement) =>
  render(<MemoryRouter initialEntries={[FINDER_URL]}>{ui}</MemoryRouter>);

describe('GroupFinderNoResults', () => {
  it('names the search term when there is one', () => {
    renderInFinder(
      <GroupFinderNoResults query=' hiking ' onAdjustFilters={vi.fn()} />,
    );

    expect(
      screen.getByRole('heading', { name: 'No groups match “hiking”' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Check the spelling, or try a topic like Sports, Friendship, or Bible Study.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'We can help you look' }),
    ).toBeInTheDocument();
  });

  it('falls back to filter copy when only filters produced no hits', () => {
    renderInFinder(<GroupFinderNoResults onAdjustFilters={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'No groups match your filters' }),
    ).toBeInTheDocument();
  });

  it('calls onAdjustFilters from the Adjust filters button', () => {
    const onAdjustFilters = vi.fn();
    renderInFinder(<GroupFinderNoResults onAdjustFilters={onAdjustFilters} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adjust filters' }));

    expect(onAdjustFilters).toHaveBeenCalledTimes(1);
  });

  it('links Talk to our team to its page with this search (CFDP-4633)', () => {
    renderInFinder(<GroupFinderNoResults onAdjustFilters={vi.fn()} />);

    expect(
      screen.getByRole('link', { name: /talk to our team/i }),
    ).toHaveAttribute('href', TALK_HREF);
  });
});

describe('GroupFinderHelpStrip', () => {
  it('links Talk to our team to its page with this search (CFDP-4633)', () => {
    renderInFinder(<GroupFinderHelpStrip />);

    expect(screen.getByText('Not finding the right fit?')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /talk to our team/i }),
    ).toHaveAttribute('href', TALK_HREF);
  });
});
