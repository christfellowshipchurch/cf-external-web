import { GroupSearch } from '../partials/group-search.partial';
import { FinderHero } from '~/components/finders/hero';

const leadGroupUrl = '/volunteer/church/cdae1da5-cd92-4d77-bb19-55cdb6ebad27';

/** Groups Finder 2.0 page: same as the current page, minus the hero's help CTA (it moves under the results). */
export function GroupFinderV2Page() {
  return (
    <div className='flex flex-col min-h-svh'>
      <div className='flex-none'>
        <div className='w-full hidden md:block'>
          <FinderHero
            bgColor='navy'
            bgImage='/assets/images/groups-hero.webp'
            sectionTitle='life together'
            sectionTitleColor='#0092BC'
            title={`Find Your Group <span className="hidden md:inline">Today</span>`}
            mobileDescription="Small groups are all about real life change through authentic relationships. God created us for community, and Groups are where we connect with others, grow in our faith, and take our next step in following Jesus. Whether you're looking for a Bible study, an activity group, or people to do life with, there's a group for you. Life is better together, and we can't wait for you to experience the difference that biblical community can make."
            desktopDescription="Small groups are all about real life change through authentic relationships. God created us for community, and Groups are where we connect with others, grow in our faith, and take our next step in following Jesus. Whether you're looking for a Bible study, an activity group, or people to do life with, there's a group for you. Life is better together, and we can't wait for you to experience the difference that biblical community can make."
            ctas={[
              {
                href: leadGroupUrl,
                title: 'Host a group',
                intent: 'primary',
                className:
                  'text-base font-normal hover:bg-white! hover:text-ocean!',
              },
            ]}
          />
        </div>
        <div className='w-full md:hidden'>
          <FinderHero
            bgColor='navy'
            bgImage='/assets/images/groups-hero.webp'
            sectionTitle='life together'
            sectionTitleColor='#0092BC'
            title={`Find Your Group <span className="hidden md:inline">Today</span>`}
            mobileDescription="Small groups are all about real life change through authentic relationships. God created us for community, and Groups are where we connect with others, grow in our faith, and take our next step in following Jesus. Whether you're looking for a Bible study, an activity group, or people to do life with, there's a group for you. Life is better together, and we can't wait for you to experience the difference that biblical community can make."
            desktopDescription="Small groups are all about real life change through authentic relationships. God created us for community, and Groups are where we connect with others, grow in our faith, and take our next step in following Jesus. Whether you're looking for a Bible study, an activity group, or people to do life with, there's a group for you. Life is better together, and we can't wait for you to experience the difference that biblical community can make."
            ctas={[
              {
                href: leadGroupUrl,
                title: 'Host a group',
                intent: 'primary',
                className:
                  'text-base font-normal hover:bg-white! hover:text-ocean!',
              },
            ]}
          />
        </div>
      </div>
      <div className='flex flex-col flex-1 w-full'>
        <GroupSearch />
      </div>
    </div>
  );
}
