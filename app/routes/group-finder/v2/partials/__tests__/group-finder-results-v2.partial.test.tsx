import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { GroupType } from '../../../types';
import { GroupFinderResultsV2 } from '../group-finder-results-v2.partial';

vi.mock('../../components/group-finder-no-results.component', () => ({
  GroupFinderNoResults: () => <div>no results state</div>,
  GroupFinderHelpStrip: () => <div>help strip</div>,
}));
vi.mock('../../components/group-hit-v2.component', () => ({
  GroupHitV2: ({ hit }: { hit: GroupType }) => <div>card {hit.objectID}</div>,
  groupCardThemesFor: (ids: string[]) => ids.map(() => 'light'),
}));

const loadState = vi.hoisted(() => ({
  isStalled: false,
  hasLoadError: false,
  retry: vi.fn(),
}));
vi.mock(
  '../../components/group-finder-loading-states.component',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useGroupFinderLoadState: () => loadState,
  }),
);

const hit = { objectID: 'g1' } as GroupType;

function renderResults(
  props: Partial<ComponentProps<typeof GroupFinderResultsV2>> = {},
) {
  return render(
    <GroupFinderResultsV2
      groupHits={[hit]}
      groupNbHits={1}
      isLoading={false}
      fromGroupFinderUrl='/group-finder'
      isGeoSearch={false}
      campusCityByName={{}}
      onAdjustFilters={vi.fn()}
      header={<div>results header</div>}
      showHeader
      pagination={null}
      {...props}
    />,
    { wrapper: MemoryRouter },
  );
}

describe('GroupFinderResultsV2', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadState.isStalled = false;
    loadState.hasLoadError = false;
  });

  it('shows the cards and the help strip when there are hits', () => {
    renderResults();
    expect(screen.getByText('card g1')).toBeInTheDocument();
    expect(screen.getByText('help strip')).toBeInTheDocument();
    expect(screen.queryByText('no results state')).not.toBeInTheDocument();
  });

  it('shows the no-results state, and the header when asked, for zero hits', () => {
    renderResults({ groupHits: [], groupNbHits: 0, showHeader: true });
    expect(screen.getByText('no results state')).toBeInTheDocument();
    expect(screen.getByText('results header')).toBeInTheDocument();
    expect(screen.queryByText('help strip')).not.toBeInTheDocument();
  });

  it('hides the header for zero hits when it is not asked for', () => {
    renderResults({ groupHits: [], groupNbHits: 0, showHeader: false });
    expect(screen.queryByText('results header')).not.toBeInTheDocument();
  });

  it('keeps the help strip on a page past the last one', () => {
    renderResults({ groupHits: [], groupNbHits: 25 });
    expect(screen.queryByText('no results state')).not.toBeInTheDocument();
    expect(screen.getByText('help strip')).toBeInTheDocument();
  });

  it('does not show the no-results state while loading', () => {
    renderResults({ groupHits: [], groupNbHits: 0, isLoading: true });
    expect(screen.queryByText('no results state')).not.toBeInTheDocument();
  });

  it('keeps the current cards, dimmed, while a fast search loads', () => {
    renderResults({ isLoading: true });
    expect(screen.getByText('card g1')).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: 'Loading groups' }),
    ).not.toBeInTheDocument();
  });

  it('swaps the cards and count for skeletons once the search stalls', () => {
    loadState.isStalled = true;
    renderResults({ isLoading: true });
    expect(
      screen.getByRole('status', { name: 'Loading groups' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('card g1')).not.toBeInTheDocument();
    expect(screen.queryByText('results header')).not.toBeInTheDocument();
  });

  it('keeps the shown cards and adds placeholders when "Show more" stalls', () => {
    loadState.isStalled = true;
    renderResults({ loadingMoreCount: 3 });
    expect(screen.getByText('card g1')).toBeInTheDocument();
    expect(screen.getByText('results header')).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: 'Loading groups' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Loading more groups' }).children,
    ).toHaveLength(3);
  });

  it('keeps the header, with its launch prompt, while a search stalls', () => {
    loadState.isStalled = true;
    renderResults({ isLoading: true, showGroupsLaunchNotify: true });
    expect(screen.getByText('results header')).toBeInTheDocument();
  });

  it('shows the error state, without header, pagination or help strip, and retries', () => {
    loadState.hasLoadError = true;
    renderResults({
      groupHits: [],
      groupNbHits: 0,
      pagination: <div>pages</div>,
    });
    expect(
      screen.getByRole('heading', { name: 'We couldn’t load groups' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('no results state')).not.toBeInTheDocument();
    expect(screen.queryByText('results header')).not.toBeInTheDocument();
    expect(screen.queryByText('pages')).not.toBeInTheDocument();
    expect(screen.queryByText('help strip')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(loadState.retry).toHaveBeenCalledTimes(1);
  });

  it('labels the grid "Closest match" when no group meets a picked filter', () => {
    const onAdjustFilters = vi.fn();
    renderResults({ isClosestMatch: true, onAdjustFilters });

    expect(screen.getByText('Closest match')).toBeInTheDocument();
    expect(screen.getByText('card g1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Adjust filters' }));
    expect(onAdjustFilters).toHaveBeenCalled();
  });

  it('leads a search with no hits with the message, then its closest group (CFDP-4689)', () => {
    renderResults({
      groupHits: [],
      groupNbHits: 0,
      query: 'bible zzzq',
      searchClosestMatchHits: [{ objectID: 'bible' } as GroupType],
    });

    const message = screen.getByText('no results state');
    const closest = screen.getByText('card bible');
    expect(
      message.compareDocumentPosition(closest) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('has no "Closest match" label for ordinary results', () => {
    renderResults();
    expect(screen.queryByText('Closest match')).not.toBeInTheDocument();
  });
});
