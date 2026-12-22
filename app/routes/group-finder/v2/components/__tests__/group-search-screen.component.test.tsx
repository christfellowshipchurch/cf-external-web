import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POPULAR_GROUP_SEARCHES } from '../../popular-searches';
import { readRecentGroupSearches } from '../../recent-searches';
import { GroupSearchField } from '../group-search-field.component';
import { GroupSearchScreen } from '../group-search-screen.component';

function renderScreen(
  query?: string,
  popularSearches: readonly string[] = POPULAR_GROUP_SEARCHES,
) {
  const onSearch = vi.fn();
  const onOpenChange = vi.fn();
  const onOpenFilters = vi.fn();
  render(
    <GroupSearchScreen
      open
      onOpenChange={onOpenChange}
      query={query}
      onSearch={onSearch}
      popularSearches={popularSearches}
      filterCount={2}
      onOpenFilters={onOpenFilters}
    />,
  );
  return { onSearch, onOpenChange, onOpenFilters };
}

describe('GroupSearchScreen', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs a typed search on Enter, saves it, and closes', () => {
    const { onSearch, onOpenChange } = renderScreen();

    const input = screen.getByRole('searchbox', { name: 'Search groups' });
    fireEvent.change(input, { target: { value: '  marcus ' } });
    fireEvent.submit(input);

    expect(onSearch).toHaveBeenCalledWith('marcus');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(readRecentGroupSearches()).toEqual(['marcus']);
  });

  it('opens filters from the phone search header without running the search (CFDP-4686)', () => {
    const { onSearch, onOpenFilters } = renderScreen();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search groups' }), {
      target: { value: 'marcus' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filters, 2 applied' }));

    expect(onOpenFilters).toHaveBeenCalledOnce();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('lists saved searches, which run again and can be removed', () => {
    localStorage.setItem(
      'groupFinderRecentSearches',
      JSON.stringify(['hiking', 'marcus']),
    );
    const { onSearch } = renderScreen();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove hiking from recent searches',
      }),
    );
    expect(screen.queryByText('hiking')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'marcus' }));
    expect(onSearch).toHaveBeenCalledWith('marcus');
  });

  it('runs a popular search', () => {
    const { onSearch } = renderScreen();

    const popular = screen.getByRole('region', { name: 'Popular searches' });
    fireEvent.click(within(popular).getByRole('button', { name: 'Book Club' }));

    expect(onSearch).toHaveBeenCalledWith('Book Club');
    expect(readRecentGroupSearches()).toEqual(['Book Club']);
  });

  it('shows the popular searches it is given, in order', () => {
    renderScreen(undefined, ['Men', 'Prayer']);

    const popular = screen.getByRole('region', { name: 'Popular searches' });
    expect(
      within(popular)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Men', 'Prayer']);
  });

  it('counts a typed known word toward the popular list', () => {
    renderScreen();

    const input = screen.getByRole('searchbox', { name: 'Search groups' });
    fireEvent.change(input, { target: { value: 'guys' } });
    fireEvent.submit(input);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ term: 'Men' }),
    );
  });

  it('does not count a typed name or a chip tap', () => {
    renderScreen();

    const input = screen.getByRole('searchbox', { name: 'Search groups' });
    fireEvent.change(input, { target: { value: 'marcus' } });
    fireEvent.submit(input);
    const popular = screen.getByRole('region', { name: 'Popular searches' });
    fireEvent.click(within(popular).getByRole('button', { name: 'Prayer' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never reads browser storage during a server render', () => {
    const getItem = vi
      .spyOn(window.Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('localStorage read during render');
      });

    expect(() =>
      renderToString(
        <GroupSearchScreen
          open
          onOpenChange={vi.fn()}
          query='marcus'
          onSearch={vi.fn()}
          popularSearches={POPULAR_GROUP_SEARCHES}
          filterCount={0}
          onOpenFilters={vi.fn()}
        />,
      ),
    ).not.toThrow();
    expect(getItem).not.toHaveBeenCalled();
    getItem.mockRestore();
  });
});

describe('GroupSearchField', () => {
  it('keeps focus in the field after clearing the search', () => {
    const { rerender } = render(
      <GroupSearchField query='marcus' onOpen={vi.fn()} onClear={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    rerender(<GroupSearchField query='' onOpen={vi.fn()} onClear={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Search groups' })).toHaveFocus();
  });
});
