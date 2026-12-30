import { redirect, type LoaderFunctionArgs } from 'react-router';

import { AuthenticationError } from '~/lib/.server/error-types';
import { createAuditedServerAlgoliaClient } from '~/lib/.server/algolia-request-audit.server';
import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { isJourneyCardOn } from '~/lib/.server/group-finder-settings';
import { getJourneySessionOptions } from '~/lib/.server/journey-sessions';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { createImageUrlFromGuid } from '~/lib/utils';
import type { AlgoliaIndexMap } from '~/lib/algolia-indexes';

import type { ClassHitType } from '../types';
import { getClassAlgoliaIndexes } from '../v2/class-algolia-indexes.server';
import {
  type ClassCampus,
  type LocationRecord,
  toClassCampuses,
} from '../v2/class-campuses';
import { parseClassFinderV2UrlState } from '../v2/class-finder-v2-url-state';
import type { NextJourney } from '../v2/components/journey-card.component';
import { readCampusToApply } from '../v2/saved-campus';
import { parseClassFinderUrlState } from './components/class-finder-url-state';
import {
  buildInterestOnlyClassHits,
  rockAttr,
  type RockClassDefinedValue,
} from './components/interest-only-class-cards';
import {
  getClassFinderServerState,
  type ClassFinderServerState,
} from './class-finder-server-state.server';

export type LoaderReturnType = {
  ALGOLIA_APP_ID: string;
  ALGOLIA_SEARCH_API_KEY: string;
  algoliaIndexes: AlgoliaIndexMap;
  serverState: ClassFinderServerState;
  /** Cover images keyed by class URL slug (`pathName` / Rock `url` attribute). */
  rockCoverImagesByPath: Record<string, string>;
  /**
   * TEMPORARY: Rock 387 classes with the "I'm Interested" toggle on. The client
   * shows the ones with no Algolia hit (`interest-only-class-cards.ts`).
   */
  interestOnlyHits: ClassHitType[];
  /** Groups Finder 2.0 flag; renders the new class pages when true. */
  groupFinderV2: boolean;
  /** Campuses for the 2.0 picker, in `/locations` order. Empty with the flag off. */
  campuses: ClassCampus[];
  /** The next Journey at each campus, soonest first. Empty with the flag off. */
  nextJourneys: NextJourney[];
  /** Staff's switch in Rock for the 2.0 Journey card. Not read with the flag off. */
  isJourneyCardOn: boolean;
  /** When the page was made, so the server and browser write the same dates. */
  now: string;
};

/** Rock Classes Defined Type (387) id used to source "I'm Interested" classes. */
const CLASSES_DEFINED_TYPE_ID = 387;

async function fetchRockClassDefinedValues(): Promise<RockClassDefinedValue[]> {
  try {
    return (await fetchDefinedValues({
      definedTypeId: CLASSES_DEFINED_TYPE_ID,
      activeOnly: true,
      orderBy: 'Order',
      attributes: 'expanded',
      ttl: 300, // 5 min — admin toggles should propagate quickly
    })) as RockClassDefinedValue[];
  } catch (error) {
    console.error('[class-finder] Rock defined values fetch failed', error);
    return [];
  }
}

/** Rock 387 is the source of truth for class card cover art (keyed by `url`). */
function buildRockCoverImagesByPath(
  items: RockClassDefinedValue[],
): Record<string, string> {
  const coverImagesByPath: Record<string, string> = {};

  for (const item of items) {
    const pathName = rockAttr(item, 'url');
    const imageGuid = rockAttr(item, 'image');
    if (!pathName || !imageGuid) continue;

    coverImagesByPath[pathName] = createImageUrlFromGuid(imageGuid);
  }

  return coverImagesByPath;
}

/** Never throws: without it, the picker lists the campuses that have classes. */
async function fetchClassCampuses(
  client: ReturnType<typeof createAuditedServerAlgoliaClient>,
  indexName: string,
): Promise<ClassCampus[]> {
  try {
    const { hits } = await client.searchSingleIndex<LocationRecord>({
      indexName,
      searchParams: {
        query: '',
        hitsPerPage: 100,
        attributesToRetrieve: ['campusName', 'order', '_geoloc'],
        attributesToHighlight: [],
      },
    });
    return toClassCampuses(hits);
  } catch (error) {
    console.error('[class-finder] campus fetch failed', error);
    return [];
  }
}

const JOURNEY_TIMEOUT_MS = 3000;

/** A slow Rock costs The Journey its date or switch, not the visitor the page. */
const withJourneyTimeout = <T,>(read: Promise<T>, fallback: T): Promise<T> =>
  Promise.race([
    read,
    new Promise<T>((resolve) =>
      setTimeout(() => resolve(fallback), JOURNEY_TIMEOUT_MS),
    ),
  ]);

/** The Journey isn't in the classes index. Never throws: its card has no date then. */
async function fetchNextJourneys(): Promise<NextJourney[]> {
  try {
    const { campuses, options } = await getJourneySessionOptions();
    const nextByCampus = new Map<string, NextJourney>();
    // Options come soonest first.
    for (const option of options) {
      const { sessionNumber, isPast, isFull, campusId, startsAt } = option;
      const campus = campuses.find(({ id }) => id === campusId)?.name;
      if (sessionNumber !== 1 || isPast || isFull || !campus) continue;
      if (!nextByCampus.has(campus)) {
        nextByCampus.set(campus, { campus, startsAt });
      }
    }
    return [...nextByCampus.values()];
  } catch (error) {
    console.error('[class-finder] Journey sessions fetch failed', error);
    return [];
  }
}

/**
 * Initial Algolia fetch for `/class-finder`.
 * This seeds first paint from the loader; after hydration, InstantSearch uses
 * the client search key for interactive filtering/searching on this page.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const appId = process.env.ALGOLIA_APP_ID;
  const searchApiKey = process.env.ALGOLIA_SEARCH_API_KEY;
  const groupFinderV2 = isGroupFinderV2Enabled();
  const algoliaIndexes = getClassAlgoliaIndexes(groupFinderV2);

  if (!appId || !searchApiKey) {
    throw new AuthenticationError('Algolia credentials not found');
  }

  let serverState: ClassFinderServerState = { initialResults: {} };

  const url = new URL(request.url);
  const v2UrlState = parseClassFinderV2UrlState(url.searchParams);

  const client = createAuditedServerAlgoliaClient(
    appId,
    searchApiKey,
    'class-finder.loader',
  );

  const campusesRead = groupFinderV2
    ? fetchClassCampuses(client, algoliaIndexes.locations)
    : Promise.resolve([]);

  // The saved campus applies only when the link asks for nothing itself, so a
  // shared search or the workshops link shows the same classes to everyone.
  if (groupFinderV2 && Object.keys(v2UrlState).length === 0) {
    const savedCampus = readCampusToApply(request.headers.get('Cookie'));
    const campuses = savedCampus ? await campusesRead : [];
    // A campus that was renamed or closed would match no class. An empty list
    // means it couldn't be read, so the saved campus gets the benefit of doubt.
    const isKnown =
      campuses.length === 0 ||
      campuses.some(({ name }) => name === savedCampus);
    if (savedCampus && isKnown) {
      // Fixed path: on a client navigation `url` is `/class-finder.data`.
      url.searchParams.set('campus', savedCampus);
      throw redirect(`/class-finder?${url.searchParams}`, 302);
    }
  }

  const journeysRead = groupFinderV2
    ? withJourneyTimeout(fetchNextJourneys(), [])
    : [];
  const journeyCardRead = groupFinderV2
    ? withJourneyTimeout(isJourneyCardOn(), true)
    : true;

  // Direct links with ?q=/refinement params should render the matching class
  // cards on first paint. Same-route param changes after hydration are handled
  // by InstantSearch, but a full request still needs to honor the URL.
  // 2.0 filters in the page (`v2/matching-classes.ts`), so it only searches here.
  const urlState = groupFinderV2
    ? { query: v2UrlState.query }
    : parseClassFinderUrlState(url.searchParams);

  try {
    serverState = await getClassFinderServerState({
      searchClient: client,
      indexName: algoliaIndexes.classes,
      urlState,
    });
  } catch (error) {
    console.error('[class-finder] Algolia loader fetch failed', error);
  }

  const rockClassDefinedValues = await fetchRockClassDefinedValues();
  const rockCoverImagesByPath = buildRockCoverImagesByPath(
    rockClassDefinedValues,
  );
  const interestOnlyHits = buildInterestOnlyClassHits(
    rockClassDefinedValues,
    groupFinderV2,
  );

  return Response.json({
    // The browser receives the search-only key so the hydrated InstantSearch
    // tree can own subsequent filtering without posting back to this loader.
    ALGOLIA_APP_ID: appId,
    ALGOLIA_SEARCH_API_KEY: searchApiKey,
    algoliaIndexes,
    serverState,
    rockCoverImagesByPath,
    interestOnlyHits,
    groupFinderV2,
    campuses: await campusesRead,
    nextJourneys: await journeysRead,
    isJourneyCardOn: await journeyCardRead,
    now: new Date().toISOString(),
  } satisfies LoaderReturnType);
};
