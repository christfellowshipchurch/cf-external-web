import * as RadixSlider from '@radix-ui/react-slider';
import { useState } from 'react';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { GROUP_FINDER_RADIUS_STOPS } from '../../group-finder-url-state';
import { isNoLimitRadius } from '../hard-search-params';
import type { StartingPoint } from '../place-search';
import { StartingPointPicker } from './starting-point-picker.component';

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
  const [pickerOpen, setPickerOpen] = useState(false);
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
        <span>Groups within</span>
        <span className='inline-flex items-center gap-1 rounded-md bg-[#E3F2F8] px-2 py-0.5 font-bold text-navy'>
          <Icon name='car' size={16} />
          {radiusLabel(radius)}
        </span>
        <span>of</span>
        {startingPoint ? (
          <span className='inline-flex min-w-0 max-w-full items-center gap-1'>
            <button
              type='button'
              disabled={radiusDisabled}
              onClick={() => setPickerOpen(true)}
              className='inline-flex min-w-0 items-center gap-1 rounded-md px-1 font-bold text-ocean underline decoration-dotted underline-offset-4 disabled:cursor-not-allowed'
            >
              <Icon name='map' size={16} className='shrink-0' />
              <span className='truncate'>{startingPoint.label}</span>
            </button>
            <button
              type='button'
              aria-label='Remove starting point'
              disabled={radiusDisabled}
              onClick={() => onStartingPointChange(null)}
              className='shrink-0 text-text-secondary disabled:cursor-not-allowed'
            >
              <Icon name='x' size={16} />
            </button>
          </span>
        ) : (
          <button
            type='button'
            disabled={radiusDisabled}
            onClick={() => setPickerOpen(true)}
            className='inline-flex items-center gap-1 rounded-md border-2 border-dashed border-ocean px-2 py-0.5 font-bold text-ocean disabled:cursor-not-allowed'
          >
            <Icon name='map' size={16} />
            Add your location
          </button>
        )}
      </div>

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
          aria-label='Distance'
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
        {!startingPoint && !radiusDisabled ? (
          <p className='text-xs text-text-secondary'>
            Add your location to limit groups by distance.
          </p>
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
        Online only
      </button>

      <StartingPointPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        apiKey={apiKey}
        value={startingPoint}
        radiusMiles={isNoLimitRadius(radius) ? null : radius}
        onConfirm={onStartingPointChange}
      />
    </div>
  );
}
