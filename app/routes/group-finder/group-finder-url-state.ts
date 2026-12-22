/** Group Finder URL state. See .github/ALGOLIA-URL-STATE-REUSABILITY.md § Pattern A step 1. */

import { hasRefinementListValues } from '~/lib/algolia-active-filters';
import type { AlgoliaUrlStateBase } from '~/lib/algolia-url-state';
import { createAlgoliaUrlStateConfig } from '~/lib/algolia-url-state';

export const GROUP_FINDER_PARAMS = {
  QUERY: 'q',
  CAMPUS: 'campus',
  AGE: 'age',
  MEETING_TYPE: 'meetingType',
  GROUP_FOR: 'groupFor',
  PEOPLE_WHO_ARE: 'peopleWhoAre',
  TOPICS: 'topics',
  MEETING_DAYS: 'meetingDays',
  MEETING_FREQUENCY: 'meetingFrequency',
  ADULT_ONLY: 'adultOnly',
  LANGUAGE: 'language',
  PAGE: 'page',
  LAT: 'lat',
  LNG: 'lng',
  PLACE: 'place',
  RADIUS: 'radius',
  ONLINE_ONLY: 'onlineOnly',
  CAMPUS_ONLY: 'campusOnly',
  /** Groups Finder 2.0 language (`es`); `language` is the language filter. */
  LANG: 'lang',
} as const;

/** Longest starting-point label kept from the URL; it is display text only. */
const MAX_PLACE_LABEL_LENGTH = 80;

export type GroupFinderUrlState = AlgoliaUrlStateBase & {
  age?: string;
  /** 0-based Algolia page; omitted from URL on first page */
  page?: number;
  lat?: number;
  lng?: number;
  /** Starting-point label shown in the distance control, e.g. "Jupiter, FL". */
  place?: string;
  /** Groups Finder 2.0 distance limit in miles; one of `GROUP_FINDER_RADIUS_STOPS`. */
  radius?: number;
  /** Groups Finder 2.0: only virtual groups, no distance limit. */
  onlineOnly?: boolean;
  /** Groups Finder 2.0: only groups from the picked campus. */
  campusOnly?: boolean;
  /** Groups Finder 2.0 in Spanish (CFDP-4638); English when unset. */
  lang?: 'es';
};

/** Distance stops in miles. The last one means no limit ("50+ mi"). */
export const GROUP_FINDER_RADIUS_STOPS = [5, 10, 25, 50] as const;
export const GROUP_FINDER_DEFAULT_RADIUS = 10;

const REFINEMENT_LIST_ATTRIBUTES = [
  'meetingType',
  'campusName',
  'groupFor',
  'peopleWhoAre',
  'minMaxAge',
  'topics',
  'meetingDay',
  'meetingFrequency',
  'adultsOnly',
  'language',
  // Groups Finder 2.0 only; the current finder has no widget for it, so ignores it.
  'meetingTimeOfDay',
] as const;

const {
  parse: parseGroupFinderUrlState,
  toParams: groupFinderUrlStateToParams,
  emptyState: groupFinderEmptyState,
} = createAlgoliaUrlStateConfig<GroupFinderUrlState>({
  queryParamKey: GROUP_FINDER_PARAMS.QUERY,
  refinementAttributes: REFINEMENT_LIST_ATTRIBUTES,
  custom: {
    parse(params) {
      const state: Partial<GroupFinderUrlState> = {};
      const age = params.get(GROUP_FINDER_PARAMS.AGE);
      if (age) state.age = age;

      const rawPage = params.get(GROUP_FINDER_PARAMS.PAGE);
      if (rawPage) {
        const n = parseInt(rawPage, 10);
        if (Number.isFinite(n) && n >= 2) {
          state.page = n - 1;
        }
      }

      const latRaw = params.get(GROUP_FINDER_PARAMS.LAT);
      const lngRaw = params.get(GROUP_FINDER_PARAMS.LNG);
      if (latRaw != null && lngRaw != null) {
        const lat = Number.parseFloat(latRaw);
        const lng = Number.parseFloat(lngRaw);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          state.lat = lat;
          state.lng = lng;
        }
      }

      const place = params.get(GROUP_FINDER_PARAMS.PLACE)?.trim();
      if (place) state.place = place.slice(0, MAX_PLACE_LABEL_LENGTH);

      const radius = Number(params.get(GROUP_FINDER_PARAMS.RADIUS));
      if ((GROUP_FINDER_RADIUS_STOPS as readonly number[]).includes(radius)) {
        state.radius = radius;
      }
      if (params.get(GROUP_FINDER_PARAMS.ONLINE_ONLY) === '1') {
        state.onlineOnly = true;
      }
      if (params.get(GROUP_FINDER_PARAMS.CAMPUS_ONLY) === '1') {
        state.campusOnly = true;
      }
      if (params.get(GROUP_FINDER_PARAMS.LANG) === 'es') state.lang = 'es';

      return state;
    },
    toParams(state, params) {
      if (state.age?.trim()) {
        params.set(GROUP_FINDER_PARAMS.AGE, state.age.trim());
      }
      const p = state.page;
      if (p != null && p > 0) {
        params.set(GROUP_FINDER_PARAMS.PAGE, String(p + 1));
      }
      if (
        state.lat != null &&
        state.lng != null &&
        Number.isFinite(state.lat) &&
        Number.isFinite(state.lng)
      ) {
        params.set(GROUP_FINDER_PARAMS.LAT, String(state.lat));
        params.set(GROUP_FINDER_PARAMS.LNG, String(state.lng));
        if (state.place?.trim()) {
          params.set(
            GROUP_FINDER_PARAMS.PLACE,
            state.place.trim().slice(0, MAX_PLACE_LABEL_LENGTH),
          );
        }
      }
      if (
        state.radius != null &&
        state.radius !== GROUP_FINDER_DEFAULT_RADIUS &&
        (GROUP_FINDER_RADIUS_STOPS as readonly number[]).includes(state.radius)
      ) {
        params.set(GROUP_FINDER_PARAMS.RADIUS, String(state.radius));
      }
      if (state.onlineOnly) params.set(GROUP_FINDER_PARAMS.ONLINE_ONLY, '1');
      // The switch means nothing without a picked campus, so it never outlives it.
      if (state.campusOnly && state.refinementList?.campusName?.length) {
        params.set(GROUP_FINDER_PARAMS.CAMPUS_ONLY, '1');
      }
      if (state.lang === 'es') params.set(GROUP_FINDER_PARAMS.LANG, 'es');
    },
  },
});

export {
  parseGroupFinderUrlState,
  groupFinderUrlStateToParams,
  groupFinderEmptyState,
};

/**
 * Whether the user has actually applied a filter — what the “Active Filters” bar
 * announces. `page` is deliberately excluded: pagination is navigation, not
 * filtering, and counting it made the bar claim filters were applied on page 2+.
 */
export function hasGroupFinderAppliedFilters(
  state: GroupFinderUrlState,
  coordinates?: { lat: number | null; lng: number | null } | null,
): boolean {
  if ((state.query?.trim()?.length ?? 0) > 0) return true;
  if (hasRefinementListValues(state.refinementList)) return true;
  if ((state.age?.trim().length ?? 0) > 0) return true;
  if (state.onlineOnly) return true;
  if (
    state.lat != null &&
    state.lng != null &&
    Number.isFinite(state.lat) &&
    Number.isFinite(state.lng)
  ) {
    return true;
  }
  if (coordinates?.lat != null && coordinates?.lng != null) return true;
  return false;
}

/**
 * Whether URL has anything “Clear All” should reset (group finder, URL-only mode).
 * Includes `page`, since clearing returns the user to the first page.
 */
export function hasGroupFinderUrlActiveFilters(
  state: GroupFinderUrlState,
): boolean {
  if (hasGroupFinderAppliedFilters(state)) return true;
  return state.page != null && state.page > 0;
}

/** @deprecated Use {@link hasGroupFinderUrlActiveFilters} — coordinates now live in URL. */
export function hasGroupFinderNonInstantSearchFilters(
  urlState: GroupFinderUrlState,
  coordinates: { lat: number | null; lng: number | null } | null,
): boolean {
  if (hasGroupFinderUrlActiveFilters(urlState)) return true;
  if (coordinates?.lat != null && coordinates?.lng != null) return true;
  return false;
}
