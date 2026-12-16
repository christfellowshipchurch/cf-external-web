/* global google */
import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import { useGroupFinderCopy } from '../group-finder-copy';
import { DEFAULT_MAP_CENTER, loadGoogleMapsLibrary } from '../place-search';

const METERS_PER_MILE = 1609.344;
/** Zoom used for "50+ mi", where there is no circle to fit. */
const NO_LIMIT_ZOOM = 9;

type LatLng = { lat: number; lng: number };

/**
 * Map for fine-tuning the starting point. The pin stays in the middle and the
 * user drags the map under it; the shaded circle is the distance limit.
 */
export function StartingPointMap({
  apiKey,
  center,
  radiusMiles,
  onDragEnd,
  className,
}: {
  apiKey: string | null;
  /** Null shows our default area until the user picks a place. */
  center: LatLng | null;
  /** Null hides the circle (no distance limit). */
  radiusMiles: number | null;
  onDragEnd: (center: LatLng) => void;
  className?: string;
}) {
  const copy = useGroupFinderCopy();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  /** What the map last showed, so a drag's own update doesn't refit the zoom. */
  const shownRef = useRef<{ lat?: number; lng?: number }>({});
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    apiKey ? 'loading' : 'unavailable',
  );

  useEffect(() => {
    if (!apiKey || !containerRef.current) return;
    let cancelled = false;
    const listeners: google.maps.MapsEventListener[] = [];

    loadGoogleMapsLibrary(apiKey, 'maps')
      .then(({ Map, Circle }) => {
        if (cancelled || !containerRef.current) return;
        const map = new Map(containerRef.current, {
          center: center ?? DEFAULT_MAP_CENTER,
          zoom: 11,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        });
        const circle = new Circle({
          map,
          center: map.getCenter(),
          clickable: false,
          fillColor: '#0092BC',
          fillOpacity: 0.18,
          strokeColor: '#0092BC',
          strokeOpacity: 0.9,
          strokeWeight: 1.5,
        });
        listeners.push(
          map.addListener('center_changed', () =>
            circle.setCenter(map.getCenter() ?? null),
          ),
          map.addListener('dragend', () => {
            const next = map.getCenter();
            if (!next) return;
            // 5 decimals is about 1 m: plenty, and it keeps share links short.
            // Rounded here so the `center` echoed back matches and doesn't refit.
            shownRef.current = {
              lat: Math.round(next.lat() * 1e5) / 1e5,
              lng: Math.round(next.lng() * 1e5) / 1e5,
            };
            onDragEndRef.current(shownRef.current as LatLng);
          }),
        );
        mapRef.current = map;
        circleRef.current = circle;
        setStatus('ready');
      })
      .catch((error) => {
        console.error('[group-finder] map failed to load', error);
        if (!cancelled) setStatus('unavailable');
      });

    return () => {
      cancelled = true;
      listeners.forEach((listener) => listener.remove());
      circleRef.current?.setMap(null);
      mapRef.current = null;
      circleRef.current = null;
    };
    // The map is created once; `center` and the radius are applied below.
  }, [apiKey]);

  // A new place re-centres the map and fits the circle; so does a new radius.
  // A drag already moved the map, so its own centre update is skipped.
  const lat = center?.lat;
  const lng = center?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== 'ready' || !map) return;
    if (shownRef.current.lat === lat && shownRef.current.lng === lng) return;
    shownRef.current = { lat, lng };
    if (lat != null && lng != null) map.setCenter({ lat, lng });
    fitRadius();
  }, [status, lat, lng]);

  useEffect(() => {
    if (status === 'ready') fitRadius();
  }, [status, radiusMiles]);

  function fitRadius() {
    const map = mapRef.current;
    const circle = circleRef.current;
    if (!map || !circle) return;
    circle.setVisible(radiusMiles != null);
    if (radiusMiles == null) {
      map.setZoom(NO_LIMIT_ZOOM);
      return;
    }
    circle.setRadius(radiusMiles * METERS_PER_MILE);
    const bounds = circle.getBounds();
    if (bounds) map.fitBounds(bounds, 32);
  }

  return (
    <div className={cn('relative h-full w-full bg-[#E8ECEF]', className)}>
      <div ref={containerRef} className='absolute inset-0' />
      {status === 'ready' ? (
        // The pin marks the map centre; the map moves underneath it.
        <div
          aria-hidden
          className='pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-navy'
        >
          <Icon name='mapFilled' size={40} color='currentColor' />
        </div>
      ) : (
        <div className='absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-text-secondary'>
          {status === 'loading'
            ? copy.picker.mapLoading
            : copy.picker.mapUnavailable}
        </div>
      )}
    </div>
  );
}
