import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';

import { getCurrentPositionFromUserGesture } from '~/lib/browser-geolocation';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { getGroupFinderGeolocationMessage } from '../geolocation-message';
import { useGroupFinderCopy } from '../group-finder-copy';
import {
  hasSeenLocationPrompt,
  markLocationPromptSeen,
} from '../location-prompt-seen';
import type { StartingPoint } from '../place-search';
import { StartingPointPicker } from './starting-point-picker.component';

const PRIMARY_BUTTON =
  'flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 text-[17px] font-bold leading-[1.4] text-white transition-colors hover:bg-navy disabled:opacity-60';
const SECONDARY_BUTTON =
  'flex min-h-[54px] w-full items-center justify-center rounded-xl border-[1.5px] border-[#c9d5dd] bg-white px-4 text-[17px] font-bold leading-[1.4] text-[#0b2e44] transition-colors hover:border-ocean';

/**
 * First-visit location pop-up (Figma 4148-8256): use the device's location, or
 * pick a city in the starting point picker. A bottom sheet on phones, a modal
 * from tablet up. Closing it any way hides it for good on this device.
 */
export function LocationPrompt({
  apiKey,
  startingPoint,
  radiusMiles,
  onlineOnly,
  onStartingPointChange,
}: {
  apiKey: string | null;
  startingPoint: StartingPoint | null;
  /** Null when there is no distance limit. */
  radiusMiles: number | null;
  onlineOnly: boolean;
  onStartingPointChange: (point: StartingPoint) => void;
}) {
  const copy = useGroupFinderCopy();
  const t = copy.locationPrompt;
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A location that arrives after the pop-up closed is ignored.
  const openRef = useRef(false);

  // Only on landing: removing the starting point later doesn't bring it up.
  // Online only ignores location, so the offer waits for another visit.
  useEffect(() => {
    if (startingPoint || onlineOnly || hasSeenLocationPrompt()) return;
    openRef.current = true;
    setOpen(true);
    return () => {
      openRef.current = false;
    };
  }, []);

  const close = () => {
    openRef.current = false;
    markLocationPromptSeen();
    setOpen(false);
  };

  const choosePlace = () => {
    close();
    setPickerOpen(true);
  };

  const useMyLocation = () => {
    setFinding(true);
    setError(null);
    getCurrentPositionFromUserGesture(
      ({ coords }) => {
        if (!openRef.current) return;
        onStartingPointChange({
          lat: coords.latitude,
          lng: coords.longitude,
          label: copy.picker.currentLocation,
        });
        close();
      },
      (geoError) => {
        if (!openRef.current) return;
        setFinding(false);
        if (geoError.code === geoError.PERMISSION_DENIED) setBlocked(true);
        else {
          setError(
            getGroupFinderGeolocationMessage(geoError, copy.picker.geolocation),
          );
        }
      },
    );
  };

  return (
    <>
      <Dialog.Root open={open} onOpenChange={(next) => !next && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className='fixed inset-0 z-[500] bg-[#0b2e44]/50 data-[state=open]:animate-dialogOverlayShow' />
          <Dialog.Content
            // Nothing opened it, so there is no focus to give back; the
            // picker may be taking focus at the same moment.
            onCloseAutoFocus={(e) => e.preventDefault()}
            className={cn(
              'fixed inset-x-0 bottom-0 z-[501] flex max-h-[92dvh] flex-col items-center overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-2.5 pb-[max(2.125rem,env(safe-area-inset-bottom,0px))] text-center shadow-[0_-4px_40px_rgba(0,26,46,0.22)]',
              'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[90vh] md:w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:p-8 md:pt-10 md:shadow-[0_16px_40px_rgba(0,26,46,0.22)]',
            )}
          >
            <span
              aria-hidden='true'
              className='mb-[22px] h-[5px] w-10 shrink-0 rounded-full bg-[#c9d3da] md:hidden'
            />
            <span
              className={cn(
                'flex size-16 shrink-0 items-center justify-center rounded-full',
                blocked
                  ? 'bg-[#ffe6b3] text-[#9a4e00]'
                  : 'bg-[#e6f4f8] text-ocean',
              )}
            >
              <Icon
                name={blocked ? 'locationOff' : 'currentLocation'}
                size={30}
              />
            </span>
            <Dialog.Title className='mt-[18px] text-2xl font-extrabold leading-[1.4] text-[#0b2e44]'>
              {blocked ? t.blockedTitle : t.title}
            </Dialog.Title>
            <Dialog.Description className='mt-2 text-base leading-[1.4] text-[#5e6670]'>
              {blocked ? t.blockedBody : t.body}
            </Dialog.Description>
            {blocked ? (
              <p className='mt-4 w-full rounded-xl bg-[#fff4dc] px-4 py-3.5 text-left text-sm leading-[1.4] text-[#0b2e44]'>
                {t.turnOn}
              </p>
            ) : null}
            {error ? (
              <p
                role='alert'
                className='mt-4 text-sm font-medium text-[#B42318]'
              >
                {error}
              </p>
            ) : null}
            <div className='mt-6 flex w-full flex-col gap-2.5'>
              {blocked ? (
                <>
                  <button
                    type='button'
                    onClick={choosePlace}
                    className={PRIMARY_BUTTON}
                  >
                    {t.chooseStartingPoint}
                  </button>
                  <button
                    type='button'
                    onClick={close}
                    className={SECONDARY_BUTTON}
                  >
                    {copy.picker.close}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type='button'
                    disabled={finding}
                    onClick={useMyLocation}
                    className={PRIMARY_BUTTON}
                  >
                    <Icon name='currentLocation' size={20} />
                    {finding ? t.finding : copy.picker.useMyLocation}
                  </button>
                  <button
                    type='button'
                    onClick={choosePlace}
                    className={SECONDARY_BUTTON}
                  >
                    {t.chooseCity}
                  </button>
                </>
              )}
            </div>
            {/* Last in the DOM so the main button gets focus first. */}
            <Dialog.Close
              aria-label={copy.picker.close}
              className='absolute right-2.5 top-2 flex size-11 items-center justify-center text-[#5e6670] md:right-3.5 md:top-2.5'
            >
              <Icon name='x' size={24} color='currentColor' />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <StartingPointPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        apiKey={apiKey}
        value={startingPoint}
        radiusMiles={radiusMiles}
        onConfirm={onStartingPointChange}
      />
    </>
  );
}
