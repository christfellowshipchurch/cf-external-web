/* global google */
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';

import {
  getCurrentPositionFromUserGesture,
  getGeolocationUserMessage,
} from '~/lib/browser-geolocation';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import {
  fetchPlaceSuggestions,
  geocodeZip,
  isZipCode,
  loadGoogleMapsLibrary,
  resolvePlaceSuggestion,
  type PlaceSuggestion,
  type StartingPoint,
} from '../place-search';
import { useGroupFinderCopy } from '../group-finder-copy';
import { StartingPointMap } from './starting-point-map.component';

const SUGGESTION_DEBOUNCE_MS = 250;

/**
 * \"Starting point\" picker (Figma 3602-2331, 3602-2389, 3602-2769): search a
 * city or ZIP, or use the current location, then fine-tune on the map.
 * Mobile shows the list and the map as two screens; desktop shows both.
 */
export function StartingPointPicker({
  open,
  onOpenChange,
  apiKey,
  value,
  radiusMiles,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Google Maps browser key; without it only ZIP search and current location work. */
  apiKey: string | null;
  value: StartingPoint | null;
  /** Null when there is no distance limit. */
  radiusMiles: number | null;
  onConfirm: (point: StartingPoint) => void;
}) {
  const copy = useGroupFinderCopy();
  const t = copy.picker;
  const [draft, setDraft] = useState<StartingPoint | null>(value);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mobileView, setMobileView] = useState<'search' | 'map'>(
    value ? 'map' : 'search',
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken>(undefined);

  // Each opening starts from the applied starting point.
  useEffect(() => {
    if (!open) return;
    setDraft(value);
    setQuery('');
    setSuggestions([]);
    setError(null);
    setMobileView(value ? 'map' : 'search');
    // Only on open; `value` changes while open come from this picker.
  }, [open]);

  useEffect(() => {
    const input = query.trim();
    if (!open || !apiKey || input.length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          const { AutocompleteSessionToken } = await loadGoogleMapsLibrary(
            apiKey,
            'places',
          );
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const next = await fetchPlaceSuggestions(
          apiKey,
          input,
          sessionTokenRef.current,
          { zip: t.suggestionZip, city: t.suggestionCity },
        );
        if (!cancelled) setSuggestions(next);
      } catch (e) {
        console.error('[group-finder] place search failed', e);
        if (!cancelled) setSuggestions([]);
      }
    }, SUGGESTION_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, apiKey, query, t]);

  const choose = (point: StartingPoint) => {
    setDraft(point);
    setError(null);
    setQuery('');
    setSuggestions([]);
    setMobileView('map');
  };

  const run = async (
    task: () => Promise<StartingPoint | null>,
    fail: string,
  ) => {
    setBusy(true);
    setError(null);
    try {
      const point = await task();
      if (point) choose(point);
      else setError(fail);
    } catch (e) {
      console.error('[group-finder] starting point lookup failed', e);
      setError(fail);
    } finally {
      setBusy(false);
    }
  };

  const chooseSuggestion = (suggestion: PlaceSuggestion) => {
    // A session ends when a place is picked; the next search starts a new one.
    sessionTokenRef.current = undefined;
    void run(() => resolvePlaceSuggestion(suggestion), t.placeNotFound);
  };

  const chooseZip = (zip: string) => run(() => geocodeZip(zip), t.zipNotFound);

  const useCurrentLocation = () => {
    setBusy(true);
    setError(null);
    getCurrentPositionFromUserGesture(
      (position) => {
        setBusy(false);
        choose({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: t.currentLocation,
        });
      },
      (geoError) => {
        setBusy(false);
        const messages = t.geolocation;
        setError(
          messages
            ? geoError.code === geoError.PERMISSION_DENIED
              ? messages.denied
              : geoError.code === geoError.POSITION_UNAVAILABLE
                ? messages.unavailable
                : geoError.code === geoError.TIMEOUT
                  ? messages.timeout
                  : messages.other
            : getGeolocationUserMessage(geoError),
        );
      },
    );
  };

  const submitQuery = () => {
    const input = query.trim();
    if (isZipCode(input)) void chooseZip(input);
    else if (suggestions[0]) chooseSuggestion(suggestions[0]);
    else if (input) setError(t.pickFromList);
  };

  const confirm = () => {
    if (!draft) return;
    onConfirm(draft);
    onOpenChange(false);
  };

  const zipOption = isZipCode(query) ? query.trim() : null;

  const searchField = (
    <form
      role='search'
      className='flex min-h-12 w-full items-center gap-2 rounded-full border-2 border-ocean bg-white px-4'
      onSubmit={(e) => {
        e.preventDefault();
        submitQuery();
      }}
    >
      <Icon name='search' size={20} className='shrink-0 text-text-secondary' />
      <input
        ref={searchInputRef}
        type='search'
        inputMode='search'
        autoComplete='off'
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setError(null);
          setMobileView('search');
        }}
        onFocus={() => setMobileView('search')}
        placeholder={t.placeholder}
        aria-label={t.searchLabel}
        className='min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-[#909090] [&::-webkit-search-cancel-button]:hidden'
      />
      {query ? (
        <button
          type='button'
          aria-label={copy.searchField.clear}
          className='shrink-0 text-text-secondary'
          onClick={() => setQuery('')}
        >
          <Icon name='x' size={18} />
        </button>
      ) : null}
    </form>
  );

  const resultList = (
    <div className='flex flex-col'>
      <ul className='flex flex-col'>
        <PickerRow
          icon='currentLocation'
          title={t.useCurrentLocation}
          subtitle={t.usesDeviceLocation}
          accent
          disabled={busy}
          onClick={useCurrentLocation}
        />
        {zipOption ? (
          <PickerRow
            icon='map'
            title={t.zipCode(zipOption)}
            subtitle={t.searchZip}
            disabled={busy}
            onClick={() => void chooseZip(zipOption)}
          />
        ) : null}
        {suggestions.map((suggestion) => (
          <PickerRow
            key={suggestion.id}
            icon='map'
            title={suggestion.title}
            subtitle={suggestion.subtitle}
            disabled={busy}
            onClick={() => chooseSuggestion(suggestion)}
          />
        ))}
        {draft && !query ? (
          <PickerRow
            icon='map'
            title={draft.label}
            subtitle={t.selected}
            selected
            onClick={() => setMobileView('map')}
          />
        ) : null}
      </ul>
      {error ? (
        <p
          role='alert'
          className='mt-3 flex items-start gap-2 text-sm font-medium text-red-600'
        >
          <Icon name='errorCircle' size={18} className='mt-px shrink-0' />
          {error}
        </p>
      ) : null}
      {busy ? (
        <p aria-live='polite' className='mt-3 text-sm text-text-secondary'>
          {t.finding}
        </p>
      ) : null}
      <p className='mt-4 text-xs text-text-secondary'>
        {apiKey ? t.tipZip : t.typeZip}
      </p>
    </div>
  );

  const map = (
    <StartingPointMap
      apiKey={apiKey}
      center={draft}
      radiusMiles={radiusMiles}
      onDragEnd={(center) => setDraft({ ...center, label: t.pinOnMap })}
    />
  );

  const radiusHint =
    radiusMiles != null ? t.radiusHint(radiusMiles) : t.dragHint;

  const setButton = (
    <button
      type='button'
      disabled={!draft || busy}
      onClick={confirm}
      className='min-h-12 w-full rounded-lg bg-ocean px-4 text-base font-semibold text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50'
    >
      {t.set}
    </button>
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          data-search-filters-portal
          className='fixed inset-0 z-[600] bg-black/50'
        />
        {/* `data-finder-filter-scroll` exempts the picker from the filter
            sheet's scroll lock, so its list scrolls and its map drags on touch. */}
        <Dialog.Content
          data-search-filters-portal
          data-finder-filter-scroll
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            // Start in the search field, not on Close.
            e.preventDefault();
            searchInputRef.current?.focus();
          }}
          className={cn(
            'fixed inset-0 z-[601] flex flex-col overflow-hidden bg-white',
            'md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(560px,90vh)] md:w-[min(880px,92vw)] md:-translate-x-1/2 md:-translate-y-1/2 md:flex-row md:rounded-2xl md:shadow-xl',
          )}
        >
          {/* List side: the whole mobile search screen, the left panel on desktop. */}
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col gap-4 p-4 md:w-[360px] md:flex-none md:p-6',
              mobileView === 'map' && 'hidden md:flex',
            )}
          >
            <div className='flex items-center gap-3 md:justify-between'>
              <Dialog.Close
                aria-label={t.close}
                className='text-navy md:order-2'
              >
                <Icon name='x' size={24} />
              </Dialog.Close>
              <Dialog.Title className='text-xl font-bold text-navy'>
                {t.title}
              </Dialog.Title>
            </div>
            {searchField}
            <div className='min-h-0 flex-1 overflow-y-auto'>{resultList}</div>
            <div className='hidden md:block'>{setButton}</div>
          </div>

          {/* Map side: the mobile map screen, the right panel on desktop. */}
          <div
            className={cn(
              'relative min-h-0 flex-1',
              mobileView === 'search' && 'hidden md:block',
            )}
          >
            {map}
            <div className='absolute inset-x-4 top-4 flex items-center gap-2 md:hidden'>
              <button
                type='button'
                aria-label={t.backToSearch}
                className='flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-navy shadow-md'
                onClick={() => setMobileView('search')}
              >
                <Icon name='chevronLeft' size={22} />
              </button>
              <button
                type='button'
                className='flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 text-left text-base font-semibold text-navy shadow-md'
                onClick={() => setMobileView('search')}
              >
                <Icon name='search' size={18} className='shrink-0' />
                <span className='truncate'>
                  {draft?.label ?? t.placeholder}
                </span>
              </button>
            </div>
            <button
              type='button'
              disabled={busy}
              onClick={useCurrentLocation}
              className='absolute bottom-[184px] right-4 flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-sm font-semibold text-ocean shadow-md disabled:opacity-50 md:bottom-4'
            >
              <Icon name='currentLocation' size={16} />
              {t.useMyLocation}
            </button>
            {/* Mobile bottom card: where the pin is, and confirm. */}
            <div className='absolute inset-x-0 bottom-0 flex flex-col gap-2 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-10px_36px_-12px_rgba(15,23,42,0.2)] md:hidden'>
              <p className='flex items-center gap-2 text-base font-bold text-navy'>
                <Icon name='map' size={20} className='shrink-0' />
                <span className='truncate'>{draft?.label ?? t.pick}</span>
              </p>
              <p className='text-sm text-text-secondary'>{radiusHint}</p>
              {error ? (
                <p role='alert' className='text-sm font-medium text-red-600'>
                  {error}
                </p>
              ) : null}
              {setButton}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PickerRow({
  icon,
  title,
  subtitle,
  accent = false,
  selected = false,
  disabled = false,
  onClick,
}: {
  icon: 'currentLocation' | 'map';
  title: string;
  subtitle: string;
  accent?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li className='border-b border-[#E5E7EB]'>
      <button
        type='button'
        disabled={disabled}
        onClick={onClick}
        className='flex w-full items-center gap-3 py-3 text-left disabled:opacity-50'
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F8] text-navy',
            (accent || selected) && 'bg-[#E3F2F8] text-ocean',
          )}
        >
          <Icon name={icon} size={20} />
        </span>
        <span className='flex min-w-0 flex-1 flex-col'>
          <span
            className={cn(
              'truncate text-base font-semibold text-navy',
              accent && 'text-ocean',
            )}
          >
            {title}
          </span>
          <span
            className={cn(
              'truncate text-sm text-text-secondary',
              selected && 'text-ocean',
            )}
          >
            {subtitle}
          </span>
        </span>
        {selected ? (
          <span className='flex size-6 shrink-0 items-center justify-center rounded-full bg-ocean text-white'>
            <Icon name='check' size={16} />
          </span>
        ) : null}
      </button>
    </li>
  );
}
