/// <reference types="google.maps" />
/* global google */
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

export type StartingPoint = { lat: number; lng: number; label: string };

export type PlaceSuggestion = {
  id: string;
  title: string;
  /** "City · FL" or "ZIP code · Jupiter, FL" */
  subtitle: string;
  prediction: google.maps.places.PlacePrediction;
};

/** Palm Beach Gardens campus: the map's view before a starting point is set. */
export const DEFAULT_MAP_CENTER = { lat: 26.8095, lng: -80.126 };

/**
 * Vero Beach to Boca Raton and west to Belle Glade/Okeechobee: biases city
 * suggestions toward our campuses. (A circle bias is rejected at runtime.)
 */
const CAMPUS_AREA_BOUNDS = {
  north: 27.8,
  south: 26.2,
  east: -79.9,
  west: -81.0,
};

let configuredKey: string | null = null;

/** Loads a Maps JavaScript API library with the browser key; safe to call repeatedly. */
export function loadGoogleMapsLibrary<
  T extends keyof google.maps.ImportLibraryMap,
>(apiKey: string, library: T) {
  if (configuredKey !== apiKey) {
    setOptions({ key: apiKey, v: 'weekly' });
    configuredKey = apiKey;
  }
  return importLibrary(library);
}

export function isZipCode(value: string) {
  return /^\d{5}$/.test(value.trim());
}

/** City and ZIP suggestions in the US, biased toward our campuses. */
export async function fetchPlaceSuggestions(
  apiKey: string,
  input: string,
  sessionToken: google.maps.places.AutocompleteSessionToken | undefined,
  kindLabels: { zip: string; city: string } = { zip: 'ZIP code', city: 'City' },
): Promise<PlaceSuggestion[]> {
  const { AutocompleteSuggestion } = await loadGoogleMapsLibrary(
    apiKey,
    'places',
  );
  const { suggestions } =
    await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input,
      sessionToken,
      includedPrimaryTypes: ['locality', 'sublocality', 'postal_code'],
      includedRegionCodes: ['us'],
      locationBias: CAMPUS_AREA_BOUNDS,
    });

  return suggestions.flatMap(({ placePrediction: prediction }) => {
    if (!prediction) return [];
    const isZip = prediction.types.includes('postal_code');
    const where = prediction.secondaryText?.text.replace(/, USA$/, '') ?? '';
    return [
      {
        id: prediction.placeId,
        title: prediction.mainText?.text ?? prediction.text.text,
        subtitle: [isZip ? kindLabels.zip : kindLabels.city, where]
          .filter(Boolean)
          .join(' · '),
        prediction,
      },
    ];
  });
}

export async function resolvePlaceSuggestion(
  suggestion: PlaceSuggestion,
): Promise<StartingPoint> {
  const place = suggestion.prediction.toPlace();
  await place.fetchFields({ fields: ['location'] });
  if (!place.location) throw new Error('Place has no location');
  return {
    lat: place.location.lat(),
    lng: place.location.lng(),
    label: [suggestion.title, suggestion.subtitle.split(' · ')[1]]
      .filter(Boolean)
      .join(', '),
  };
}

/** ZIP lookups use the server geocoder, so they work without the browser key. */
export async function geocodeZip(zip: string): Promise<StartingPoint | null> {
  const formData = new FormData();
  formData.append('address', zip);
  const response = await fetch('/google-geocode', {
    method: 'POST',
    body: formData,
  });
  const data = (await response.json().catch(() => null)) as {
    results?: {
      formatted_address?: string;
      geometry?: { location?: { lat?: number; lng?: number } };
    }[];
  } | null;
  const result = response.ok ? data?.results?.[0] : undefined;
  const lat = Number(result?.geometry?.location?.lat);
  const lng = Number(result?.geometry?.location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    label: result?.formatted_address?.replace(/, USA$/, '') || zip,
  };
}
