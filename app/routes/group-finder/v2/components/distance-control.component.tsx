import * as RadixSlider from '@radix-ui/react-slider';
import { useEffect, useRef, useState } from 'react';
import { useNavigation, useSearchParams } from 'react-router';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import {
  GROUP_FINDER_PARAMS,
  GROUP_FINDER_RADIUS_STOPS,
} from '../../group-finder-url-state';
import { useGroupFinderCopy } from '../group-finder-copy';
import { isNoLimitRadius } from '../hard-search-params';
import type { StartingPoint } from '../place-search';
import { StartingPointPicker } from './starting-point-picker.component';

const SAVE_TIMEOUT_MS = 10_000;

type LatLng = { lat: number; lng: number };

function samePoint(a: LatLng | null, b: LatLng | null) {
  return a?.lat === b?.lat && a?.lng === b?.lng;
}

/**
 * The starting point being saved: set or removed here but not in the URL
 * yet. Each URL write waits for the router to reload the root loader, so the
 * panel would otherwise show the old value (and let people pick again) for a
 * second or more. It clears once the URL has the point, or once the router
 * goes idle without it, which means the save failed.
 */
function usePendingStartingPoint(startingPoint: StartingPoint | null) {
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  // The URL updates in the same render the router goes idle; `startingPoint`
  // follows a render later, so success or failure is read from the URL.
  const lat = searchParams.get(GROUP_FINDER_PARAMS.LAT);
  const lng = searchParams.get(GROUP_FINDER_PARAMS.LNG);
  const urlPoint =
    lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null;
  // `undefined`: nothing saving. `null`: removing the starting point.
  const [pending, setPending] = useState<StartingPoint | null | undefined>(
    undefined,
  );
  const [failed, setFailed] = useState(false);
  const wasNavigating = useRef(false);

  useEffect(() => {
    const navigating = navigation.state !== 'idle';
    const finished = wasNavigating.current && !navigating;
    wasNavigating.current = navigating;
    if (pending === undefined) return;
    if (samePoint(pending, startingPoint)) {
      setPending(undefined);
    } else if (finished && !samePoint(pending, urlPoint)) {
      setPending(undefined);
      setFailed(true);
    }
  }, [navigation.state, pending, startingPoint, urlPoint?.lat, urlPoint?.lng]);

  // Never leave the buttons locked: give up after a while and say so.
  useEffect(() => {
    if (pending === undefined) return;
    const timer = window.setTimeout(() => {
      setPending(undefined);
      setFailed(true);
    }, SAVE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const start = (point: StartingPoint | null) => {
    setFailed(false);
    if (!samePoint(point, startingPoint)) setPending(point);
  };

  return { saving: pending !== undefined, pending, failed, start };
}

function radiusLabel(radius: number) {
  return isNoLimitRadius(radius) ? `${radius}+ mi` : `${radius} mi`;
}

/**
 * "Groups within [10 mi] of [place]" (Figma 3602-2769). The radius only
 * applies once a starting point is set; Online only turns it off.
 */
export function GroupFinderDistanceControl({
  apiKey,
  startingPoint,
  radius,
  onlineOnly,
  onStartingPointChange,
  onRadiusChange,
  onOnlineOnlyChange,
}: {
  apiKey: string | null;
  startingPoint: StartingPoint | null;
  radius: number;
  onlineOnly: boolean;
  onStartingPointChange: (point: StartingPoint | null) => void;
  onRadiusChange: (radius: number) => void;
  onOnlineOnlyChange: (onlineOnly: boolean) => void;
}) {
  const copy = useGroupFinderCopy();
  const t = copy.distance;
  const [pickerOpen, setPickerOpen] = useState(false);
  const save = usePendingStartingPoint(startingPoint);
  const changeStartingPoint = (point: StartingPoint | null) => {
    save.start(point);
    onStartingPointChange(point);
  };
  // While saving, show where the point is going, not where it was.
  const shownPoint = save.saving ? (save.pending ?? null) : startingPoint;
  const mapIcon = save.saving ? (
    <Icon name='loader' size={16} className='shrink-0 animate-spin' />
  ) : (
    <Icon name='map' size={16} className='shrink-0' />
  );
  const stopIndex = Math.max(
    0,
    (GROUP_FINDER_RADIUS_STOPS as readonly number[]).indexOf(radius),
  );
  const radiusDisabled = onlineOnly;

  return (
    <div className='flex w-full min-w-0 flex-col gap-4'>
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-2 text-base text-text-primary',
          radiusDisabled && 'opacity-50',
        )}
      >
        <span>{t.groupsWithin}</span>
        <span className='inline-flex items-center gap-1 rounded-md bg-[#E3F2F8] px-2 py-0.5 font-bold text-navy'>
          <Icon name='car' size={16} />
          {radiusLabel(radius)}
        </span>
        <span>{t.of}</span>
        {shownPoint ? (
          <span className='inline-flex min-w-0 max-w-full items-center gap-1'>
            <button
              type='button'
              disabled={radiusDisabled || save.saving}
              aria-busy={save.saving}
              onClick={() => setPickerOpen(true)}
              className='inline-flex min-w-0 items-center gap-1 rounded-md px-1 font-bold text-ocean underline decoration-dotted underline-offset-4 disabled:cursor-not-allowed disabled:text-text-secondary disabled:no-underline'
            >
              {mapIcon}
              <span className='truncate'>{shownPoint.label}</span>
            </button>
            <button
              type='button'
              aria-label={t.removeStartingPoint}
              disabled={radiusDisabled || save.saving}
              onClick={() => changeStartingPoint(null)}
              className='shrink-0 text-text-secondary disabled:cursor-not-allowed disabled:opacity-40'
            >
              <Icon name='x' size={16} />
            </button>
          </span>
        ) : (
          <button
            type='button'
            disabled={radiusDisabled || save.saving}
            aria-busy={save.saving}
            onClick={() => setPickerOpen(true)}
            className='inline-flex items-center gap-1 rounded-md border-2 border-dashed border-ocean px-2 py-0.5 font-bold text-ocean disabled:cursor-not-allowed disabled:border-[#DEE0E3] disabled:text-text-secondary'
          >
            {mapIcon}
            {t.addLocation}
          </button>
        )}
      </div>
      {save.failed ? (
        <p role='alert' className='-mt-2 text-sm text-[#B42318]'>
          {t.saveFailed}
        </p>
      ) : null}
      {save.saving ? (
        <p role='status' className='sr-only'>
          {t.saving}
        </p>
      ) : null}

      <div
        className={cn('flex flex-col gap-1', radiusDisabled && 'opacity-50')}
      >
        <RadixSlider.Root
          className='relative flex h-8 w-full touch-none select-none items-center'
          min={0}
          max={GROUP_FINDER_RADIUS_STOPS.length - 1}
          step={1}
          value={[stopIndex]}
          disabled={radiusDisabled}
          onValueChange={([index]) =>
            onRadiusChange(GROUP_FINDER_RADIUS_STOPS[index])
          }
          aria-label={t.distance}
        >
          <RadixSlider.Track className='relative h-1 grow rounded-full bg-[#E5E7EB]'>
            <RadixSlider.Range className='absolute h-1 rounded-full bg-ocean' />
          </RadixSlider.Track>
          <RadixSlider.Thumb
            aria-valuetext={radiusLabel(radius)}
            className='block size-5 rounded-full border-2 border-white bg-ocean shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean focus-visible:ring-offset-2'
          />
        </RadixSlider.Root>
        <div
          aria-hidden
          className='flex justify-between text-xs text-text-secondary'
        >
          {GROUP_FINDER_RADIUS_STOPS.map((stop) => (
            <span key={stop}>{radiusLabel(stop)}</span>
          ))}
        </div>
        {!shownPoint && !radiusDisabled ? (
          <p className='text-xs text-text-secondary'>{t.addToLimit}</p>
        ) : null}
      </div>

      <button
        type='button'
        aria-pressed={onlineOnly}
        onClick={() => onOnlineOnlyChange(!onlineOnly)}
        className={cn(
          'inline-flex w-fit items-center gap-1.5 rounded-full border border-[#DEE0E3] px-3 py-1.5 text-sm font-semibold text-text-primary transition-colors',
          onlineOnly
            ? 'border-ocean bg-ocean text-white hover:bg-navy'
            : 'bg-white hover:border-neutral-default',
        )}
      >
        <Icon name='globe' size={16} />
        {copy.chips.onlineOnly}
      </button>

      <StartingPointPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        apiKey={apiKey}
        value={startingPoint}
        radiusMiles={isNoLimitRadius(radius) ? null : radius}
        onConfirm={changeStartingPoint}
      />
    </div>
  );
}
