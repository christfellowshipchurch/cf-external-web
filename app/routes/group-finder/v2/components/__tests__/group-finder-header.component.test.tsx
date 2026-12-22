import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithRouter, screen, userEvent } from '~/test-utils/render';
import { GroupFinderHeader } from '../group-finder-header.component';

function renderHeader(query: string | undefined) {
  const handlers = {
    onOpenFilters: vi.fn(),
    onOpenSearch: vi.fn(),
    onClearSearch: vi.fn(),
    onOpenDesktopSearch: vi.fn(),
  };
  renderWithRouter(
    <GroupFinderHeader query={query} filterCount={2} {...handlers} />,
    { route: '/group-finder' },
  );
  return handlers;
}

describe('GroupFinderHeader while a search is on (CFDP-4686)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The setup file's mock can't be called with `new`.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the page heading and shows the search header instead of the title', () => {
    renderHeader('finances');

    expect(
      screen.getAllByRole('heading', { level: 1, name: 'Groups' }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: 'Search groups: finances' }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: 'Filters, 2 applied' }).length,
    ).toBeGreaterThan(0);
  });

  it('ends the search with Back instead of leaving the finder', async () => {
    const { onClearSearch } = renderHeader('finances');

    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);
    expect(onClearSearch).toHaveBeenCalledOnce();
  });

  it('leaves the finder with Back when no search is on', () => {
    renderHeader(undefined);

    expect(
      screen.getAllByRole('link', { name: 'Back' }).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});
