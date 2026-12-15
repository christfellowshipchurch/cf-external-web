import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionFunctionArgs } from 'react-router';
import { action, isValidGeocodeAddress } from '../action';

const callAction = (address: string) => {
  const body = new FormData();
  body.set('address', address);
  body.set('requestId', 'req-1');
  return action({
    request: new Request('http://localhost/google-geocode', {
      method: 'POST',
      body,
    }),
  } as ActionFunctionArgs) as Promise<Response>;
};

describe('isValidGeocodeAddress', () => {
  it('accepts ZIP codes and place names', () => {
    expect(isValidGeocodeAddress('33418')).toBe(true);
    expect(isValidGeocodeAddress('Port St. Lucie, FL')).toBe(true);
    expect(isValidGeocodeAddress('Doral')).toBe(true);
    expect(isValidGeocodeAddress('Coeur d’Alene')).toBe(true);
  });

  it('rejects empty, overlong or markup input', () => {
    expect(isValidGeocodeAddress('')).toBe(false);
    expect(isValidGeocodeAddress('a'.repeat(101))).toBe(false);
    expect(isValidGeocodeAddress('<script>')).toBe(false);
  });
});

describe('google-geocode action', () => {
  const originalKey = process.env.GOOGLE_MAPS_API_KEY;
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_MAPS_API_KEY = 'server-key';
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    process.env.GOOGLE_MAPS_API_KEY = originalKey;
    vi.unstubAllGlobals();
  });

  it('rejects bad input without calling Google', async () => {
    const response = await callAction('<script>');

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not return Google's error message", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        status: 'REQUEST_DENIED',
        error_message: 'This API key is not authorized',
      }),
    );

    const response = await callAction('33418');
    const body = await response.json();

    expect(JSON.stringify(body)).not.toContain('not authorized');
    expect(body.results).toEqual([]);
  });

  it('returns only the first result with its location', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        status: 'OK',
        results: [
          {
            formatted_address: 'Palm Beach Gardens, FL 33418, USA',
            geometry: { location: { lat: 26.8, lng: -80.1 } },
            place_id: 'abc',
          },
          { formatted_address: 'Other' },
        ],
      }),
    );

    const body = await (await callAction('33418')).json();

    expect(body).toEqual({
      status: 'OK',
      requestId: 'req-1',
      results: [
        {
          formatted_address: 'Palm Beach Gardens, FL 33418, USA',
          geometry: { location: { lat: 26.8, lng: -80.1 } },
        },
      ],
    });
  });
});
