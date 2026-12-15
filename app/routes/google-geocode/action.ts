import { ActionFunction } from 'react-router';

export type LocationSearchCoordinatesType = {
  requestId?: string;
  results: [
    {
      formatted_address?: string;
      geometry: {
        location: {
          lat: number;
          lng: number;
        };
      };
    },
  ];
  status: string;
  error: string | undefined | null;
};

const MAX_ADDRESS_LENGTH = 100;
// ZIPs and city/place names: letters (any language), digits, spaces and light punctuation.
const ADDRESS_PATTERN = /^[\p{L}\p{N}\s,.'’#-]+$/u;
const MAX_REQUEST_ID_LENGTH = 64;

type GoogleGeocodeResponse = {
  status: string;
  results?: {
    formatted_address?: string;
    geometry?: { location?: { lat?: number; lng?: number } };
  }[];
};

/** Each lookup is a billed Google call, so only well-formed queries reach it. */
export function isValidGeocodeAddress(address: string): boolean {
  return (
    address.length > 0 &&
    address.length <= MAX_ADDRESS_LENGTH &&
    ADDRESS_PATTERN.test(address)
  );
}

export const action: ActionFunction = async ({ request }) => {
  let requestId: string | undefined;

  try {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    const formData = await request.formData();
    const address = formData.get('address')?.toString().trim() ?? '';
    const rawRequestId = formData.get('requestId');
    requestId =
      typeof rawRequestId === 'string' &&
      rawRequestId.length <= MAX_REQUEST_ID_LENGTH
        ? rawRequestId
        : undefined;

    if (!isValidGeocodeAddress(address)) {
      return Response.json(
        {
          error: 'Please enter a valid ZIP code or city.',
          requestId,
          status: 'INVALID_REQUEST',
        },
        { status: 400 },
      );
    }

    if (!apiKey) {
      return Response.json(
        {
          error: 'Location search is temporarily unavailable.',
          requestId,
          status: 'REQUEST_DENIED',
        },
        { status: 400 },
      );
    }

    const response = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        address,
      )}&key=${apiKey}`,
    );

    if (!response.ok) {
      throw new Error('Failed to fetch geocode data');
    }

    const data: GoogleGeocodeResponse = await response.json();

    if (data.status === 'ZERO_RESULTS') {
      return Response.json(
        { error: 'Zipcode does not exist, please try again', requestId },
        { status: 400 },
      );
    }

    // Google returns HTTP 200 for key/billing/denial errors with status !== OK.
    // Its error_message can describe our key setup, so it stays server-side.
    if (data.status !== 'OK') {
      console.error('[google-geocode] lookup failed', { status: data.status });
      return Response.json(
        {
          error: 'Could not look up that ZIP. Please try again.',
          requestId,
          status: data.status,
          results: [],
        },
        { status: 400 },
      );
    }

    // Callers only read the first result's coordinates and label.
    const results = (data.results ?? []).slice(0, 1).map((result) => ({
      formatted_address: result.formatted_address,
      geometry: {
        location: {
          lat: result.geometry?.location?.lat,
          lng: result.geometry?.location?.lng,
        },
      },
    }));

    return Response.json({ status: data.status, results, requestId });
  } catch {
    return Response.json(
      { error: 'An unexpected error occurred', requestId },
      { status: 500 },
    );
  }
};
