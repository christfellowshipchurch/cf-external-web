import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readRecentGroupSearches } from '../../recent-searches';
import { GroupSearchField } from '../group-search-field.component';
import { GroupSearchScreen } from '../group-search-screen.component';

function renderScreen(query?: string) {
  const onSearch = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <GroupSearchScreen
      open
      onOpenChange={onOpenChange}
      query={query}
      onSearch={onSearch}
    />,
  );
  return { onSearch, onOpenChange };
}

describe('GroupSearchScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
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
