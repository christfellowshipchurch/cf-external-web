import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loaderData = vi.hoisted(() => ({ groupFinderV2: false }));

vi.mock('react-router', async () => {
  const actual =
    await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useLoaderData: () => loaderData };
});
vi.mock('../action', () => ({ action: vi.fn() }));
vi.mock('../loader', () => ({ loader: vi.fn() }));
vi.mock('../meta', () => ({ meta: vi.fn() }));
vi.mock('../group-finder', () => ({
  GroupFinderPage: () => <div>current finder</div>,
}));
vi.mock('../v2/group-finder-v2', () => ({
  GroupFinderV2Page: () => <div>finder v2</div>,
}));

import GroupFinderRoute from '../route';

describe('GroupFinderRoute GROUP_FINDER_V2 flag', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the current finder when the flag is off', () => {
    loaderData.groupFinderV2 = false;
    render(<GroupFinderRoute />);
    expect(screen.getByText('current finder')).toBeInTheDocument();
    expect(screen.queryByText('finder v2')).not.toBeInTheDocument();
  });

  it('renders Groups Finder 2.0 when the flag is on', () => {
    loaderData.groupFinderV2 = true;
    render(<GroupFinderRoute />);
    expect(screen.getByText('finder v2')).toBeInTheDocument();
    expect(screen.queryByText('current finder')).not.toBeInTheDocument();
  });
});
