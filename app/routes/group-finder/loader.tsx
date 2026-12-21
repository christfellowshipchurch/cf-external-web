import { redirect, type LoaderFunctionArgs } from 'react-router';

import { AuthenticationError } from '~/lib/.server/error-types';
import { createAuditedServerAlgoliaClient } from '~/lib/.server/algolia-request-audit.server';
import { getServerAlgoliaIndexes } from '~/lib/.server/algolia-indexes.server';
import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { isGroupsRemindMeFormOn } from '~/lib/.server/group-finder-settings';
import type { AlgoliaIndexMap } from '~/lib/algolia-indexes';

import {
  GROUP_FINDER_PARAMS,
  parseGroupFinderUrlState,
} from './group-finder-url-state';
import { fetchGroupFilterLists } from './group-filter-lists.server';
import { fetchPopularSearches } from './popular-searches.server';
import { fetchPracticeTags } from './practice-tags.server';
import { PRACTICE_TAGS } from './v2/group-card-tags';
import {
  DEFAULT_GROUP_FILTER_LISTS,
  type GroupFilterLists,
} from './v2/group-filter-options';
import { POPULAR_GROUP_SEARCHES } from './v2/popular-searches';
import { readRememberedGroupFinderLang } from './v2/remembered-lang';
import { withSoftGroupFilters } from './v2/soft-filter-search-client';
import { withSpanishGroupsFirst } from './v2/spanish-first-search-client';
import { withSpanishSearchTerms } from './v2/spanish-search-terms';
import {
  getGroupFinderServerState,
  type GroupFinderServerState,
} from './group-finder-server-state.server';

export type LoaderReturnType = {
  ALGOLIA_APP_ID: string;
  ALGOLIA_SEARCH_API_KEY: string;
  algoliaIndexes: AlgoliaIndexMap;
  serverState: GroupFinderServerState;
  minMaxAgeValues: string[];
  /** Campus name -> campus city, for group cards whose groups have no meeting location. */
  campusCityByName: Record<string, string>;
  /** Campus name -> campus coordinates, for "N mi away" in the 2.0 campus picker. */
  campusGeoByName: Record<string, { lat: number; lng: number }>;
  /**
   * Browser key for the 2.0 starting-point map and place search. Google keys
   * for the Maps JavaScript API are public by design and locked to our
   * domains by referrer, so this is not a secret. Null when the flag is off.
   */
  googleMapsBrowserKey: string | null;
  /** The Remind Me Form switch in Rock's Group Finder Settings (`isGroupsRemindMeFormOn`). */
  showGroupsLaunchNotify: boolean;
  /** Groups Finder 2.0 flag (`GROUP_FINDER_V2`). */
  groupFinderV2: boolean;
  /** Topics that never show ✕ on a 2.0 card, from Rock's Group Topics `IsPracticeTag`. */
  practiceTags: string[];
  /** 2.0 Interests and "Meet people who are" lists, from Rock's defined types. */
  filterLists: GroupFilterLists;
  /** 2.0 search screen chips: most searched known words, then the static list. */
  popularSearches: string[];
};

type CampusCityHit = {
  campusName?: string;
  campusLocation?: { city?: string };
  _geoloc?: { lat?: number; lng?: number };
};

/**
 * Initial Algolia fetch for group finder.
 * This seeds first paint from the loader; after hydration, InstantSearch uses
 * the client search key for interactive filtering/searching on this page.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const appId = process.env.ALGOLIA_APP_ID;
  const searchApiKey = process.env.ALGOLIA_SEARCH_API_KEY;
  const algoliaIndexes = getServerAlgoliaIndexes();

  if (!appId || !searchApiKey) {
    throw new AuthenticationError('Algolia credentials not found');
  }

  let serverState: GroupFinderServerState = { initialResults: {} };
  let minMaxAgeValues: string[] = [];
  const campusCityByName: Record<string, string> = {};
  const campusGeoByName: LoaderReturnType['campusGeoByName'] = {};
  const groupFinderV2 = isGroupFinderV2Enabled();
  const url = new URL(request.url);

  // A remembered Español choice opens the Spanish finder (CFDP-4659). An
  // explicit `lang` wins, so shared links keep the language they were shared in.
  if (
    groupFinderV2 &&
    !url.searchParams.has(GROUP_FINDER_PARAMS.LANG) &&
    readRememberedGroupFinderLang(request.headers.get('Cookie')) === 'es'
  ) {
    // Fixed path: on a client navigation `url` is `/group-finder.data`.
    url.searchParams.set(GROUP_FINDER_PARAMS.LANG, 'es');
    throw redirect(`/group-finder?${url.searchParams}`, 302);
  }

  // The loader owns first paint and deep links. Once hydrated, same-page filter
  // changes are handled by InstantSearch, but a full request must still reflect
  // the URL so shared links and refreshes render correctly.
  const urlState = parseGroupFinderUrlState(url.searchParams);
  const groupFinderSpanish = groupFinderV2 && urlState.lang === 'es';

  // Run alongside the Algolia reads. None throws: practice tags and filter
  // lists fall back to the code lists, and the Remind Me switch to off.
  const practiceTagsRead = groupFinderV2
    ? fetchPracticeTags()
    : Promise.resolve([...PRACTICE_TAGS]);
  const filterListsRead = groupFinderV2
    ? fetchGroupFilterLists()
    : Promise.resolve(DEFAULT_GROUP_FILTER_LISTS);
  const remindMeFormRead = isGroupsRemindMeFormOn();
  const popularSearchesRead = groupFinderV2
    ? fetchPopularSearches()
    : Promise.resolve([...POPULAR_GROUP_SEARCHES]);

  const client = createAuditedServerAlgoliaClient(
    appId,
    searchApiKey,
    'group-finder.loader',
  );

  try {
    // Campus cities are a card-display nicety; don't let a failure here drop
    // the group results, just fall back to campus names on the cards.
    const [facetRes, campusRes] = await Promise.all([
      client.searchSingleIndex({
        indexName: algoliaIndexes.groups,
        searchParams: {
          facets: ['minMaxAge'],
          hitsPerPage: 0,
          maxValuesPerFacet: 1000,
        },
      }),
      client
        .searchSingleIndex({
          indexName: algoliaIndexes.locations,
          searchParams: {
            query: '',
            hitsPerPage: 100,
            attributesToRetrieve: [
              'campusName',
              'campusLocation.city',
              '_geoloc',
            ],
            attributesToHighlight: [],
          },
        })
        .catch((error) => {
          console.error('[group-finder] campus city fetch failed', error);
          return null;
        }),
    ]);
    minMaxAgeValues = Object.keys(facetRes.facets?.minMaxAge ?? {});

    for (const h of campusRes?.hits ?? []) {
      const campus = h as unknown as CampusCityHit;
      const name = campus.campusName?.trim();
      const city = campus.campusLocation?.city?.trim();
      if (name && city) campusCityByName[name] = city;
      const lat = campus._geoloc?.lat;
      const lng = campus._geoloc?.lng;
      if (name && Number.isFinite(lat) && Number.isFinite(lng)) {
        campusGeoByName[name] = { lat: lat!, lng: lng! };
      }
    }

    // Must match the client's search client so hydration reuses these results.
    serverState = await getGroupFinderServerState({
      searchClient: groupFinderV2
        ? withSoftGroupFilters(
            groupFinderSpanish
              ? withSpanishGroupsFirst(withSpanishSearchTerms(client))
              : client,
          )
        : client,
      indexName: algoliaIndexes.groups,
      urlState,
      minMaxAgeValues,
      groupFinderV2,
    });
  } catch (error) {
    console.error('[group-finder] Algolia loader fetch failed', error);
  }

  return Response.json({
    // Expose only the search key needed by Algolia's browser client; interactive
    // filtering then continues client-side without re-running this loader.
    ALGOLIA_APP_ID: appId,
    ALGOLIA_SEARCH_API_KEY: searchApiKey,
    algoliaIndexes,
    serverState,
    minMaxAgeValues,
    campusCityByName,
    campusGeoByName,
    googleMapsBrowserKey: groupFinderV2
      ? process.env.GOOGLE_MAPS_BROWSER_API_KEY?.trim() || null
      : null,
    showGroupsLaunchNotify: await remindMeFormRead,
    groupFinderV2,
    practiceTags: await practiceTagsRead,
    filterLists: await filterListsRead,
    popularSearches: await popularSearchesRead,
  } satisfies LoaderReturnType);
};
