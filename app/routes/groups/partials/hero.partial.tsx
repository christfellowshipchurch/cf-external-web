import { Link } from 'react-router';

import { SectionTitle } from '~/components';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

import { Photo } from '../components/photo.component';
import { StartHereMenu } from '../components/start-here-menu.component';

export function AboutGroupsHero({ showRemindMe }: { showRemindMe: boolean }) {
  return (
    <section className='content-padding py-8 md:py-16 lg:py-[72px]'>
      <div className='mx-auto grid max-w-screen-content items-center gap-6 lg:grid-cols-2 lg:gap-14'>
        <div className='flex flex-col gap-4 md:gap-6'>
          <SectionTitle sectionTitle='life together' />
          <h1 className='text-[32px] font-extrabold leading-[1.1] text-text-primary md:text-[56px] lg:text-[72px]'>
            About Groups
          </h1>
          <PhotoMosaic className='h-[185px] gap-2 md:h-[360px] md:gap-4 lg:hidden' />
          <p className='text-base leading-[1.6] text-text-primary md:text-xl md:leading-[1.65] lg:max-w-[540px]'>
            Groups are where people at Christ Fellowship do life together.
            Study, pray, and show up for each other, near you or online.
          </p>
          <div className='flex flex-col items-center gap-3 md:flex-row md:gap-7'>
            <Link
              to='/group-finder'
              className='inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-ocean px-7 text-base font-bold text-white transition-colors hover:bg-navy md:h-14 md:w-fit'
            >
              Browse groups
              <Icon name='arrowRight' size={18} color='white' />
            </Link>
            <StartHereMenu showRemindMe={showRemindMe} />
          </div>
        </div>
        <PhotoMosaic className='hidden h-[560px] gap-5 lg:grid' />
      </div>
    </section>
  );
}

function PhotoMosaic({ className }: { className: string }) {
  return (
    <div className={cn('grid grid-cols-[1.63fr_1fr] grid-rows-2', className)}>
      <Photo
        src='/assets/images/groups/hero-main.webp'
        alt='Friends with their arms around each other at sunset'
        loading='eager'
        className='row-span-2 h-full w-full rounded-[14px] md:rounded-2xl'
      />
      <Photo
        src='/assets/images/groups/hero-coffee.webp'
        alt='A small group laughing together over coffee'
        loading='eager'
        className='h-full w-full rounded-[14px] md:rounded-2xl'
      />
      <Photo
        src='/assets/images/groups/hero-beach.webp'
        alt='A group cheering together on the beach'
        loading='eager'
        className='h-full w-full rounded-[14px] md:rounded-2xl'
      />
    </div>
  );
}
