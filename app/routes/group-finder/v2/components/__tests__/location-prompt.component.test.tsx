import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GROUP_FINDER_COPY,
  GroupFinderCopyContext,
} from '../../group-finder-copy';
import {
  hasSeenLocationPrompt,
  LOCATION_PROMPT_SEEN_KEY,
} from '../../location-prompt-seen';
import type { StartingPoint } from '../../place-search';
import { LocationPrompt } from '../location-prompt.component';

type Success = (position: {
  coords: { latitude: number; longitude: number };
}) => void;
type Failure = (error: Record<string, number | string>) => void;

const geolocationError = (code: number) => ({
  code,
  message: '',
  PERMISSION_DENIED: 1,
  POSITION_UNAVAILABLE: 2,
  TIMEOUT: 3,
});

const getCurrentPosition = vi.fn<(ok: Success, fail: Failure) => void>();

function renderPrompt(
  startingPoint: StartingPoint | null = null,
  lang: 'en' | 'es' = 'en',
  onlineOnly = false,
) {
  const onStartingPointChange = vi.fn();
  const view = render(
    <GroupFinderCopyContext.Provider value={GROUP_FINDER_COPY[lang]}>
      <LocationPrompt
        apiKey={null}
        startingPoint={startingPoint}
        radiusMiles={10}
        onlineOnly={onlineOnly}
        onStartingPointChange={onStartingPointChange}
      />
    </GroupFinderCopyContext.Provider>,
  );
  return { ...view, onStartingPointChange };
}

const prompt = () =>
  screen.queryByRole('dialog', { name: 'See groups closest to you' });
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('LocationPrompt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('shows on the first visit without asking the browser for location', () => {
    renderPrompt();
    expect(prompt()).not.toBeNull();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('stays hidden after it is closed once', () => {
    const { unmount } = renderPrompt();
    click('Close');
    expect(prompt()).toBeNull();
    unmount();

    renderPrompt();
    expect(prompt()).toBeNull();
  });

  it('is skipped when a starting point is already set', () => {
    renderPrompt({ lat: 26.9, lng: -80.1, label: 'Jupiter, FL' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('waits for another visit when Online only is on', () => {
    renderPrompt(null, 'en', true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(hasSeenLocationPrompt()).toBe(false);
  });

  it('is skipped when the browser blocks storage', () => {
    vi.spyOn(window.Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderPrompt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sets the starting point from the device and closes for good', () => {
    const { onStartingPointChange } = renderPrompt();
    click('Use my location');
    expect(screen.getByRole('button', { name: 'Finding you…' })).toBeDisabled();

    act(() =>
      getCurrentPosition.mock.calls[0][0]({
        coords: { latitude: 26.9, longitude: -80.1 },
      }),
    );
    expect(onStartingPointChange).toHaveBeenCalledWith({
      lat: 26.9,
      lng: -80.1,
      label: 'Your current location',
    });
    expect(prompt()).toBeNull();
    expect(hasSeenLocationPrompt()).toBe(true);
  });

  it('ignores a location that arrives after it is closed', () => {
    const { onStartingPointChange } = renderPrompt();
    click('Use my location');
    click('Close');
    act(() =>
      getCurrentPosition.mock.calls[0][0]({
        coords: { latitude: 26.9, longitude: -80.1 },
      }),
    );
    expect(onStartingPointChange).not.toHaveBeenCalled();
  });

  it('switches to "Location is off" when blocked, then opens the picker', () => {
    renderPrompt();
    click('Use my location');
    act(() => getCurrentPosition.mock.calls[0][1](geolocationError(1)));

    expect(
      screen.getByRole('dialog', { name: 'Location is off' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^To turn it on/)).toBeInTheDocument();
    // Reloading after turning location on should offer it again.
    expect(hasSeenLocationPrompt()).toBe(false);

    click('Choose a starting point');
    expect(
      screen.getByRole('dialog', { name: 'Starting point' }),
    ).toBeInTheDocument();
    expect(hasSeenLocationPrompt()).toBe(true);
  });

  it('lets people try again when the location times out', () => {
    renderPrompt();
    click('Use my location');
    act(() => getCurrentPosition.mock.calls[0][1](geolocationError(3)));

    expect(prompt()).not.toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('timed out');
    expect(
      screen.getByRole('button', { name: 'Use my location' }),
    ).toBeEnabled();
  });

  it('"Choose a city" opens the picker without the browser prompt', () => {
    renderPrompt();
    click('Choose a city');
    expect(prompt()).toBeNull();
    expect(
      screen.getByRole('dialog', { name: 'Starting point' }),
    ).toBeInTheDocument();
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(localStorage.getItem(LOCATION_PROMPT_SEEN_KEY)).not.toBeNull();
  });

  it('reads in Spanish', () => {
    renderPrompt(null, 'es');
    expect(
      screen.getByRole('button', { name: 'Usar mi ubicación' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Elegir una ciudad' }),
    ).toBeInTheDocument();
  });
});
