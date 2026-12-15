import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GROUP_FINDER_LOAD_TIMEOUT_MS,
  GroupFinderLoadError,
  GroupHitSkeleton,
  getGroupFinderResultsView,
  useLoadTimedOut,
} from '../group-finder-loading-states.component';

describe('getGroupFinderResultsView', () => {
  const idle = {
    hasLoadError: false,
    isLoading: false,
    isStalled: false,
    nbHits: 24,
    shownHitCount: 12,
  };

  it('shows the cards once a search has finished with hits', () => {
    expect(getGroupFinderResultsView(idle)).toBe('results');
  });

  it('shows the error state over everything else, including zero hits', () => {
    expect(
      getGroupFinderResultsView({ ...idle, hasLoadError: true, nbHits: 0 }),
    ).toBe('error');
    expect(
      getGroupFinderResultsView({
        ...idle,
        hasLoadError: true,
        isLoading: true,
        isStalled: true,
      }),
    ).toBe('error');
  });

  it('shows the empty state only when a finished search has no hits', () => {
    expect(
      getGroupFinderResultsView({ ...idle, nbHits: 0, shownHitCount: 0 }),
    ).toBe('empty');
    expect(
      getGroupFinderResultsView({
        ...idle,
        isLoading: true,
        nbHits: 0,
        shownHitCount: 0,
      }),
    ).toBe('skeleton');
  });

  it('keeps the current cards while a fast search is loading', () => {
    expect(getGroupFinderResultsView({ ...idle, isLoading: true })).toBe(
      'results',
    );
  });

  it('switches to skeletons once the search stalls', () => {
    expect(
      getGroupFinderResultsView({ ...idle, isLoading: true, isStalled: true }),
    ).toBe('skeleton');
  });
});

describe('useLoadTimedOut', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses a 10 second timeout', () => {
    expect(GROUP_FINDER_LOAD_TIMEOUT_MS).toBe(10_000);
  });

  it('times out only after loading for the full timeout', () => {
    const { result } = renderHook(() => useLoadTimedOut(true, 0));

    act(() => vi.advanceTimersByTime(GROUP_FINDER_LOAD_TIMEOUT_MS - 1));
    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });

  it('never times out while idle', () => {
    const { result } = renderHook(() => useLoadTimedOut(false, 0));

    act(() => vi.advanceTimersByTime(GROUP_FINDER_LOAD_TIMEOUT_MS * 2));
    expect(result.current).toBe(false);
  });

  it('clears when loading finishes', () => {
    const { result, rerender } = renderHook(
      ({ loading }) => useLoadTimedOut(loading, 0),
      { initialProps: { loading: true } },
    );
    act(() => vi.advanceTimersByTime(GROUP_FINDER_LOAD_TIMEOUT_MS));
    expect(result.current).toBe(true);

    rerender({ loading: false });
    expect(result.current).toBe(false);
  });

  it('restarts the clock on a retry while the request is still pending', () => {
    const { result, rerender } = renderHook(
      ({ attempt }) => useLoadTimedOut(true, attempt),
      { initialProps: { attempt: 0 } },
    );
    act(() => vi.advanceTimersByTime(GROUP_FINDER_LOAD_TIMEOUT_MS));
    expect(result.current).toBe(true);

    rerender({ attempt: 1 });
    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(GROUP_FINDER_LOAD_TIMEOUT_MS));
    expect(result.current).toBe(true);
  });
});

describe('GroupHitSkeleton', () => {
  it('spans the same six subgrid rows as a real group card', () => {
    const { container } = render(<GroupHitSkeleton />);
    const card = container.firstElementChild as HTMLElement;

    expect(card).toHaveClass('row-span-6', 'grid-rows-subgrid');
    expect(card.children).toHaveLength(7); // six rows + the arrow circle
    expect(card).toHaveAttribute('aria-hidden');
  });
});

describe('GroupFinderLoadError', () => {
  it('tells the user the filters are kept', () => {
    render(<GroupFinderLoadError onRetry={vi.fn()} />, {
      wrapper: MemoryRouter,
    });

    expect(
      screen.getByRole('heading', { name: 'We couldn’t load groups' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/your filters are saved/i)).toBeInTheDocument();
  });

  it('calls onRetry from Try again', () => {
    const onRetry = vi.fn();
    render(<GroupFinderLoadError onRetry={onRetry} />, {
      wrapper: MemoryRouter,
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('links the groups team to Talk to our team with this search (CFDP-4633)', () => {
    render(
      <MemoryRouter initialEntries={['/group-finder?q=hiking']}>
        <GroupFinderLoadError onRetry={vi.fn()} />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('link', { name: 'Or talk to our groups team' }),
    ).toHaveAttribute(
      'href',
      '/groups/talk-to-our-team?from=%2Fgroup-finder%3Fq%3Dhiking',
    );
  });
});
