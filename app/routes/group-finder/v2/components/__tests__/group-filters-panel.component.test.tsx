import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_GROUP_FILTER_LISTS } from '../../group-filter-options';
import {
  GROUP_FINDER_COPY,
  GroupFinderCopyContext,
} from '../../group-finder-copy';
import { GroupFiltersPanel } from '../group-filters-panel.component';

let search: {
  nbHits: number;
  status: string;
  results: Record<string, unknown> | null;
};

vi.mock('react-instantsearch', () => ({
  useStats: () => ({ nbHits: search.nbHits }),
  useInstantSearch: () => ({
    results: search.results,
    status: search.status,
    indexUiState: {},
  }),
  useRefinementList: () => ({ items: [], refine: vi.fn() }),
}));

const panel = (
  <GroupFiltersPanel
    open
    onOpenChange={vi.fn()}
    chips={[]}
    onRemoveChip={vi.fn()}
    onClearAll={vi.fn()}
    distanceControl={null}
    campusControl={null}
    ageInput=''
    setAgeInput={vi.fn()}
    filterLists={DEFAULT_GROUP_FILTER_LISTS}
  />
);

describe('GroupFiltersPanel show groups button', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = { nbHits: 62, status: 'idle', results: {} };
  });

  const button = (name: string) => screen.getByRole('button', { name });

  it('shows the live result count', () => {
    const { rerender } = render(panel);
    expect(button('Show 62 groups')).toBeInTheDocument();

    search.nbHits = 1;
    rerender(<div>{panel}</div>);
    expect(button('Show 1 group')).toBeInTheDocument();
  });

  it('offers the closest match when nothing meets the picks', () => {
    // The client then returns every group, so nbHits is not zero.
    search = { nbHits: 243, status: 'idle', results: { closestMatch: true } };
    render(panel);
    expect(button('See closest match')).toBeInTheDocument();
  });

  it('offers the closest match when the search finds no groups', () => {
    search.nbHits = 0;
    render(panel);
    expect(button('See closest match')).toBeInTheDocument();
  });

  it.each([
    ['before the first results', { status: 'loading', results: null }],
    ['when the search failed', { status: 'error', results: {} }],
  ])('has no count %s', (_when, state) => {
    search = { nbHits: 0, ...state };
    render(panel);
    expect(button('Show groups')).toBeInTheDocument();
  });

  it('counts in Spanish', () => {
    render(
      <GroupFinderCopyContext.Provider value={GROUP_FINDER_COPY.es}>
        {panel}
      </GroupFinderCopyContext.Provider>,
    );
    expect(button('Ver 62 grupos')).toBeInTheDocument();
  });
});
