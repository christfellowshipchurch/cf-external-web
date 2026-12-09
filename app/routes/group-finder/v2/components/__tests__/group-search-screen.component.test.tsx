import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readRecentGroupSearches } from '../../recent-searches';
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

  it('runs a popular topic', () => {
    const { onSearch } = renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Book Club' }));

    expect(onSearch).toHaveBeenCalledWith('Book Club');
    expect(readRecentGroupSearches()).toEqual(['Book Club']);
  });
});
