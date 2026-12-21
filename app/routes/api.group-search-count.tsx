import type { ActionFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { recordPopularSearch } from '~/routes/group-finder/popular-searches.server';
import { toPopularSearchTerm } from '~/routes/group-finder/v2/popular-searches';

/**
 * Counts one typed Groups Finder 2.0 search toward the popular list
 * (CFDP-4670): `POST { term }` -> 204. Only known words are counted.
 */
export async function action({ request }: ActionFunctionArgs) {
  if (!isGroupFinderV2Enabled()) {
    return new Response('Not found', { status: 404 });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid body' }, { status: 400 });
  }
  const typed =
    body && typeof body === 'object' && 'term' in body ? body.term : undefined;
  const term = typeof typed === 'string' ? toPopularSearchTerm(typed) : null;
  if (!term) {
    return Response.json({ error: 'Unknown term' }, { status: 400 });
  }

  await recordPopularSearch(term);
  return new Response(null, { status: 204 });
}
