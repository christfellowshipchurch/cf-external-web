import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GroupFinderCampusControl } from '../campus-control.component';

const refine = vi.fn();
let items: { value: string; isRefined: boolean }[] = [];

vi.mock('react-instantsearch', () => ({
  useRefinementList: () => ({ items, refine }),
}));

function renderControl() {
  render(
    <GroupFinderCampusControl
      campusGeoByName={{}}
      startingPoint={null}
      campusOnly={false}
      onCampusOnlyChange={vi.fn()}
      onClear={vi.fn()}
    />,
  );
}

describe('GroupFinderCampusControl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    items = [
      { value: 'Stuart', isRefined: true },
      { value: 'Jupiter', isRefined: false },
      { value: 'Online (CF Everywhere)', isRefined: false },
      { value: 'Christ Fellowship Español Royal Palm Beach', isRefined: false },
    ];
  });

  // Austin's Figma note: campus labels say "Campus" (CFDP-4647). Algolia and
  // the URL still get the raw campus name.
  it('labels campuses "… Campus" but refines by the raw name', async () => {
    const user = userEvent.setup();
    renderControl();

    await user.click(screen.getByRole('button', { name: /Stuart Campus/ }));
    await user.click(screen.getByRole('button', { name: /^Jupiter Campus/ }));

    expect(refine.mock.calls).toEqual([['Stuart'], ['Jupiter']]);

    refine.mockClear();
    await user.click(screen.getByRole('button', { name: /Stuart Campus/ }));
    await user.click(
      screen.getByRole('button', { name: 'Español Royal Palm Beach' }),
    );
    expect(refine).toHaveBeenLastCalledWith(
      'Christ Fellowship Español Royal Palm Beach',
    );
  });

  it('lists campuses A–Z with online last, notes and the Español tag', async () => {
    const user = userEvent.setup();
    renderControl();
    await user.click(screen.getByRole('button', { name: /Stuart Campus/ }));

    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      'Español Royal Palm BeachEspañol',
      'Jupiter CampusIndiantown Rd',
      'Stuart CampusYour campus',
      'Christ Fellowship OnlineMeets by video · any location',
    ]);
  });

  it('finds the online campus by its label or its raw name', async () => {
    const user = userEvent.setup();
    renderControl();
    await user.click(screen.getByRole('button', { name: /Stuart Campus/ }));
    const search = screen.getByRole('searchbox', { name: 'Search campuses' });

    await user.type(search, 'everywhere');
    expect(
      screen.getByRole('button', { name: /^Christ Fellowship Online/ }),
    ).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'christ fellowship online');
    expect(
      screen.getByRole('button', { name: /^Christ Fellowship Online/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Jupiter Campus/ }),
    ).not.toBeInTheDocument();
  });
});
