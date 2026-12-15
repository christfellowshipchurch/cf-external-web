import { LoaderFunction } from 'react-router';

const MAX_ADDRESS_LENGTH = 200;

export const loader: LoaderFunction = async ({ request }) => {
  const url = new URL(request.url);
  const address = url.searchParams.get('address')?.trim();

  if (!address || address.length > MAX_ADDRESS_LENGTH) {
    throw new Response('address parameter required', { status: 400 });
  }

  // The key ends up in the browser's address bar, so it must be the
  // referrer-restricted browser key, never the server GOOGLE_MAPS_API_KEY.
  const apiKey = process.env.GOOGLE_MAPS_BROWSER_API_KEY?.trim();
  if (!apiKey) {
    throw new Response('Maps not configured', { status: 503 });
  }

  const embedUrl = `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodeURIComponent(address)}`;

  return new Response(null, {
    status: 302,
    headers: { Location: embedUrl },
  });
};
