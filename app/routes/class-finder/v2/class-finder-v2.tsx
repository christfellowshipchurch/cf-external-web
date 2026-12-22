import { FinderHero } from '~/components/finders/hero';

import { ClassSearch } from '../finder/partials/class-search.partial';

/**
 * Classes and Workshops page. For now it's today's finder under the new name;
 * CFDP-4696 to CFDP-4698 replace the header, cards and filters.
 */
export function ClassFinderV2Page() {
  const description =
    'Discover a class or workshop that will help give you practical steps to grow in your journey with God.';

  return (
    <div className='flex flex-col min-h-svh'>
      <div className='flex-none'>
        <FinderHero
          bgColor='ocean'
          bgImage='/assets/images/classes-hero.webp'
          imageLeft={true}
          sectionTitle='learn together'
          sectionTitleColor='#004F71'
          title='Classes and Workshops'
          mobileDescription={description}
          desktopDescription={description}
        />
      </div>
      <div className='flex flex-col flex-1 w-full bg-gray'>
        <ClassSearch />
      </div>
    </div>
  );
}
