import { useEffect, useState } from 'react';

import { LoaderReturnType } from './loader';
import { GroupSingleHero } from './partials/group-single-hero.partial';

import { GroupSingleBasicContent } from './components/basic-content.component';
import { RelatedGroupsPartial } from './partials/related-groups.partial';
import { Button } from '~/primitives/button/button.primitive';

import { useCopyPagePath } from '~/hooks/use-copy-page-path';
import { useGroupFinderCopy } from '../group-finder/v2/group-finder-copy';
import { GroupType, splitGroupTopics } from '../group-finder/types';
import { GroupSingleBanner } from './components/group-single-banner.component';
import { GroupSingleInterestCta } from './components/group-single-interest-cta.component';
import { GroupSingleMobileBottomBar } from './components/group-single-mobile-bottom-bar.component';

/** English unless the 2.0 page provides the Spanish copy (CFDP-4667). */
export const GroupNotFound = () => {
  const { lang, detail } = useGroupFinderCopy();
  return (
    <div className='flex flex-col items-center justify-center gap-6 h-[70vh] w-screen'>
      <h2 className='text-2xl font-bold text-center'>
        {detail.notFound.title}
      </h2>
      <p className='text-neutral-500 text-center max-w-md'>
        {detail.notFound.body}
      </p>
      <Button
        intent='primary'
        href={lang === 'es' ? '/group-finder?lang=es' : '/group-finder'}
      >
        {detail.notFound.browse}
      </Button>
    </div>
  );
};

export const GroupSingleContent = ({ hit }: { hit: GroupType }) => {
  const topicTags = splitGroupTopics(hit.topics);
  const { copyPath, copied } = useCopyPagePath();
  const groupId = String(hit.groupId ?? hit.objectID);

  return (
    <section className='flex flex-col items-center dark:bg-gray-900'>
      {/* Desktop Only Banner */}
      <GroupSingleBanner
        language={hit.language}
        leaderImages={(hit.leaders ?? []).map(
          (leader) => leader.photo ?? { sources: [{ uri: '' }] },
        )}
        topics={topicTags}
        groupName={hit.title}
        groupId={String(hit.groupId ?? hit.objectID)}
      />

      {/* Hero */}
      <GroupSingleHero hit={hit} />

      <GroupSingleInterestCta groupId={groupId} />

      <div className='content-padding w-full flex justify-center'>
        <div className='justify-center flex flex-col gap-12 pt-10 lg:pt-16 w-full max-w-screen-content'>
          <GroupSingleBasicContent summary={hit.summary} />
        </div>
      </div>
      <RelatedGroupsPartial
        topics={hit.topics}
        language={hit.language}
        currentGroupName={hit.title}
      />

      <GroupSingleMobileBottomBar
        copied={copied}
        onCopyPath={copyPath}
        groupId={groupId}
      />
    </section>
  );
};

export function GroupSinglePage({
  loaderData,
}: {
  loaderData: LoaderReturnType;
}) {
  const { group } = loaderData;
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Small delay to ensure the component is mounted before starting animation
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={`min-h-screen ${
        isVisible ? 'animate-fadeIn duration-400' : 'opacity-0'
      }`}
    >
      {group ? <GroupSingleContent hit={group} /> : <GroupNotFound />}
    </div>
  );
}
