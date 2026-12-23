import {
  createAlgoliaUrlStateConfig,
  type AlgoliaUrlStateBase,
} from '~/lib/algolia-url-state';

import { CLASS_FINDER_PARAMS } from '../finder/components/class-finder-url-state';

/**
 * The filters in the URL, in panel order. `time` is `workshop` or `class`, so
 * `/class-finder?time=workshop` is the link to the workshops (CFDP-4698).
 * The rest keep today's names and values, so old links still work, except that
 * Online is `Online`: today's `Virtual` also covers on demand classes.
 */
export const CLASS_FILTER_ATTRIBUTES = [
  'campus',
  'format',
  'topic',
  'time',
  'language',
] as const;

export type ClassFilterAttribute = (typeof CLASS_FILTER_ATTRIBUTES)[number];

/** Picked values by filter. A filter with nothing picked is left out. */
export type ClassFilters = Partial<Record<ClassFilterAttribute, string[]>>;

export type ClassFinderV2UrlState = {
  query?: string;
  refinementList?: ClassFilters;
};

const { parse, toParams } = createAlgoliaUrlStateConfig<AlgoliaUrlStateBase>({
  queryParamKey: CLASS_FINDER_PARAMS.QUERY,
  refinementAttributes: CLASS_FILTER_ATTRIBUTES,
});

export const parseClassFinderV2UrlState = (
  params: URLSearchParams,
): ClassFinderV2UrlState => {
  const state = parse(params);
  const format = state.refinementList?.format;
  if (!format) return state;
  const formats = format.flatMap((value) =>
    value === 'Virtual' ? ['Online', 'On Demand'] : value,
  );
  return {
    ...state,
    refinementList: {
      ...state.refinementList,
      format: [...new Set(formats)],
    },
  };
};

export const classFinderV2UrlStateToParams = ({
  query,
  refinementList = {},
}: ClassFinderV2UrlState): URLSearchParams =>
  toParams({
    query,
    refinementList: Object.fromEntries(
      CLASS_FILTER_ATTRIBUTES.map((attribute) => [
        attribute,
        refinementList[attribute] ?? [],
      ]),
    ),
  });
