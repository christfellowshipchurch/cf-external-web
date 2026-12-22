import { Configure, InstantSearch } from 'react-instantsearch';
import { useMemo, useState, type ComponentType } from 'react';
import { GroupHit } from '../../group-finder/components/group-hit.component';
import { useLoaderData } from 'react-router';
import { LoaderReturnType } from '../loader';
import { CardCarousel } from '~/components/resource-carousel';
import {
  GroupLanguage,
  GroupTopic,
  GroupType,
  splitGroupTopics,
} from '~/routes/group-finder/types';
import {
  groupCardThemesFor,
  type GroupCardTheme,
} from '~/routes/group-finder/v2/components/group-hit-v2.component';
import { createSearchClient } from '~/lib/create-search-client';
import { escapeAlgoliaFilterString } from '~/components/finders/finder-algolia.utils';
import { CollectionItem } from '~/routes/page-builder/types';
import { GetHits } from '~/components/get-hits';

const WATCH_PARTY_TOPIC: GroupTopic = 'Watch Party';

/**
 * Algolia filter for Related Groups. Watch Party groups only match other Watch
 * Party groups (no language or other topics); every other group matches on its
 * first topic and, when set, its language.
 */
export function buildRelatedGroupsFilters(
  topics: GroupType['topics'],
  language?: GroupLanguage | '',
): string | undefined {
  const topicTags = splitGroupTopics(topics);

  if (topicTags.includes(WATCH_PARTY_TOPIC)) {
    return `topics:"${WATCH_PARTY_TOPIC}"`;
  }

  return (
    [
      topicTags[0] && `topics:"${escapeAlgoliaFilterString(topicTags[0])}"`,
      language && `language:"${escapeAlgoliaFilterString(language)}"`,
    ]
      .filter(Boolean)
      .join(' AND ') || undefined
  );
}

/**
 * Groups Finder 2.0 search: groups that share a topic, the audience or the
 * campus, in the same language, with the most in common first. Watch Party
 * groups still match only each other. "Anyone" is not something to share.
 * Men's and women's groups never suggest each other.
 */
export function buildRelatedGroupsSearch(
  group: Pick<GroupType, 'topics' | 'language' | 'groupFor' | 'campusName'>,
): { filters: string | undefined; optionalFilters: string[] } {
  const topics = splitGroupTopics(group.topics);
  const groupFor = group.groupFor?.trim();
  const campus = group.campusName?.trim();
  const shared: [attribute: string, value: string, score: number][] = [
    ...topics.map((topic): [string, string, number] => ['topics', topic, 3]),
  ];
  if (groupFor && groupFor !== 'Anyone') shared.push(['groupFor', groupFor, 2]);
  if (campus) shared.push(['campusName', campus, 1]);

  const quote = (attribute: string, value: string) =>
    `${attribute}:"${escapeAlgoliaFilterString(value)}"`;
  const anyShared = shared.map(([name, value]) => quote(name, value));
  const matches = topics.includes(WATCH_PARTY_TOPIC)
    ? [quote('topics', WATCH_PARTY_TOPIC)]
    : [
        anyShared.length && `(${anyShared.join(' OR ')})`,
        group.language && quote('language', group.language),
      ];
  const notFor =
    groupFor === 'Men' ? 'Women' : groupFor === 'Women' ? 'Men' : null;

  return {
    filters:
      [...matches, notFor && `NOT ${quote('groupFor', notFor)}`]
        .filter(Boolean)
        .join(' AND ') || undefined,
    optionalFilters: shared.map(
      ([name, value, score]) => `${name}:${value}<score=${score}>`,
    ),
  };
}

const RELATED_GROUPS_COUNT = 6;

// Custom component to use hits data with ResourceCarousel
type RelatedGroupHitComponent = ComponentType<{
  hit: GroupType;
  theme?: GroupCardTheme;
}>;

function RelatedGroupsHits({
  hits,
  currentGroupName,
  themes,
  HitComponent = GroupHit,
}: {
  hits: GroupType[];
  currentGroupName?: string;
  /** Card color by `objectID`. */
  themes?: Map<string, GroupCardTheme>;
  HitComponent?: RelatedGroupHitComponent;
}) {
  // Filter out the current group from the results
  const filteredItems = hits.filter(
    (item) => !currentGroupName || item.title !== currentGroupName,
  );

  // Wrapper component to adapt resource prop to hit prop
  const HitComponentWrapper = ({ resource }: { resource: CollectionItem }) => {
    const hit = resource as unknown as GroupType;
    return <HitComponent hit={hit} theme={themes?.get(hit.objectID)} />;
  };

  return (
    <CardCarousel
      CardComponent={HitComponentWrapper}
      resources={filteredItems as unknown as CollectionItem[]}
      mode='light'
      layout='arrowsRight'
      /* Avoid clipping carousel chrome; viewport already clips slides via Embla. */
      carouselClassName='w-full min-w-0 max-w-full'
      carouselItemClassName='w-full max-w-[360px] md:max-w-[300px] lg:max-w-[333px] xl:max-w-[300px]'
    />
  );
}

export function RelatedGroupsPartial({
  topics,
  language,
  currentGroupName,
  currentGroup,
  title = 'Related Groups',
  HitComponent,
}: {
  /** `topics` field from the group Algolia record. */
  topics: GroupType['topics'];
  /** Current group's language; used to keep related groups in the same language. */
  language?: GroupLanguage | '';
  currentGroupName?: string;
  /**
   * Groups Finder 2.0: match on what this group shares (see
   * `buildRelatedGroupsSearch`), and give each card its own color.
   */
  currentGroup?: GroupType;
  /** Section heading. */
  title?: string;
  /** Card for each related group; defaults to the current finder's card. */
  HitComponent?: RelatedGroupHitComponent;
}) {
  const [hits, setHits] = useState<GroupType[]>([]);
  const search = currentGroup
    ? {
        ...buildRelatedGroupsSearch(currentGroup),
        // One more than we show, since the group itself may be a result.
        hitsPerPage: RELATED_GROUPS_COUNT + 1,
      }
    : {
        filters: buildRelatedGroupsFilters(topics, language),
        hitsPerPage: RELATED_GROUPS_COUNT,
      };
  const relatedHits = currentGroup
    ? hits
        .filter(
          (hit) =>
            hit.objectID !== currentGroup.objectID &&
            hit.groupGuid !== currentGroup.groupGuid,
        )
        .slice(0, RELATED_GROUPS_COUNT)
    : hits;
  const themes = groupCardThemesFor(relatedHits.map((hit) => hit.objectID));

  const { ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY, algoliaIndexes } =
    useLoaderData<LoaderReturnType>();
  const groupIndexName = algoliaIndexes.groups;

  const searchClient = useMemo(
    () => createSearchClient(ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY),
    [ALGOLIA_APP_ID, ALGOLIA_SEARCH_API_KEY],
  );

  return (
    <InstantSearch
      indexName={groupIndexName}
      searchClient={searchClient}
      future={{
        preserveSharedStateOnUnmount: true,
      }}
    >
      <Configure {...search} />
      <GetHits setHits={setHits} />
      {/* Without `currentGroup`, the group itself is still one of the hits. */}
      {relatedHits.length > (currentGroup ? 0 : 1) ? (
        <div className='mt-20 w-full flex flex-col items-center bg-linear-to-b from-white to-[#EEE] pb-24'>
          <div className='w-full flex flex-col gap-6 md:gap-12'>
            <div className='content-padding w-full'>
              <div className='w-full flex justify-between items-center max-w-screen-content mx-auto'>
                <h2 className='text-lg md:text-[28px] lg:text-[32px] font-extrabold'>
                  {title}
                </h2>
              </div>
            </div>

            <div className='pl-5 md:pl-12 lg:pl-18 lg:pr-18 w-full'>
              <div className='flex w-full min-w-0 gap-4 overflow-x-hidden mx-auto max-w-screen-content'>
                {/* Results using ResourceCarousel */}
                <RelatedGroupsHits
                  hits={relatedHits}
                  currentGroupName={currentGroupName}
                  themes={
                    currentGroup &&
                    new Map(
                      relatedHits.map((hit, i) => [hit.objectID, themes[i]]),
                    )
                  }
                  HitComponent={HitComponent}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className='bg-white w-full h-full py-10' />
      )}
    </InstantSearch>
  );
}
