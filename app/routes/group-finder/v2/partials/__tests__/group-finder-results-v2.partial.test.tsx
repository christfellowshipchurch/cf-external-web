import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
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
      isVirtualFilterActive={false}
      campusCityByName={{}}
      onAdjustFilters={vi.fn()}
      header={<div>results header</div>}
      showHeader
      pagination={null}
      {...props}
    />,
  );
}

describe('GroupFinderResultsV2', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});
