import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loaderData = vi.hoisted(() => ({ groupFinderV2: false }));

vi.mock('react-router', async () => {
  const actual =
    await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useLoaderData: () => loaderData };
});
vi.mock('../finder/loader', () => ({ loader: vi.fn() }));
vi.mock('../class-single/loader', () => ({ loader: vi.fn() }));
vi.mock('../class-single/action', () => ({ action: vi.fn() }));
vi.mock('../finder/class-finder', () => ({
  ClassFinderPage: () => <div>current page</div>,
}));
vi.mock('../v2/class-finder-v2', () => ({
  ClassFinderV2Page: () => <div>v2 page</div>,
}));
vi.mock('../class-single/class-single-page', () => ({
  ClassSinglePage: () => <div>current page</div>,
}));
vi.mock('../class-single/v2/class-single-v2-page', () => ({
  ClassSingleV2Page: () => <div>v2 page</div>,
}));

import ClassSingleRoute from '../../class-finder_.$path';
import ClassFinderRoute from '../route';

describe.each([
  ['class finder', ClassFinderRoute],
  ['class page', ClassSingleRoute],
])('%s GROUP_FINDER_V2 flag', (_name, Route) => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the current page when the flag is off', () => {
    loaderData.groupFinderV2 = false;
    render(<Route />);
    expect(screen.getByText('current page')).toBeInTheDocument();
    expect(screen.queryByText('v2 page')).not.toBeInTheDocument();
  });

  it('renders the new page when the flag is on', () => {
    loaderData.groupFinderV2 = true;
    render(<Route />);
    expect(screen.getByText('v2 page')).toBeInTheDocument();
    expect(screen.queryByText('current page')).not.toBeInTheDocument();
  });
});
